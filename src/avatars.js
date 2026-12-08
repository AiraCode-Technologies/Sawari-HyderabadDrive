// Player avatars: the Google photo, or one of Sawari's own (an illustration on a coloured disc,
// stored as "p:<icon>:<colour>"). The same lists are checked by the backend (sawari-api
// lib/profiles.js).

// each colour: the disc's light centre, its edge, and a deep shade for details
const PALETTE = {
  amber: ['#ffd27a', '#e39a1f', '#8a5507'],
  red: ['#ff9a8c', '#d0443a', '#7a1d16'],
  blue: ['#9cc3ff', '#2f6fe0', '#173a80'],
  green: ['#93e0ad', '#2f8f55', '#164a2b'],
  teal: ['#8fe0dc', '#1f8a8a', '#0d4646'],
  purple: ['#c7aaff', '#7a4fc9', '#3c2470'],
};
export const COLOURS = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, v[1]]));

// 64×64 illustrations. D = the colour's deep shade (windows, shadows), W = white.
const W = '#ffffff', INK = '#1d232b', TYRE = '#22272e', HUB = '#c9ced3';
const wheel = (x, y, r = 5.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${TYRE}"/><circle cx="${x}" cy="${y}" r="${r * 0.48}" fill="${HUB}"/>`;
export const ICONS = {
  car: (D) => `<path d="M10 40.5c0-3 1.6-5.2 4.4-6l4.8-1.4 5.6-7.3c1.4-1.8 3.4-2.8 5.7-2.8h9.4c2.2 0 4.2 1 5.6 2.7l5 6.3 2.7.5c2.4.5 4 2.5 4 4.9v3.1c0 1.4-1.1 2.5-2.5 2.5H12.5c-1.4 0-2.5-1.1-2.5-2.5z" fill="${W}"/>
    <path d="M23.6 33l4.6-6a4 4 0 0 1 3.2-1.6h4.1V33zM38.6 25.4h1.6a4 4 0 0 1 3.1 1.5l4.6 6.1h-9.3z" fill="${D}"/>
    <rect x="49.5" y="35" width="3.6" height="2.4" rx="1.2" fill="#ffd84d"/><rect x="10.4" y="36.4" width="2.6" height="2.2" rx="1" fill="#ff5a4a"/>${wheel(20, 44)}${wheel(44.5, 44)}`,
  bike: (D) => `<path d="M17 43l9.5-6.5H37" fill="none" stroke="${HUB}" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 30.5c1-2.6 3.4-4.2 6.2-4.2h8.3c2 0 3.4 1.6 3.2 3.6l-.3 2.8H25.5c-1 0-1.8-1-1.5-2.2z" fill="${W}"/>
    <path d="M15 27.5h12.5c1 0 1.6 1 1.2 1.9l-.6 1.4H17.5c-1.6 0-2.9-1.2-2.5-2.6z" fill="${INK}"/>
    <rect x="27" y="33" width="10.5" height="7.5" rx="2" fill="${D}"/><path d="M43 24l4.5 19" stroke="${W}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M40.5 23.5h6.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><circle cx="48.3" cy="30" r="2.6" fill="#ffd84d"/>
    <path d="M20 41h12" stroke="${HUB}" stroke-width="2.4" stroke-linecap="round"/>${wheel(17, 43, 7)}${wheel(47, 43, 7)}`,
  scooter: (D) => `<path d="M10.5 39.5c0-6.3 4.8-10.5 10.5-10.5h9.5c2 0 3.2 2.2 2.2 4l-3.4 6.5H13c-1.4 0-2.5-.1-2.5 0z" fill="${W}"/>
    <path d="M24 40h15.5l1.3 3H23z" fill="${W}"/><path d="M36.5 41.5L39 25.5c.3-2 2-3.5 4-3.5h1.5l-2.6 19.5z" fill="${W}"/>
    <path d="M14 27h14c1 0 1.6 1 1.1 1.8l-.7 1.2H16c-1.4 0-2.5-1.1-2-3z" fill="${INK}"/><path d="M38.5 19.5h8" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="43.6" cy="26.5" r="2.3" fill="#ffd84d"/><rect x="11.5" y="33.5" width="3" height="2.4" rx="1" fill="#ff5a4a"/>${wheel(17.5, 44, 6)}${wheel(45.5, 44, 6)}`,
  auto: (D) => `<path d="M14 42V30c0-5.5 4.5-10 10-10h15.5c4.7 0 8.5 3.8 8.5 8.5V42z" fill="#ffd23f"/><path d="M14 33h34v9H14z" fill="${W}"/>
    <path d="M18.5 30v-2.5c0-3 2.5-5.5 5.5-5.5h6v8zM34 22h5.5c2.5 0 4.5 2 4.5 4.5V30H34z" fill="${D}"/><circle cx="46.5" cy="36" r="1.8" fill="#ffd84d"/>${wheel(20, 44, 5)}${wheel(43, 44, 5)}`,
  bus: (D) => `<rect x="12" y="16" width="40" height="28" rx="5" fill="${W}"/><rect x="15.5" y="20" width="33" height="10.5" rx="2" fill="${D}"/>
    <rect x="12" y="34" width="40" height="3" fill="${D}" opacity=".35"/><rect x="21" y="12.5" width="22" height="4" rx="2" fill="#ffd23f"/>
    <circle cx="18" cy="40" r="2" fill="#ffd84d"/><circle cx="46" cy="40" r="2" fill="#ffd84d"/>${wheel(20, 46, 4.8)}${wheel(44, 46, 4.8)}`,
  lorry: (D) => `<rect x="9" y="19" width="28" height="21" rx="2.5" fill="${W}"/><path d="M38 25h8.5l6.5 7.5V40H38z" fill="${W}"/><path d="M40.5 27.5h5.3l4.2 5H40.5z" fill="${D}"/>
    <rect x="12" y="23" width="22" height="2.6" rx="1.3" fill="${D}" opacity=".35"/><rect x="12" y="28.5" width="22" height="2.6" rx="1.3" fill="${D}" opacity=".35"/>${wheel(17, 43, 5)}${wheel(30, 43, 5)}${wheel(46, 43, 5)}`,
  wheel: (D) => `<circle cx="32" cy="32" r="19" fill="none" stroke="${W}" stroke-width="5.5"/><circle cx="32" cy="32" r="5.5" fill="${W}"/>
    <path d="M32 37.5V51M27 30 14.5 26.5M37 30l12.5-3.5" stroke="${W}" stroke-width="5.5" stroke-linecap="round"/><circle cx="32" cy="32" r="2.4" fill="${D}"/>`,
  signal: (D) => `<rect x="22" y="9.5" width="20" height="40" rx="6" fill="${INK}"/><rect x="29.5" y="49" width="5" height="7" fill="${INK}"/>
    <circle cx="32" cy="19" r="5" fill="#ff4b3e"/><circle cx="32" cy="30" r="5" fill="#ffc02e"/><circle cx="32" cy="41" r="5" fill="#2fd37a"/><circle cx="30.4" cy="17.4" r="1.6" fill="#fff" opacity=".6"/>`,
  helmet: (D) => `<path d="M11.5 43c0-15 9.8-27 22.3-27C45.6 16 53 26 53 37.5V43z" fill="${W}"/>
    <path d="M33.5 25.5c8 0 15.3 3.6 18.6 9.6l.6 4.4H33.5z" fill="${INK}"/><path d="M37 28.5c4.4.3 8.6 2 11.3 4.8" fill="none" stroke="#9cc8ff" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>
    <path d="M15.5 34c2.6-8.4 9-14.4 17-15.4" fill="none" stroke="${D}" stroke-width="3.4" stroke-linecap="round"/>
    <rect x="11" y="42" width="42.5" height="5" rx="2.5" fill="${D}"/><circle cx="20" cy="38.5" r="2" fill="${D}" opacity=".5"/>`,
  charminar: (D) => `<rect x="11" y="22" width="6" height="30" rx="1" fill="${W}"/><rect x="47" y="22" width="6" height="30" rx="1" fill="${W}"/>
    <path d="M11 22l3-7 3 7M47 22l3-7 3 7" fill="${W}"/><rect x="15" y="31" width="34" height="21" fill="${W}"/><path d="M25 52V43a7 7 0 0 1 14 0v9z" fill="${D}"/>
    <rect x="15" y="29" width="34" height="3" fill="${D}" opacity=".4"/><path d="M28 31.5a4 4 0 0 1 8 0" fill="none" stroke="${D}" stroke-width="2"/><rect x="8" y="51.5" width="48" height="3" rx="1.5" fill="${W}"/>`,
  cone: (D) => `<path d="M27 12h10l9.5 36h-29z" fill="#ff7a1a"/><path d="M24.4 24h15.2l2.1 8H22.3zM20.6 38.5h22.8l1.6 6H19z" fill="${W}"/>
    <rect x="13" y="47" width="38" height="5" rx="2.5" fill="${INK}"/><path d="M29 14h2.5l-6 30h-3z" fill="#fff" opacity=".25"/>`,
  trophy: (D) => `<path d="M21 12h22v12a11 11 0 0 1-22 0z" fill="#ffcf3d"/><path d="M21 15h-5.5a5.5 5.5 0 0 0 7 7.8M43 15h5.5a5.5 5.5 0 0 1-7 7.8" fill="none" stroke="#ffcf3d" stroke-width="3"/>
    <path d="M29 34.5h6v6h-6z" fill="#e0a915"/><rect x="22" y="40" width="20" height="5" rx="1.5" fill="#ffcf3d"/><rect x="19" y="45" width="26" height="6" rx="2" fill="${INK}"/>
    <path d="M26 15v8a6 6 0 0 0 3 5.2" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".55"/><path d="M32 18.5l1.3 2.6 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z" fill="#fff"/>`,
};
export const ICON_NAMES = { car: 'Car', bike: 'Motorbike', scooter: 'Scooter', auto: 'Auto', bus: 'Bus', lorry: 'Lorry', wheel: 'Steering wheel', signal: 'Signal', helmet: 'Helmet', charminar: 'Charminar', cone: 'Cone', trophy: 'Trophy' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** An avatar's inner HTML (fills a round box the caller sizes): Sawari's own, the Google photo,
 *  or the first letter of the name. */
export function avatarHTML(avatar, { photo = '', name = '' } = {}) {
  const m = /^p:([a-z]+):([a-z]+)$/.exec(avatar || '');
  if (m && ICONS[m[1]] && PALETTE[m[2]]) {
    const [light, base, deep] = PALETTE[m[2]];
    const id = `sw-av-${m[2]}`; // one gradient per colour, the same wherever it appears
    return `<svg viewBox="0 0 64 64" role="img" aria-label="${esc(ICON_NAMES[m[1]])}" style="width:100%;height:100%;display:block">
      <defs><radialGradient id="${id}" cx="38%" cy="30%" r="75%"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${deep}"/></radialGradient></defs>
      <circle cx="32" cy="32" r="32" fill="url(#${id})"/><ellipse cx="32" cy="55" rx="22" ry="3.2" fill="#000" opacity=".16"/>${ICONS[m[1]](deep)}</svg>`;
  }
  if (photo) return `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block" />`;
  return `<span>${esc((name || '?').trim()[0]?.toUpperCase() || '?')}</span>`;
}
