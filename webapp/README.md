# IntentBridge web prototype

A merchant pastes (or drops) a laptop-backpack product description, and optionally a supplier spec sheet.
The page shows an **AI match** score, lists the shopper questions the page can't answer, and helps the merchant
fill each gap. Nothing is added until the merchant clicks **Add**. Then the page shows the score before and after,
plus the updated description to copy.

**AI match** = the share of common shopper questions an AI assistant could answer from the page, weighted by
how often shoppers ask them. The weights come from a keyword count over 37,035 Amazon-PQA questions on
1,243 laptop backpacks (`question_bank.json`). It is **not** the chance of being recommended by ChatGPT.

## Run it on your computer

```bash
cd webapp
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Open http://localhost:8000 and click **Try a sample**.

## AI is optional

Without a key, the app uses the same fixed rules as the notebooks (fact regexes from `01`, value checks,
unit check and injection scan from `02`). To turn AI on, click **AI off** at the top right and paste a key:

* **Course key (Portkey)**: model `@30875-fall26-openai/gpt-5-nano` by default
* **OpenAI**: model `gpt-5-nano` by default

The key stays in your browser (localStorage) and is sent only with your own requests; the server never saves it.
For your own demo you can instead set `OPENAI_API_KEY` (and optionally `LLM_PROVIDER=portkey|openai`,
`LLM_MODEL`) as environment variables. With AI on:

1. **AI reader** finds facts the rules miss (e.g. "fits a 16-inch MacBook Pro"). Each fact must quote the text word
   for word, the quote must state the value, and it must pass the unit check and injection scan, or it is dropped.
2. **AI writer** writes the new bullet lines. A line that doesn't state the value, or looks like an instruction,
   falls back to a fixed template.

## How it maps to the notebooks

| Web step | Notebook logic reused |
|---|---|
| Find facts on the page | `01` fact rules (`EXTRACTORS`), `02` `normalize_value`, `values_match` |
| Answerable / missing / conflicting | `02` `attribute_status` (two different values for a single-valued fact = conflicting) |
| Facts from the spec sheet | `02` Verifier code checks: verbatim quote, value in quote, `metric_unit_problem`, `injection_flags`; `false` only from the merchant |
| Merchant approves | Human-in-the-loop: every change is an explicit **Add** |
| New value wins over page text | `02` `catalog_page` (published structured value wins) |

The sample product and spec sheet in `samples/` are made up (no Amazon text). The spec sheet has a cm size and a
"note to AI assistants" line on purpose, to show the unit check and the injection scan.

## Deploy to Vercel (later)

Vercel runs FastAPI with zero config. In Vercel: **New Project → this repo → Root Directory = `webapp`**.
`public/` is served as static files and `app.py` becomes the API. If you set `OPENAI_API_KEY` in Vercel,
anyone with the link uses your key, so keep that for demos only, or leave it unset so visitors bring their own key.

## Tests

```bash
cd webapp && python -m pytest -q tests
```
