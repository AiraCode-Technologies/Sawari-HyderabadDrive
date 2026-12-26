import { Game } from './game.js';
import { readChallenge, fmt } from './share.js';
import { loaderHtml, loadingLine } from './loader.js';
import { track } from './analytics.js';
import { openFeedback } from './feedback.js';
import { watchForUpdates } from './updates.js';
import { premiumEnabled, accountsEnabled, accountHint, currentUser, signIn, signOut, cachedFeatures, cachedOwned, refreshFeatures, shop, buy, checkCoupon, owns, finishReturnedPayment, syncLessons } from './premium.js';
import { sendEvent, siteSettings, showAnnouncement } from './live.js';
import { accountCorner } from './accountMenu.js';
import { welcomeIfNeeded } from './profileForm.js';
import { HORNS, previewHorn, ENGINES } from './audio.js';
import { previewEngine } from './engineSound.js';
import { cleanPlate } from './game.js';
import { ITCH, sendSiteLinksToSite } from './target.js';
import { LESSON_ICONS } from './lessonIcons.js';
import { CITIES, CITY_IDS, cityById, setCity, DEFAULT_CITY } from './cities.js';
import { lessonBadges, medalSvg } from './lessonBadges.js';
import { LESSONS, CHECKS, PASS_SCORE, lessonById, lessonNumber, lessonProgress, setLessonProgress, CHAPTERS, sliceRoute, addLessonBumps, lessonLength } from './lessons.js';

const app = document.getElementById('app');
const COLORS = ['#c8202a', '#f1f1ee', '#1f4f9a', '#a9aeb4', '#202326', '#d9822b'];
const SETTINGS_VERSION = 2;
// the vehicles on the start page: a picture of each in the chosen colour (public/img/vehicles)
const VEHICLE_CARDS = [
  ['car', 'Car', 'Compact sedan, easy in traffic'],
  ['suv', 'SUV', 'Taller and heavier, strong diesel'],
  ['pickup', 'Pickup truck', 'Long double cab: slow for tight turns'],
  ['bike', 'Motorbike', 'Light and quick, leans into bends'],
];
const vehiclePic = (v, color) => `img/vehicles/${v}-${String(color).replace('#', '')}.webp`;
const DEFAULTS = { v: SETTINGS_VERSION, city: DEFAULT_CITY, speechLang: 'en', route: 'tank-bund', color: COLORS[0], traffic: 'dense', guides: 'on', voice: 'on', quality: 'high', camera: 'chase', time: 'noon', wheel: 'left', vehicle: 'car', horn: 'twin', plate: '', engine: 'petrol4', graphics: 'detailed', mode: 'practice' };

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('hyd-drive-settings') || '{}');
    // settings saved before dense traffic existed move to the new default once
    if ((saved.v || 1) < 2) {
      delete saved.traffic;
      saved.v = SETTINGS_VERSION;
    }
    const out = { ...DEFAULTS, ...saved };
    // 2.0: directions in English, Hindi, Telugu or Kannada in any city (before, English or
    // Kannada and only in Bengaluru): a Bengaluru player who had Kannada keeps it
    if (!saved.speechLang) out.speechLang = saved.city === 'bengaluru' && saved.voiceLang !== 'en' ? 'kn' : 'en';
    delete out.voiceLang;
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}
function saveSettings(s) {
  try {
    const { challenge, touch, features, ...keep } = s; // this visit only (features come from the account)
    localStorage.setItem('hyd-drive-settings', JSON.stringify(keep));
  } catch {
    /* storage unavailable: settings last for this visit only */
  }
}

let firstVisit = true;
try {
  firstVisit = !localStorage.getItem('hyd-drive-settings');
} catch {
  /* no storage */
}
let settings = loadSettings();
// ?touch=1 shows the phone controls on any device (handy for checking the layout)
const TOUCH = isPhoneOrTablet() || new URLSearchParams(location.search).get('touch') === '1';
settings.touch = TOUCH;
// a phone's first drive: the fast graphics and normal traffic, so it runs smoothly
if (TOUCH && firstVisit) Object.assign(settings, { quality: 'low', traffic: 'medium' });
// a link from the website can pick the route: play.html?route=charminar
const params = new URLSearchParams(location.search);
const touched = new Set(); // start-page options the player picked on this visit
let shown = false; // the shop was seen on this visit (counted once)
sendEvent('page_view');
const wanted = params.get('route');
if (wanted) settings.route = wanted;
// play.html?vehicle=bike starts on that vehicle (car, suv, pickup, bike)
if (['car', 'suv', 'pickup', 'bike'].includes(params.get('vehicle'))) settings.vehicle = params.get('vehicle');
// development checks may set the time of day and traffic directly
if (import.meta.env.DEV) {
  if (['morning', 'noon', 'evening', 'night'].includes(params.get('time'))) settings.time = params.get('time');
  if (['off', 'low', 'medium', 'high', 'dense'].includes(params.get('traffic'))) settings.traffic = params.get('traffic');
}
// a friend's challenge link: the same route, time of day and traffic, and the score to beat
const challenge = readChallenge(params);
if (challenge) {
  if (['morning', 'noon', 'evening', 'night'].includes(params.get('time'))) settings.time = params.get('time');
  if (['off', 'low', 'medium', 'high', 'dense'].includes(params.get('traffic'))) settings.traffic = params.get('traffic');
  settings.challenge = challenge;
  track('challenge_opened', { route: challenge.route, challenger_score: challenge.score });
}
// ---------------------------------------------------------------- sign-in to play everything
// Without signing in: one route in each city (Tank Bund Road, Vidhana Soudha) in the car, and
// the practice town the lessons use. A free Google sign-in opens every route and vehicle.
// (With no accounts set up, VITE_ settings missing, everything stays open.)
const PRACTICE = 'practice-town';
const FREE_ROUTES = new Set([...Object.values(CITIES).map((c) => c.free), PRACTICE]), FREE_VEHICLE = 'car';
const freeRoute = () => cityById(settings.city).free;
const PENDING_KEY = 'sawari-after-signin'; // what they picked before going off to sign in
let signedIn = !!accountHint();
// test-day mode comes with Sawari Plus (or the Test-day pack); with no accounts it is open
const canTest = () => !premiumEnabled || owns(cachedFeatures(), 'testday');
// guided lessons: lesson 1 is open to everyone, the rest are free with a sign-in (no payment;
// all open when accounts are off)
const canLesson = (l) => lessonNumber(l) === 1 || !accountsEnabled || signedIn;
const allowed = (kind, v) => !accountsEnabled || signedIn || (kind === 'route' ? FREE_ROUTES.has(v) : v === FREE_VEHICLE);
let asked = null; // a locked route or vehicle this page was opened for (a link from the website)
function applyFreeLimits() {
  if (!allowed('route', settings.route)) { asked = { ...asked, route: settings.route }; settings.route = freeRoute(); }
  if (!allowed('vehicle', settings.vehicle)) { asked = { ...asked, vehicle: settings.vehicle }; settings.vehicle = FREE_VEHICLE; }
}
applyFreeLimits();

let index = null;
let game = null;
// a new version of the site: offered on the start page and the results screen, never mid-drive
// itch.io serves a fixed upload, so there is no newer version to offer there
if (!ITCH) watchForUpdates({ canShow: () => !game || game.state === 'finished' });
sendSiteLinksToSite();
const cache = new Map();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function seg(name, options) {
  return `<div class="seg" data-set="${name}">${options.map(([v, label]) => `<button data-v="${v}" class="${settings[name] === v ? 'on' : ''}">${label}</button>`).join('')}</div>`;
}

// Phones and tablets drive with on-screen touch controls (touch.js). Touch-screen
// laptops and tablets with a mouse or trackpad attached count as computers (keyboard).
function isPhoneOrTablet() {
  const ua = navigator.userAgent;
  const finePointer = matchMedia('(any-pointer: fine)').matches; // a mouse or trackpad
  if (navigator.userAgentData?.mobile) return true;
  if (/Android.+Mobile|iPhone|iPod|Windows Phone|BlackBerry|IEMobile|Opera Mini/i.test(ua)) return true;
  const tablet = /iPad|Android|Tablet|Silk|Kindle/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (tablet && !finePointer) return true;
  return navigator.maxTouchPoints > 0 && !finePointer; // any other touch-only device
}

// Light or dark start page: the same choice as on the website (shared, remembered).
// The game itself stays dark over the 3D view either way.
const THEME_KEY = 'hyd-site-theme';
function themeButton() {
  const dark = document.documentElement.dataset.theme !== 'light';
  return `<button class="theme-btn" data-theme-toggle aria-pressed="${dark}" aria-label="${dark ? 'Switch to light mode' : 'Switch to dark mode'}"><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/></svg></button>`;
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-theme-toggle]');
  if (!btn) return;
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* private mode: only for this visit */
  }
  btn.setAttribute('aria-pressed', String(next === 'dark'));
  btn.setAttribute('aria-label', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
});

function challengeBanner() {
  const c = settings.challenge;
  const r = c && index.routes.find((x) => x.id === c.route);
  if (!r) return '';
  const when = { morning: 'in the morning', noon: 'at midday', evening: 'in the evening', night: 'at night' }[settings.time] || '';
  const traffic = { off: 'no traffic', low: 'light traffic', medium: 'normal traffic', high: 'busy traffic', dense: 'dense traffic' }[settings.traffic] || '';
  return `<div class="challenge-banner" role="note"><div class="ch-title">You've been challenged</div>
    <p><b>${esc(c.name || 'A friend')}</b> scored <b>${c.score}</b> on <b>${esc(r.name)}</b> in ${fmt(c.secs)}, ${when} with ${traffic}. Same route, same conditions: can you beat it?</p></div>`;
}

// the chosen city's routes (the practice town belongs to the lessons and is never listed)
const cityOf = (r) => r.city || DEFAULT_CITY;
const cityRoutes = () => index.routes.filter((r) => cityOf(r) === settings.city && !r.hidden);
// an example plate in the chosen city's style: "TS 09 AB 1234", "KA 01 AB 1234"
const samplePlate = () => { const c = cityById(settings.city); return `${c.plate.state} ${c.plate.rto[0]} AB 1234`; };
// a city: its free route, unless the chosen route is already one of its own
function chooseCity(id) {
  settings.city = CITIES[id] ? id : DEFAULT_CITY;
  const here = cityRoutes();
  if (!here.some((r) => r.id === settings.route)) settings.route = (here.find((r) => r.id === freeRoute()) || here[0])?.id || settings.route;
}

// a symbol for each route: its best-known landmark, drawn as a line icon
const ROUTE_ICONS = {
  // the standing Buddha statue on its rock in Hussain Sagar
  'tank-bund': '<circle cx="12" cy="4.6" r="1.5"/><path d="M10.2 7.3h3.6l1.2 9.2H9z"/><path d="M13.9 10.2l1.7-1.9"/><path d="M8 16.5h8l-1 2H9z"/><path d="M3 21c1.5-.9 3-.9 4.5 0s3 .9 4.5 0 3-.9 4.5 0 3 .9 4.5 0"/>',
  // a sailing boat on the lake beside Necklace Road
  'necklace-road': '<path d="M12 3.5v12.5"/><path d="M12 5l5.5 10H12z"/><path d="M11 7.5L7 15h4"/><path d="M5 16.5h14l-2 2.5H7z"/><path d="M3 21.5c1.5-.9 3-.9 4.5 0s3 .9 4.5 0 3-.9 4.5 0 3 .9 4.5 0"/>',
  // the Charminar: four minarets (two seen) and the great arch
  'charminar': '<path d="M3 21h18"/><path d="M4.5 21V8.5M6.5 21V8.5M17.5 21V8.5M19.5 21V8.5"/><path d="M4.5 8.5c0-1.4.5-2.4 1-2.9.5.5 1 1.5 1 2.9M17.5 8.5c0-1.4.5-2.4 1-2.9.5.5 1 1.5 1 2.9M5.5 5.6V4M18.5 5.6V4"/><path d="M6.5 11h11M6.5 13h11"/><path d="M9 21v-4.2a3 3 0 0 1 6 0V21"/>',
  // Cyber Towers in HITEC City: a glass tower rounded on one side
  'hitec-city': '<path d="M3 21h18"/><path d="M6.5 21V7h5.5a6.5 6.5 0 0 1 6.5 6.5V21"/><path d="M6.5 10.5h9.6M6.5 14h12M6.5 17.5h12"/><path d="M9.5 7V3.5"/>',
  // the rocky hills Banjara Hills is named for, with a boulder on top
  'banjara-hills': '<path d="M2 20L8.5 9.5l3.8 5 3.4-4.7L22 20z"/><path d="M7.2 11.6c.4-1.3 2.2-1.3 2.6 0"/><circle cx="17.5" cy="5" r="1.6"/>',
  // Bengaluru: the Vidhana Soudha, its portico and great dome
  'vidhana-soudha': '<path d="M3 21h18"/><path d="M4 21v-8h16v8"/><path d="M8 13v-2.5h8V13"/><path d="M9 10.5a3 3 0 0 1 6 0"/><path d="M12 7.5v-2"/><path d="M7 21v-5M10 21v-5M14 21v-5M17 21v-5"/>',
  // MG Road: the metro on its viaduct above the road
  'mg-road': '<path d="M2 10h20M2 12h20"/><path d="M6 12v9M18 12v9"/><path d="M4 7h7v3H4zM13 7h7v3h-7z"/><path d="M2 21h20"/>',
  // Indiranagar: the tree-lined 100 Feet Road
  'indiranagar': '<path d="M9 21l1.5-9M15 21l-1.5-9"/><path d="M12 21v-2M12 16v-2"/><circle cx="5" cy="8.5" r="3"/><path d="M5 11.5V21"/><circle cx="19" cy="8.5" r="3"/><path d="M19 11.5V21"/>',
  // Hebbal: the flyover rising over the junction
  'hebbal': '<path d="M2 17c4 0 6-6 10-6s6 6 10 6"/><path d="M2 21h20"/><path d="M8 14v7M16 14v7M12 11v10"/>',
  // Basavanagudi: Nandi, the bull of the Bull Temple
  'basavanagudi': '<path d="M4 17c0-3 2-5 6-5h5c2.5 0 4 1.5 4.5 3.5l1.5 1.5"/><path d="M17.5 12l1-2.5 1 1M15.5 12l-.5-2.5-1 1"/><path d="M6 17v3M9 17v3M14 17v3"/><path d="M3 21h18"/>',
};
const lessonIcon = (id) => (LESSON_ICONS[id] ? `<span class="lesson-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${LESSON_ICONS[id]}</svg></span>` : '');
const routeIcon = (id) => (ROUTE_ICONS[id] ? `<span class="route-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ROUTE_ICONS[id]}</svg></span>` : '');

// ---------------------------------------------------------------- start page tabs
const TAB_KEY = 'sawari-menu-tab';
const TABS = () => [['drive', 'Drive'], ['lessons', 'Lessons'], ['settings', 'Settings'], ...(premiumEnabled ? [['premium', 'Premium']] : [])];
// the tab to open: a link's #hash, then a friend's challenge (a drive), then the last one used
function startTab() {
  const ids = TABS().map(([id]) => id);
  const hash = location.hash.slice(1);
  if (ids.includes(hash)) return hash;
  if (settings.challenge) return 'drive';
  try {
    const t = localStorage.getItem(TAB_KEY);
    if (ids.includes(t)) return t;
  } catch {
    /* no storage */
  }
  return 'drive';
}
function menuTabs() {
  const prog = lessonProgress();
  const passed = LESSONS.filter((l) => prog[l.id]?.passed).length;
  return `<div class="menu-tabs" role="tablist" aria-label="Start page">${TABS().map(([id, label]) => `<button type="button" role="tab" id="tab-btn-${id}" aria-controls="tab-${id}" aria-selected="false" tabindex="-1" data-tab="${id}">${label}${id === 'lessons' ? ` <span class="tab-count" data-lessons-count>${passed}/${LESSONS.length}</span>` : ''}</button>`).join('')}</div>`;
}
function showTab(el, id, { focus = false, remember = true } = {}) {
  el.querySelectorAll('[data-tab]').forEach((b) => {
    const on = b.dataset.tab === id;
    b.setAttribute('aria-selected', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
  el.querySelectorAll('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== id));
  if (remember) {
    try {
      localStorage.setItem(TAB_KEY, id);
    } catch {
      /* no storage */
    }
    // the address shows the tab, so it can be shared or bookmarked (the drive tab is the plain page)
    history.replaceState(null, '', id === 'drive' ? location.pathname + location.search : `#${id}`);
  }
  // back to the top of the page when the tabs have scrolled away
  const tabs = el.querySelector('.menu-tabs');
  if (tabs && el.scrollTop > tabs.offsetTop) el.scrollTop = tabs.offsetTop;
}

function menu() {
  let bests = {};
  try {
    bests = JSON.parse(localStorage.getItem('hyd-drive-best') || '{}');
  } catch {
    /* no stored bests */
  }
  const el = document.createElement('div');
  el.className = 'menu';
  el.innerHTML = `
    <div class="menu-inner">
      <div class="brand">
        <div class="brand-mark"><img src="logo.svg" alt="" width="48" height="48" /></div>
        <div><h1 class="brand-name">Sawari</h1><div class="brand-tag">Drive ${esc(cityById(settings.city).name)}</div></div>
        <a class="home-link" href="index.html" aria-label="Back to the website">← <span class="hl-full">Back to the website</span><span class="hl-short">Website</span></a>
        ${themeButton()}
        ${accountsEnabled ? '<div class="acct" data-acct></div>' : ''}
      </div>
      <p class="tagline">${esc(cityById(settings.city).tagline)}</p>
      ${challengeBanner()}
      ${signinBanner()}
      ${menuTabs()}
      <section class="tab-panel" id="tab-drive" role="tabpanel" aria-labelledby="tab-btn-drive" data-panel="drive">
        <div class="section-title">Choose a route <a class="board-link" href="leaderboard.html">See this week's leaderboard →</a></div>
        ${CITY_IDS.length > 1 ? `<div class="seg city-pick" data-set="city" role="group" aria-label="City">${CITY_IDS.map((id) => `<button type="button" data-v="${id}" class="${settings.city === id ? 'on' : ''}" aria-pressed="${settings.city === id}">${esc(CITIES[id].name)} <span lang="${CITIES[id].lang}">${CITIES[id].local}</span></button>`).join('')}</div>` : ''}
        <div class="routes">
          ${cityRoutes().map((r) => `
            <button class="route-card ${settings.route === r.id ? 'selected' : ''} ${allowed('route', r.id) ? '' : 'locked'}" data-route="${r.id}">
              <span class="lock-badge" ${allowed('route', r.id) ? 'hidden' : ''}>Sign in to drive</span>
              <div class="route-head">${routeIcon(r.id)}<div><div class="area">${esc(r.area)}</div>
              <h3>${esc(r.name)}</h3></div></div>
              <p>${esc(r.blurb)}</p>
              <div class="route-meta">
                <span class="chip ${r.difficulty.toLowerCase()}">${esc(r.difficulty)}</span>
                <span class="chip">${(r.length / 1000).toFixed(1)} km</span>
                <span class="chip">${r.turns ? `${r.turns} turn${r.turns > 1 ? 's' : ''}` : 'No turns'}</span>
              </div>
              ${bests[r.id] ? `<div class="pb">Your best: ${bests[r.id].score} · ${Math.floor(bests[r.id].time / 60)}:${String(bests[r.id].time % 60).padStart(2, '0')}</div>` : ''}
            </button>`).join('')}
        </div>
        <div class="section-title">Vehicle</div>
        <div class="options">
          <div class="option vehicle-option"><div class="seg vehicle-pick" data-set="vehicle" role="group" aria-label="Vehicle">${VEHICLE_CARDS.map(([v, name, about]) => `<button type="button" class="vehicle-card ${settings.vehicle === v ? 'on' : ''} ${allowed('vehicle', v) ? '' : 'locked'}" data-v="${v}" aria-label="${name}: ${about}"><span class="lock-badge" ${allowed('vehicle', v) ? 'hidden' : ''}>Sign in</span><img src="${vehiclePic(v, settings.color)}" alt="" width="440" height="260" /><b>${name}</b><span>${about}</span></button>`).join('')}</div>
            <div class="colour-row"><label>Colour</label><div class="seg" data-set="color">${COLORS.map((c) => `<button class="swatch ${settings.color === c ? 'on' : ''}" data-v="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}</div></div></div>
        </div>
        <div class="section-title">Conditions</div>
        <div class="options conditions">
          <div class="option mode-option"><label>Drive as</label><div class="seg" data-set="mode"><button data-v="practice" class="${settings.mode !== 'test' || !canTest() ? 'on' : ''}">Practice</button><button data-v="test" class="${settings.mode === 'test' && canTest() ? 'on' : ''}">Driving test<span class="lock" data-lock-mode ${canTest() ? 'hidden' : ''}>Sawari Plus</span></button></div>
            <small>A test has no route band or steering guide, and you pass or fail at the end.</small>
            <p class="mode-note" data-mode-note role="status" hidden></p></div>
          <div class="option"><label>Time of day</label>${seg('time', [['morning', 'Morning'], ['noon', 'Midday'], ['evening', 'Evening'], ['night', 'Night']])}</div>
          <div class="option"><label>Traffic</label>${seg('traffic', [['off', 'None'], ['low', 'Light'], ['medium', 'Normal'], ['high', 'Busy'], ['dense', 'Dense']])}</div>
        </div>
        ${TOUCH
          ? `<div class="start-row sticky"><button class="primary" data-start>Start driving</button></div>`
          : `<div class="start-row">
          <button class="primary" data-start>Start driving</button>
          <div class="keys"><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> drive · <kbd>Q</kbd> <kbd>E</kbd> indicators · <kbd>C</kbd> camera · <kbd>Tab</kbd> all controls</div>
        </div>`}
      </section>
      <section class="tab-panel" id="tab-lessons" role="tabpanel" aria-labelledby="tab-btn-lessons" data-panel="lessons" hidden>
        ${lessonsSection()}
      </section>
      <section class="tab-panel" id="tab-settings" role="tabpanel" aria-labelledby="tab-btn-settings" data-panel="settings" hidden>
        <div class="options settings-grid">
          <div class="option"><label>Spoken directions</label>${seg('voice', [['on', 'On'], ['off', 'Off']])}</div>
          <div class="option wide"><label>Directions spoken in</label><div class="seg" data-set="speechLang">${[['en', 'English', ''], ['hi', 'हिन्दी', 'Hindi'], ['te', 'తెలుగు', 'Telugu'], ['kn', 'ಕನ್ನಡ', 'Kannada'], ['mr', 'मराठी', 'Marathi']].map(([v, n, en]) => `<button data-v="${v}" class="${settings.speechLang === v ? 'on' : ''}">${v === 'en' ? n : `<span lang="${v}">${n}</span> ${en}`}</button>`).join('')}</div><small>Hindi, Telugu, Kannada and Marathi need that language's voice on your device (most Android phones and Chrome have them). Without it, directions are in English.</small></div>
          <div class="option"><label>Route band and steering guide</label>${seg('guides', [['on', 'Show'], ['off', 'Hide']])}<small>The blue band on the road and the guide lines for the front wheels.</small></div>
          <div class="option"><label>Graphics</label>${seg('quality', [['high', 'High (shadows)'], ['low', 'Fast']])}<small>Pick Fast if the game stutters.</small></div>
          <div class="option"><label>Start in</label>${seg('camera', [['chase', 'Chase view'], ['cockpit', 'Driver’s seat']])}</div>
          ${TOUCH ? `<div class="option"><label>Steering wheel on</label>${seg('wheel', [['left', 'Left (pedals right)'], ['right', 'Right (pedals left)']])}</div>` : ''}
        </div>
        ${TOUCH
          ? `<p class="keys touch-how">Hold your phone sideways. Turn the steering wheel with your thumb and use <b>GO</b> and <b>BRAKE</b>. Hold BRAKE when stopped to reverse.</p>`
          : `<div class="section-title">Controls</div>
        <dl class="controls-list">
          <div><dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Accelerate, brake and reverse</dd></div>
          <div><dt><kbd>←</kbd> <kbd>→</kbd></dt><dd>Steer</dd></div>
          <div><dt><kbd>Q</kbd> <kbd>E</kbd></dt><dd>Left and right indicators</dd></div>
          <div><dt><kbd>C</kbd></dt><dd>Change camera</dd></div>
          <div><dt><kbd>L</kbd></dt><dd>Headlights</dd></div>
          <div><dt><kbd>Tab</kbd></dt><dd>Every control, while driving</dd></div>
        </dl>`}
      </section>
      ${premiumEnabled ? `<section class="tab-panel" id="tab-premium" role="tabpanel" aria-labelledby="tab-btn-premium" data-panel="premium" hidden>${premiumSection()}</section>` : ''}
      <p class="feedback-line">Found a bug, have an idea or want a new route? <button type="button" class="text-link" data-feedback>Send feedback</button></p>
      <p class="credit">Road, building and lake data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>, available under the ODbL. For practice only: this simulator does not replace driving lessons, and routes are not official test routes.</p>
    </div>`;
  el.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) return showTab(el, tabBtn.dataset.tab);
    const cityBtn = e.target.closest('.seg[data-set="city"] button');
    if (cityBtn) {
      if (cityBtn.dataset.v !== settings.city) {
        chooseCity(cityBtn.dataset.v);
        saveSettings(settings);
        // the page again, for the new city's routes, where it was scrolled to, with the
        // switch still under the keyboard
        const top = el.scrollTop;
        el.remove();
        menu();
        const again = document.querySelector('.menu');
        if (again) {
          again.scrollTop = top;
          again.querySelector(`.city-pick button[data-v="${settings.city}"]`)?.focus({ preventScroll: true });
        }
      }
      return;
    }
    if (e.target.closest('[data-signin-banner] [data-acct-signin]')) return askSignIn(asked);
    const lessonCard = e.target.closest('[data-lesson]');
    if (lessonCard) return openLesson(lessonById(lessonCard.dataset.lesson), el);
    const card = e.target.closest('[data-route]');
    if (card && !allowed('route', card.dataset.route)) return askSignIn({ route: card.dataset.route });
    const lockedVehicle = e.target.closest('.vehicle-pick [data-v]');
    if (lockedVehicle && !allowed('vehicle', lockedVehicle.dataset.v)) return askSignIn({ vehicle: lockedVehicle.dataset.v });
    if (card) {
      settings.route = card.dataset.route;
      el.querySelectorAll('.route-card').forEach((c) => c.classList.toggle('selected', c === card));
    }
    const opt = e.target.closest('.seg button');
    if (opt?.parentElement.dataset.set === 'mode' && opt.dataset.v === 'test' && !canTest()) {
      const note = el.querySelector('[data-mode-note]');
      note.innerHTML = `Driving tests come with <b>Sawari Plus</b>. <button type="button" class="text-link" data-to-premium>See Premium</button>`;
      note.hidden = false;
      sendEvent('locked_click', { feature: 'testday' });
      return;
    }
    if (e.target.closest('[data-to-premium]')) showTab(el, 'premium');
    if (opt) {
      const name = opt.parentElement.dataset.set;
      settings[name] = opt.dataset.v;
      touched.add(name);
      opt.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === opt));
      // the vehicle pictures follow the chosen colour
      if (name === 'color') el.querySelectorAll('.vehicle-card').forEach((b) => (b.querySelector('img').src = vehiclePic(b.dataset.v, settings.color)));
    }
    if (e.target.closest('[data-feedback]')) openFeedback({ route: settings.route, where: 'start page' });
    const engBtn = e.target.closest('[data-engine]');
    if (engBtn) {
      previewEngine(engBtn.dataset.engine);
      if (owns(cachedFeatures(), 'engines') || engBtn.dataset.engine === 'petrol4') {
        settings.engine = engBtn.dataset.engine;
        el.querySelectorAll('[data-engine]').forEach((b) => b.classList.toggle('on', b === engBtn));
      } else premiumNote(el, 'That engine comes with the Engine sounds pack. You just heard it.');
    }
    const gfxBtn = e.target.closest('[data-graphics]');
    if (gfxBtn) {
      if (owns(cachedFeatures(), 'graphics') || gfxBtn.dataset.graphics === 'standard') {
        settings.graphics = gfxBtn.dataset.graphics;
        el.querySelectorAll('[data-graphics]').forEach((b) => b.classList.toggle('on', b === gfxBtn));
      } else premiumNote(el, 'Detailed traffic and people come with the Graphics pack.');
    }
    const hornBtn = e.target.closest('[data-horn]');
    if (hornBtn) {
      previewHorn(hornBtn.dataset.horn);
      if (owns(cachedFeatures(), 'horns') || hornBtn.dataset.horn === 'twin') {
        settings.horn = hornBtn.dataset.horn;
        el.querySelectorAll('[data-horn]').forEach((b) => b.classList.toggle('on', b === hornBtn));
      } else premiumNote(el, 'That horn comes with the Personalise pack. You just heard it.');
    }
    if (e.target.closest('[data-start]') && (!allowed('route', settings.route) || !allowed('vehicle', settings.vehicle))) return askSignIn({ route: settings.route, vehicle: settings.vehicle });
    if (e.target.closest('[data-start]')) {
      settings.features = cachedFeatures();
      if (settings.mode === 'test' && !canTest()) settings.mode = 'practice';
      if (TOUCH) landscapeFullscreen();
      saveSettings(settings);
      el.remove();
      play(settings.route);
    }
    saveSettings(settings);
  });
  // arrow keys move between the tabs
  el.querySelector('.menu-tabs').addEventListener('keydown', (e) => {
    const ids = TABS().map(([id]) => id);
    const at = ids.indexOf(e.target.dataset.tab);
    if (at < 0) return;
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: ids.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    showTab(el, ids[(to + ids.length) % ids.length], { focus: true });
  });
  if (premiumEnabled) wirePremium(el);
  app.appendChild(el);
  // a link from the account page (play.html#premium) opens at the shop
  showTab(el, startTab(), { remember: false });
  if (accountsEnabled) wireAccount(el);
  showAnnouncement(el.querySelector('.menu-inner'));
  // a first-time player starts with the defaults set in the admin panel (a phone keeps its
  // lighter traffic), unless they have already changed that option
  if (firstVisit) siteSettings().then((s) => {
    const d = s?.gameDefaults;
    if (!d || !el.isConnected) return;
    for (const k of ['traffic', 'time', 'guides']) {
      if (!d[k] || touched.has(k) || params.has(k) || (TOUCH && k === 'traffic')) continue;
      const b = el.querySelector(`.seg[data-set="${k}"] button[data-v="${d[k]}"]`);
      if (!b) continue;
      settings[k] = d[k];
      b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    }
  });
}

// ---------------------------------------------------------------- account (start page)
const routeName = (id) => index?.routes.find((r) => r.id === id)?.name || 'that route';
const VEHICLE_NAMES = { car: 'the car', suv: 'the SUV', pickup: 'the pickup', bike: 'the motorbike' };
// "Charminar and Pathergatti on the motorbike", "Necklace Road", "the SUV"
function wantText(w) {
  if (!w) return '';
  const route = w.route && !FREE_ROUTES.has(w.route) ? routeName(w.route) : '';
  const veh = w.vehicle && w.vehicle !== FREE_VEHICLE ? VEHICLE_NAMES[w.vehicle] : '';
  if (route && veh) return `${route} ${w.vehicle === 'bike' ? 'on' : 'in'} ${veh}`;
  return route || veh;
}

// a note at the top when the page was opened for something that needs signing in
function signinBanner() {
  if (!accountsEnabled || signedIn || !asked) return '';
  return `<div class="signin-banner" role="note" data-signin-banner><div><b>Sign in to ${asked.vehicle === 'bike' && !asked.route ? 'ride' : 'drive'} ${esc(wantText(asked))}.</b> It's free with your Google account, and your drives and best scores are saved. ${esc(routeName(freeRoute()))} in the car is open without signing in.</div><button type="button" class="primary small" data-acct-signin>Sign in with Google</button></div>`;
}

// the popup for a locked route or vehicle
function askSignIn(want) {
  if (want) {
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(want));
    } catch {
      /* no storage: they pick it again after signing in */
    }
  }
  const what = wantText(want);
  document.querySelector('.signin-overlay')?.remove();
  const o = document.createElement('div');
  o.className = 'overlay signin-overlay';
  o.innerHTML = `<div class="dialog signin-dialog" role="dialog" aria-modal="true" aria-labelledby="si-title">
    <button type="button" class="dialog-x" aria-label="Close" title="Close" data-close>×</button>
    <h2 id="si-title">${what ? `Sign in to ${want?.vehicle === 'bike' && !(want.route && !FREE_ROUTES.has(want.route)) ? 'ride' : 'drive'} ${esc(what)}` : 'Sign in to Sawari'}</h2>
    <p class="sub">Signing in is free with your Google account. It opens every route and vehicle, and saves all your drives and your best score on each route.</p>
    <ul class="si-list"><li>All ${index.routes.filter((r) => !r.hidden).length} routes, in ${new Intl.ListFormat('en', { type: 'conjunction' }).format(CITY_IDS.map((c) => CITIES[c].name))}</li><li>Car, SUV, pickup and motorbike</li><li>Every guided lesson, with a coach</li><li>Your drives and best scores, on any device</li></ul>
    <p class="sub">${esc(routeName(freeRoute()))} in the car is open without signing in.</p>
    <div class="actions"><button type="button" class="primary" data-go>Sign in with Google</button><button type="button" class="secondary" data-close>Not now</button></div>
  </div>`;
  o.addEventListener('click', (e) => {
    if (e.target === o || e.target.closest('[data-close]')) o.remove();
    if (e.target.closest('[data-go]')) {
      e.target.closest('[data-go]').disabled = true;
      signIn('/play.html');
    }
  });
  o.addEventListener('keydown', (e) => { if (e.key === 'Escape') o.remove(); e.stopPropagation(); });
  document.body.appendChild(o);
  o.querySelector('[data-go]').focus();
}

async function wireAccount(el) {
  // the same account corner as the website's header (accountMenu.js); signing in from here
  // explains what it opens first
  const corner = accountCorner(el.querySelector('[data-acct]'), { onSignIn: () => askSignIn(null) });
  const paint = (user) => {
    corner.paint(user);
    // locks follow the sign-in
    el.querySelectorAll('[data-route]').forEach((c) => { const ok = allowed('route', c.dataset.route); c.classList.toggle('locked', !ok); c.querySelector('.lock-badge').hidden = ok; });
    el.querySelectorAll('.vehicle-pick [data-v]').forEach((c) => { const ok = allowed('vehicle', c.dataset.v); c.classList.toggle('locked', !ok); c.querySelector('.lock-badge').hidden = ok; });
    if (signedIn) el.querySelector('[data-signin-banner]')?.remove();
    paintLessons(el);
  };
  paint(signedIn ? accountHint() : null);
  // the real check (also finishes a Google sign-in that just came back here)
  const user = await currentUser().catch(() => null);
  signedIn = !!user;
  if (!el.isConnected) return;
  paint(user ? accountHint() : null);
  if (signedIn) {
    // first time here after signing up: choose a username (then the corner shows it)
    welcomeIfNeeded().then(() => { if (el.isConnected) corner.paint(accountHint()); });
    // lessons passed on another device (and this one's, saved to the account)
    syncLessons(lessonProgress()).then((m) => { setLessonProgress(m); if (el.isConnected) paintLessons(el); });
    // pick up what they chose before signing in, or what the link asked for
    let want = asked;
    try {
      want = JSON.parse(sessionStorage.getItem(PENDING_KEY) || 'null') || asked;
      sessionStorage.removeItem(PENDING_KEY);
    } catch {
      /* no storage */
    }
    if (want?.route || want?.vehicle) showTab(el, 'drive');
    if (want?.route) el.querySelector(`[data-route="${want.route}"]`)?.click();
    if (want?.vehicle) el.querySelector(`.vehicle-pick [data-v="${want.vehicle}"]`)?.click();
    if (want?.lesson && lessonById(want.lesson)) openLesson(lessonById(want.lesson), el);
  } else {
    // a saved choice from an earlier signed-in visit: back to what is open
    const before = { route: settings.route, vehicle: settings.vehicle };
    applyFreeLimits();
    if (before.route !== settings.route) el.querySelector(`[data-route="${settings.route}"]`)?.classList.add('selected');
    if (before.vehicle !== settings.vehicle) el.querySelectorAll('.vehicle-pick [data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === settings.vehicle));
  }
}

// ---------------------------------------------------------------- premium (start page)
const rupees = (paise) => `₹${Math.round(paise / 100)}`;
// how long a pack lasts and when an owned one ends, both from the database (admin panel)
const lasts = (days) => (!days ? 'Yours for good' : days % 365 === 0 ? `Lasts ${days / 365} year${days > 365 ? 's' : ''}` : `Lasts ${days} days`);
const until = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function premiumSection() {
  const f = cachedFeatures();
  const lock = (feature, pack = 'Personalise pack') => (owns(f, feature) ? '' : ` <span class="lock" data-lock="${feature}" aria-label="Premium">${pack}</span>`);
  return `
      <div class="premium" id="premium">
        <p class="premium-intro">Driving, every route and every lesson stay free. Premium adds extras, and helps pay for new routes.</p>
        <div class="packs-wrap" data-packs-wrap>
          <div class="packs" data-packs><div class="packs-loading">${loaderHtml('Loading the packs…')}</div></div>
          <div class="packs-gate" data-packs-gate hidden>
            <button type="button" class="google" data-signin>Sign in with Google to buy</button>
            <small>Free, with your Google account. Already bought a pack? Sign in to get it back on this device.</small>
          </div>
        </div>
        <p class="premium-note" data-premium-note role="status"></p>
        <div class="options personalise">
          <div class="option"><label>Horn${lock('horns')}</label><div class="seg horns">${Object.entries(HORNS).map(([k, h]) => `<button type="button" data-horn="${k}" class="${settings.horn === k ? 'on' : ''}">${h.label}</button>`).join('')}</div><small>Tap a horn to hear it.</small></div>
          <div class="option"><label>Engine sound${lock('engines', 'Engine sounds pack')}</label><div class="seg engines">${Object.entries(ENGINES).map(([k, e]) => `<button type="button" data-engine="${k}" class="${settings.engine === k ? 'on' : ''}">${e.label}</button>`).join('')}</div><small>Tap one to hear a rev.</small></div>
          <div class="option"><label>Traffic and people${lock('graphics', 'Graphics pack')}</label><div class="seg graphics"><button type="button" data-graphics="standard" class="${!owns(f, 'graphics') || settings.graphics === 'standard' ? 'on' : ''}">Standard</button><button type="button" data-graphics="detailed" class="${owns(f, 'graphics') && settings.graphics !== 'standard' ? 'on' : ''}">Detailed</button></div><small>Detailed vehicles have mirrors, alloys and door lines; people walk with bending knees and elbows. Uses a little more of your device.</small></div>
          <div class="option"><label for="plate-text">Your number plate${lock('plate')}</label><input id="plate-text" data-plate maxlength="12" placeholder="${samplePlate()}" value="${esc(settings.plate || '')}" ${owns(f, 'plate') ? '' : 'disabled'} /><div class="plate-preview" aria-hidden="true"><span class="ind">IND</span><b data-plate-preview>${esc(settings.plate || samplePlate())}</b></div><small>Capitals, digits and spaces. Shows on your vehicle in the game.</small></div>
        </div>
      </div>`;
}

function premiumNote(el, text) {
  const n = el.querySelector('[data-premium-note]');
  if (n) n.textContent = text;
}

async function wirePremium(el) {
  const packsWrap = el.querySelector('[data-packs-wrap]');
  const gate = el.querySelector('[data-packs-gate]');
  const packs = el.querySelector('[data-packs]');
  const plate = el.querySelector('[data-plate]');
  plate?.addEventListener('input', () => {
    settings.plate = cleanPlate(plate.value);
    el.querySelector('[data-plate-preview]').textContent = settings.plate || samplePlate();
    saveSettings(settings);
  });

  let coupon = null; // { code, percent, prices } once a code is applied
  let couponMsg = '';
  const render = async () => {
    const user = await currentUser().catch(() => null);
    let features = cachedFeatures();
    try {
      features = await refreshFeatures();
    } catch {
      /* offline: keep what we knew */
    }
    // signed out: the packs show behind a sign-in button, since buying needs an account
    const locked = Boolean(accountsEnabled && !user);
    packsWrap.classList.toggle('locked', locked);
    gate.hidden = !locked;
    packs.inert = locked;
    if (plate) plate.disabled = !owns(features, 'plate');
    el.querySelectorAll('.personalise [data-lock]').forEach((l) => (l.hidden = owns(features, l.dataset.lock)));
    // the driving test unlocks with Plus (and locks again if it has ended)
    el.querySelectorAll('[data-lock-mode]').forEach((l) => (l.hidden = owns(features, 'testday')));
    if (!owns(features, 'testday') && settings.mode === 'test') el.querySelector('.seg[data-set="mode"] [data-v="practice"]')?.click();
    if (owns(features, 'testday')) el.querySelector('[data-mode-note]')?.setAttribute('hidden', '');
    paintLessons(el);
    const hdOn = owns(features, 'graphics') && settings.graphics !== 'standard';
    el.querySelectorAll('[data-graphics]').forEach((b) => b.classList.toggle('on', (b.dataset.graphics === 'detailed') === hdOn));
    try {
      const { items, shop: state } = await shop();
      if (!shown) { shown = true; sendEvent('shop_view'); }
      const price = (it) => (it.was ? `<s>${rupees(it.was)}</s> ${rupees(it.amount)}` : rupees(it.amount));
      const paying = state.payments !== false;
      const withCode = (it) => coupon && coupon.prices[it.sku] !== undefined;
      const buyBtn = (it) => {
        if (withCode(it)) {
          const to = coupon.prices[it.sku];
          return `<button type="button" class="primary small" data-buy="${esc(it.sku)}">${to === 0 ? 'Get it free' : `Buy <s>${rupees(it.was || it.amount)}</s> ${rupees(to)}`}</button>`;
        }
        return paying ? `<button type="button" class="primary small" data-buy="${esc(it.sku)}">Buy ${price(it)}</button>` : `<em class="needs-code">${price(it)} · needs a coupon code</em>`;
      };
      const couponRow = !state.open ? '' : coupon
        ? `<div class="coupon-row applied"><span><b>${esc(coupon.code)}</b> applied: ${coupon.percent}% off${Object.keys(coupon.prices).length < items.length ? ' the packs marked below' : ''}.</span><button type="button" class="text-link" data-coupon-remove>Remove</button></div>`
        : `<form class="coupon-row" data-coupon-form><label for="coupon-code">Have a coupon code?</label><input id="coupon-code" name="code" maxlength="30" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" /><button type="submit" class="secondary small">Apply</button>${couponMsg ? `<small class="coupon-msg" role="alert">${esc(couponMsg)}</small>` : ''}</form>`;
      packs.innerHTML = (state.open ? '' : `<p class="shop-closed">${esc(state.closedMessage)}</p>`)
        + (state.open && !paying ? `<p class="shop-closed">${esc(state.pausedMessage || 'Buying is by coupon code only for now.')}</p>` : '')
        + couponRow + items.map((it) => {
        const mine = cachedOwned().filter((o) => o.sku === it.sku);
        const have = mine.length > 0;
        const ends = mine.every((o) => o.expires) && mine.length ? mine.map((o) => o.expires).sort().pop() : null;
        return `<div class="pack">${it.sale ? `<i class="sale-tag">${esc(it.sale)}</i>` : ''}<b>${esc(it.name)}</b><span>${esc(it.description)}</span><small class="lasts">${lasts(it.days)}</small>
          ${have ? `<em class="owned">Owned${ends ? ` until ${until(ends)}` : ''}</em>`
            : features.includes('plus') && !it.sku.startsWith('plus') ? '<em class="owned">Included in your Sawari Plus</em>'
            : state.open ? buyBtn(it) : `<em class="owned">${price(it)}</em>`}</div>`;
      }).join('');
    } catch {
      packs.innerHTML = '<p>The shop is unavailable right now. Everything free still works.</p>';
      // nothing to buy, so nothing to sign in for
      packsWrap.classList.remove('locked');
      gate.hidden = true;
      packs.inert = false;
    }
  };

  el.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-coupon-form]');
    if (!f) return;
    e.preventDefault();
    const code = f.code.value.trim();
    if (!code) return f.code.focus();
    if (!(await currentUser().catch(() => null))) {
      couponMsg = 'Sign in first, then apply your code.';
      signIn();
      return render();
    }
    f.querySelector('button').disabled = true;
    f.querySelector('.coupon-msg')?.remove();
    f.insertAdjacentHTML('beforeend', `<small class="coupon-msg">${loadingLine('Checking your code…')}</small>`);
    try {
      coupon = await checkCoupon(code);
      couponMsg = '';
      sendEvent('coupon_apply', { percent: coupon.percent });
    } catch (err) {
      coupon = null;
      couponMsg = err.message;
    }
    render();
  });

  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-coupon-remove]')) {
      coupon = null;
      render();
    }
    if (e.target.closest('[data-signin]')) signIn();
    if (e.target.closest('[data-signout]')) {
      await signOut();
      render();
    }
    const b = e.target.closest('[data-buy]');
    if (b) {
      sendEvent('buy_click', { sku: b.dataset.buy });
      b.disabled = true;
      premiumNote(el, 'Opening the payment window…');
      try {
        const code = coupon && coupon.prices[b.dataset.buy] !== undefined ? coupon.code : undefined;
        const f = await buy(b.dataset.buy, code);
        premiumNote(el, f ? 'Thank you! Your pack is unlocked.' : '');
        if (f && code) coupon = null; // used: apply it again for another pack if it allows
        render();
      } catch (err) {
        premiumNote(el, err.message);
      } finally {
        b.disabled = false;
      }
    }
  });
  render();
  // back from paying on Cashfree's own page (play.html?paid=<order>#premium)
  finishReturnedPayment()
    .then((f) => {
      if (!f) return;
      premiumNote(el, 'Thank you! Your pack is unlocked.');
      render();
    })
    .catch((err) => premiumNote(el, err.body?.pending ? 'Your payment is still being confirmed. Your pack will unlock in a few minutes; reload this page to check.' : err.message));
}

// Phones: the whole screen, held sideways (Android allows both from a tap; iPhones
// ignore them, and the game asks to turn the phone if it is upright).
function landscapeFullscreen() {
  const d = document.documentElement;
  const go = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : null;
  Promise.resolve(go)
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => {});
}

function loading(text) {
  const el = document.createElement('div');
  el.className = 'loading';
  el.innerHTML = `<div class="box">${loaderHtml(text)}</div>`;
  app.appendChild(el);
  return el;
}

// Every drive is a new session built from a fresh copy of the route data: the download
// is kept (as text), but building the world writes into the objects it is given, so a
// second drive must never reuse the first one's.
async function loadWorld(id) {
  if (!cache.has(id)) {
    const res = await fetch(`data/${id}.json`);
    if (!res.ok) throw new Error(`Could not load route data (HTTP ${res.status})`);
    cache.set(id, await res.text());
  }
  return JSON.parse(cache.get(id));
}

// can this browser draw 3D at all?
function webgl() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- guided lessons (start page)
// the lessons are a sequence, so they are drawn as stops along one road, not as route cards
function lessonStopHtml(l, done, next) {
  const n = lessonNumber(l);
  const r = index.routes.find((x) => x.id === l.route);
  const open = canLesson(l);
  const len = lessonLength(l) >= 1000 ? `${(lessonLength(l) / 1000).toFixed(1)} km` : `${lessonLength(l)} m`;
  const status = done?.passed ? `<span class="st ok">Passed · ${done.best}</span>` : !open ? '<span class="st lk">Sign in</span>' : done ? `<span class="st">Best ${done.best}</span>` : next ? '<span class="st up">Up next</span>' : '';
  const cls = ['lesson-stop', done?.passed ? 'passed' : '', next ? 'next' : '', open ? '' : 'locked'].filter(Boolean).join(' ');
  return `<li><button type="button" class="${cls}" data-lesson="${l.id}" aria-label="Lesson ${n}: ${esc(l.title)}${done?.passed ? ', passed' : !open ? ', sign in to start' : ''}">
    <span class="milestone" aria-hidden="true">${done?.passed ? '✓' : n}</span>
    ${lessonIcon(l.id)}
    <span class="stop-body"><b>${esc(l.title)}</b><span class="ls">${esc(l.skill)}</span><span class="lm">${esc(l.place || r?.name || '')} · ${len}</span></span>
    ${status}<span class="go" aria-hidden="true">›</span></button></li>`;
}
function lessonsInner() {
  const prog = lessonProgress();
  const passed = LESSONS.filter((l) => prog[l.id]?.passed).length;
  const next = LESSONS.find((l) => !prog[l.id]?.passed && canLesson(l));
  return `<div class="lesson-head">
      <div><h2>Guided lessons</h2><p>Short drives round a practice town, one skill each, the same lessons whichever city you choose. A coach tells you what is coming; pass with a score of ${PASS_SCORE} and no key faults.</p></div>
      <div class="lesson-progress" aria-label="${passed} of ${LESSONS.length} lessons passed"><b>${passed} of ${LESSONS.length} passed</b><span class="bar"><i style="width:${Math.round((passed / LESSONS.length) * 100)}%"></i></span></div>
    </div>
    ${lessonBadgeStrip(prog)}
    ${CHAPTERS.map((c, ci) => {
      const ls = LESSONS.filter((l) => l.chapter === c.id);
      const done = ls.filter((l) => prog[l.id]?.passed).length;
      return `<h3 class="lesson-chapter"><span>Chapter ${ci + 1}: ${esc(c.name)}</span><small>${done} of ${ls.length}</small></h3>
    <ol class="lesson-road" data-lessons start="${lessonNumber(ls[0])}">${ls.map((l) => lessonStopHtml(l, prog[l.id], l === next)).join('')}</ol>`;
    }).join('')}
    ${accountsEnabled && !signedIn ? `<p class="lesson-free">Lesson 1 needs no sign-in. Lessons 2 to ${LESSONS.length} are free too: just sign in with Google.</p>` : ''}`;
}
// the lesson badges: earned ones in their metal, the rest grey with how far along they are
function lessonBadgeStrip(prog) {
  const all = lessonBadges(prog);
  const got = all.filter((b) => b.earned).length;
  return `<details class="lesson-badges" ${got ? '' : 'open'}>
    <summary><b>Lesson badges</b> <span>${got} of ${all.length} earned</span></summary>
    <ul>${all.map((b) => `<li class="${b.earned ? 'got' : ''}" title="${esc(b.desc)}">${medalSvg(b, 46)}<span><b>${esc(b.name)}</b><small>${b.earned ? 'Earned' : `${b.progress} of ${b.goal}`} · ${esc(b.desc)}</small></span></li>`).join('')}</ul>
  </details>`;
}
function lessonsSection() {
  return `<div class="lessons-wrap" data-lessons-wrap>${lessonsInner()}</div>`;
}
function paintLessons(el) {
  const box = el.querySelector('[data-lessons-wrap]');
  if (!box) return;
  box.innerHTML = lessonsInner();
  const prog = lessonProgress();
  const count = el.querySelector('[data-lessons-count]');
  if (count) count.textContent = `${LESSONS.filter((l) => prog[l.id]?.passed).length}/${LESSONS.length}`;
}

// a lesson's introduction: what it teaches, how to pass, and Start (or why it is locked)
function openLesson(l) {
  if (!l) return;
  const n = lessonNumber(l);
  const r = index.routes.find((x) => x.id === l.route);
  const open = canLesson(l);
  const when = { morning: 'in the morning', noon: 'at midday', evening: 'in the evening', night: 'at night' }[l.time];
  const traffic = { off: 'no traffic', low: 'light traffic', medium: 'normal traffic', high: 'busy traffic', dense: 'dense traffic' }[l.traffic];
  const pass = [...l.keys.map((k) => CHECKS[k]), `A score of ${PASS_SCORE} or more`];
  document.querySelector('.lesson-overlay')?.remove();
  const o = document.createElement('div');
  o.className = 'overlay signin-overlay lesson-overlay';
  o.innerHTML = `<div class="dialog lesson-dialog" role="dialog" aria-modal="true" aria-labelledby="lesson-title">
    <button type="button" class="dialog-x" aria-label="Close" title="Close" data-close>×</button>
    <h2 id="lesson-title">Lesson ${n}: ${esc(l.title)}</h2>
    <p class="sub">${esc(l.place || r?.name || '')}, ${esc(r?.area || '')} · ${when}, ${traffic}</p>
    <p>${esc(l.about)}</p>
    <h3>What to do</h3><ul>${l.tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    <h3>To pass</h3><ul>${pass.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
    ${open ? '' : `<p class="lesson-lock">Lessons 2 to ${LESSONS.length} are free: just sign in with your Google account. Lesson 1 is open without signing in.</p>`}
    <div class="actions">${open ? '<button type="button" class="primary" data-go>Start lesson</button>' : '<button type="button" class="primary" data-signin>Sign in with Google</button>'}<button type="button" class="secondary" data-close>Not now</button></div>
  </div>`;
  o.addEventListener('click', (e) => {
    if (e.target === o || e.target.closest('[data-close]')) o.remove();
    if (e.target.closest('[data-signin]')) {
      // back on this lesson's introduction once they have signed in
      try {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify({ lesson: l.id }));
      } catch {
        /* no storage: they pick it again after signing in */
      }
      e.target.closest('[data-signin]').disabled = true;
      signIn('/play.html');
    }
    if (e.target.closest('[data-go]')) {
      if (!allowed('route', l.route) || !allowed('vehicle', settings.vehicle)) { o.remove(); return askSignIn({ route: l.route, vehicle: settings.vehicle }); }
      o.remove();
      startLesson(l);
    }
  });
  o.addEventListener('keydown', (e) => { if (e.key === 'Escape') o.remove(); e.stopPropagation(); });
  document.body.appendChild(o);
  o.querySelector('[data-go], [data-signin], [data-close]:not(.dialog-x)')?.focus();
}

function startLesson(l) {
  settings.features = cachedFeatures();
  if (TOUCH) landscapeFullscreen();
  saveSettings(settings);
  document.querySelector('.menu')?.remove();
  play(l.route, l);
}

let starting = false;
async function play(id, lesson = null) {
  if (starting) return; // a double tap on Start driving starts one drive, not two
  starting = true;
  if (game) {
    // never two drives at once: the old one is shut down completely first
    game.dispose();
    game = null;
  }
  const meta = index.routes.find((r) => r.id === id);
  const l = loading(`Building ${meta ? meta.name : 'route'}…`);
  try {
    const t0 = performance.now();
    if (!webgl()) {
      track('webgl_unsupported', { route: id, device: TOUCH ? 'touch' : 'keyboard' });
      throw new Error('this browser or device cannot show 3D graphics (WebGL is off or not supported)');
    }
    const world = await loadWorld(id);
    // the city whose language the boards and voice use: the route's own, or for the practice
    // town (which belongs to no city) the player's chosen one
    setCity(world.city && world.city !== 'none' ? world.city : settings.city);
    // a lesson drives its own stretch of the route, at its own time of day and traffic, with
    // the guides on (the player's saved choices are left as they were)
    let s = settings;
    if (lesson) {
      addLessonBumps(world, lesson.bumps);
      if (lesson.data) {
        // its own drive line on this world's roads (tools/lesson-routes.mjs)
        const res = await fetch(`data/lessons/${lesson.data}.json`);
        if (!res.ok) throw new Error(`Could not load the lesson (HTTP ${res.status})`);
        world.route = (await res.json()).route;
      } else world.route = sliceRoute(world.route, lesson.from, lesson.to);
      s = { ...settings, time: lesson.time, traffic: lesson.traffic, guides: 'on', mode: 'practice', challenge: null, lesson };
    }
    await new Promise((r) => setTimeout(r, 30)); // let the loading screen paint
    game = new Game(app, world, s, (action) => {
      game.dispose();
      game = null;
      const next = lesson && LESSONS[lessonNumber(lesson)];
      if (action === 'restart') play(id, lesson);
      else if (action === 'next' && next && canLesson(next)) play(next.route, next);
      else if (action === 'next' && next) { menu(); openLesson(next); }
      else menu();
    });
    const g = game;
    await g.warmUp();
    if (game !== g) return; // closed while it was getting ready
    game.start();
    track('route_loaded', { route: id, load_ms: Math.round(performance.now() - t0), device: TOUCH ? 'touch' : 'keyboard' });
    if (lesson) track('lesson_start', { lesson: lesson.id, route: id, vehicle: settings.vehicle, device: TOUCH ? 'touch' : 'keyboard' });
    else track('drive_start', { route: id, vehicle: settings.vehicle, time_of_day: settings.time, traffic: settings.traffic, device: TOUCH ? 'touch' : 'keyboard', challenge: settings.challenge?.route === id, mode: settings.mode === 'test' ? 'test' : 'practice' });
    if (import.meta.env.DEV) window.__game = game; // handle for automated browser tests
  } catch (err) {
    console.error(err);
    alert(`Sorry, the route could not be loaded: ${err.message}`);
    menu();
  } finally {
    l.remove();
    starting = false;
  }
}

// Coming back to this page with the browser's Back or Forward button can restore it as
// it was left, mid-drive and with its sound already shut down: load it afresh instead,
// so every visit starts a new session.
addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});

async function boot() {
  document.getElementById('boot-loader')?.remove();
  const l = loading('Loading routes…');
  try {
    const res = await fetch('data/routes.json');
    index = await res.json();
    // a link to a route opens its city; otherwise the city chosen last time
    const linked = wanted && index.routes.find((r) => r.id === wanted);
    if (linked && !linked.hidden) settings.city = cityOf(linked);
    chooseCity(settings.city);
    menu();
    if (params.get('feedback') === '1') openFeedback({ where: 'website link' });
    // development only: ?autostart=1 skips the menu (automated browser checks)
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('autostart') === '1') {
      document.querySelector('.menu')?.remove();
      const l = lessonById(params.get('lesson'));
      l ? play(l.route, l) : play(wanted || settings.route);
    }
  } catch (err) {
    l.innerHTML = `<div class="box">Could not load the route list. Run <kbd>npm run build-data</kbd> first.</div>`;
    return;
  }
  l.remove();
}

boot();
