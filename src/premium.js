// Sawari accounts and premium in the browser: Google sign-in (Supabase Auth), the player's
// saved drives, what the player owns, and buying a pack with Razorpay Checkout. The backend is
// a separate project (sawari-api) at VITE_API_URL. Without the three VITE_ settings there are
// no accounts: sign-in, premium and the route locks all stay off and every route is open.
// With them, Tank Bund Road in the car is free without signing in; a free Google sign-in
// opens every route and vehicle.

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
  if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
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

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = ok;
    s.onerror = () => fail(new Error('Could not load the payment window. Check your connection.'));
    document.head.appendChild(s);
  });
}

// A full-screen loader while the payment window gets ready (and while a payment is confirmed):
// the page behind is darkened and blurred, so it's clear something is happening.
const LOADER_CSS = `
.pay-loader { position: fixed; inset: 0; z-index: 2147483647; display: grid; place-items: center; background: rgba(6, 10, 14, 0.72);
  backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); animation: pay-in 0.18s ease-out; }
.pay-loader .box { display: grid; justify-items: center; gap: 14px; color: #eef2f6; font: 600 16px/1.4 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; text-align: center; padding: 24px; }
.pay-loader .spin { width: 46px; height: 46px; border-radius: 50%; border: 4px solid rgba(242, 169, 59, 0.25); border-top-color: #f2a93b; animation: pay-spin 0.8s linear infinite; }
.pay-loader small { font-weight: 400; color: #b9c3cd; font-size: 13.5px; }
@keyframes pay-spin { to { transform: rotate(360deg); } }
@keyframes pay-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .pay-loader .spin { animation-duration: 2.4s; } .pay-loader { animation: none; } }
`;
let loaderEl = null;
function showPayLoader(text, sub = 'Secure payment by Razorpay') {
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
  loaderEl.innerHTML = `<div class="box"><div class="spin" aria-hidden="true"></div><div>${text}</div><small>${sub}</small></div>`;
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
    order = await api('/api/order', { method: 'POST', body: JSON.stringify({ sku, ...(coupon ? { coupon } : {}) }) });
    if (order.free) {
      // a 100% coupon: the pack is already yours, no payment window
      hidePayLoader();
      saveFeatures(order.features || []);
      saveOwned(order.owned || []);
      return order.features || [];
    }
    if (coupon) showPayLoader('Opening the payment window…');
    await loadCheckout();
  } catch (err) {
    hidePayLoader();
    throw err;
  }
  return new Promise((resolve, reject) => {
    const done = (fn) => (v) => { hidePayLoader(); fn(v); };
    resolve = done(resolve);
    reject = done(reject);
    const rzp = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: 'Sawari',
      description: order.name,
      prefill: { email: order.email },
      theme: { color: '#f2a93b' },
      modal: { ondismiss: () => resolve(null) },
      handler: async (r) => {
        showPayLoader('Confirming your payment…', 'Please don’t close this page');
        try {
          const e = await api('/api/verify', {
            method: 'POST',
            body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
          });
          saveFeatures(e.features || []);
          saveOwned(e.owned || []);
          resolve(e.features || []);
        } catch (err) {
          reject(err);
        }
      },
    });
    rzp.on('payment.failed', (r) => reject(new Error(r?.error?.description || 'The payment did not go through. You have not been charged.')));
    rzp.open();
    // Razorpay's window starts blank while it loads: keep the loader on top of it until its
    // content has loaded (or 15 seconds at most), then hand over
    if (loaderEl) document.body.appendChild(loaderEl);
    const handOver = () => {
      removeEventListener('message', onMessage);
      if (loaderEl?.textContent.includes('Opening')) hidePayLoader();
    };
    // Razorpay's window posts {"event":"render"} once it has drawn the payment options
    function onMessage(e) {
      if (e.origin !== 'https://api.razorpay.com') return;
      let d = e.data;
      try { if (typeof d === 'string') d = JSON.parse(d); } catch { return; }
      if (d?.event === 'render') setTimeout(handOver, 250);
    }
    addEventListener('message', onMessage);
    setTimeout(handOver, 15000);
  });
}
