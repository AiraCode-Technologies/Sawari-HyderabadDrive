// Sawari premium in the browser: Google sign-in (Supabase Auth), what the player owns, and
// buying a pack with Razorpay Checkout. The backend is a separate project (sawari-api) at
// VITE_API_URL. Without the three VITE_ settings, premium stays hidden and the game is
// exactly as before. Everything free works without signing in.

const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const SB_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const premiumEnabled = Boolean(API && SB_URL && SB_KEY);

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

/** The signed-in player ({ email }) or null. Also finishes a Google sign-in on return. */
export async function currentUser() {
  if (!premiumEnabled) return null;
  const { data } = await (await client()).auth.getSession();
  return data.session ? { email: data.session.user.email || '', token: data.session.access_token } : null;
}

export async function signIn() {
  await (await client()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
}

export async function signOut() {
  await (await client()).auth.signOut();
  saveFeatures([]);
  saveOwned([]);
}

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
/** The shop with its state: { items, shop: { open, closedMessage } }. */
export const shop = () => api('/api/catalog').then((b) => ({ items: b.items || [], shop: b.shop || { open: true } }));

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

/** Buys a pack. Resolves with the player's features after payment, or null if they close the window. */
export async function buy(sku) {
  if (!(await currentUser())) {
    await signIn();
    return null;
  }
  const order = await api('/api/order', { method: 'POST', body: JSON.stringify({ sku }) });
  await loadCheckout();
  return new Promise((resolve, reject) => {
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
  });
}
