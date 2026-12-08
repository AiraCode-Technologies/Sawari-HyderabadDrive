// Player avatars: the Google photo, or one of Sawari's own (an icon on a colour, stored as
// "p:<icon>:<colour>"). The same lists are checked by the backend (sawari-api lib/profiles.js).

export const COLOURS = { amber: '#e39a1f', red: '#c8423a', blue: '#2f6fe0', green: '#2f8f55', teal: '#1f8a8a', purple: '#7a4fc9' };

// 24×24 line icons, drawn in white on the colour
const P = 'fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
export const ICONS = {
  car: `<path ${P} d="M4 15.5V12l2-4.5h12L20 12v3.5M4 15.5h16M7 15.5v2M17 15.5v2M7.5 7.5 6.5 11h11l-1-3.5"/><circle cx="7.5" cy="13.3" r=".9" fill="#fff"/><circle cx="16.5" cy="13.3" r=".9" fill="#fff"/>`,
  bike: `<circle ${P} cx="6" cy="16" r="3"/><circle ${P} cx="18" cy="16" r="3"/><path ${P} d="M6 16l4-6h5l3 6M10 10l-1.5-2.5H6M15 10l1-3h2.5M11 16h4"/>`,
  scooter: `<circle ${P} cx="6.5" cy="17" r="2.2"/><circle ${P} cx="17.5" cy="17" r="2.2"/><path ${P} d="M6.5 17h6l2-6.5h3.5M16 6h2l.8 4.5M9 13.5h4"/>`,
  auto: `<path ${P} d="M5 16V9.5C5 7 7 6 9 6h6c2 0 4 1.5 4 4v6M5 16h14M8.5 6v5h7V6M5 11h14"/><circle ${P} cx="8" cy="17.5" r="1.6"/><circle ${P} cx="16" cy="17.5" r="1.6"/>`,
  bus: `<rect ${P} x="5" y="4.5" width="14" height="13" rx="2"/><path ${P} d="M5 11.5h14M5 8h14M8 17.5v2M16 17.5v2"/><circle cx="8" cy="14.5" r=".9" fill="#fff"/><circle cx="16" cy="14.5" r=".9" fill="#fff"/>`,
  lorry: `<path ${P} d="M3.5 15.5V7h10v8.5M13.5 10h3.5l3 3v2.5h-16.5"/><circle ${P} cx="7" cy="17" r="1.6"/><circle ${P} cx="17" cy="17" r="1.6"/>`,
  wheel: `<circle ${P} cx="12" cy="12" r="7.5"/><circle ${P} cx="12" cy="12" r="2"/><path ${P} d="M12 14v5.5M10.3 11 5 9.5M13.7 11 19 9.5"/>`,
  signal: `<rect ${P} x="8.5" y="3.5" width="7" height="14" rx="2"/><circle cx="12" cy="6.8" r="1.4" fill="#fff"/><circle ${P} cx="12" cy="10.5" r="1.4"/><circle ${P} cx="12" cy="14.2" r="1.4"/><path ${P} d="M12 17.5v3"/>`,
  helmet: `<path ${P} d="M4.5 15.5a7.5 7.5 0 0 1 15 0v1H4.5zM12 8v4M4.5 13h7.5"/><path ${P} d="M13 12.5h6"/>`,
  charminar: `<path ${P} d="M5 19.5V9M19 19.5V9M5 9l1-2 1 2M17 9l1-2 1 2M5 12.5h14M8.5 19.5v-3.5a3.5 3.5 0 0 1 7 0v3.5M3.5 19.5h17"/>`,
  cone: `<path ${P} d="M9.5 5h5l3.5 13h-12zM8.3 10h7.4M7.4 14h9.2M4.5 18.5h15"/>`,
  trophy: `<path ${P} d="M8 4.5h8v4a4 4 0 0 1-8 0zM8 6H5.5a2.5 2.5 0 0 0 2.5 3.5M16 6h2.5a2.5 2.5 0 0 1-2.5 3.5M12 12.5v3M9 19.5h6M10 15.5h4v4h-4z"/>`,
};
export const ICON_NAMES = { car: 'Car', bike: 'Motorbike', scooter: 'Scooter', auto: 'Auto', bus: 'Bus', lorry: 'Lorry', wheel: 'Steering wheel', signal: 'Signal', helmet: 'Helmet', charminar: 'Charminar', cone: 'Cone', trophy: 'Trophy' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** An avatar's inner HTML (fills a round box the caller sizes): Sawari's own, the Google photo,
 *  or the first letter of the name. */
export function avatarHTML(avatar, { photo = '', name = '' } = {}) {
  const m = /^p:([a-z]+):([a-z]+)$/.exec(avatar || '');
  if (m && ICONS[m[1]] && COLOURS[m[2]]) return `<svg viewBox="0 0 24 24" role="img" aria-label="${esc(ICON_NAMES[m[1]])}" style="width:100%;height:100%;display:block;background:${COLOURS[m[2]]}">${ICONS[m[1]]}</svg>`;
  if (photo) return `<img src="${esc(photo)}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;display:block" />`;
  return `<span>${esc((name || '?').trim()[0]?.toUpperCase() || '?')}</span>`;
}
