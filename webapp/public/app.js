// IntentBridge web prototype: front end (no build step, no framework).
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ICON = {
    known: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    missing: '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg>',
    conflicting: '<svg viewBox="0 0 24 24"><path d="M12 7v6M12 17h.01"/></svg>',
  };
  const STATUS_WORD = { known: 'Answered', missing: 'Missing', conflicting: 'Says two things' };
  const LABEL = {};
  let RESULT = null;      // last /api/analyze answer
  let SENT = null;        // texts the result is for
  let CHOICES = {};       // attribute -> {state, value, unit, from, quote}
  let AFTER = null;

  // ---------------------------------------------------------------- settings (inline panel under the header)
  const S = {
    get on() { return localStorage.getItem('ib_ai_on') === '1'; },
    get key() { return localStorage.getItem('ib_key') || ''; },
    get provider() { return localStorage.getItem('ib_provider') || 'portkey'; },
    get model() { return localStorage.getItem('ib_model') || ''; },
  };
  let serverKey = false;
  fetch('/api/health').then((r) => r.json()).then((h) => { serverKey = !!h.server_key; paintPill(); }).catch(() => {});

  const aiActive = () => S.on && (S.key || serverKey);
  function paintPill() {
    $('aiPill').title = aiActive() ? 'AI is on' : 'Rules only (AI is off)';
  }
  function headers() {
    const h = { 'Content-Type': 'application/json' };
    if (!S.on) { h['X-LLM-Off'] = '1'; return h; }
    if (S.key) h['X-LLM-Key'] = S.key;
    h['X-LLM-Provider'] = S.provider;
    if (S.model) h['X-LLM-Model'] = S.model;
    return h;
  }
  function openSettings(open) {
    $('settings').hidden = !open;
    $('aiPill').setAttribute('aria-expanded', String(open));
    if (open) {
      $('aiOn').checked = S.on; $('apiKey').value = S.key; $('provider').value = S.provider; $('model').value = S.model;
      $('aiFields').classList.toggle('off', !S.on);
      $('serverKeyNote').hidden = !serverKey;
      $('aiOn').focus();
    }
  }
  $('aiPill').onclick = () => openSettings($('settings').hidden);
  $('cancelSettings').onclick = () => { openSettings(false); $('aiPill').focus(); };
  $('aiOn').onchange = () => $('aiFields').classList.toggle('off', !$('aiOn').checked);
  // typing a key turns AI on, so the fields never look locked
  $('apiKey').addEventListener('input', () => { if ($('apiKey').value.trim()) { $('aiOn').checked = true; $('aiFields').classList.remove('off'); } });
  $('settingsForm').onsubmit = (e) => {
    e.preventDefault();
    localStorage.setItem('ib_ai_on', $('aiOn').checked ? '1' : '0');
    const k = $('apiKey').value.trim();
    k ? localStorage.setItem('ib_key', k) : localStorage.removeItem('ib_key');
    localStorage.setItem('ib_provider', $('provider').value);
    localStorage.setItem('ib_model', $('model').value.trim());
    paintPill(); openSettings(false);
    toast(aiActive() ? 'AI is on' : ($('aiOn').checked ? 'Add a key to turn AI on' : 'AI is off. Using rules only.'));
  };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('settings').hidden) openSettings(false); });

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------------------------------------------------------------- views
  function show(id) {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === id));
    $('dock').classList.toggle('show', id === 'viewResult');
    window.scrollTo({ top: 0 });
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
      toast(`Loaded ${j.name}${j.cut ? ' (first part only)' : ''}`);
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
    $('pageText').value = j.text; $('fileText').value = j.file_text;
    $('inputError').textContent = '';
  };

  // ---------------------------------------------------------------- analyze
  const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  $('checkBtn').onclick = analyze;
  async function analyze() {
    const text = $('pageText').value.trim();
    const file_text = $('fileText').value.trim();
    if (!text) { $('inputError').textContent = 'Paste your product description first.'; $('pageText').focus(); return; }
    $('inputError').textContent = '';
    const labels = ['Reading your product page', 'Finding the facts it states'];
    if (aiActive()) labels.push('AI reader double-checks the page');
    if (file_text) labels.push('Looking up missing facts in your spec sheet');
    labels.push('Testing the ten shopper questions');
    $('workSteps').innerHTML = labels.map((l) => `<li><span class="ic"></span>${esc(l)}</li>`).join('');
    show('viewWork');

    let done = false, out, err;
    fetch('/api/analyze', { method: 'POST', headers: headers(), body: JSON.stringify({ text, file_text }) })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.detail || 'Something went wrong'); return j; })
      .then((j) => { out = j; }).catch((e) => { err = e; }).finally(() => { done = true; });

    const items = [...$('workSteps').children];
    for (let i = 0; i < items.length; i++) {
      items[i].className = 'doing';
      await sleep(380);
      while (i === items.length - 1 && !done) await sleep(100);
      items[i].className = 'done';
      items[i].querySelector('.ic').innerHTML = CHECK;
    }
    await sleep(160);
    if (err) { show('viewInput'); $('inputError').textContent = err.message; return; }
    RESULT = out; SENT = { text, file_text }; CHOICES = {};
    out.questions.forEach((q) => { LABEL[q.attribute] = q.label; });
    renderResult();
    show('viewResult');
  }

  // ---------------------------------------------------------------- the AI match bar
  // One bar from 0 to 100%. parts = [[kind, percent, label?], ...]
  function meter(el, parts, animate) {
    el.innerHTML = parts.filter(([, w]) => w > 0).map(([kind, w, label]) =>
      `<div class="part ${kind}" style="width:${animate && kind === 'new' ? 0 : w}%" data-w="${w}">${label && w >= 9 ? `<span>${esc(label)}</span>` : ''}</div>`).join('');
    if (animate) requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.part.new').forEach((p) => { p.style.width = p.dataset.w + '%'; })));
  }
  const pct = (qs) => qs.reduce((s, q) => s + q.share, 0);

  // Big number: counts from its current value to the new one, then pulses once.
  function countTo(el, to) {
    const from = parseInt(el.textContent, 10);
    if (Number.isNaN(from) || from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = `${to}%`; return; }
    const t0 = performance.now(), dur = 450;
    cancelAnimationFrame(el._raf);
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = `${Math.round(from + (to - from) * e)}%`;
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }

  // ---------------------------------------------------------------- results
  function renderResult() {
    const R = RESULT;
    $('scoreHeadline').textContent = R.answered === R.total ? 'Your page answers every common shopper question.'
      : `Your page answers ${R.answered} of ${R.total} common shopper questions.`;
    $('scoreFig').textContent = `${R.score}%`;
    paintMeter();
    $('qTable').innerHTML = '<tbody>' + R.questions.map((q) => `<tr>
        <td>${esc(q.question)}</td>
        <td><span class="status ${q.status}">${ICON[q.status]}${STATUS_WORD[q.status]}</span></td>
        <td class="val">${q.status === 'known' ? esc(q.values.join(', ')) : ''}</td>
        <td class="num">${q.share}%</td></tr>`).join('') + '</tbody>';

    const n = R.cards.length, found = R.cards.filter((c) => c.suggestion).length;
    $('fixSub').textContent = n === 0 ? 'Nothing to fix.'
      : found ? `${found} found in your spec sheet, ${n - found} need a quick answer from you. Skip anything you're not sure about.`
        : `${n} quick answers from you. Skip anything you're not sure about.`;
    $('cards').innerHTML = R.cards.map(rowHtml).join('');
    R.cards.forEach(wireRow);

    const ign = R.rejected || [];
    $('ignoredBox').hidden = ign.length === 0;
    $('ignoredList').innerHTML = ign.map((x) => `<li><strong>${esc(LABEL[x.attribute] || x.attribute)}</strong> ${esc(x.value)} <span class="fine">(${x.where === 'file' ? 'spec sheet' : 'page'})</span>: ${esc((x.why || []).join('; '))}</li>`).join('');
    updateDock();
  }

  function paintMeter() {
    const qs = RESULT.questions;
    const known = pct(qs.filter((q) => q.status === 'known'));
    const pending = pct(qs.filter((q) => q.status !== 'known' && previewState(q) === 'pending'));
    meter($('meterBefore'), [['known', known, `${RESULT.score}%`], ['pending', pending, `+${Math.round(pending)}%`], ['missing', 100 - known - pending]]);
    $('legendPending').hidden = pending === 0;
    $('meterBefore').setAttribute('aria-label', `AI match ${RESULT.score}%`);
  }

  function previewState(q) {
    const c = CHOICES[q.attribute];
    return c && c.state === 'accepted' ? 'pending' : q.status;
  }

  function inputHtml(c) {
    const a = c.attribute;
    if (c.type === 'number') {
      const ph = a === 'laptop_size_in' ? '15.6' : a === 'capacity_l' ? '25' : '2.2';
      return `<div class="inrow"><input type="number" step="0.1" min="0" inputmode="decimal" data-in aria-label="${esc(c.label)}" placeholder="${ph}"><span class="unit">${esc(c.unit)}</span></div>`;
    }
    if (c.type === 'dimensions') {
      return `<div class="dims"><input type="number" step="0.1" min="0" data-dim aria-label="Length" placeholder="L"><span class="x">×</span><input type="number" step="0.1" min="0" data-dim aria-label="Width" placeholder="W"><span class="x">×</span><input type="number" step="0.1" min="0" data-dim aria-label="Height" placeholder="H">
        <select data-unit aria-label="Unit"><option value="in">inches</option><option value="cm">cm</option></select></div>`;
    }
    const opts = c.type === 'bool' ? [['true', 'Yes'], ['false', 'No']] : c.options.map((o) => [o, o[0].toUpperCase() + o.slice(1)]);
    return `<div class="opts" role="group" aria-label="${esc(c.label)}">${opts.map(([v, l]) => `<button type="button" class="opt" data-opt="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  }

  const riskNote = (c) => c.high_risk ? `<p class="note">Only add this if you're sure. A wrong claim here leads to returns.</p>` : '';

  function bodyHtml(c, manual) {
    if (c.suggestion && !manual) {
      const s = c.suggestion;
      return `<span class="source">From your spec sheet${s.by === 'ai' ? ', found by AI' : ''}</span>
        <blockquote class="quote">“${esc(s.quote)}”</blockquote>
        <div class="value">${esc(s.shown)}</div>${riskNote(c)}`;
    }
    if (c.status === 'conflicting' && !manual) {
      return `<p class="note">Your page states two different values. Which one is right?</p>
        <div class="opts">${c.conflict.map((x, i) => `<button type="button" class="opt" data-conf="${i}">${esc(x.shown)}</button>`).join('')}</div>
        <p class="fine">We'll add one clear line. Remove the wrong mention from your page too.</p>`;
    }
    return `${inputHtml(c)}${riskNote(c)}`;
  }

  function actionsHtml(c, manual) {
    const fromFile = c.suggestion && !manual;
    return `<button class="btn primary" data-act="add" ${fromFile ? '' : 'disabled'}>Add</button>
      <button class="btn quiet" data-act="skip">${fromFile ? 'Skip' : "I don't know"}</button>
      ${fromFile ? '<button class="link fine" data-act="edit" type="button">Enter it myself</button>' : ''}`;
  }

  function rowHtml(c) {
    return `<li class="gap" id="gap-${c.attribute}">
      <div>
        <p class="gap-q">${esc(c.question)}</p>
        <p class="gap-meta"><span>${esc(c.label)}</span><span>${c.share}% of questions</span></p>
      </div>
      <div class="gap-body">${bodyHtml(c)}</div>
      <div class="gap-actions">${actionsHtml(c)}</div>
    </li>`;
  }

  function wireRow(card) {
    const el = $(`gap-${card.attribute}`);
    let manual = false;
    const draft = {};
    const reset = () => Object.assign(draft, card.suggestion && !manual
      ? { value: card.suggestion.value, unit: null, from: 'file', quote: card.suggestion.quote }
      : { value: null, unit: null, from: 'you', quote: null });

    function refresh() {
      if (el.querySelector('[data-dim]')) {
        const v = [...el.querySelectorAll('[data-dim]')].map((i) => i.value.trim());
        draft.value = v.every((x) => x !== '' && +x > 0) ? v.join(' x ') : null;
        draft.unit = el.querySelector('[data-unit]').value;
      }
      const add = el.querySelector('[data-act=add]');
      if (add) add.disabled = draft.value === null || draft.value === '';
    }

    function wire() {
      reset();
      el.querySelectorAll('[data-in]').forEach((i) => i.addEventListener('input', () => { draft.value = i.value.trim() || null; refresh(); }));
      el.querySelectorAll('[data-dim],[data-unit]').forEach((i) => i.addEventListener('input', refresh));
      el.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => {
        el.querySelectorAll('[data-opt]').forEach((x) => x.classList.toggle('sel', x === b));
        draft.value = b.dataset.opt; refresh();
      });
      el.querySelectorAll('[data-conf]').forEach((b) => b.onclick = () => {
        el.querySelectorAll('[data-conf]').forEach((x) => x.classList.toggle('sel', x === b));
        draft.value = card.conflict[+b.dataset.conf].value; refresh();
      });
      el.querySelector('[data-act=add]').onclick = () => setState('accepted');
      el.querySelector('[data-act=skip]').onclick = () => setState('skipped');
      const edit = el.querySelector('[data-act=edit]');
      if (edit) edit.onclick = () => {
        manual = true;
        el.querySelector('.gap-body').innerHTML = bodyHtml(card, true);
        el.querySelector('.gap-actions').innerHTML = actionsHtml(card, true);
        wire();
        const first = el.querySelector('input, .opt'); if (first) first.focus();
      };
      refresh();
    }
    el.addEventListener('keydown', (e) => {
      const add = el.querySelector('[data-act=add]');
      if (e.key === 'Enter' && e.target.tagName === 'INPUT' && add && !add.disabled) add.click();
    });

    function shownValue() {
      if (card.type === 'bool') return String(draft.value) === 'true' ? 'Yes' : 'No';
      const unit = card.type === 'dimensions' ? (draft.unit === 'cm' ? 'cm' : 'in') : card.unit;
      return `${draft.value}${unit ? ' ' + unit : ''}`;
    }

    function setState(state) {
      el.classList.toggle('accepted', state === 'accepted');
      el.classList.toggle('skipped', state === 'skipped');
      if (state) {
        CHOICES[card.attribute] = state === 'accepted'
          ? { state, attribute: card.attribute, value: draft.value, unit: draft.unit, from: draft.from, quote: draft.quote }
          : { state };
        el.querySelector('.gap-body').innerHTML = state === 'accepted'
          ? `<p class="done-line"><span class="status known">${ICON.known}Will add: ${esc(shownValue())}</span></p>`
          : '<p class="done-line">Skipped</p>';
        el.querySelector('.gap-actions').innerHTML = '<button class="btn quiet sm" data-act="undo">Undo</button>';
        el.querySelector('[data-act=undo]').onclick = () => setState(null);
      } else {
        delete CHOICES[card.attribute];
        manual = false;
        el.querySelector('.gap-body').innerHTML = bodyHtml(card);
        el.querySelector('.gap-actions').innerHTML = actionsHtml(card);
        wire();
      }
      updateDock();
    }
    wire();
  }

  function updateDock() {
    if (!RESULT) return;
    const acc = Object.values(CHOICES).filter((x) => x.state === 'accepted');
    const base = RESULT.questions.filter((q) => q.status === 'known').reduce((s, q) => s + q.share, 0);
    const plus = acc.reduce((s, x) => s + (RESULT.questions.find((q) => q.attribute === x.attribute)?.share || 0), 0);
    $('dockCount').textContent = `${acc.length} fix${acc.length === 1 ? '' : 'es'}`;
    $('dockFrom').textContent = `${RESULT.score}%`;
    const to = Math.min(100, Math.round(base + plus)), R = RESULT;
    $('dockTo').textContent = `${to}%`;
    $('applyBtn').disabled = acc.length === 0;
    // The big number shows the score the page will have with the fixes chosen so far.
    const any = acc.length > 0;
    $('scoreFigBox').classList.toggle('up', any);
    $('scoreWas').hidden = !any;
    $('scoreWas').innerHTML = `Now <s>${R.score}%</s>`;
    $('scoreFigLabel').textContent = any ? 'AI match with your fixes' : 'AI match';
    countTo($('scoreFig'), any ? to : R.score);
    const n = R.answered + acc.length;
    $('scoreSub').textContent = any
      ? `With your ${acc.length} fix${acc.length === 1 ? '' : 'es'}, an AI assistant could answer ${n} of ${R.total}. Click "Update my page" when you're done.`
      : R.score >= 90 ? 'AI assistants can answer shoppers from your page.'
        : R.score >= 40 ? 'AI assistants can answer some questions, and will say "not sure" to the rest.'
          : 'For most questions, an AI assistant would have to say "not sure". Add the fixes below to raise it.';
    paintMeter();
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
      AFTER = j; show('viewAfter'); renderAfter();
    } catch (e) { toast(e.message); } finally { b.textContent = 'Update my page'; updateDock(); }
  };

  function renderAfter() {
    const A = AFTER;
    const before = Object.fromEntries(RESULT.questions.map((q) => [q.attribute, q.status]));
    $('afterHeadline').textContent = A.answered === A.total ? 'Your page now answers every common shopper question.'
      : `Your page now answers ${A.answered} of ${A.total} common shopper questions.`;
    $('afterSub').textContent = `AI match went from ${A.score_before}% to ${A.score}%. Copy the updated description below into your store.`;
    $('afterWas').innerHTML = `Before <s>${A.score_before}%</s>`;
    $('afterFig').textContent = `${A.score_before}%`;
    setTimeout(() => countTo($('afterFig'), A.score), 250);
    const kind = (q) => before[q.attribute] === 'known' ? 'known' : q.status === 'known' ? 'new' : 'missing';
    const was = pct(A.questions.filter((q) => kind(q) === 'known')), added = pct(A.questions.filter((q) => kind(q) === 'new'));
    meter($('meterAfter'), [['known', was, `${A.score_before}%`], ['new', added, `+${A.score - A.score_before}%`], ['missing', 100 - was - added]], true);
    $('meterAfter').setAttribute('aria-label', `AI match ${A.score_before}% before, ${A.score}% after`);
    const WORD = { known: 'Answered before', new: 'Newly answered', missing: 'Still not answered' };
    const order = { new: 0, known: 1, missing: 2 };
    $('afterTable').innerHTML = '<tbody>' + [...A.questions].sort((x, y) => order[kind(x)] - order[kind(y)] || y.share - x.share).map((q) => `<tr>
      <td>${esc(q.question)}</td><td><span class="status ${kind(q)}">${ICON[kind(q) === 'new' ? 'known' : kind(q)]}${WORD[kind(q)]}</span></td>
      <td class="val">${q.status === 'known' ? esc(q.values.join(', ')) : ''}</td><td class="num">${q.share}%</td></tr>`).join('') + '</tbody>';
    const newLines = new Set(A.added.map((x) => `- ${x.line}`));
    $('pageOut').innerHTML = A.text.split('\n').map((l) => newLines.has(l) ? `<mark>${esc(l)}<b>NEW</b></mark>` : esc(l)).join('\n');
    const left = A.questions.filter((q) => q.status !== 'known').sort((x, y) => y.share - x.share);
    $('nextBox').hidden = left.length === 0;
    if (left.length) {
      const worth = Math.round(pct(left));
      $('nextHead').textContent = `${left.length} question${left.length === 1 ? '' : 's'} still unanswered, worth up to ${worth}% more`;
      $('nextSub').textContent = left.slice(0, 3).map((q) => `${q.label} (${q.share}%)`).join(', ') + (left.length > 3 ? ', and more.' : '.');
    }
    $('addedSummary').textContent = `Where the ${A.added.length} new line${A.added.length === 1 ? '' : 's'} came from`;
    $('addedList').innerHTML = A.added.map((x) => `<li><strong>${esc(x.label)}: ${esc(x.shown)}</strong>
      <span class="src">${x.from === 'file' ? `From your spec sheet: “${esc(x.quote)}”` : 'From you'}${x.written_by === 'ai' ? '. Line written by AI and checked.' : ''}</span></li>`).join('');
    $('applyErrors').textContent = A.errors.length ? 'Not added: ' + A.errors.map((e) => `${e.label} (${e.why.join('; ')})`).join(', ') : '';
  }

  $('copyBtn').onclick = async () => {
    try { await navigator.clipboard.writeText(AFTER.text); toast('Copied'); } catch { toast('Copy failed. Select the text and copy it.'); }
  };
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
