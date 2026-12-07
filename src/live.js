// What the admin panel controls on the live site (GET /api/site on the Sawari backend):
// the announcement strip, testimonials, sale, shop and first-drive defaults. Also sends
// anonymous usage counts (POST /api/event) for the admin dashboard.
//
// Usage counts carry a random id kept in this browser (no name, email or account), the page,
// and the game details an event names. Nothing is sent when the browser asks not to be tracked
// (Do Not Track or Global Privacy Control), or without VITE_API_URL.

const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

let site = null;
/** The live settings, fetched once per page (null when the backend is unreachable). */
export function siteSettings() {
  if (!API) return Promise.resolve(null);
  return (site ||= fetch(API + '/api/site').then((r) => (r.ok ? r.json() : null)).catch(() => null));
}

// ---------- anonymous usage counts ----------
const optedOut = () => navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
function visitor() {
  try {
    let v = localStorage.getItem('sawari-visitor');
    if (!v) {
      v = crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem('sawari-visitor', v);
    }
    return v;
  } catch {
    return null;
  }
}
const device = () => (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard');

export function sendEvent(type, params = {}) {
  // local builds don't count (add ?count=1 to test it)
  if (!API || optedOut() || (LOCAL && !new URLSearchParams(location.search).has('count'))) return;
  try {
    const body = JSON.stringify({ type, params, visitor: visitor(), path: location.pathname, device: device() });
    const url = API + '/api/event';
    // text/plain needs no CORS preflight, and a beacon still arrives when the page is closing
    if (!navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) {
      fetch(url, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {});
    }
  } catch {
    /* counting must never break the page */
  }
}

// ---------- announcement strip ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeLink = (u) => (/^https:\/\//.test(u) || /^\/(?!\/)/.test(u) ? u : '');

/** Puts the admin's announcement at the top of `parent` (once; the visitor can close it). */
export async function showAnnouncement(parent = document.body) {
  const s = await siteSettings();
  const a = s?.announcement;
  if (!a?.text) return;
  const key = 'sawari-announce-closed';
  try {
    if (sessionStorage.getItem(key) === a.text) return;
  } catch {
    /* no storage */
  }
  const link = safeLink(a.link);
  const bar = document.createElement('div');
  bar.className = `announce ${['good', 'warn'].includes(a.tone) ? a.tone : 'info'}`;
  bar.setAttribute('role', 'status');
  bar.innerHTML = `<p>${esc(a.text)}${link ? ` <a href="${esc(link)}">${esc(a.linkText || 'Find out more')}</a>` : ''}</p><button type="button" aria-label="Close">×</button>`;
  bar.querySelector('button').onclick = () => {
    bar.remove();
    try {
      sessionStorage.setItem(key, a.text);
    } catch {
      /* no storage */
    }
  };
  parent.prepend(bar);
}

/** Fills the home page's testimonials section, or leaves it hidden when there are none. */
export async function showTestimonials() {
  const box = document.querySelector('[data-testimonials]');
  if (!box) return;
  const t = (await siteSettings())?.testimonials;
  if (!t?.items?.length) return;
  box.querySelector('[data-testimonials-title]').textContent = t.title;
  box.querySelector('[data-quotes]').innerHTML = t.items.map((q) => `<figure class="quote-card">
      ${q.rating ? `<div class="stars" role="img" aria-label="${q.rating} out of 5 stars">${'★'.repeat(q.rating)}${'☆'.repeat(5 - q.rating)}</div>` : ''}
      <blockquote>${esc(q.quote)}</blockquote>
      <figcaption><b>${esc(q.name)}</b>${q.place ? `<span>${esc(q.place)}</span>` : ''}</figcaption>
    </figure>`).join('');
  box.hidden = false;
}
