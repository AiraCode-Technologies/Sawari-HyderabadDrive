// "Your progress" on the account page (Sawari Plus): scores over time, the faults that keep
// coming back, and driving-test results. Built from the drives /api/plays returns (newest
// first). Without Plus it shows what the section holds and where to get it.
import { FAULTS, SERIOUS, MAX_MINOR } from './faults.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const one = (n) => (Math.round(n * 10) / 10).toFixed(1);
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

const MAX_POINTS = 30; // drives on the score chart
const WINDOW = 10; // drives compared for weak spots: the latest 10 against the 10 before

export function progressHTML(plays, routes, unlocked) {
  if (!unlocked) {
    return `<h2 class="acct-h">Your progress <span class="plus-tag">Sawari Plus</span></h2>
      <div class="acct-card prog-locked">
        <p><b>See yourself getting better.</b> Sawari Plus charts your score on every drive, shows which faults keep coming back and whether they are fading, and keeps your driving-test results.</p>
        <ul class="si-list"><li>Your scores over your last ${MAX_POINTS} drives, on every route or one</li><li>Your weak spots, compared with ten drives ago, with a guide for each</li><li>Driving tests taken and passed</li></ul>
        <div class="btn-row"><a class="btn primary" href="/play.html#premium">Get Sawari Plus</a></div>
      </div>`;
  }
  const used = routes.filter((r) => plays.some((p) => p.route === r.id && p.finished));
  return `<h2 class="acct-h">Your progress</h2>
    <div class="acct-card prog" data-progress>
      <div class="prog-filter"><label for="prog-route">Route</label><select id="prog-route" data-prog-route><option value="">All routes</option>${used.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</select></div>
      <div data-prog-body></div>
    </div>`;
}

export function wireProgress(root, plays, routes) {
  const box = root.querySelector('[data-progress]');
  if (!box) return;
  const routeName = (id) => routes.find((r) => r.id === id)?.name || id;
  const paint = () => {
    const only = box.querySelector('[data-prog-route]').value;
    const mine = plays.filter((p) => !only || p.route === only);
    // drawn at the card's real width, so the text stays readable on a phone
    const width = Math.round(Math.min(640, Math.max(280, box.clientWidth - 4)));
    box.querySelector('[data-prog-body]').innerHTML = scores(mine, routeName, width) + weakSpots(mine) + tests(mine, routeName);
    wireChart(box);
  };
  box.querySelector('[data-prog-route]').addEventListener('change', paint);
  paint();
  // redrawn when the window changes width (a phone turned sideways)
  let last = box.clientWidth, timer = 0;
  const onResize = () => {
    if (!box.isConnected) return removeEventListener('resize', onResize);
    clearTimeout(timer);
    timer = setTimeout(() => { if (Math.abs(box.clientWidth - last) > 30) { last = box.clientWidth; paint(); } }, 200);
  };
  addEventListener('resize', onResize);
}

// ---------------------------------------------------------------- scores over time
function scores(plays, routeName, W = 640) {
  const done = plays.filter((p) => p.finished && p.score !== null).slice(0, MAX_POINTS).reverse(); // oldest first
  if (done.length < 2) return `<h3 class="prog-h">Your scores</h3><p class="muted">Finish ${done.length ? 'one more drive' : 'two drives'} to see your scores over time.</p>`;
  const H = W < 480 ? 180 : 220, L = 34, R = 34, T = 12, B = 26;
  const x = (i) => L + (done.length === 1 ? 0 : (i * (W - L - R)) / (done.length - 1));
  const y = (s) => T + ((100 - s) * (H - T - B)) / 100;
  const line = done.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.score).toFixed(1)}`).join(' ');
  const grid = [0, 50, 100].map((v) => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  // a driving test is a diamond, a practice drive a dot
  const mark = (p, i) => {
    const cx = x(i), cy = y(p.score);
    return p.mode === 'test'
      ? `<rect class="pt" x="${cx - 5}" y="${cy - 5}" width="10" height="10" transform="rotate(45 ${cx} ${cy})"/>`
      : `<circle class="pt" cx="${cx}" cy="${cy}" r="4.5"/>`;
  };
  const tip = (p) => `${day(p.played_at)} · ${routeName(p.route)}\nScore ${p.score}${p.mode === 'test' ? ` · driving test ${p.passed ? 'passed' : 'not passed'}` : ''} · ${p.faults} fault${p.faults === 1 ? '' : 's'}`;
  const last = done[done.length - 1];
  const hits = done.map((p, i) => {
    const w = (W - L - R) / Math.max(1, done.length - 1);
    return `<rect class="hit" x="${(x(i) - w / 2).toFixed(1)}" y="${T}" width="${w.toFixed(1)}" height="${H - T - B}" tabindex="0" data-i="${i}" data-x="${x(i).toFixed(1)}" data-tip="${esc(tip(p))}" aria-label="${esc(tip(p).replace('\n', ', '))}"/>`;
  }).join('');
  // the latest five against the five before
  let trend = '';
  if (done.length >= 6) {
    const a = avg(done.slice(-5).map((p) => p.score)), b = avg(done.slice(-10, -5).map((p) => p.score));
    const d = Math.round(a - b);
    trend = `<p class="prog-sum">Average of your last 5 drives: <b>${Math.round(a)}</b>${d === 0 ? ', the same as the 5 before.' : `, <span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲ up' : '▼ down'} ${Math.abs(d)}</span> from the 5 before.`}</p>`;
  }
  return `<h3 class="prog-h">Your scores, last ${done.length} finished drives</h3>
    <div class="prog-chart" data-chart>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Score out of 100 for each of your last ${done.length} finished drives, oldest on the left">
        ${grid}
        <line class="cross" data-cross x1="0" x2="0" y1="${T}" y2="${H - B}" hidden/>
        <path class="ln" d="${line}"/>
        ${done.map(mark).join('')}
        <text class="end" x="${x(done.length - 1) + 9}" y="${y(last.score) + 4}">${last.score}</text>
        <text class="tick" x="${L}" y="${H - 6}">${day(done[0].played_at)}</text>
        <text class="tick" x="${W - R}" y="${H - 6}" text-anchor="end">${day(last.played_at)}</text>
        ${hits}
      </svg>
      <div class="prog-tip" data-tipbox hidden></div>
    </div>
    <p class="prog-key"><span class="k-dot"></span> Practice drive <span class="k-dia"></span> Driving test</p>
    ${trend}
    <details class="prog-table"><summary>Show these drives as a table</summary><table><thead><tr><th>Date</th><th>Route</th><th>Drive</th><th>Score</th><th>Faults</th></tr></thead>
      <tbody>${done.slice().reverse().map((p) => `<tr><td>${day(p.played_at)}</td><td>${esc(routeName(p.route))}</td><td>${p.mode === 'test' ? `Test, ${p.passed ? 'passed' : 'not passed'}` : 'Practice'}</td><td>${p.score}</td><td>${p.faults}</td></tr>`).join('')}</tbody></table></details>`;
}

function wireChart(box) {
  const chart = box.querySelector('[data-chart]');
  if (!chart) return;
  const tip = chart.querySelector('[data-tipbox]'), cross = chart.querySelector('[data-cross]'), svg = chart.querySelector('svg');
  const show = (hit) => {
    const vx = +hit.dataset.x;
    cross.setAttribute('x1', vx);
    cross.setAttribute('x2', vx);
    cross.removeAttribute('hidden');
    tip.textContent = hit.dataset.tip;
    tip.hidden = false;
    // place the tooltip beside the point, kept inside the chart
    // beside the point, on whichever side has room
    const px = (vx / svg.viewBox.baseVal.width) * chart.clientWidth;
    const right = px + 14 + tip.offsetWidth <= chart.clientWidth;
    tip.style.left = `${right ? px + 14 : Math.max(0, px - 14 - tip.offsetWidth)}px`;
  };
  const hide = () => { tip.hidden = true; cross.setAttribute('hidden', ''); };
  chart.querySelectorAll('.hit').forEach((h) => {
    h.addEventListener('pointerenter', () => show(h));
    h.addEventListener('focus', () => show(h));
    h.addEventListener('blur', hide);
  });
  chart.addEventListener('pointerleave', hide);
}

// ---------------------------------------------------------------- weak spots
function weakSpots(plays) {
  const counted = plays.filter((p) => p.fault_kinds); // drives saved since 1.18
  if (!counted.length) return `<h3 class="prog-h">Your weak spots</h3><p class="muted">Your next drive starts this: every drive from now on records each kind of fault.</p>`;
  const recent = counted.slice(0, WINDOW), before = counted.slice(WINDOW, WINDOW * 2);
  const per = (list, k) => (list.length ? list.reduce((a, p) => a + (p.fault_kinds[k] || 0), 0) / list.length : 0);
  const rows = Object.keys(FAULTS).map((k) => ({ k, now: per(recent, k), was: per(before, k) })).filter((r) => r.now > 0).sort((a, b) => b.now - a.now).slice(0, 5);
  const head = `<h3 class="prog-h">Your weak spots, last ${recent.length} drive${recent.length === 1 ? '' : 's'}</h3>`;
  if (!rows.length) return `${head}<p class="prog-sum">No faults at all in these drives. ${before.length ? 'Well done.' : 'Keep it up.'}</p>`;
  const top = Math.max(...rows.map((r) => r.now));
  const change = (r) => {
    if (!before.length) return '';
    const d = r.now - r.was;
    if (Math.abs(d) < 0.05) return '<span class="chg">same as before</span>';
    return d < 0 ? `<span class="chg up">▼ ${one(-d)} fewer</span>` : `<span class="chg down">▲ ${one(d)} more</span>`;
  };
  const worst = FAULTS[rows[0].k];
  return `${head}
    <div class="prog-bars" role="list">${rows.map((r) => `<div class="pb-row" role="listitem">
      <span class="pb-name">${esc(FAULTS[r.k].what)}${SERIOUS.has(r.k) ? ' <span class="serious-tag">Serious</span>' : ''}</span>
      <span class="pb-track"><i style="width:${Math.max(3, (100 * r.now) / top).toFixed(1)}%"></i></span>
      <span class="pb-val">${one(r.now)} a drive ${change(r)}</span></div>`).join('')}</div>
    ${before.length ? `<p class="muted prog-note">Changes compare with the ${before.length} drive${before.length === 1 ? '' : 's'} before these.</p>` : ''}
    <div class="prog-tipbox"><b>Work on this first: ${esc(worst.what.toLowerCase())}.</b> ${esc(worst.advice)}${worst.guide ? ` <a href="/blog/${worst.guide}.html">Read the guide</a>` : ''}</div>`;
}

// ---------------------------------------------------------------- driving tests
function tests(plays, routeName) {
  const done = plays.filter((p) => p.mode === 'test' && p.finished);
  const head = '<h3 class="prog-h">Driving tests</h3>';
  if (!done.length) return `${head}<p class="muted">No driving tests yet. On the start page, choose <b>Drive as: Driving test</b>. A pass allows no serious faults and up to ${MAX_MINOR} minor ones.</p>`;
  const passed = done.filter((p) => p.passed).length;
  return `${head}
    <div class="acct-stats prog-tests"><div><b>${done.length}</b><span>taken</span></div><div><b>${passed}</b><span>passed</span></div><div><b>${Math.round((100 * passed) / done.length)}%</b><span>pass rate</span></div></div>
    <ul class="prog-list">${done.slice(0, 5).map((p) => `<li><span class="res ${p.passed ? 'up' : 'down'}">${p.passed ? '✓ Passed' : '✗ Not passed'}</span> ${esc(routeName(p.route))} <span class="muted">· ${day(p.played_at)} · score ${p.score}</span></li>`).join('')}</ul>`;
}
