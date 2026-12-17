// The LLR mock test page (/llr.html): a timed test in the format of the Telangana learner's
// licence test (20 random questions, 10 minutes, 12 to pass), in English, Hindi, Telugu or
// Urdu. One full test a day is free; Sawari Plus ('llr') adds unlimited tests, practice by
// topic with instant answers, and a round of the questions you got wrong. Results are kept
// in this browser.
import { QUESTIONS, TOPICS } from './bank.js';
import { UI } from './ui.js';
import { signSVG } from './signs.js';
import { premiumEnabled, cachedFeatures, refreshFeatures, owns, accountHint } from '../premium.js';
import { track } from '../analytics.js';
import { sendEvent } from '../live.js';

const N = 20, MINUTES = 10, PASS = 12, SIGN_SHARE = 8; // 8 sign questions in every test
const LANGS = [
  { id: 'en', name: 'English', dir: 'ltr' },
  { id: 'hi', name: 'हिन्दी', dir: 'ltr' },
  { id: 'te', name: 'తెలుగు', dir: 'ltr' },
  { id: 'ur', name: 'اردو', dir: 'rtl' },
];
const TOPIC_UI = { signs: 'topicSigns', rules: 'topicRules', signals: 'topicSignals', safety: 'topicSafety', licence: 'topicLicence' };
const STORE = 'sawari-llr';
const LANG_KEY = 'sawari-llr-lang';

const root = document.querySelector('[data-llr]');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : `{${k}}`));
const shuffle = (a) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// ---------- saved results ----------
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(STORE) || '{}');
    return { tests: Array.isArray(d.tests) ? d.tests : [], mistakes: Array.isArray(d.mistakes) ? d.mistakes : [] };
  } catch {
    return { tests: [], mistakes: [] };
  }
}
function save(d) {
  try {
    localStorage.setItem(STORE, JSON.stringify({ tests: d.tests.slice(0, 50), mistakes: d.mistakes }));
  } catch {
    /* no storage */
  }
}
let saved = load();

// ---------- language ----------
const texts = { en: { ui: UI, q: {} } };
let lang = (() => {
  const want = new URLSearchParams(location.search).get('lang') || localStorage.getItem(LANG_KEY) || 'en';
  return LANGS.some((l) => l.id === want) ? want : 'en';
})();
async function loadLang(id) {
  if (texts[id]) return texts[id];
  const res = await fetch(`/data/llr/${id}.json`);
  if (!res.ok) throw new Error('missing');
  return (texts[id] = await res.json());
}
const t = (key, v = {}) => fill(texts[lang]?.ui?.[key] || UI[key], v);
/** A question in the current language (falls back to English). */
function text(q) {
  const tr = texts[lang]?.q?.[q.id];
  return tr && tr.o?.length === 3 ? { q: tr.q, o: tr.o, e: tr.e } : { q: q.q, o: q.o, e: q.e };
}
const langInfo = () => LANGS.find((l) => l.id === lang);

// ---------- who can do what ----------
let features = cachedFeatures();
const plus = () => !premiumEnabled || owns(features, 'llr');
const usedToday = () => saved.tests.some((r) => r.day === today() && r.mode === 'test');
const canTest = () => plus() || !usedToday();

// ---------- a session: a test or a practice round ----------
let run = null; // { mode: 'test' | 'practice', items: [{ q, order, pick }], i, left, timer, topic }

function pickTest() {
  const signs = shuffle(QUESTIONS.filter((q) => q.t === 'signs')).slice(0, SIGN_SHARE);
  const rest = shuffle(QUESTIONS.filter((q) => q.t !== 'signs')).slice(0, N - SIGN_SHARE);
  return shuffle([...signs, ...rest]);
}
const item = (q) => ({ q, order: shuffle([0, 1, 2]), pick: null });

function start(mode, opts = {}) {
  let qs;
  if (mode === 'test') qs = pickTest();
  else if (opts.mistakes) qs = shuffle(QUESTIONS.filter((q) => saved.mistakes.includes(q.id))).slice(0, N);
  else qs = shuffle(QUESTIONS.filter((q) => !opts.topic || q.t === opts.topic)).slice(0, N);
  if (!qs.length) return;
  run = { mode, items: qs.map(item), i: 0, left: MINUTES * 60, timer: null, topic: opts.topic || (opts.mistakes ? 'mistakes' : 'all') };
  track('llr_start', { mode, lang, topic: run.topic });
  if (mode === 'test') {
    run.timer = setInterval(() => {
      run.left -= 1;
      const el = root.querySelector('[data-clock]');
      if (el) {
        el.textContent = clock(Math.max(0, run.left));
        el.classList.toggle('low', run.left <= 60);
      }
      if (run.left <= 0) finish(true);
    }, 1000);
  }
  paintQuestion();
  root.scrollIntoView({ block: 'start' });
}

function stop() {
  if (run?.timer) clearInterval(run.timer);
}

function finish(timeUp = false) {
  stop();
  const r = run;
  const right = r.items.filter((x) => x.pick === 0).length;
  // what to practise next: wrong ones added, right ones taken off
  const wrongIds = r.items.filter((x) => x.pick !== null && x.pick !== 0).map((x) => x.q.id);
  const rightIds = new Set(r.items.filter((x) => x.pick === 0).map((x) => x.q.id));
  saved.mistakes = [...new Set([...wrongIds, ...saved.mistakes.filter((id) => !rightIds.has(id))])].slice(0, 200);
  if (r.mode === 'test') {
    const passed = right >= PASS;
    saved.tests.unshift({ at: new Date().toISOString(), day: today(), mode: 'test', right, n: r.items.length, passed, lang });
    track('llr_finish', { mode: 'test', lang, score: right, passed, time_up: timeUp });
  } else {
    track('llr_finish', { mode: 'practice', lang, score: right, topic: r.topic });
  }
  save(saved);
  paintResult(right, timeUp);
}

// ---------- screens ----------
function langPicker() {
  return `<label class="llr-lang">${esc(t('langLabel'))} <select data-lang>${LANGS.map((l) => `<option value="${l.id}" ${l.id === lang ? 'selected' : ''}>${l.name}</option>`).join('')}</select></label>`;
}

function paintHome(note = '') {
  run = null;
  const tests = saved.tests.filter((x) => x.mode === 'test');
  const passed = tests.filter((x) => x.passed).length;
  const locked = !canTest();
  root.innerHTML = `
    ${note ? `<p class="llr-note" role="status">${esc(note)}</p>` : ''}
    <div class="llr-card llr-start">
      <div class="llr-start-top">
        <h2>Mock test</h2>
        ${langPicker()}
      </div>
      <p class="llr-format" dir="${langInfo().dir}" lang="${lang}">${esc(t('format', { n: N, min: MINUTES, pass: PASS }))}</p>
      <p class="muted">Like the real test at the RTA: questions picked at random from road signs, rules of the road, signals, safe driving and documents. You can't go back to a question.</p>
      ${
        locked
          ? `<div class="llr-limit"><p><b>You've taken today's free test.</b> Come back tomorrow for another, or get Sawari Plus for as many tests as you like, practice by topic and a round of the questions you got wrong.</p>
             <div class="btn-row"><a class="btn primary" href="/play.html#premium" data-get-plus>Get Sawari Plus</a></div></div>`
          : `<div class="btn-row"><button class="btn primary" type="button" data-start>${esc(t('start'))}</button>${!plus() ? '<span class="muted small">One free test a day.</span>' : ''}</div>`
      }
    </div>

    <div class="llr-card">
      <h2>Practise by topic ${plus() ? '' : '<span class="plus-tag">Sawari Plus</span>'}</h2>
      <p class="muted">See the right answer and why straight after each question. No timer.</p>
      <div class="llr-topics" ${plus() ? '' : 'data-locked'}>
        ${TOPICS.map((tp) => `<button type="button" class="llr-topic" data-topic="${tp.id}"><span>${esc(tp.name)}</span><span class="muted small">${QUESTIONS.filter((q) => q.t === tp.id).length} questions</span></button>`).join('')}
        <button type="button" class="llr-topic" data-mistakes><span>Questions I got wrong</span><span class="muted small">${saved.mistakes.length || 'None yet'}</span></button>
      </div>
      ${plus() ? '' : `<p class="llr-lock-note" hidden data-lock-note>Practice by topic comes with Sawari Plus, along with unlimited mock tests and every premium pack. <a href="/play.html#premium" data-get-plus>See Sawari Plus</a></p>`}
    </div>

    ${
      tests.length
        ? `<div class="llr-card">
      <h2>Your tests</h2>
      <p class="muted">${tests.length} taken, ${passed} passed. Saved in this browser.</p>
      <ul class="llr-history">${tests
        .slice(0, 10)
        .map((x) => `<li><span class="${x.passed ? 'good' : 'bad'}">${x.passed ? '✓ Passed' : '✗ Not passed'}</span> <b>${x.right}/${x.n}</b> <span class="muted">${new Date(x.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${esc(LANGS.find((l) => l.id === x.lang)?.name || '')}</span></li>`)
        .join('')}</ul>
    </div>`
        : ''
    }`;
}

function optionsHTML(x, reveal) {
  const tx = text(x.q);
  return x.order
    .map((k, n) => {
      const cls = reveal ? (k === 0 ? 'right' : k === x.pick ? 'wrong' : '') : '';
      return `<button type="button" class="llr-opt ${cls} ${x.pick === k ? 'picked' : ''}" role="radio" aria-checked="${x.pick === k}" data-opt="${k}" ${reveal ? 'disabled' : ''}><span class="llr-key">${'ABC'[n]}</span><span>${esc(tx.o[k])}</span></button>`;
    })
    .join('');
}

function paintQuestion() {
  const x = run.items[run.i];
  const tx = text(x.q);
  const last = run.i === run.items.length - 1;
  const L = langInfo();
  root.innerHTML = `<div class="llr-card llr-q" dir="${L.dir}" lang="${lang}">
    <div class="llr-bar">
      <span>${esc(t('question', { i: run.i + 1, n: run.items.length }))}</span>
      ${run.mode === 'test' ? `<span class="llr-clock" aria-label="${esc(t('timeLeft'))}" data-clock>${clock(run.left)}</span>` : `<span class="muted">${esc(run.topic === 'all' ? t('practiceAll') : run.topic === 'mistakes' ? t('mistakes') : t(TOPIC_UI[run.topic]))}</span>`}
      <button type="button" class="llr-quit" data-quit>${esc(t('quit'))}</button>
    </div>
    <div class="llr-progress" aria-hidden="true"><span style="width:${(run.i / run.items.length) * 100}%"></span></div>
    ${x.q.s ? `<div class="llr-sign">${signSVG(x.q.s)}</div>` : ''}
    <h2 class="llr-question">${esc(tx.q)}</h2>
    <div class="llr-opts" role="radiogroup" aria-label="${esc(tx.q)}">${optionsHTML(x, false)}</div>
    <div class="llr-explain" data-explain aria-live="polite"></div>
    <div class="btn-row llr-next">
      ${run.mode === 'test' ? `<button type="button" class="btn primary" data-next>${esc(last ? t('finish') : t('next'))}</button>` : `<button type="button" class="btn primary" data-next hidden>${esc(last ? t('finish') : t('next'))}</button>`}
    </div>
  </div>`;
  root.querySelector('.llr-opt')?.focus({ preventScroll: true });
}

function choose(k) {
  const x = run.items[run.i];
  if (run.mode === 'practice' && x.pick !== null) return;
  x.pick = k;
  const box = root.querySelector('.llr-opts');
  if (run.mode === 'test') {
    box.querySelectorAll('.llr-opt').forEach((b) => {
      const on = Number(b.dataset.opt) === k;
      b.classList.toggle('picked', on);
      b.setAttribute('aria-checked', on);
    });
    return;
  }
  // practice: show the answer at once
  box.innerHTML = optionsHTML(x, true);
  const ok = k === 0;
  root.querySelector('[data-explain]').innerHTML = `<p><b class="${ok ? 'good' : 'bad'}">${esc(ok ? t('correct') : t('wrong'))}.</b> ${esc(text(x.q).e)}</p>`;
  const next = root.querySelector('[data-next]');
  next.hidden = false;
  next.focus({ preventScroll: true });
}

function paintResult(right, timeUp) {
  const r = run;
  const L = langInfo();
  const test = r.mode === 'test';
  const passed = right >= PASS;
  root.innerHTML = `<div class="llr-card llr-result" dir="${L.dir}" lang="${lang}">
    ${
      test
        ? `<div class="llr-verdict ${passed ? 'pass' : 'fail'}"><span class="llr-big">${esc(passed ? t('passed') : t('failed'))}</span>
           <span>${esc(t('score', { right, n: r.items.length }))}. ${esc(t('needed', { pass: PASS }))}${timeUp ? ` ${esc(t('timeUp'))}` : ''}</span></div>`
        : `<div class="llr-verdict"><span>${esc(t('practiceDone', { right, n: r.items.length }))}</span></div>`
    }
    <div class="btn-row">
      ${test ? (canTest() ? `<button type="button" class="btn primary" data-start>${esc(t('again'))}</button>` : '') : ''}
      <button type="button" class="btn ghost" data-home>${esc(t('back'))}</button>
    </div>
    <h2>${esc(t('review'))}</h2>
    <ol class="llr-review">${r.items
      .map((x) => {
        const tx = text(x.q);
        const ok = x.pick === 0;
        return `<li class="${ok ? 'ok' : 'no'}">
          ${x.q.s ? `<div class="llr-sign small">${signSVG(x.q.s)}</div>` : ''}
          <div><p class="llr-rq">${esc(tx.q)}</p>
          ${ok ? `<p class="good">✓ ${esc(tx.o[0])}</p>` : `<p class="bad">✗ ${esc(t('yourAnswer'))}: ${x.pick === null ? esc(t('notAnswered')) : esc(tx.o[x.pick])}</p><p class="good">✓ ${esc(t('rightAnswer'))}: ${esc(tx.o[0])}</p>`}
          <p class="muted">${esc(tx.e)}</p></div>
        </li>`;
      })
      .join('')}</ol>
  </div>`;
  root.scrollIntoView({ block: 'start' });
}

// ---------- events ----------
root.addEventListener('click', (e) => {
  const el = e.target.closest('button, a');
  if (!el) return;
  if (el.matches('[data-start]')) {
    if (!canTest()) return paintHome();
    start('test');
  } else if (el.matches('[data-topic], [data-mistakes]')) {
    if (!plus()) {
      const n = root.querySelector('[data-lock-note]');
      if (n) n.hidden = false;
      sendEvent('locked_click', { feature: 'llr' });
      return;
    }
    if (el.matches('[data-mistakes]') && !saved.mistakes.length) return paintHome(t('noMistakes'));
    start('practice', el.matches('[data-mistakes]') ? { mistakes: true } : { topic: el.dataset.topic });
  } else if (el.matches('[data-opt]')) {
    choose(Number(el.dataset.opt));
  } else if (el.matches('[data-next]')) {
    if (run.i < run.items.length - 1) {
      run.i += 1;
      paintQuestion();
    } else finish();
  } else if (el.matches('[data-quit]')) {
    if (run.mode === 'practice' || confirm(t('quitConfirm'))) {
      stop();
      paintHome();
    }
  } else if (el.matches('[data-home]')) {
    paintHome();
  } else if (el.matches('[data-get-plus]')) {
    sendEvent('locked_click', { feature: 'llr' });
  }
});

root.addEventListener('change', async (e) => {
  if (!e.target.matches('[data-lang]')) return;
  const want = e.target.value;
  try {
    await loadLang(want);
    lang = want;
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    e.target.value = lang;
  }
  paintHome();
});

// keyboard: A/B/C or 1/2/3 pick an answer, Enter goes on
document.addEventListener('keydown', (e) => {
  if (!run || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('select, input, textarea')) return;
  const k = { a: 0, b: 1, c: 2, 1: 0, 2: 1, 3: 2 }[e.key.toLowerCase()];
  if (k !== undefined) {
    const btn = root.querySelectorAll('.llr-opt')[k];
    if (btn && !btn.disabled) btn.click();
  }
});

window.addEventListener('beforeunload', (e) => {
  if (run?.mode === 'test' && run.timer) e.preventDefault();
});

// ---------- start ----------
(async () => {
  if (lang !== 'en') await loadLang(lang).catch(() => (lang = 'en'));
  paintHome();
  if (premiumEnabled && accountHint()) {
    features = await refreshFeatures().catch(() => features);
    if (!run) paintHome();
  }
})();
