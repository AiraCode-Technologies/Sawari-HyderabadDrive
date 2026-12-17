// Indian road signs for the LLR mock test, drawn as SVG (viewBox 0 0 100 100) in the
// families of IRC:67: red-ringed circles forbid, blue circles order, red triangles warn,
// blue rectangles inform. signSVG(id) returns the markup; SIGNS lists every id.

const RED = '#d0202a', BLUE = '#1d5bbf', INK = '#111', WHITE = '#fff';

// ---- the sign families ----
const prohib = (sym, bar = false, bg = WHITE) =>
  `<circle cx="50" cy="50" r="43" fill="${bg}" stroke="${RED}" stroke-width="10"/>${sym}${bar ? `<path d="M21 21 79 79" stroke="${RED}" stroke-width="9"/>` : ''}`;
const blue = (sym) => `<circle cx="50" cy="50" r="47" fill="${BLUE}"/>${sym}`;
const warn = (sym) => `<path d="M50 9 93 86H7Z" fill="${WHITE}" stroke="${RED}" stroke-width="9" stroke-linejoin="round"/>${sym}`;
const info = (sym) => `<rect x="8" y="8" width="84" height="84" rx="8" fill="${BLUE}"/>${sym}`;

// ---- pictograms ----
const arrow = (d, c = INK, w = 7) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="butt" stroke-linejoin="round"/>`;
const head = (x, y, dir, c = INK, s = 11) => {
  const pts = {
    up: [[x, y - s], [x - s, y + 2], [x + s, y + 2]],
    down: [[x, y + s], [x - s, y - 2], [x + s, y - 2]],
    left: [[x - s, y], [x + 2, y - s], [x + 2, y + s]],
    right: [[x + s, y], [x - 2, y - s], [x - 2, y + s]],
    downleft: [[x - s * 0.9, y + s * 0.9], [x - s * 0.95, y - s * 0.55], [x + s * 0.55, y + s * 0.95]],
  }[dir];
  return `<path d="M${pts.map((p) => p.join(' ')).join('L')}Z" fill="${c}"/>`;
};
const car = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-17 2 -14 -6Q-12 -10 -8 -10H7Q11 -10 13 -6L17 2V8H-17Z"/><circle cx="-10" cy="9" r="4.5"/><circle cx="10" cy="9" r="4.5"/></g>`;
const carBack = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-11 -14H11L14 -3H17V8H13V12H7V8H-7V12H-13V8H-17V-3H-14Z"/><rect x="-9" y="-11" width="18" height="7" fill="${WHITE}"/></g>`;
const truck = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><rect x="-22" y="-14" width="28" height="20"/><path d="M8 -8H16L22 0V6H8Z"/><circle cx="-14" cy="9" r="4.5"/><circle cx="14" cy="9" r="4.5"/></g>`;
const walker = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="2" cy="-21" r="4" fill="${c}" stroke="none"/><path d="M1 -14 -1 2M-1 2 -7 16M-1 2 5 8 7 16M1 -12 -7 -4M1 -12 8 -6"/></g>`;
const child = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><circle cx="0" cy="-16" r="3.6" fill="${c}" stroke="none"/><path d="M0 -10V3M0 3 -5 14M0 3 5 14M0 -8 -6 -1M0 -8 6 -2"/></g>`;
const cycle = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="-12" cy="6" r="8"/><circle cx="12" cy="6" r="8"/><path d="M-12 6-4-8H9L12 6M-4-8 0 6 9-8M-6-11H0M9-8 7-13H12"/></g>`;
const horn = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-20 -5H-10L14 -16V16L-10 5H-20Z"/><rect x="-14" y="5" width="6" height="9"/></g>`;
const cow = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-20 -6Q-20 -12 -12 -12H10L14 -16 22 -16 24 -10 20 -6 16 -6 14 2V14H10V4H-10V14H-14V2Q-20 0 -20 -6Z"/><path d="M15 -16 13 -21M21 -16 23 -21" stroke="${c}" stroke-width="2.4"/></g>`;
const train = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-22 6V-6H-6V-16H8V-6H14L20 0V6Z"/><rect x="-18" y="-14" width="6" height="8"/><circle cx="-14" cy="9" r="4.5"/><circle cx="0" cy="9" r="4.5"/><circle cx="13" cy="9" r="4.5"/></g>`;
const gate = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-width="3.6"><path d="M-20 -10H20M-20 2H20M-15 -16V12M0 -16V12M15 -16V12"/></g>`;
const digger = (x, y, s = 1, c = INK) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><circle cx="-6" cy="-19" r="4" fill="${c}"/><path d="M-6 -12 -2 2M-2 2 -9 14M-2 2 5 14M-5 -9 6 -4 12 6" fill="none" stroke="${c}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 14Q16 2 24 14Z" fill="${c}"/></g>`;
const fuel = (x, y, c = WHITE) =>
  `<g transform="translate(${x} ${y})" fill="${c}"><rect x="-16" y="-22" width="22" height="42" rx="3"/><rect x="-12" y="-17" width="14" height="11" fill="${BLUE}"/><path d="M6 -10H11Q15 -10 15 -6V10Q15 13 18 13Q21 13 21 10V-12L16 -18" fill="none" stroke="${c}" stroke-width="3.4" stroke-linejoin="round"/></g>`;
const text = (x, y, t, size, c = INK, w = 800) =>
  `<text x="${x}" y="${y}" fill="${c}" font-family="Arial,Helvetica,sans-serif" font-size="${size}" font-weight="${w}" text-anchor="middle" dominant-baseline="central">${t}</text>`;
const tri = (d) => arrow(d, INK, 6); // road shapes inside a warning triangle
const triArrow = (d, x, y, dir) => arrow(d, INK, 6) + head(x, y, dir, INK, 8);

// ---- every sign ----
const S = {
  // mandatory: two with their own shapes
  stop: `<path d="M31 5H69L95 31V69L69 95H31L5 69V31Z" fill="${RED}" stroke="${WHITE}" stroke-width="3"/>${text(50, 51, 'STOP', 25, WHITE)}`,
  'give-way': `<path d="M7 12H93L50 90Z" fill="${WHITE}" stroke="${RED}" stroke-width="9" stroke-linejoin="round"/>`,
  'no-entry': `<circle cx="50" cy="50" r="47" fill="${RED}"/><rect x="17" y="42" width="66" height="16" fill="${WHITE}"/>`,
  // prohibitory: red rings
  'no-left-turn': prohib(arrow('M58 76V52Q58 42 48 42H38') + head(34, 42, 'left'), true),
  'no-right-turn': prohib(arrow('M42 76V52Q42 42 52 42H62') + head(66, 42, 'right'), true),
  'no-u-turn': prohib(arrow('M40 76V48A10 10 0 0 1 60 48V58') + head(60, 62, 'down'), true),
  'no-overtaking': prohib(car(36, 50, 0.85, INK) + car(64, 50, 0.85, RED)),
  'horn-prohibited': prohib(horn(52, 50, 1.05), true),
  'speed-limit': prohib(text(50, 52, '50', 36)),
  'no-parking': prohib(text(50, 52, 'P', 54), true),
  'no-stopping': prohib(`<path d="M21 21 79 79M79 21 21 79" stroke="${RED}" stroke-width="9"/>`, false, BLUE),
  'no-pedestrians': prohib(walker(50, 52, 1.15), true),
  'no-cycles': prohib(cycle(50, 50, 1.05), true),
  'no-trucks': prohib(truck(51, 50, 1.05), true),
  'height-limit': prohib(text(50, 51, '3.5 m', 19) + head(50, 26, 'down', INK, 7) + head(50, 76, 'up', INK, 7)),
  'width-limit': prohib(text(50, 51, '2 m', 21) + head(24, 51, 'right', INK, 7) + head(76, 51, 'left', INK, 7)),
  'load-limit': prohib(truck(50, 40, 0.75) + text(50, 66, '5 t', 18)),
  // compulsory: blue circles
  'turn-left': blue(arrow('M58 78V52Q58 40 46 40H36', WHITE, 9) + head(30, 40, 'left', WHITE, 13)),
  'turn-right': blue(arrow('M42 78V52Q42 40 54 40H64', WHITE, 9) + head(70, 40, 'right', WHITE, 13)),
  'ahead-only': blue(arrow('M50 80V36', WHITE, 9) + head(50, 30, 'up', WHITE, 13)),
  'ahead-or-left': blue(arrow('M58 80V30M58 58Q58 48 46 48H38', WHITE, 8) + head(58, 24, 'up', WHITE, 11) + head(33, 48, 'left', WHITE, 11)),
  'ahead-or-right': blue(arrow('M42 80V30M42 58Q42 48 54 48H62', WHITE, 8) + head(42, 24, 'up', WHITE, 11) + head(67, 48, 'right', WHITE, 11)),
  'keep-left': blue(arrow('M68 30 38 60', WHITE, 9) + head(34, 64, 'downleft', WHITE, 15)),
  'cycle-track': blue(cycle(50, 50, 1.2, WHITE)),
  // cautionary: red triangles
  'right-curve': warn(triArrow('M42 78V62Q42 46 56 42', 60, 41, 'right')),
  'left-curve': warn(triArrow('M58 78V62Q58 46 44 42', 40, 41, 'left')),
  'right-hairpin': warn(triArrow('M40 78V50A10 10 0 0 1 60 50V62', 60, 66, 'down')),
  'narrow-road': warn(tri('M38 80V68L44 56V42M62 80V68L56 56V42')),
  'narrow-bridge': warn(tri('M38 42V54L44 60V72L38 78M62 42V54L56 60V72L62 78')),
  'slippery-road': warn(carBack(50, 50, 0.95) + tri('M36 78Q42 70 38 64M64 78Q58 70 62 64')),
  'pedestrian-crossing': warn(walker(50, 56, 0.95) + `<path d="M30 78H70" stroke="${INK}" stroke-width="5" stroke-dasharray="6 4"/>`),
  school: warn(child(42, 60, 0.95) + child(58, 62, 0.85)),
  'men-at-work': warn(digger(48, 60, 0.95)),
  cattle: warn(cow(49, 62, 0.95)),
  'falling-rocks': warn(`<path d="M30 80 54 40H62V80Z" fill="${INK}"/><circle cx="42" cy="52" r="4.5" fill="${INK}"/><circle cx="36" cy="64" r="3.5" fill="${INK}"/><circle cx="46" cy="68" r="3" fill="${INK}"/>`),
  'speed-breaker': warn(`<path d="M24 76H36Q50 56 64 76H76" fill="none" stroke="${INK}" stroke-width="6"/>`),
  'cross-road': warn(`<path d="M50 38V82M30 62H70" stroke="${INK}" stroke-width="8"/>`),
  'side-road-left': warn(`<path d="M54 38V82M54 62H32" stroke="${INK}" stroke-width="8"/>`),
  'side-road-right': warn(`<path d="M46 38V82M46 62H68" stroke="${INK}" stroke-width="8"/>`),
  't-junction': warn(`<path d="M50 50V82M28 50H72" stroke="${INK}" stroke-width="8"/>`),
  'y-junction': warn(`<path d="M50 82V62L34 42M50 62 66 42" fill="none" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>`),
  // clockwise, as traffic goes round in India
  roundabout: warn(`<circle cx="50" cy="62" r="13" fill="none" stroke="${INK}" stroke-width="5" stroke-dasharray="20.2 7" transform="rotate(-80 50 62)"/>${[0, 120, 240].map((a) => `<path d="M0 -6 7 0 0 6Z" fill="${INK}" transform="rotate(${a} 50 62) translate(50 49) rotate(0)"/>`).join('')}`),
  'unguarded-level-crossing': warn(train(50, 62, 0.85)),
  'guarded-level-crossing': warn(gate(50, 62, 0.9)),
  // informatory: blue rectangles
  parking: info(text(50, 52, 'P', 62, WHITE)),
  hospital: info(`<rect x="22" y="22" width="56" height="56" fill="${WHITE}"/><rect x="31" y="31" width="38" height="38" fill="${RED}"/>${text(50, 51, 'H', 34, WHITE)}`),
  'first-aid': info(`<rect x="24" y="24" width="52" height="52" fill="${WHITE}"/><path d="M50 32V68M32 50H68" stroke="${RED}" stroke-width="12"/>`),
  'fuel-station': info(fuel(46, 52)),
  'eating-place': info(`<g fill="none" stroke="${WHITE}" stroke-width="5" stroke-linecap="round"><path d="M38 24V76M30 24V38Q30 46 38 46Q46 46 46 38V24M62 76V24Q72 30 72 48H62"/></g>`),
  'light-refreshment': info(`<path d="M28 40H64V56Q64 72 46 72Q28 72 28 56Z" fill="${WHITE}"/><path d="M64 46Q76 46 76 54Q76 62 63 62" fill="none" stroke="${WHITE}" stroke-width="5"/><path d="M24 78H68" stroke="${WHITE}" stroke-width="5" stroke-linecap="round"/><path d="M40 34Q36 28 40 22M52 34Q48 28 52 22" fill="none" stroke="${WHITE}" stroke-width="3.6" stroke-linecap="round"/>`),
  'no-through-road': info(`<path d="M50 84V36" stroke="${WHITE}" stroke-width="16"/><rect x="28" y="20" width="44" height="14" fill="${RED}"/>`),
};

export const SIGNS = Object.keys(S);

/** The sign as an inline SVG. `label` becomes its accessible name (leave it out in a quiz,
 *  where the name would give the answer away). */
export function signSVG(id, label = '') {
  const body = S[id];
  if (!body) return '';
  const a11y = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<svg class="road-sign" viewBox="0 0 100 100" ${a11y}>${body}</svg>`;
}
