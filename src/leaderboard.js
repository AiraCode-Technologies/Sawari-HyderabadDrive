// The leaderboard page (/leaderboard.html): each player's best score on a route, by country or
// worldwide, this week or of all time, with the signed-in player's own place highlighted.
import { accountsEnabled, leaderboard, accountHint, getProfile } from './premium.js';
import { loaderHtml } from './loader.js';
import { avatarHTML } from './avatars.js';
import { countryName } from './profileForm.js';

const box = document.querySelector('[data-leaderboard]');
const ROUTES = JSON.parse(document.getElementById('routes-data')?.textContent || '[]');
// the routes, grouped by city in the order the cities first appear: a city switch, then
// that city's routes (a new city in routes.json gets its own button with no change here)
const CITY_NAMES = { hyderabad: 'Hyderabad', bengaluru: 'Bengaluru', mumbai: 'Mumbai' };
const cityOf = (r) => r?.city || 'hyderabad';
const cityName = (c) => CITY_NAMES[c] || c.charAt(0).toUpperCase() + c.slice(1);
const ROUTE_CITIES = [...new Set(ROUTES.map(cityOf))].map((c) => [c, ROUTES.filter((r) => cityOf(r) === c)]);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const VEHICLES = { car: 'Car', suv: 'SUV', pickup: 'Pickup', bike: 'Motorbike' };
const CODES = 'IN US GB AE SA CA AU SG MY QA KW OM BH NZ DE FR NL IE ZA LK NP BD PK'.split(' ');

const q = new URLSearchParams(location.search);
const me = accountHint();
const state = {
  route: ROUTES.some((r) => r.id === q.get('route')) ? q.get('route') : ROUTES[0]?.id || 'tank-bund',
  country: q.has('country') ? q.get('country') : me?.country || 'IN',
  period: q.get('period') === 'all' ? 'all' : 'week',
  city: q.has('city') ? q.get('city') : me?.city && (!q.has('country') || q.get('country') === me?.country) ? me.city : '',
};
let cities = []; // the cities on the current country's board
const routeCity = () => cityOf(ROUTES.find((r) => r.id === state.route));
const lastRoute = {}; // the route last shown in each city, to come back to

function controls() {
  const countries = [...new Set([state.country, me?.country, ...CODES].filter(Boolean))].map((c) => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
  return `<div class="lb-controls">
    ${ROUTE_CITIES.length > 1 ? `<div class="lb-cities" role="tablist" aria-label="City">${ROUTE_CITIES.map(([c, list]) => `<button type="button" role="tab" aria-selected="${c === routeCity()}" class="${c === routeCity() ? 'on' : ''}" data-route-city="${esc(c)}">${esc(cityName(c))}<span class="n">${list.length} routes</span></button>`).join('')}</div>` : ''}
    <div class="lb-routes" role="tablist" aria-label="Route in ${esc(cityName(routeCity()))}">${(ROUTE_CITIES.find(([c]) => c === routeCity())?.[1] || []).map((r) => `<button type="button" role="tab" aria-selected="${r.id === state.route}" class="${r.id === state.route ? 'on' : ''}" data-route="${esc(r.id)}">${esc(r.name)}</button>`).join('')}</div>
    <div class="lb-filters">
      <div class="lb-where"><label>Drivers from <select data-country><option value="" ${state.country ? '' : 'selected'}>Whole world</option>${countries.map(([c, n]) => `<option value="${c}" ${state.country === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      ${state.country ? `<label><select data-city aria-label="Drivers' city"><option value="">All cities</option>${[...new Set([state.city, ...cities.map((c) => c.name)].filter(Boolean))].map((c) => `<option ${state.city === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>` : ''}</div>
      <div class="lb-seg" role="group" aria-label="Period"><button type="button" data-period="week" class="${state.period === 'week' ? 'on' : ''}">This week</button><button type="button" data-period="all" class="${state.period === 'all' ? 'on' : ''}">All time</button></div>
    </div>
  </div>`;
}

function row(r, mine) {
  return `<tr class="${mine ? 'me' : ''} ${r.rank <= 3 ? 'top' : ''}">
    <td class="lb-rank">${r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}</td>
    <td><span class="lb-player"><span class="lb-face">${avatarHTML(r.avatar, { name: r.username })}</span><span>@${esc(r.username)}${mine ? ' <span class="lb-you">You</span>' : ''}${state.country ? '' : ` <span class="muted">${esc(r.country || '')}</span>`}</span></span></td>
    <td class="lb-score">${r.score}</td><td>${time(r.seconds)}</td><td class="lb-hide">${r.faults}</td><td class="lb-hide">${esc(VEHICLES[r.vehicle] || r.vehicle)}</td>
  </tr>`;
}

async function draw() {
  const url = new URL(location.href);
  url.searchParams.set('route', state.route);
  url.searchParams.set('country', state.country);
  url.searchParams.set('period', state.period);
  if (state.city && state.country) url.searchParams.set('city', state.city);
  else url.searchParams.delete('city');
  history.replaceState(null, '', url);
  const route = ROUTES.find((r) => r.id === state.route);
  const where = state.country ? (state.city ? `${state.city}, ` : '') + countryName(state.country) : 'the world';
  box.innerHTML = controls() + `<div class="lb-loading">${loaderHtml('Loading the leaderboard…')}</div>`;
  try {
    const b = await leaderboard({ route: state.route, country: state.country, city: state.country ? state.city : '', period: state.period, limit: 50 });
    cities = b.cities || [];
    const mineInList = b.me && b.rows.some((r) => r.rank === b.me.rank && r.username === b.me.username);
    box.innerHTML = controls() + `
      <div class="lb-head"><h2>${esc(route?.name || '')}: ${state.period === 'week' ? 'this week' : 'all time'} in ${esc(where)}</h2>
        <p class="muted">${b.total ? `${b.total} driver${b.total === 1 ? '' : 's'} · best score first, then fastest` : ''}${state.period === 'week' ? ' · a new week starts every Monday' : ''}</p></div>
      ${b.rows.length ? `<div class="lb-table"><table>
        <thead><tr><th>#</th><th>Driver</th><th>Score</th><th>Time</th><th class="lb-hide">Faults</th><th class="lb-hide">Vehicle</th></tr></thead>
        <tbody>${b.rows.map((r) => row(r, b.me && r.username === b.me.username)).join('')}${b.me && !mineInList ? `<tr class="lb-gap"><td colspan="6">…</td></tr>${row(b.me, true)}` : ''}</tbody>
      </table></div>`
      : `<div class="acct-card lb-empty"><h3>No scores yet ${state.period === 'week' ? 'this week' : ''}</h3><p>Finish ${esc(route?.name || 'this route')} and your score goes straight to the top.</p></div>`}
      <div class="lb-cta">${b.me ? `<p>Your best: <b>${b.me.score}</b> in ${time(b.me.seconds)}, <b>#${b.me.rank}</b> of ${b.me.of}.</p>` : me?.username ? '<p>You have no finished drive on this route here yet.</p>' : me ? '<p><a href="/account.html#profile">Choose a username</a> to appear on the leaderboards.</p>' : '<p><a href="/account.html">Sign in</a> to put your scores on the leaderboards.</p>'}
        <a class="btn primary" href="/play.html?route=${esc(state.route)}">${b.me ? 'Beat your best' : 'Drive this route'}</a></div>`;
  } catch (e) {
    box.innerHTML = controls() + `<div class="acct-card"><p>The leaderboard could not be loaded: ${esc(e.message)}</p></div>`;
  }
}

box.addEventListener('click', (e) => {
  const c = e.target.closest('[data-route-city]');
  if (c && c.dataset.routeCity !== routeCity()) {
    lastRoute[routeCity()] = state.route;
    const list = ROUTE_CITIES.find(([k]) => k === c.dataset.routeCity)?.[1] || [];
    state.route = lastRoute[c.dataset.routeCity] || list[0]?.id || state.route;
    draw();
  }
  const r = e.target.closest('[data-route]');
  if (r) { state.route = r.dataset.route; draw(); }
  const p = e.target.closest('[data-period]');
  if (p) { state.period = p.dataset.period; draw(); }
});
box.addEventListener('change', (e) => {
  if (e.target.matches('[data-country]')) { state.country = e.target.value; state.city = ''; draw(); }
  if (e.target.matches('[data-city]')) { state.city = e.target.value; draw(); }
});
if (accountsEnabled) {
  draw();
  // signed in but this browser doesn't know the profile yet: fetch it (the header shows the avatar)
  if (me && !me.username) getProfile().catch(() => {});
}
else box.innerHTML = '<div class="acct-card"><p>Leaderboards are not available right now.</p></div>';
