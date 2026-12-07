"""IntentBridge web prototype: FastAPI app.

Local:   uvicorn app:app --reload --port 8000   (from this folder), then open http://localhost:8000
Vercel:  set the project Root Directory to `webapp`; Vercel runs `app` as a Python function and serves public/.

API key: each visitor can paste their own key in Settings. It stays in their browser (localStorage) and is
sent with each request in a header; this server never saves it. For your own demo you can instead set the
environment variable OPENAI_API_KEY (plus LLM_BASE_URL and LLM_MODEL) on your computer or in Vercel.
"""
from __future__ import annotations

import io
import os
import re
import zipfile
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from typing import List, Optional, Union

from pydantic import BaseModel, Field

import engine

HERE = Path(__file__).parent
MAX_TEXT = 30_000
MAX_FILE_BYTES = 4 * 1024 * 1024   # Vercel caps request bodies at 4.5 MB

# Only these model endpoints can be called, so the server cannot be pointed at any URL.
BASE_URLS = {
    'portkey': 'https://api.portkey.ai/v1',
    'openai': 'https://api.openai.com/v1',
}
DEFAULT_MODEL = {'portkey': '@30875-fall26-openai/gpt-5-nano', 'openai': 'gpt-5-nano'}

app = FastAPI(title='IntentBridge', docs_url=None, redoc_url=None)


def get_llm(request: Request):
    """A model client from the visitor's own key (headers) or the server's env key; None = rules only."""
    if request.headers.get('x-llm-off') == '1':
        return None
    key = request.headers.get('x-llm-key') or os.environ.get('OPENAI_API_KEY')
    if not key:
        return None
    provider = request.headers.get('x-llm-provider') or os.environ.get('LLM_PROVIDER', 'portkey')
    if provider not in BASE_URLS:
        raise HTTPException(400, 'Unknown provider')
    model = (request.headers.get('x-llm-model') or os.environ.get('LLM_MODEL') or DEFAULT_MODEL[provider]).strip()
    if not re.fullmatch(r'[@\w.\-/:]{1,100}', model):
        raise HTTPException(400, 'Bad model name')
    return engine.LLM(key, BASE_URLS[provider], model)


class AnalyzeIn(BaseModel):
    text: str = Field(..., max_length=MAX_TEXT)
    file_text: str = Field('', max_length=MAX_TEXT)


class Decision(BaseModel):
    attribute: str
    value: Union[str, float, bool]
    unit: Optional[str] = None
    quote: Optional[str] = Field(None, max_length=2000)
    from_: str = Field('you', alias='from')


class ApplyIn(BaseModel):
    text: str = Field(..., max_length=MAX_TEXT)
    file_text: str = Field('', max_length=MAX_TEXT)
    decisions: List[Decision] = Field(default_factory=list, max_length=20)


def _model_error(e: Exception):
    msg = str(e)
    if '401' in msg or 'auth' in msg.lower() or 'api key' in msg.lower():
        raise HTTPException(401, 'The AI key was not accepted. Check it in Settings, or turn AI off.')
    raise HTTPException(502, 'The AI model did not answer. Try again, or turn AI off in Settings.')


@app.post('/api/analyze')
def analyze(body: AnalyzeIn, request: Request):
    if not body.text.strip():
        raise HTTPException(400, 'Add your product description first.')
    llm = get_llm(request)
    try:
        return engine.analyze(body.text, body.file_text, llm)
    except HTTPException:
        raise
    except Exception as e:
        if llm is None:
            raise
        _model_error(e)


@app.post('/api/apply')
def apply(body: ApplyIn, request: Request):
    llm = get_llm(request)
    decisions = [{**d.model_dump(), 'from': d.from_} for d in body.decisions]
    try:
        return engine.apply_fixes(body.text, decisions, body.file_text, llm)
    except HTTPException:
        raise
    except Exception as e:
        if llm is None:
            raise
        _model_error(e)


def _html_to_text(raw: str) -> str:
    raw = re.sub(r'(?is)<(script|style).*?</\1>', ' ', raw)
    raw = re.sub(r'(?i)<\s*(br|/p|/li|/h\d|/div|/tr)\s*/?>', '\n', raw)
    raw = re.sub(r'<[^>]+>', ' ', raw)
    import html
    return html.unescape(raw)


def _docx_to_text(data: bytes) -> str:
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        xml = z.read('word/document.xml').decode('utf8', 'ignore')
    xml = re.sub(r'</w:p>', '\n', xml)
    return re.sub(r'<[^>]+>', '', xml)


@app.post('/api/file')
async def read_file(file: UploadFile = File(...)):
    data = await file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(413, 'That file is over 4 MB.')
    name = (file.filename or '').lower()
    try:
        if name.endswith('.pdf'):
            from pypdf import PdfReader
            text = '\n'.join(p.extract_text() or '' for p in PdfReader(io.BytesIO(data)).pages[:20])
        elif name.endswith('.docx'):
            text = _docx_to_text(data)
        elif name.endswith(('.html', '.htm')):
            text = _html_to_text(data.decode('utf8', 'ignore'))
        elif name.endswith(('.txt', '.md', '.csv', '.json')):
            text = data.decode('utf8', 'ignore')
        else:
            raise HTTPException(415, 'Use a .txt, .md, .html, .pdf or .docx file.')
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(422, 'We could not read that file. Try pasting the text instead.')
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n\s*\n+', '\n', text).strip()
    return {'name': file.filename, 'text': text[:MAX_TEXT], 'cut': len(text) > MAX_TEXT}


@app.get('/api/samples')
def samples():
    d = HERE / 'samples'
    return {'text': (d / 'sample_product.txt').read_text(), 'file_text': (d / 'sample_spec_sheet.txt').read_text()}


@app.get('/api/health')
def health():
    return {'ok': True, 'server_key': bool(os.environ.get('OPENAI_API_KEY'))}


# Local run: serve the page too (on Vercel, public/ is served by the CDN).
@app.get('/')
def index():
    return FileResponse(HERE / 'public' / 'index.html')


app.mount('/', StaticFiles(directory=HERE / 'public'), name='public')
