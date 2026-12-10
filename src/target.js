// Which build this is. The itch.io build (npm run build:itch, tools/build-itch.mjs) is the
// game alone, served from itch.io's own address inside a frame: no accounts or shop (every
// route is open), and links to the website open sawari.airacode.online in a new tab.
export const ITCH = import.meta.env.VITE_TARGET === 'itch';
export const SITE = 'https://sawari.airacode.online';

/** In the itch.io build, send links to other pages of the website to the live site. */
export function sendSiteLinksToSite() {
  if (!ITCH) return;
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || a.target === '_blank') return;
    const u = new URL(a.getAttribute('href'), location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
    e.preventDefault();
    const path = u.pathname.split('/').pop() || '';
    window.open(`${SITE}/${path === 'index.html' ? '' : path}${u.search}${u.hash}`, '_blank', 'noopener');
  }, true);
}
