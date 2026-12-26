// The account page (/account.html): sign in, and for a signed-in player every drive they have
// finished or left part-way, their best score on each route, their totals and their packs.
import { accountsEnabled, currentUser, signIn, signOut, myPlays, refreshFeatures, cachedOwned, cachedFeatures, getProfile, owns, syncLessons } from './premium.js';
import { LESSONS, lessonProgress, setLessonProgress } from './lessons.js';
import { lessonBadges, medalSvg } from './lessonBadges.js';
import { loaderHtml } from './loader.js';
import { progressHTML, wireProgress } from './progress.js';
import { avatarHTML } from './avatars.js';
import { openProfileForm, countryName } from './profileForm.js';
import { openBadgeShare } from './badgeShare.js';

const box = document.querySelector('[data-account-page]');
const ROUTES = JSON.parse(document.getElementById('routes-data')?.textContent || '[]');
const routeName = (id) => ROUTES.find((r) => r.id === id)?.name || id;
const VEHICLES = { car: 'Car', suv: 'SUV', pickup: 'Pickup', bike: 'Motorbike' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const time = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// guided lessons: how many passed, and the lesson badges as medals
function lessonsBlock() {
  const prog = lessonProgress();
  const passed = LESSONS.filter((l) => prog[l.id]?.passed).length;
  const all = lessonBadges(prog);
  return `<h2 class="acct-h">Lesson badges <span class="muted acct-count">${all.filter((b) => b.earned).length} of ${all.length} · ${passed} of ${LESSONS.length} lessons passed</span></h2>
    <div class="acct-badges">${all.map((b) => `<div class="acct-badge lbadge ${b.earned ? 'got' : ''}" title="${esc(b.desc)}">
      ${medalSvg(b, 46)}
      <div><b>${esc(b.name)}</b><span>${esc(b.desc)}</span>
      ${b.earned ? `<small>Earned</small><button type="button" class="bd-share" data-share-lbadge="${esc(b.id)}">Share</button>` : `<div class="bd-bar" role="img" aria-label="${b.progress} of ${b.goal}"><i style="width:${Math.round((100 * b.progress) / b.goal)}%"></i></div><small>${b.progress} / ${b.goal}</small>`}</div>
    </div>`).join('')}</div>
    ${passed < LESSONS.length ? '<p class="muted"><a href="/play.html#lessons">Take the next lesson</a></p>' : ''}`;
}

function signedOutView() {
  box.innerHTML = `<div class="acct-card signin-card">
      <h2>Sign in to drive every route</h2>
      <p>Signing in is free with your Google account. It opens every route in both cities and every vehicle, and keeps all your drives and your best score on each route, on any device.</p>
      <p class="muted">Tank Bund Road in Hyderabad, Vidhana Soudha in Bengaluru and Marine Drive in Mumbai are open in the car without signing in.</p>
      <div class="btn-row"><button class="btn primary" type="button" data-signin>Sign in with Google</button><a class="btn ghost" href="/play.html?route=tank-bund">Drive Tank Bund Road</a><a class="btn ghost" href="/play.html?route=vidhana-soudha">Drive Vidhana Soudha</a></div>
    </div>`;
  box.querySelector('[data-signin]').onclick = (e) => {
    e.currentTarget.disabled = true;
    signIn('/account.html');
  };
}

const DRIVER = { learner: 'Learning to drive', licensed: 'Licensed driver', instructor: 'Driving instructor' };
const age = (d) => Math.floor((Date.now() - new Date(d + 'T00:00:00').getTime()) / (365.25 * 86400000));

function view(user, data, owned, prof, features) {
  const best = Object.fromEntries((data.best || []).map((b) => [b.route, b]));
  const T = data.totals || { drives: 0, finished: 0, km: 0, minutes: 0 };
  const p = prof.profile;
  const face = avatarHTML(p?.avatar || 'google', { photo: user.avatar, name: p?.display_name || user.name || user.email });
  const facts = p ? [
    p.country && `<span>📍 ${esc([p.city, countryName(p.country)].filter(Boolean).join(', '))}</span>`,
    p.driver && `<span>🚗 ${esc(DRIVER[p.driver])}</span>`,
    p.birth_date && `<span>🎂 ${age(p.birth_date)} years old <small class="muted">(private)</small></span>`,
    `<span>Joined ${day(p.created_at)}</span>`,
  ].filter(Boolean).join('') : '';
  box.innerHTML = `
    <div class="acct-card acct-head" id="profile">
      <div class="acct-face">${face}</div>
      <div class="acct-id"><h2>${esc(p?.display_name || user.name || 'Your account')}</h2>
        ${p ? `<p class="acct-username">@${esc(p.username)}</p>` : '<p class="acct-username muted">No username yet</p>'}
        <p class="muted">${esc(user.email)}</p>
        ${facts ? `<div class="acct-facts">${facts}</div>` : ''}</div>
      <div class="btn-row"><button class="btn primary" type="button" data-edit>${p ? 'Edit profile' : 'Choose your username'}</button><a class="btn ghost" href="/leaderboard.html">Leaderboard</a><button class="btn ghost" type="button" data-signout>Sign out</button></div>
    </div>
    <div class="acct-stats">
      <div><b>${T.drives}</b><span>drives</span></div>
      <div><b>${T.finished}</b><span>finished</span></div>
      <div><b>${T.km}</b><span>km driven</span></div>
      <div><b>${T.minutes}</b><span>minutes at the wheel</span></div>
      <div class="acct-streak"><b>🔥 ${data.streak?.current || 0}</b><span>day streak${data.streak?.best ? ` · best ${data.streak.best}` : ''}</span></div>
    </div>
    <h2 class="acct-h">Badges <span class="muted acct-count">${(data.badges || []).filter((b) => b.earned).length} of ${(data.badges || []).length}</span></h2>
    <div class="acct-badges">${(data.badges || []).map((b) => `<div class="acct-badge ${b.earned ? 'got' : ''}" title="${esc(b.desc)}">
      <div class="bd-icon" aria-hidden="true">${b.icon}</div>
      <div><b>${esc(b.name)}</b><span>${esc(b.desc)}</span>
      ${b.earned ? `<small>Earned ${day(b.at)}</small><button type="button" class="bd-share" data-share-badge="${esc(b.id)}">Share</button>` : `<div class="bd-bar" role="img" aria-label="${b.progress} of ${b.goal}"><i style="width:${Math.round((100 * b.progress) / b.goal)}%"></i></div><small>${b.progress} / ${b.goal}</small>`}</div>
    </div>`).join('')}</div>
    ${lessonsBlock()}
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
    ${progressHTML(data.plays || [], ROUTES, owns(features, 'progress'))}
    <h2 class="acct-h">All your drives</h2>
    ${(data.plays || []).length ? `<div class="acct-table"><table>
      <thead><tr><th>When</th><th>Route</th><th>Vehicle</th><th>Result</th><th>Time</th><th>Faults</th><th>Distance</th></tr></thead>
      <tbody>${data.plays.map((p) => `<tr>
        <td>${when(p.played_at)}</td><td>${esc(routeName(p.route))}${p.mode === 'test' ? ' <span class="tag-test">Test</span>' : ''}</td><td>${esc(VEHICLES[p.vehicle] || p.vehicle)}</td>
        <td>${p.finished ? `<b>${p.score}</b> / 100${best[p.route] && best[p.route].at === p.played_at ? ' <span class="tag-best">Best</span>' : ''}` : `<span class="muted">Left at ${p.progress}%</span>`}</td>
        <td>${time(p.seconds)}</td><td>${p.faults}</td><td>${(p.distance_m / 1000).toFixed(1)} km</td></tr>`).join('')}</tbody>
    </table></div>${T.drives > data.plays.length ? `<p class="muted">Showing your latest ${data.plays.length} of ${T.drives} drives.</p>` : ''}`
    : '<div class="acct-card"><p>No drives yet. Finish a route and it shows up here with your score.</p><a class="btn primary" href="/play.html">Start driving</a></div>'}
    ${owned.length ? `<h2 class="acct-h">Your packs</h2><div class="acct-card"><ul class="acct-packs">${owned.map((o) => `<li><b>${esc(o.sku)}</b> <span class="muted">${o.expires ? `until ${day(o.expires)}` : 'yours for good'}</span></li>`).join('')}</ul><p class="muted">Choose horns, engine sounds, your number plate and graphics on the game's start page.</p></div>` : ''}`;
  box.querySelector('[data-signout]').onclick = async () => {
    await signOut();
    location.reload();
  };
  wireProgress(box, data.plays || [], ROUTES);
  box.querySelectorAll('[data-share-badge]').forEach((btn) => {
    btn.onclick = () => openBadgeShare((data.badges || []).find((b) => b.id === btn.dataset.shareBadge), { username: p?.username });
  });
  box.querySelectorAll('[data-share-lbadge]').forEach((btn) => {
    btn.onclick = () => openBadgeShare(lessonBadges(lessonProgress()).find((b) => b.id === btn.dataset.shareLbadge), { username: p?.username });
  });
  box.querySelector('[data-edit]').onclick = async () => {
    const saved = await openProfileForm(prof, { welcome: !p });
    if (saved) start();
  };
}

async function start() {
  if (!accountsEnabled) {
    box.innerHTML = '<div class="acct-card"><p>Accounts are not available right now. Every route is open: <a href="/play.html">start driving</a>.</p></div>';
    return;
  }
  const user = await currentUser().catch(() => null);
  if (!user) return signedOutView();
  box.innerHTML = `<div class="acct-loading">${loaderHtml('Loading your drives…')}</div>`;
  try {
    const [data, prof, features, lessons] = await Promise.all([myPlays(), getProfile(), refreshFeatures().catch(() => cachedFeatures()), syncLessons(lessonProgress())]);
    setLessonProgress(lessons);
    view(user, data, cachedOwned(), prof, features || []);
    // first time: choose a username; from the menu's "Your profile": open the editor
    if (!prof.profile && !start.asked) {
      start.asked = true;
      if (await openProfileForm(prof, { welcome: true })) start();
    } else if (location.hash === '#profile' && !start.opened) {
      start.opened = true;
      if (await openProfileForm(prof)) start();
    }
  } catch (e) {
    box.innerHTML = `<div class="acct-card"><p>Your drives could not be loaded: ${esc(e.message)}</p><button class="btn ghost" type="button" onclick="location.reload()">Try again</button></div>`;
  }
}
start();
