// Website pages: light/dark theme toggle, mobile menu, language menu, footer year.
// (The theme itself is applied by a tiny inline script in each page's <head>,
// before the page paints, so there is no flash of the wrong theme.)
// Every language is its own static page (/, /hi/, /ur/, /te/), so search engines
// can index each one; the language menu simply links between them.
import { watchForUpdates } from './updates.js';
import { sendEvent, showAnnouncement, showTestimonials } from './live.js';

// the account corner of the header: the player's picture once signed in (from what the game
// or the account page remembered), otherwise a Sign in link. Both go to the account page.
const ACCOUNTS = Boolean(import.meta.env.VITE_API_URL && import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
const slot = document.querySelector('[data-acct-slot]');
if (slot && ACCOUNTS) {
  let a = null;
  try {
    a = JSON.parse(localStorage.getItem('sawari-account') || 'null');
  } catch {
    /* no storage */
  }
  const SIGN_IN = { hi: 'साइन इन', ur: 'سائن ان', te: 'సైన్ ఇన్' }[document.documentElement.lang] || 'Sign in';
  const MINE = { hi: 'आपकी ड्राइव', ur: 'آپ کی ڈرائیوز', te: 'మీ డ్రైవ్‌లు' }[document.documentElement.lang] || 'Your drives and best scores';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  slot.innerHTML = a && a.email
    ? `<a class="acct-face-link" href="/account.html" aria-label="${esc(MINE)}" title="${esc(MINE)}">${a.avatar ? `<img src="${esc(a.avatar)}" alt="" referrerpolicy="no-referrer" />` : `<span>${esc((a.name || a.email)[0].toUpperCase())}</span>`}</a>`
    : `<a class="acct-signin-link" href="/account.html"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>${esc(SIGN_IN)}</span></a>`;
}

// the admin panel's announcement and testimonials, and an anonymous page view
sendEvent('page_view');
showAnnouncement();
showTestimonials();

// a newer version of the site: offer to load it (nothing to interrupt on these pages)
watchForUpdates();

const KEY = 'hyd-site-theme';
const LKEY = 'sawari-lang';
const root = document.documentElement;
const media = matchMedia('(prefers-color-scheme: dark)');

function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
}

// ---------- theme ----------
const themeBtn = document.querySelector('.theme-btn');
function apply(theme) {
  root.dataset.theme = theme;
  if (themeBtn) {
    // labels come from the page, already in its language
    themeBtn.setAttribute('aria-label', theme === 'dark' ? themeBtn.dataset.labelLight : themeBtn.dataset.labelDark);
    themeBtn.setAttribute('aria-pressed', String(theme === 'dark'));
  }
}
apply(stored(KEY) || (media.matches ? 'dark' : 'light'));
// follow the system setting until the visitor picks a theme themselves
media.addEventListener('change', (e) => {
  if (!stored(KEY)) apply(e.matches ? 'dark' : 'light');
});
themeBtn?.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  apply(next);
  store(KEY, next);
});

// ---------- mobile menu ----------
const menuBtn = document.querySelector('.menu-btn'), nav = document.querySelector('.nav');
menuBtn?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
});

for (const el of document.querySelectorAll('[data-year]')) el.textContent = new Date().getFullYear();

// ---------- language menu: links to the other language versions ----------
const langBtn = document.querySelector('.lang-btn'), langMenu = document.querySelector('.lang-menu');
const langLinks = langMenu ? [...langMenu.querySelectorAll('a')] : [];
function openLang() {
  langMenu.hidden = false;
  langBtn.setAttribute('aria-expanded', 'true');
  (langLinks.find((a) => a.getAttribute('aria-current')) || langLinks[0]).focus();
}
function closeLang(refocus) {
  if (langMenu.hidden) return;
  langMenu.hidden = true;
  langBtn.setAttribute('aria-expanded', 'false');
  if (refocus) langBtn.focus();
}
if (langBtn && langMenu) {
  langBtn.addEventListener('click', () => (langMenu.hidden ? openLang() : closeLang(false)));
  langBtn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openLang();
    }
  });
  langMenu.addEventListener('keydown', (e) => {
    const i = langLinks.indexOf(document.activeElement);
    const go = (j) => {
      e.preventDefault();
      langLinks[(j + langLinks.length) % langLinks.length].focus();
    };
    if (e.key === 'ArrowDown') go(i + 1);
    else if (e.key === 'ArrowUp') go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(langLinks.length - 1);
    else if (e.key === 'Escape') {
      e.preventDefault();
      closeLang(true);
    } else if (e.key === 'Tab') closeLang(false);
  });
  // remember the choice, so a later visit to an English page offers the same language
  for (const a of langLinks) a.addEventListener('click', () => store(LKEY, a.dataset.lang));
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.lang')) closeLang(false);
  });
}

// A returning visitor who picked another language lands on an English page (for
// example by typing the address): take them to their language. Search engines
// keep no storage, so they always see the page they asked for.
// The blog is English only (data-en-only): its language menu links to the other
// languages' home pages, so a reader must not be sent away from the article.
const pref = stored(LKEY);
if (pref && pref !== 'en' && root.lang === 'en' && !root.hasAttribute('data-en-only')) {
  const target = langLinks.find((a) => a.dataset.lang === pref);
  if (target) location.replace(target.href);
}

// ---------- share: WhatsApp, LinkedIn, X and Facebook are plain links (filled in at
// build time); Instagram has no web share link, so its button copies a ready caption
// (and opens the phone's share sheet where there is one); "Copy link" copies the address.
const shareBox = document.querySelector('.share');
if (shareBox) {
  const templates = JSON.parse(document.getElementById('share-data')?.textContent || '{}');
  const canonical = document.querySelector('link[rel=canonical]')?.href || '';
  // before the site has its real address (or on a test server), share the page being viewed
  const pageUrl = canonical && !canonical.includes('example.com') ? canonical : location.href.split('#')[0];
  const fill = (t) => (t || '').replaceAll('{url}', pageUrl);
  if (pageUrl !== canonical) {
    const enc = encodeURIComponent;
    const set = (cls, href) => { const a = shareBox.querySelector(`.share-btn.${cls}`); if (a) a.href = href; };
    set('linkedin', 'https://www.linkedin.com/feed/?shareActive=true&text=' + enc(fill(templates.linkedin)));
    set('whatsapp', 'https://wa.me/?text=' + enc(fill(templates.whatsapp)));
    set('x', 'https://x.com/intent/post?text=' + enc(templates.x || '') + '&url=' + enc(pageUrl));
    set('facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + enc(pageUrl));
  }
  const toast = shareBox.querySelector('.share-toast');
  let toastTimer = 0;
  const say = (msg) => {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  };
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // older browsers, or no clipboard permission: a hidden text box
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  };
  // usage events for Google Tag Manager (live site only): which share button was used
  shareBox.addEventListener('click', (e) => {
    const el = e.target.closest('.share-btn, .share-copy');
    if (el) {
      (window.dataLayer = window.dataLayer || []).push({ event: 'site_share', method: el.classList.contains('share-copy') ? 'copy' : el.classList[1] });
      window.clarity?.('event', 'site_share');
    }
  });
  shareBox.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-share]');
    if (!b) return;
    if (b.dataset.share === 'copy') {
      if (await copy(pageUrl)) say(shareBox.dataset.copied);
    } else if (b.dataset.share === 'instagram') {
      const caption = fill(templates.instagram);
      if (await copy(caption)) say(shareBox.dataset.ig);
      // phones: offer the share sheet, which includes Instagram
      if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share({ text: caption }).catch(() => {});
    }
  });
}

// ---------- blog: the table of contents starts folded on narrow screens ----------
const toc = document.querySelector('.toc details');
if (toc && matchMedia('(max-width: 960px)').matches) toc.open = false;

// ---------- usage event: a link into the game, from which page (e.g. which blog article) ----------
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href*="/play.html"], a[href^="play.html"]');
  if (!a) return;
  const route = new URL(a.href, location.href).searchParams.get('route') || 'none';
  (window.dataLayer = window.dataLayer || []).push({ event: 'play_click', page: location.pathname, route, from_blog: location.pathname.startsWith('/blog/') });
  window.clarity?.('event', 'play_click');
});
