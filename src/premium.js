// Sawari accounts and premium in the browser: Google sign-in (Supabase Auth), the player's
// saved drives, what the player owns, and buying a pack through Cashfree's checkout. The backend is
// a separate project (sawari-api) at VITE_API_URL. Without the three VITE_ settings there are
// no accounts: sign-in, premium and the route locks all stay off and every route is open.
// With them, each city's free route (cities.js) in the car is open without signing in; a free Google sign-in
// opens every route and vehicle.

import { loaderHtml } from './loader.js';
import { mergeLessonProgress } from './lessons.js';

const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const SB_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const premiumEnabled = Boolean(API && SB_URL && SB_KEY);
export const accountsEnabled = premiumEnabled;

// Who is signed in, remembered by this browser so pages can show the avatar at once (the
// website's pages read it without loading the sign-in library). Cleared on sign-out.
const ACCOUNT_KEY = 'sawari-account';
export function accountHint() {
  try {
    const a = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null');
    return a && a.email ? a : null;
  } catch {
    return null;
  }
}
function saveAccount(a) {
  try {
    if (a) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(a));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {
    /* no storage */
  }
  // every account corner on the page repaints (accountMenu.js)
  window.dispatchEvent(new CustomEvent('sawari-account'));
}

const FEATURES_KEY = 'sawari-features';
const OWNED_KEY = 'sawari-owned'; // [{ sku, expires }] from the last check, for the shop cards

let sb = null;
async function client() {
  if (!sb) {
    const { createClient } = await import('@supabase/supabase-js');
    sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  }
  return sb;
}

/** The signed-in player ({ email, name, avatar, token }) or null. Also finishes a Google
 *  sign-in on return. */
export async function currentUser() {
  if (!premiumEnabled) return null;
  const { data } = await (await client()).auth.getSession();
  const u = data.session?.user;
  if (!u) {
    saveAccount(null);
    return null;
  }
  const m = u.user_metadata || {};
  const user = { email: u.email || '', name: m.full_name || m.name || '', avatar: m.avatar_url || m.picture || '', token: data.session.access_token };
  // keep the profile bits (username, chosen avatar) already remembered for this account
  const known = accountHint();
  saveAccount({ ...(known?.email === user.email ? known : {}), email: user.email, photo: user.avatar, name: known?.email === user.email && known.name ? known.name : user.name });
  return user;
}

/** Google sign-in; comes back to this page (or `returnTo`, a path on this site). */
export async function signIn(returnTo) {
  const path = returnTo && /^\/[\w./-]*$/.test(returnTo) ? returnTo : location.pathname;
  await (await client()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + path } });
}

export async function signOut() {
  await (await client()).auth.signOut();
  saveAccount(null);
  saveFeatures([]);
  saveOwned([]);
}

/** Saves a drive to the player's account (nothing happens when signed out). */
export async function recordPlay(play) {
  if (!premiumEnabled) return false;
  try {
    const user = await currentUser();
    if (!user) return false;
    const res = await fetch(API + '/api/plays', {
      method: 'POST',
      keepalive: true, // still arrives if the page is closing
      headers: { 'content-type': 'application/json', authorization: `Bearer ${user.token}` },
      body: JSON.stringify(play),
    });
    // { saved, newBadges, streak } when saved
    return res.ok ? await res.json().catch(() => ({ saved: true })) : false;
  } catch {
    /* saving a drive must never get in the way of the game */
    return false;
  }
}

/** The player's saved drives: { totals, best: [...], plays: [...] }. */
export const myPlays = () => api('/api/plays');

/** The player's profile answer: { profile (null until they choose a username), google, suggestedCountry }.
 *  Also remembers the username and avatar for the account corner. */
export async function getProfile() {
  const d = await api('/api/players/profile');
  rememberProfile(d.profile);
  return d;
}
/** Creates or edits the profile; resolves with the saved profile. */
export async function saveProfile(p) {
  const { profile } = await api('/api/players/profile', { method: 'PUT', body: JSON.stringify(p) });
  rememberProfile(profile);
  return profile;
}
function rememberProfile(profile) {
  const a = accountHint();
  if (!a) return;
  if (profile) saveAccount({ ...a, username: profile.username, avatar: profile.avatar, name: profile.display_name || a.name, country: profile.country, city: profile.city });
  else saveAccount({ ...a, username: null, avatar: 'google' });
}
/** Is a username free? { ok, reason } */
export const checkUsername = (name) => api(`/api/players/username?name=${encodeURIComponent(name)}`);
/** A route's leaderboard: { rows: [...], me, total } (public; signed in adds your own place). */
export const leaderboard = ({ route, country = '', city = '', period = 'week', limit = 50 }) =>
  api(`/api/players/leaderboard?route=${encodeURIComponent(route)}&country=${encodeURIComponent(country)}&city=${encodeURIComponent(city)}&period=${period}&limit=${limit}`);

/** What the player owns and until when, from the last check: [{ sku, expires }]. */
export function cachedOwned() {
  try {
    const o = JSON.parse(localStorage.getItem(OWNED_KEY) || '[]');
    return Array.isArray(o) ? o : [];
  } catch {
    return [];
  }
}
function saveOwned(o) {
  try {
    localStorage.setItem(OWNED_KEY, JSON.stringify(o));
  } catch {
    /* no storage */
  }
}

/** Features remembered from the last check, so the game starts instantly (even offline). */
export function cachedFeatures() {
  try {
    const f = JSON.parse(localStorage.getItem(FEATURES_KEY) || '[]');
    return Array.isArray(f) ? f : [];
  } catch {
    return [];
  }
}
function saveFeatures(f) {
  try {
    localStorage.setItem(FEATURES_KEY, JSON.stringify(f));
  } catch {
    /* no storage */
  }
}

export const owns = (features, f) => features.includes('plus') || features.includes(f);

async function api(path, init = {}) {
  const user = await currentUser();
  const res = await fetch(API + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(user ? { authorization: `Bearer ${user.token}` } : {}), ...(init.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(body.error || 'Something went wrong. Please try again.'), { body, status: res.status });
  return body;
}

/** Asks the backend what the player owns now; remembers it. */
export async function refreshFeatures() {
  if (!premiumEnabled || !(await currentUser())) return cachedFeatures();
  const { features = [], owned = [] } = await api('/api/entitlements');
  saveFeatures(features);
  saveOwned(owned);
  return features;
}

export const catalog = () => api('/api/catalog').then((b) => b.items || []);
/** The shop with its state: { items, shop: { open, closedMessage, payments, pausedMessage } }. */
export const shop = () => api('/api/catalog').then((b) => ({ items: b.items || [], shop: b.shop || { open: true } }));

/** Checks a coupon code for this player: { code, percent, prices: { sku: paise } }, or throws why not. */
export const checkCoupon = (code) => api('/api/order', { method: 'POST', body: JSON.stringify({ coupon: code, check: true }) });

function loadScript(src, global) {
  if (window[global]) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => fail(new Error('Could not load the payment window. Check your connection.'));
    document.head.appendChild(s);
  });
}

// ---------- Cashfree ----------
// Cashfree asks for the buyer's mobile number (for the payment and its receipt). It is asked
// for once, kept in this browser only, and sent to Cashfree with each order.
const PHONE_KEY = 'sawari-pay-phone';
const PHONE_CSS = `
.pay-phone { position: fixed; inset: 0; z-index: 2147483646; display: grid; place-items: center; padding: 16px; background: rgba(6, 10, 14, 0.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
.pay-phone form { position: relative; width: min(400px, 100%); background: #141d26; color: #eef2f6; border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 16px; padding: 22px; font: 15px/1.5 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5); }
.pay-phone h2 { margin: 0 34px 6px 0; font-size: 19px; }
.pay-phone p { margin: 0 0 14px; color: #b9c3cd; font-size: 14px; }
.pay-phone label { display: block; font-size: 13px; color: #b9c3cd; margin-bottom: 6px; }
.pay-phone .row { display: flex; align-items: center; border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 10px; background: rgba(255, 255, 255, 0.05); }
.pay-phone .row:focus-within { border-color: #f2a93b; }
.pay-phone .row span { padding: 0 4px 0 12px; color: #b9c3cd; }
.pay-phone input { flex: 1; min-width: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 17px; letter-spacing: 0.04em; padding: 11px 12px 11px 4px; outline: none; }
.pay-phone .err { min-height: 1.3em; margin: 6px 0 0; color: #f6a39a; font-size: 13px; }
.pay-phone .actions { display: flex; gap: 10px; margin-top: 12px; }
.pay-phone button { font: inherit; font-weight: 600; border-radius: 10px; padding: 10px 18px; border: 0; cursor: pointer; }
.pay-phone .go { background: #f2a93b; color: #1b1306; }
.pay-phone .no { background: rgba(255, 255, 255, 0.08); color: inherit; }
.pay-phone .x { position: absolute; top: 12px; right: 12px; width: 34px; height: 34px; padding: 0; border-radius: 50%; background: rgba(255, 255, 255, 0.08); color: inherit; font-size: 20px; line-height: 1; }
`;
const cleanPhone = (v) => {
  const d = String(v || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};
const savedPhone = () => {
  try {
    return cleanPhone(localStorage.getItem(PHONE_KEY));
  } catch {
    return null;
  }
};
/** Asks for the mobile number; resolves with 10 digits, or null if they close it. */
function askPhone(message) {
  if (!document.getElementById('pay-phone-css')) {
    const st = document.createElement('style');
    st.id = 'pay-phone-css';
    st.textContent = PHONE_CSS;
    document.head.appendChild(st);
  }
  return new Promise((resolve) => {
    const o = document.createElement('div');
    o.className = 'pay-phone';
    o.innerHTML = `<form role="dialog" aria-modal="true" aria-labelledby="pay-phone-title" novalidate>
      <button type="button" class="x" aria-label="Close" title="Close" data-no>×</button>
      <h2 id="pay-phone-title">Your mobile number</h2>
      <p>${message || 'Cashfree, our payment partner, needs it for the payment and its receipt. We only pass it to them.'}</p>
      <label for="pay-phone-input">Mobile number</label>
      <div class="row"><span>+91</span><input id="pay-phone-input" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="14" placeholder="98765 43210" value="${savedPhone() || ''}" /></div>
      <p class="err" role="alert"></p>
      <div class="actions"><button type="submit" class="go">Continue to payment</button><button type="button" class="no" data-no>Cancel</button></div>
    </form>`;
    const input = o.querySelector('input');
    const close = (v) => {
      o.remove();
      resolve(v);
    };
    o.addEventListener('click', (e) => {
      if (e.target === o || e.target.closest('[data-no]')) close(null);
    });
    o.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') close(null);
    });
    o.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      const p = cleanPhone(input.value);
      if (!p) {
        o.querySelector('.err').textContent = 'Enter a 10-digit Indian mobile number.';
        input.focus();
        return;
      }
      try {
        localStorage.setItem(PHONE_KEY, p);
      } catch {
        /* no storage: asked again next time */
      }
      close(p);
    });
    document.body.appendChild(o);
    input.focus();
  });
}

/** Asks the backend whether a Cashfree order is paid, a few times (it can take a moment). */
async function confirmCashfree(orderId, tries = 6) {
  for (let i = 0; ; i++) {
    try {
      return await api('/api/verify', { method: 'POST', body: JSON.stringify({ orderId }) });
    } catch (err) {
      if (!err.body?.pending || i >= tries - 1) throw err;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

/**
 * Back on the site after paying on Cashfree's own page (when the popup could not open):
 * play.html?paid=<order id>. Confirms the payment and resolves with the player's features,
 * or null if there was nothing to finish.
 */
export async function finishReturnedPayment() {
  const url = new URL(location.href);
  const orderId = url.searchParams.get('paid');
  if (!orderId || !premiumEnabled) return null;
  url.searchParams.delete('paid');
  history.replaceState(null, '', url.pathname + url.search + url.hash);
  if (!(await currentUser())) return null;
  showPayLoader('Confirming your payment…', 'Please don’t close this page');
  try {
    const e = await confirmCashfree(orderId);
    saveFeatures(e.features || []);
    saveOwned(e.owned || []);
    hidePayLoader();
    showThankYou(e.receipt);
    return e.features || [];
  } finally {
    hidePayLoader();
  }
}

function payWithCashfree(order) {
  return new Promise((resolve, reject) => {
    const done = (fn) => (v) => { hidePayLoader(); fn(v); };
    resolve = done(resolve);
    reject = done(reject);
    const cashfree = window.Cashfree({ mode: order.mode === 'production' ? 'production' : 'sandbox' });
    // the popup opens over the page; the loader steps aside for it
    hidePayLoader();
    cashfree.checkout({ paymentSessionId: order.paymentSessionId, redirectTarget: '_modal' }).then(async (result) => {
      // closed, failed or finished: the server decides whether it was paid
      showPayLoader('Confirming your payment…', 'Please don’t close this page');
      try {
        const e = await confirmCashfree(order.orderId, result?.paymentDetails ? 6 : 1);
        saveFeatures(e.features || []);
        saveOwned(e.owned || []);
        resolve(e.features || []);
        showThankYou(e.receipt);
      } catch (err) {
        if (err.body?.pending) {
          // not paid: closed by the player, or the payment failed
          const msg = result?.error?.message || '';
          if (!result?.error || /close|cancel|drop/i.test(msg)) resolve(null);
          else reject(new Error(`${msg.replace(/\.$/, '')}. You have not been charged.`));
        } else reject(err);
      }
    }, (err) => reject(new Error(err?.message || 'The payment window could not open. Please try again.')));
  });
}


// ---------- Thank you ----------
// After a pack is paid for (or given by a 100% coupon): a burst of confetti and a receipt card
// with what was bought, what was paid and the ids to quote if the player writes to us.
const THANKS_CSS = `
.pay-thanks { position: fixed; inset: 0; z-index: 2147483646; display: grid; place-items: center; padding: 16px; overflow-y: auto;
  background: rgba(6, 10, 14, 0.72); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: pay-in 0.2s ease-out; }
.pay-thanks .ticket { position: relative; width: min(420px, 100%); color: #eef2f6; background: #141d26; border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.12); box-shadow: 0 24px 70px rgba(0, 0, 0, 0.55); font: 15px/1.5 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  animation: thanks-pop 0.42s cubic-bezier(0.2, 1.3, 0.4, 1); }
.pay-thanks .top { padding: 26px 24px 20px; text-align: center; }
.pay-thanks .seal { width: 64px; height: 64px; margin: 0 auto 12px; display: grid; place-items: center; border-radius: 50%; background: #f2a93b; color: #1b1306; box-shadow: 0 0 0 7px rgba(242, 169, 59, 0.18); }
.pay-thanks h2 { margin: 0; font-size: 25px; line-height: 1.2; }
.pay-thanks .lead { margin: 6px 0 0; color: #c9d2db; }
.pay-thanks .lead strong { color: #fff; }
.pay-thanks .tear { position: relative; height: 0; border-top: 2px dashed rgba(255, 255, 255, 0.16); margin: 0 18px; }
.pay-thanks dl { margin: 0; padding: 16px 24px 4px; display: grid; grid-template-columns: auto 1fr; gap: 9px 16px; font-size: 14px; }
.pay-thanks dt { color: #9eabb8; }
.pay-thanks dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.pay-thanks dd.big { font-size: 17px; font-weight: 700; color: #fff; }
.pay-thanks dd.id { font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace; font-size: 13px; user-select: all; }
.pay-thanks .test { margin: 12px 24px 0; padding: 8px 12px; border-radius: 10px; background: rgba(120, 180, 255, 0.12); color: #bcd8ff; font-size: 13px; }
.pay-thanks .foot { margin: 12px 24px 0; color: #9eabb8; font-size: 13px; }
.pay-thanks .foot a { color: #f2c27a; }
.pay-thanks .actions { display: flex; gap: 10px; padding: 16px 24px 22px; }
.pay-thanks .actions button { flex: 1; font: inherit; font-weight: 600; border-radius: 10px; padding: 11px 14px; border: 0; cursor: pointer; }
.pay-thanks .go { background: #f2a93b; color: #1b1306; }
.pay-thanks .copy { background: rgba(255, 255, 255, 0.08); color: inherit; }
.pay-thanks button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.pay-thanks .x { position: absolute; top: 12px; right: 12px; width: 34px; height: 34px; padding: 0; border: 0; border-radius: 50%; background: rgba(255, 255, 255, 0.08); color: inherit; font-size: 20px; line-height: 1; cursor: pointer; }
.pay-confetti { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 2147483647; pointer-events: none; }
@keyframes thanks-pop { from { opacity: 0; transform: translateY(14px) scale(0.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .pay-thanks, .pay-thanks .ticket { animation: none; } }
`;

const rupees = (paise, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: paise % 100 ? 2 : 0 }).format(paise / 100);
const when = (iso, withTime = true) =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Confetti from both lower corners, falling over the page for a few seconds. */
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  c.className = 'pay-confetti';
  c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = innerWidth, H = innerHeight;
  c.width = W * dpr;
  c.height = H * dpr;
  ctx.scale(dpr, dpr);
  const colours = ['#f2a93b', '#ffd27a', '#ffffff', '#4cc38a', '#5aa9ff', '#ff6b6b', '#c58cff'];
  const n = W < 600 ? 110 : 180;
  const bits = [];
  for (let i = 0; i < n; i++) {
    const left = i % 2 === 0;
    // up and in towards the middle, from each corner
    const angle = -Math.PI / 2 + (left ? 0.35 : -0.35) + (Math.random() - 0.5) * 0.7;
    const speed = (0.55 + Math.random() * 0.6) * Math.min(H, 900) * 1.9;
    bits.push({
      x: left ? -10 : W + 10, y: H * 0.92,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 6, h: 9 + Math.random() * 9, round: Math.random() < 0.25,
      rot: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 12, flip: Math.random() * Math.PI, flipSpeed: 6 + Math.random() * 8,
      colour: colours[i % colours.length], delay: Math.random() * 0.25,
    });
  }
  const start = performance.now();
  let last = start;
  const LIFE = 4.2;
  const frame = (now) => {
    const t = (now - start) / 1000;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = t > LIFE - 0.8 ? Math.max(0, (LIFE - t) / 0.8) : 1;
    for (const b of bits) {
      if (t < b.delay) continue;
      b.vy += 1400 * dt; // gravity
      b.vx *= 1 - 1.6 * dt; // air
      b.vy *= 1 - 1.6 * dt;
      b.x += (b.vx + Math.sin(t * 3 + b.flip) * 30) * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
      b.flip += b.flipSpeed * dt;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.scale(1, Math.cos(b.flip));
      ctx.fillStyle = b.colour;
      if (b.round) {
        ctx.beginPath();
        ctx.arc(0, 0, b.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    if (t < LIFE) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

/** The thank-you card for a receipt from the backend. */
export function showThankYou(r) {
  if (!r) return;
  if (!document.getElementById('pay-thanks-css')) {
    const st = document.createElement('style');
    st.id = 'pay-thanks-css';
    st.textContent = THANKS_CSS;
    document.head.appendChild(st);
  }
  document.querySelector('.pay-thanks')?.remove();
  const free = r.amount === 0;
  const rows = [
    ['Pack', esc(r.name)],
    [free ? 'Paid' : 'Amount paid', free ? `Free with coupon ${esc(r.coupon)}` : rupees(r.amount, r.currency), 'big'],
    ...(r.coupon && !free ? [['Coupon', esc(r.coupon)]] : []),
    ['Valid', r.expiresAt ? `Until ${when(r.expiresAt, false)}` : 'For life'],
    ['Date', r.paidAt ? when(r.paidAt) : when(new Date().toISOString())],
    ...(r.paymentId ? [['Transaction ID', esc(r.paymentId), 'id']] : []),
    ['Order ID', esc(r.orderId), 'id'],
  ];
  const text = [
    'Sawari purchase', ...rows.map(([k, v]) => `${k}: ${String(v).replace(/&#(\d+);/g, (_, d) => String.fromCharCode(d))}`),
    ...(r.test ? ['Test payment: no real money was taken.'] : []),
  ].join('\n');
  const o = document.createElement('div');
  o.className = 'pay-thanks';
  o.innerHTML = `<div class="ticket" role="dialog" aria-modal="true" aria-labelledby="pay-thanks-title" aria-describedby="pay-thanks-lead">
    <button type="button" class="x" aria-label="Close" title="Close" data-close>×</button>
    <div class="top">
      <div class="seal" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>
      <h2 id="pay-thanks-title">Thank you!</h2>
      <p class="lead" id="pay-thanks-lead"><strong>${esc(r.name)}</strong> is unlocked on your account, on every device you sign in on.</p>
    </div>
    <div class="tear" aria-hidden="true"></div>
    <dl>${rows.map(([k, v, cls]) => `<dt>${k}</dt><dd${cls ? ` class="${cls}"` : ''}>${v}</dd>`).join('')}</dl>
    ${r.test ? '<p class="test">Test payment: no real money was taken.</p>' : ''}
    <p class="foot">Keep these details. If you need help with this purchase, <a href="/contact.html" target="_blank" rel="noopener">contact us</a> with the order ID.</p>
    <div class="actions"><button type="button" class="go" data-close>Start driving</button><button type="button" class="copy" data-copy>Copy details</button></div>
  </div>`;
  const opener = document.activeElement;
  const close = () => {
    o.remove();
    document.querySelector('.pay-confetti')?.remove();
    opener?.focus?.();
  };
  o.addEventListener('click', async (e) => {
    if (e.target === o || e.target.closest('[data-close]')) return close();
    const copy = e.target.closest('[data-copy]');
    if (copy) {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = 'Copied';
      } catch {
        copy.textContent = 'Could not copy';
      }
      setTimeout(() => (copy.textContent = 'Copy details'), 2000);
    }
  });
  o.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
    // keep Tab inside the card
    if (e.key === 'Tab') {
      const f = [...o.querySelectorAll('button, a')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) (e.preventDefault(), f.at(-1).focus());
      else if (!e.shiftKey && i === f.length - 1) (e.preventDefault(), f[0].focus());
    }
  });
  document.body.appendChild(o);
  o.querySelector('.go').focus();
  confetti();
}

// A full-screen loader while the payment window gets ready (and while a payment is confirmed):
// the page behind is darkened and blurred, so it's clear something is happening.
const LOADER_CSS = `
.pay-loader { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; background: rgba(6, 10, 14, 0.72);
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: pay-in 0.18s ease-out; }
.pay-loader .box { display: grid; justify-items: center; gap: 14px; color: #eef2f6; font: 600 16px/1.4 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; text-align: center; padding: 24px; }
@keyframes pay-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .pay-loader { animation: none; } }
`;
let loaderEl = null;
function showPayLoader(text, sub = 'Secure payment by Cashfree') {
  if (!document.getElementById('pay-loader-css')) {
    const st = document.createElement('style');
    st.id = 'pay-loader-css';
    st.textContent = LOADER_CSS;
    document.head.appendChild(st);
  }
  if (!loaderEl) {
    loaderEl = document.createElement('div');
    loaderEl.className = 'pay-loader';
    loaderEl.setAttribute('role', 'status');
    loaderEl.setAttribute('aria-live', 'polite');
    // keys pressed while it shows don't reach the game or the page
    loaderEl.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(loaderEl);
  }
  loaderEl.innerHTML = `<div class="box">${loaderHtml(text, sub)}</div>`;
}
function hidePayLoader() {
  loaderEl?.remove();
  loaderEl = null;
}

/** Buys a pack, with a coupon code if given. Resolves with the player's features after payment
 * (at once for a 100% code), or null if they close the payment window. */
export async function buy(sku, coupon) {
  if (!(await currentUser())) {
    await signIn();
    return null;
  }
  if (coupon) showPayLoader('Checking your coupon…', 'One moment');
  else showPayLoader('Opening the payment window…');
  let order;
  try {
    let phone = savedPhone();
    for (;;) {
      try {
        order = await api('/api/order', { method: 'POST', body: JSON.stringify({ sku, ...(coupon ? { coupon } : {}), ...(phone ? { phone } : {}) }) });
        break;
      } catch (err) {
        // Cashfree needs a mobile number: ask, then try again (or stop if they close it)
        if (!err.body?.needsPhone) throw err;
        hidePayLoader();
        phone = await askPhone(phone ? 'That number was not accepted. Enter your 10-digit mobile number.' : '');
        if (!phone) return null;
        showPayLoader('Opening the payment window…');
      }
    }
    if (order.free) {
      // a 100% coupon: the pack is already yours, no payment window
      hidePayLoader();
      saveFeatures(order.features || []);
      saveOwned(order.owned || []);
      showThankYou(order.receipt);
      return order.features || [];
    }
    if (coupon) showPayLoader('Opening the payment window…');
    await loadScript('https://sdk.cashfree.com/js/v3/cashfree.js', 'Cashfree');
  } catch (err) {
    hidePayLoader();
    throw err;
  }
  return payWithCashfree(order);
}

// ---------- lesson progress on the account ----------
// Kept in the player's own account details (Supabase user metadata), so passed lessons and
// lesson badges follow them to every device. Resolves with this browser's progress merged with
// the account's, and saves the merge back when the account was behind.
const stable = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, Object.keys(o[k] || {}).sort().map((f) => [f, o[k][f]])]));
export async function syncLessons(local) {
  if (!premiumEnabled) return local;
  try {
    const c = await client();
    const { data } = await c.auth.getSession();
    const u = data.session?.user;
    if (!u) return local;
    const remote = u.user_metadata?.lessons || {};
    const merged = mergeLessonProgress(local, remote);
    if (stable(merged) !== stable(remote)) await c.auth.updateUser({ data: { lessons: merged } });
    return merged;
  } catch {
    return local; // offline: the next sync catches up
  }
}
