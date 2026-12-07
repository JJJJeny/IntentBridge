// IntentBridge web prototype: front end (no build step, no framework).
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const LABEL = {};
  let RESULT = null;      // last /api/analyze answer
  let SENT = null;        // texts the result is for
  let CHOICES = {};       // attribute -> {state, value, unit, from, quote}
  let AFTER = null;

  // ---------------------------------------------------------------- settings
  const S = {
    get on() { return localStorage.getItem('ib_ai_on') === '1'; },
    get key() { return localStorage.getItem('ib_key') || ''; },
    get provider() { return localStorage.getItem('ib_provider') || 'portkey'; },
    get model() { return localStorage.getItem('ib_model') || ''; },
  };
  let serverKey = false;
  fetch('/api/health').then((r) => r.json()).then((h) => { serverKey = !!h.server_key; paintPill(); }).catch(() => {});

  function aiActive() { return S.on && (S.key || serverKey); }
  function paintPill() {
    const on = aiActive();
    $('aiPill').classList.toggle('on', on);
    $('aiPillText').textContent = on ? 'AI on' : 'AI off';
  }
  function headers() {
    const h = { 'Content-Type': 'application/json' };
    if (!S.on) { h['X-LLM-Off'] = '1'; return h; }
    if (S.key) h['X-LLM-Key'] = S.key;
    h['X-LLM-Provider'] = S.provider;
    if (S.model) h['X-LLM-Model'] = S.model;
    return h;
  }
  $('aiPill').onclick = () => {
    $('aiOn').checked = S.on; $('apiKey').value = S.key; $('provider').value = S.provider; $('model').value = S.model;
    $('aiFields').classList.toggle('off', !S.on);
    $('serverKeyNote').hidden = !serverKey;
    $('settings').showModal();
  };
  $('aiOn').onchange = () => $('aiFields').classList.toggle('off', !$('aiOn').checked);
  $('settings').addEventListener('close', () => {
    if ($('settings').returnValue !== 'save') return;
    localStorage.setItem('ib_ai_on', $('aiOn').checked ? '1' : '0');
    const k = $('apiKey').value.trim();
    k ? localStorage.setItem('ib_key', k) : localStorage.removeItem('ib_key');
    localStorage.setItem('ib_provider', $('provider').value);
    localStorage.setItem('ib_model', $('model').value.trim());
    paintPill();
    toast(aiActive() ? 'AI is on' : ($('aiOn').checked ? 'Add a key to turn AI on' : 'AI is off: rules only'));
  });

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------------------------------------------------------------- views
  function show(id) {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === id));
    $('dock').classList.toggle('show', id === 'viewResult');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------------------------------------------------------------- input: files, drop, sample
  async function readFile(file, target) {
    if (!file) return;
    const fd = new FormData(); fd.append('file', file);
    try {
      const r = await fetch('/api/file', { method: 'POST', body: fd });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || 'Could not read the file');
      target.value = j.text;
      toast(`Loaded ${j.name}${j.cut ? ' (cut to the first part)' : ''}`);
    } catch (e) { toast(e.message); }
  }
  function wireDrop(zoneId, inputId, textId) {
    const zone = $(zoneId), input = $(inputId), text = $(textId);
    input.onchange = () => readFile(input.files[0], text);
    ['dragenter', 'dragover'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove('drag'); }));
    zone.addEventListener('drop', (e) => readFile(e.dataTransfer.files[0], text));
  }
  wireDrop('dropPage', 'filePage', 'pageText');
  wireDrop('dropFile', 'fileFile', 'fileText');

  $('sampleBtn').onclick = async () => {
    const j = await (await fetch('/api/samples')).json();
    $('pageText').value = j.text; $('fileText').value = j.file_text; $('specBox').open = true;
    $('inputError').textContent = '';
  };

  // ---------------------------------------------------------------- analyze
  $('checkBtn').onclick = analyze;
  async function analyze() {
    const text = $('pageText').value.trim();
    const file_text = $('fileText').value.trim();
    if (!text) { $('inputError').textContent = 'Paste your product description first.'; $('pageText').focus(); return; }
    $('inputError').textContent = '';
    const labels = ['Reading your product page', 'Finding the facts it states'];
    if (aiActive()) labels.push('AI reader double-checks the page');
    if (file_text) labels.push('Searching your spec sheet, with proof');
    labels.push('Testing 10 common shopper questions');
    $('workSteps').innerHTML = labels.map((l) => `<li><span class="ic"></span>${esc(l)}</li>`).join('');
    show('viewWork');

    const req = fetch('/api/analyze', { method: 'POST', headers: headers(), body: JSON.stringify({ text, file_text }) })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.detail || 'Something went wrong'); return j; });
    let done = false, out, err;
    req.then((j) => { out = j; }).catch((e) => { err = e; }).finally(() => { done = true; });

    const items = [...$('workSteps').children];
    for (let i = 0; i < items.length; i++) {
      items[i].className = 'doing';
      await sleep(450);
      while (i === items.length - 1 && !done) await sleep(100);
      if (i < items.length - 1 && !done && i >= 1) await sleep(250);
      items[i].className = 'done';
    }
    await sleep(200);
    if (err) { show('viewInput'); $('inputError').textContent = err.message; return; }
    RESULT = out; SENT = { text, file_text }; CHOICES = {};
    out.questions.forEach((q) => { LABEL[q.attribute] = q.label; });
    renderResult();
    show('viewResult');
  }

  // ---------------------------------------------------------------- gauge
  function gauge(el, pct, label = 'AI match', from = 0) {
    const r = 62, c = 2 * Math.PI * r;
    const color = pct >= 70 ? 'var(--good)' : pct >= 40 ? 'var(--accent)' : 'var(--warn)';
    el.innerHTML = `<svg viewBox="0 0 150 150"><circle class="track" cx="75" cy="75" r="${r}" stroke-width="12" fill="none"/>
      <circle class="bar" cx="75" cy="75" r="${r}" stroke-width="12" fill="none" stroke="${color}"
        stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - from / 100)}"/></svg>
      <div class="num"><div><b>${from}%</b><small>${esc(label)}</small></div></div>`;
    const bar = el.querySelector('.bar'), num = el.querySelector('b');
    requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.strokeDashoffset = c * (1 - pct / 100); }));
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - k, 3);
      num.textContent = Math.round(from + (pct - from) * e) + '%';
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------- results
  const MARK = { known: '✓', missing: '✕', conflicting: '!', fixed: '+' };
  function qItem(q, status) {
    const val = q.values && q.values.length && status === 'known' ? ` <span class="val">· ${esc(q.values.join(', '))}</span>` : '';
    const conf = status === 'conflicting' ? ' <span class="val">· page says two things</span>' : '';
    return `<li><span class="mark ${status}">${MARK[status]}</span><span>${esc(q.question)}${val}${conf}</span><span class="pct" title="Share of shopper questions">${q.share}%</span></li>`;
  }

  function renderResult() {
    const R = RESULT;
    gauge($('gaugeBefore'), R.score);
    $('scoreHeadline').textContent = R.score >= 90 ? 'Ready for AI shoppers' : R.score >= 70 ? 'Good, a few gaps left'
      : R.score >= 40 ? 'Partly ready' : 'AI assistants will often say "not sure"';
    $('scoreSub').textContent = `Your page answers ${R.answered} of ${R.total} common shopper questions.`;
    $('qList').innerHTML = R.questions.map((q) => qItem(q, q.status)).join('');

    const n = R.cards.length, found = R.cards.filter((c) => c.suggestion).length;
    $('fixSub').textContent = n === 0 ? 'Nothing to fix. Your page answers every common question.'
      : found ? `${found} found in your spec sheet, ${n - found} need a quick answer from you.`
        : `${n} quick answers from you. Skip anything you're not sure about.`;
    $('cards').innerHTML = R.cards.map(cardHtml).join('');
    R.cards.forEach(wireCard);

    const ign = R.rejected || [];
    $('ignoredBox').hidden = ign.length === 0;
    $('ignoredList').innerHTML = ign.map((x) => `<li><strong>${esc(LABEL[x.attribute] || x.attribute)}</strong> = ${esc(x.value)} <span class="muted">(${x.where === 'file' ? 'spec sheet' : 'page'})</span>: ${esc((x.why || []).join('; '))}</li>`).join('');
    updateDock();
  }

  function inputHtml(c, preset) {
    const a = c.attribute;
    if (c.type === 'number') {
      return `<div class="inrow"><input type="number" step="0.1" inputmode="decimal" data-in="${a}" placeholder="e.g. ${a === 'laptop_size_in' ? '15.6' : a === 'capacity_l' ? '25' : '2.2'}" value="${preset ?? ''}"><span class="unit">${esc(c.unit)}</span></div>`;
    }
    if (c.type === 'dimensions') {
      return `<div class="dims"><input type="number" step="0.1" data-dim="0" placeholder="L"> × <input type="number" step="0.1" data-dim="1" placeholder="W"> × <input type="number" step="0.1" data-dim="2" placeholder="H">
        <select data-unit><option value="in">inches</option><option value="cm">cm</option></select></div>`;
    }
    const opts = c.type === 'bool' ? [['true', 'Yes'], ['false', 'No']] : c.options.map((o) => [o, o[0].toUpperCase() + o.slice(1)]);
    return `<div class="opts">${opts.map(([v, l]) => `<button type="button" class="opt" data-opt="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  }

  function cardHtml(c) {
    const share = `<span class="chip" title="Share of shopper questions about this">${c.share}% of questions</span>`;
    const risk = c.high_risk ? `<p class="note">Only add this if you're sure. A wrong ${esc(c.label.toLowerCase())} claim leads to returns.</p>` : '';
    let body = '';
    if (c.suggestion) {
      const s = c.suggestion;
      body = `<span class="chip src">Found in your spec sheet${s.by === 'ai' ? ' · AI' : ''}</span>
        <blockquote class="quote">“${esc(s.quote)}”</blockquote>
        <div class="value">${esc(s.shown)}</div>${risk}
        <div class="fix-actions"><button class="btn primary" data-act="add">Add</button><button class="btn ghost" data-act="skip">Skip</button></div>
        <button class="link small" data-act="edit" type="button">Not right? Enter it yourself</button>`;
    } else if (c.status === 'conflicting') {
      body = `<span class="chip warn">Your page says two different things</span>
        <div class="opts">${c.conflict.map((x, i) => `<button type="button" class="opt" data-conf="${i}">${esc(x.shown)}</button>`).join('')}</div>
        <p class="small muted">Pick the right one. We'll add a clear line; also remove the wrong mention from your page.</p>
        <div class="fix-actions"><button class="btn primary" data-act="add" disabled>Add</button><button class="btn ghost" data-act="skip">Skip</button></div>`;
    } else {
      body = `${inputHtml(c)}${risk}
        <div class="fix-actions"><button class="btn primary" data-act="add" disabled>Add</button><button class="btn ghost" data-act="skip">I don't know</button></div>`;
    }
    return `<article class="card fix" id="card-${c.attribute}">
      <div class="fix-top"><div class="fix-meta"><p class="muted small">${esc(c.label)}</p>${share}</div><p class="fix-q">${esc(c.question)}</p></div>
      <div class="fix-body">${body}</div>
      <div class="state" hidden></div></article>`;
  }

  function wireCard(c) {
    const el = $(`card-${c.attribute}`);
    const draft = { value: null, unit: null, from: 'you', quote: null };
    if (c.suggestion) Object.assign(draft, { value: c.suggestion.value, from: 'file', quote: c.suggestion.quote });
    const addBtn = () => el.querySelector('[data-act=add]');

    const refresh = () => {
      if (c.type === 'dimensions' && !c.suggestion) {
        const v = [...el.querySelectorAll('[data-dim]')].map((i) => i.value.trim());
        draft.value = v.every((x) => x !== '' && +x > 0) ? v.join(' x ') : null;
        draft.unit = el.querySelector('[data-unit]').value;
      }
      const b = addBtn(); if (b) b.disabled = draft.value === null || draft.value === '';
    };
    el.querySelectorAll('[data-in]').forEach((i) => i.addEventListener('input', () => { draft.value = i.value.trim() || null; refresh(); }));
    el.querySelectorAll('[data-dim],[data-unit]').forEach((i) => i.addEventListener('input', refresh));
    el.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => {
      el.querySelectorAll('[data-opt]').forEach((x) => x.classList.toggle('sel', x === b));
      draft.value = b.dataset.opt; refresh();
    });
    el.querySelectorAll('[data-conf]').forEach((b) => b.onclick = () => {
      el.querySelectorAll('[data-conf]').forEach((x) => x.classList.toggle('sel', x === b));
      draft.value = c.conflict[+b.dataset.conf].value; refresh();
    });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && addBtn() && !addBtn().disabled) addBtn().click(); });

    const edit = el.querySelector('[data-act=edit]');
    if (edit) edit.onclick = () => {
      const copy = { ...c }; delete copy.suggestion;
      el.querySelector('.fix-body').innerHTML = `${inputHtml(copy)}${c.high_risk ? `<p class="note">Only add this if you're sure.</p>` : ''}
        <div class="fix-actions"><button class="btn primary" data-act="add" disabled>Add</button><button class="btn ghost" data-act="skip">I don't know</button></div>`;
      Object.assign(draft, { value: null, from: 'you', quote: null });
      c = copy; wireButtons(); refresh();
      el.querySelectorAll('[data-in]').forEach((i) => i.addEventListener('input', () => { draft.value = i.value.trim() || null; refresh(); }));
      el.querySelectorAll('[data-dim],[data-unit]').forEach((i) => i.addEventListener('input', refresh));
      el.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => {
        el.querySelectorAll('[data-opt]').forEach((x) => x.classList.toggle('sel', x === b));
        draft.value = b.dataset.opt; refresh();
      });
    };

    function setState(state) {
      const st = el.querySelector('.state');
      el.classList.toggle('accepted', state === 'accepted');
      el.classList.toggle('skipped', state === 'skipped');
      el.querySelector('.fix-body').hidden = !!state;
      st.hidden = !state;
      if (state === 'accepted') {
        CHOICES[c.attribute] = { state, attribute: c.attribute, value: draft.value, unit: draft.unit, from: draft.from, quote: draft.quote };
        const shown = c.type === 'bool' ? (String(draft.value) === 'true' ? 'Yes' : 'No') : `${draft.value}${c.unit ? ' ' + (draft.unit === 'cm' ? 'cm' : c.unit) : ''}`;
        st.innerHTML = `<span>✓ Will add: ${esc(shown)}</span><button class="link small" type="button">Undo</button>`;
      } else if (state === 'skipped') {
        CHOICES[c.attribute] = { state };
        st.innerHTML = `<span class="muted">Skipped</span><button class="link small" type="button">Undo</button>`;
      } else {
        delete CHOICES[c.attribute];
      }
      const undo = st.querySelector('button'); if (undo) undo.onclick = () => setState(null);
      updateDock();
    }
    function wireButtons() {
      el.querySelector('[data-act=add]').onclick = () => setState('accepted');
      el.querySelector('[data-act=skip]').onclick = () => setState('skipped');
    }
    wireButtons(); refresh();
  }

  function updateDock() {
    if (!RESULT) return;
    const acc = Object.values(CHOICES).filter((x) => x.state === 'accepted');
    const base = RESULT.questions.filter((q) => q.status === 'known').reduce((s, q) => s + q.share, 0);
    const plus = acc.reduce((s, x) => s + (RESULT.questions.find((q) => q.attribute === x.attribute)?.share || 0), 0);
    $('dockCount').textContent = `${acc.length} fix${acc.length === 1 ? '' : 'es'} ready`;
    $('dockFrom').textContent = `${RESULT.score}%`;
    $('dockTo').textContent = `${Math.min(100, Math.round(base + plus))}%`;
    $('applyBtn').disabled = acc.length === 0;
  }

  // ---------------------------------------------------------------- apply
  $('applyBtn').onclick = async () => {
    const decisions = Object.values(CHOICES).filter((x) => x.state === 'accepted')
      .map(({ attribute, value, unit, from, quote }) => ({ attribute, value, unit, from, quote }));
    const b = $('applyBtn'); b.disabled = true; b.textContent = 'Updating…';
    try {
      const r = await fetch('/api/apply', { method: 'POST', headers: headers(), body: JSON.stringify({ ...SENT, decisions }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.detail || 'Something went wrong');
      AFTER = j; renderAfter(); show('viewAfter');
    } catch (e) { toast(e.message); } finally { b.textContent = 'Update my page'; updateDock(); }
  };

  function renderAfter() {
    const A = AFTER;
    gauge($('gaugeA1'), A.score_before, 'before', A.score_before);
    gauge($('gaugeA2'), A.score, 'after', A.score_before);
    $('afterHeadline').textContent = `AI match ${A.score_before}% → ${A.score}%`;
    $('afterSub').textContent = `Your page now answers ${A.answered} of ${A.total} common shopper questions.`;
    const newLines = new Set(A.added.map((x) => `- ${x.line}`));
    $('pageOut').innerHTML = A.text.split('\n').map((l) => newLines.has(l) ? `<mark>${esc(l)}</mark>` : esc(l)).join('\n');
    $('addedList').innerHTML = A.added.map((x) => `<li><strong>${esc(x.label)}: ${esc(x.shown)}</strong>
      <span class="src">${x.from === 'file' ? `From your spec sheet: “${esc(x.quote)}”` : 'From you'}${x.written_by === 'ai' ? ' · line written by AI, checked' : ''}</span></li>`).join('');
    $('applyErrors').textContent = A.errors.length ? 'Not added: ' + A.errors.map((e) => `${e.label} (${e.why.join('; ')})`).join(', ') : '';
  }

  $('copyBtn').onclick = async () => { await navigator.clipboard.writeText(AFTER.text); toast('Copied'); };
  $('downloadBtn').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([AFTER.text], { type: 'text/plain' }));
    a.download = 'product_description_updated.txt'; a.click();
  };
  $('backBtn').onclick = () => show('viewResult');
  const restart = () => { RESULT = null; CHOICES = {}; show('viewInput'); };
  $('restartBtn1').onclick = restart; $('restartBtn2').onclick = restart;
  paintPill();
})();
