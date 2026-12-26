// The cities Sawari drives in. Most of the game is the same everywhere; what changes per
// city is here: its name, the language its shop boards and hoardings are written in (above
// the English, as on real boards), the number plates and the radio. The route data says which
// city a route belongs to (`city` in routes.json and each world file).

// one font stack for every Indian script we draw on boards: the browser picks, per glyph,
// the first font that has it (Nirmala UI on Windows, Noto on Android and Linux)
export const SCRIPT_FONT = '"Nirmala UI", "Noto Sans Telugu", "Noto Sans Kannada", "Noto Sans Devanagari", "Mangal", "Gautami", "Tunga", "Vani", sans-serif';

export const CITIES = {
  hyderabad: {
    id: 'hyderabad',
    name: 'Hyderabad',
    local: 'హైదరాబాద్',
    lang: 'te',
    langName: 'Telugu',
    speech: 'te-IN',
    // the free route without signing in
    free: 'tank-bund',
    plate: { state: 'TS', rto: ['09', '10', '07', '08', '11', '13'] },
    radio: [['92.7', 'Telugu film songs'], ['94.3', 'Traffic update · Hyderabad'], ['98.3', 'Evening request show'], ['104.8', 'Classic Hindi hits']],
    tagline: 'Practise famous Hyderabad roads in your browser: real streets, left-hand traffic, signals and turn-by-turn guidance.',
  },
  bengaluru: {
    id: 'bengaluru',
    name: 'Bengaluru',
    local: 'ಬೆಂಗಳೂರು',
    lang: 'kn',
    langName: 'Kannada',
    speech: 'kn-IN',
    free: 'vidhana-soudha',
    plate: { state: 'KA', rto: ['01', '03', '05', '02', '04', '51', '53'] },
    radio: [['91.1', 'Kannada film songs'], ['93.5', 'Traffic update · Bengaluru'], ['98.3', 'Evening request show'], ['104.0', 'Classic Hindi hits']],
    tagline: 'Practise famous Bengaluru roads in your browser: real streets, left-hand traffic, signals and turn-by-turn guidance.',
  },
  mumbai: {
    id: 'mumbai',
    name: 'Mumbai',
    local: 'मुंबई',
    lang: 'mr',
    langName: 'Marathi',
    speech: 'mr-IN',
    free: 'marine-drive',
    plate: { state: 'MH', rto: ['01', '02', '03', '04', '47', '48'] },
    radio: [['93.5', 'Marathi film songs'], ['98.3', 'Traffic update · Mumbai'], ['94.3', 'Evening request show'], ['104.8', 'Classic Hindi hits']],
    tagline: 'Practise famous Mumbai roads in your browser: real streets, left-hand traffic, signals and turn-by-turn guidance.',
  },
};
export const CITY_IDS = Object.keys(CITIES);
export const DEFAULT_CITY = 'hyderabad';
export const cityById = (id) => CITIES[id] || CITIES[DEFAULT_CITY];

// the city of the world being driven (set when a world loads; boards and plates read it)
let current = DEFAULT_CITY;
export function setCity(id) {
  current = CITIES[id] ? id : DEFAULT_CITY;
}
export const city = () => CITIES[current];

// a plate in the city's style: "KA 01 MH 4521". `seed` keeps one vehicle's plate the same.
export function cityPlate(seed = 0, c = city()) {
  const h = (n) => Math.abs(Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1;
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  const rto = c.plate.rto[Math.floor(h(1) * c.plate.rto.length)];
  return `${c.plate.state} ${rto} ${L[Math.floor(h(2) * L.length)]}${L[Math.floor(h(3) * L.length)]} ${String(1000 + Math.floor(h(4) * 9000))}`;
}
