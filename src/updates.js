// "A new version is ready": every build publishes /version.json (vite.config.js). Open pages
// check it every few minutes and whenever the tab comes back into view; when the site has been
// updated, a small popup offers to load the new version (a reload: the HTML is never cached,
// the scripts and styles are content-hashed). The game never interrupts a drive: while you are
// driving, counting down or paused, the offer waits until you are back on the start page or the
// results screen (canShow).
const RUNNING = typeof __SAWARI_VERSION__ === 'string' ? __SAWARI_VERSION__ : '';
const CHECK_EVERY = 5 * 60 * 1000; // ms
const LATER = 30 * 60 * 1000; // "Later" postpones the offer this long

const TEXT = {
  en: { title: 'A new version of Sawari is ready', body: 'Update now to get the latest improvements. It only takes a moment.', update: 'Update now', later: 'Later' },
  hi: { title: 'सवारी का नया संस्करण तैयार है', body: 'नए सुधार पाने के लिए अभी अपडेट करें। इसमें बस एक पल लगता है।', update: 'अभी अपडेट करें', later: 'बाद में' },
  ur: { title: 'سواری کا نیا ورژن تیار ہے', body: 'تازہ ترین بہتریاں پانے کے لیے ابھی اپ ڈیٹ کریں۔ اس میں بس ایک لمحہ لگتا ہے۔', update: 'ابھی اپ ڈیٹ کریں', later: 'بعد میں' },
  te: { title: 'సవారీ కొత్త వెర్షన్ సిద్ధంగా ఉంది', body: 'తాజా మెరుగుదలల కోసం ఇప్పుడే అప్‌డేట్ చేయండి. ఇది ఒక్క క్షణం పడుతుంది.', update: 'ఇప్పుడే అప్‌డేట్ చేయండి', later: 'తర్వాత' },
};

const CSS = `
.sawari-update { position: fixed; z-index: 2147483000; left: 50%; bottom: max(18px, env(safe-area-inset-bottom)); transform: translateX(-50%);
  width: min(440px, calc(100vw - 32px)); background: #1b222c; color: #eef2f6; border: 1px solid rgba(242, 169, 59, 0.55);
  border-radius: 14px; box-shadow: 0 12px 40px rgba(0, 0, 0, 0.45); padding: 16px 18px; font: 15px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  animation: sawari-up 0.25s ease-out; }
.sawari-update b { display: block; font-size: 16px; margin-bottom: 4px; }
.sawari-update p { margin: 0 0 12px; color: #b9c3cd; font-size: 14px; }
.sawari-update .row { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
.sawari-update button { font: inherit; font-weight: 600; border-radius: 10px; padding: 9px 16px; cursor: pointer; border: 1px solid transparent; }
.sawari-update .go { background: #f2a93b; color: #1b1b1b; }
.sawari-update .later { background: transparent; color: #cfd8e0; border-color: rgba(255, 255, 255, 0.2); }
.sawari-update .x { position: absolute; top: 8px; right: 8px; width: 32px; height: 32px; padding: 0; border-radius: 50%; background: transparent; color: #cfd8e0; font-size: 20px; line-height: 1; display: grid; place-items: center; }
.sawari-update .x:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
.sawari-update[dir=rtl] .x { right: auto; left: 8px; }
.sawari-update b { padding-right: 30px; }
@keyframes sawari-up { from { opacity: 0; transform: translate(-50%, 12px); } to { opacity: 1; transform: translate(-50%, 0); } }
`;

export function watchForUpdates({ canShow = () => true } = {}) {
  if (!RUNNING || typeof fetch !== 'function') return null; // development: no version.json
  let latest = null; // a newer version seen on the server
  let snoozeUntil = 0;
  let box = null;

  async function check() {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const v = (await res.json())?.version;
      if (v && v !== RUNNING) latest = v;
    } catch {
      /* offline, or the server is busy: try again later */
    }
    offer();
  }

  function offer() {
    if (!latest || box || Date.now() < snoozeUntil || document.hidden || !canShow()) return;
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const t = TEXT[lang] || TEXT.en;
    if (!document.getElementById('sawari-update-css')) {
      const st = document.createElement('style');
      st.id = 'sawari-update-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    box = document.createElement('div');
    box.className = 'sawari-update';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-live', 'polite');
    box.dir = lang === 'ur' ? 'rtl' : 'ltr';
    box.innerHTML = `<button type="button" class="x" aria-label="${t.later}" title="${t.later}">×</button><b>${t.title}</b><p>${t.body}</p><div class="row"><button type="button" class="later">${t.later}</button><button type="button" class="go">${t.update}</button></div>`;
    box.querySelector('.go').addEventListener('click', () => {
      box.querySelector('.go').disabled = true;
      location.reload();
    });
    box.querySelector('.x').addEventListener('click', () => box.querySelector('.later').click());
    box.querySelector('.later').addEventListener('click', () => {
      snoozeUntil = Date.now() + LATER;
      box.remove();
      box = null;
    });
    // keys typed here never reach the game
    box.addEventListener('keydown', (e) => e.stopPropagation());
    document.body.appendChild(box);
  }

  // a drive might start while the offer is up: take it away until the drive is over
  function hideIfBusy() {
    if (box && !canShow()) {
      box.remove();
      box = null;
    }
  }

  setTimeout(check, 20 * 1000); // shortly after the page opens
  setInterval(check, CHECK_EVERY);
  setInterval(() => { hideIfBusy(); offer(); }, 3000); // shows the waiting offer once a drive ends
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  const api = { check, offer, get latest() { return latest; } };
  if (import.meta.env?.DEV || /[?&]updatetest=1/.test(location.search)) window.__sawariUpdates = api; // for automated checks
  return api;
}
