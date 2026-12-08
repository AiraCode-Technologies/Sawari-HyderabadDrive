// The account page (/account.html): sign in, and for a signed-in player every drive they have
// finished or left part-way, their best score on each route, their totals and their packs.
import { accountsEnabled, currentUser, signIn, signOut, myPlays, refreshFeatures, cachedOwned } from './premium.js';

const box = document.querySelector('[data-account-page]');
const ROUTES = JSON.parse(document.getElementById('routes-data')?.textContent || '[]');
const routeName = (id) => ROUTES.find((r) => r.id === id)?.name || id;
const VEHICLES = { car: 'Car', suv: 'SUV', pickup: 'Pickup', bike: 'Motorbike' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function signedOutView() {
  box.innerHTML = `<div class="acct-card signin-card">
      <h2>Sign in to drive every route</h2>
      <p>Signing in is free with your Google account. It opens all five routes and every vehicle, and keeps all your drives and your best score on each route, on any device.</p>
      <p class="muted">Tank Bund Road in the car is open without signing in.</p>
      <div class="btn-row"><button class="btn primary" type="button" data-signin>Sign in with Google</button><a class="btn ghost" href="/play.html?route=tank-bund">Drive Tank Bund Road</a></div>
    </div>`;
  box.querySelector('[data-signin]').onclick = (e) => {
    e.currentTarget.disabled = true;
    signIn('/account.html');
  };
}

function view(user, data, owned) {
  const best = Object.fromEntries((data.best || []).map((b) => [b.route, b]));
  const T = data.totals || { drives: 0, finished: 0, km: 0, minutes: 0 };
  const face = user.avatar ? `<img src="${esc(user.avatar)}" alt="" referrerpolicy="no-referrer" />` : `<span>${esc((user.name || user.email)[0].toUpperCase())}</span>`;
  box.innerHTML = `
    <div class="acct-card acct-head">
      <div class="acct-face">${face}</div>
      <div class="acct-id"><h2>${esc(user.name || 'Your account')}</h2><p class="muted">${esc(user.email)}</p></div>
      <div class="btn-row"><a class="btn primary" href="/play.html">Drive now</a><button class="btn ghost" type="button" data-signout>Sign out</button></div>
    </div>
    <div class="acct-stats">
      <div><b>${T.drives}</b><span>drives</span></div>
      <div><b>${T.finished}</b><span>finished</span></div>
      <div><b>${T.km}</b><span>km driven</span></div>
      <div><b>${T.minutes}</b><span>minutes at the wheel</span></div>
    </div>
    <h2 class="acct-h">Best score on each route</h2>
    <div class="acct-routes">${ROUTES.map((r) => {
      const b = best[r.id];
      return `<div class="acct-card route-best ${b ? '' : 'empty'}">
        <div class="rb-top"><h3>${esc(r.name)}</h3><span class="chip">${esc(r.difficulty)}</span></div>
        ${b ? `<div class="rb-score"><b>${b.score}</b><span>/ 100</span></div>
          <p class="muted">${time(b.seconds)} · ${b.faults} fault${b.faults === 1 ? '' : 's'} · ${esc(VEHICLES[b.vehicle] || b.vehicle)} · ${day(b.at)}</p>
          <p class="muted">${b.drives} drive${b.drives === 1 ? '' : 's'} here</p>`
        : `<p class="muted">${data.drivesPerRoute?.[r.id] ? 'Not finished yet.' : 'Not driven yet.'}</p>`}
        <a class="text-link" href="/play.html?route=${esc(r.id)}">${b ? 'Beat it' : 'Drive it'} →</a>
      </div>`;
    }).join('')}</div>
    <h2 class="acct-h">All your drives</h2>
    ${(data.plays || []).length ? `<div class="acct-table"><table>
      <thead><tr><th>When</th><th>Route</th><th>Vehicle</th><th>Result</th><th>Time</th><th>Faults</th><th>Distance</th></tr></thead>
      <tbody>${data.plays.map((p) => `<tr>
        <td>${when(p.played_at)}</td><td>${esc(routeName(p.route))}</td><td>${esc(VEHICLES[p.vehicle] || p.vehicle)}</td>
        <td>${p.finished ? `<b>${p.score}</b> / 100${best[p.route] && best[p.route].at === p.played_at ? ' <span class="tag-best">Best</span>' : ''}` : `<span class="muted">Left at ${p.progress}%</span>`}</td>
        <td>${time(p.seconds)}</td><td>${p.faults}</td><td>${(p.distance_m / 1000).toFixed(1)} km</td></tr>`).join('')}</tbody>
    </table></div>${T.drives > data.plays.length ? `<p class="muted">Showing your latest ${data.plays.length} of ${T.drives} drives.</p>` : ''}`
    : '<div class="acct-card"><p>No drives yet. Finish a route and it shows up here with your score.</p><a class="btn primary" href="/play.html">Start driving</a></div>'}
    ${owned.length ? `<h2 class="acct-h">Your packs</h2><div class="acct-card"><ul class="acct-packs">${owned.map((o) => `<li><b>${esc(o.sku)}</b> <span class="muted">${o.expires ? `until ${day(o.expires)}` : 'yours for good'}</span></li>`).join('')}</ul><p class="muted">Choose horns, engine sounds, your number plate and graphics on the game's start page.</p></div>` : ''}`;
  box.querySelector('[data-signout]').onclick = async () => {
    await signOut();
    location.reload();
  };
}

async function start() {
  if (!accountsEnabled) {
    box.innerHTML = '<div class="acct-card"><p>Accounts are not available right now. Every route is open: <a href="/play.html">start driving</a>.</p></div>';
    return;
  }
  const user = await currentUser().catch(() => null);
  if (!user) return signedOutView();
  box.innerHTML = '<p class="muted">Loading your drives…</p>';
  try {
    const [data] = await Promise.all([myPlays(), refreshFeatures().catch(() => null)]);
    view(user, data, cachedOwned());
  } catch (e) {
    box.innerHTML = `<div class="acct-card"><p>Your drives could not be loaded: ${esc(e.message)}</p><button class="btn ghost" type="button" onclick="location.reload()">Try again</button></div>`;
  }
}
start();
