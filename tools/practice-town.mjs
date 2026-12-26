// The practice town: a made-up town that belongs to no city, built only for the guided lessons.
// It is written out as OpenStreetMap-style data (tools/raw/practice-town*.json) so the same
// pipeline as the real routes builds it (tools/build-data.mjs), and it has everything the
// lessons teach in one place: a lakeside boulevard with median gaps, signal junctions, a
// market street, narrow lanes, speed-limit changes, a fast ring road with a flyover and a
// long lake bridge, and a hill.
//
// Run: node tools/practice-town.mjs   (then node tools/build-data.mjs --only=practice-town)
//
// Coordinates here are local metres: x east, y north, from the town's south-west corner.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// somewhere flat and empty; only used to turn metres into latitude and longitude
export const ORIGIN = { lat: 13.5, lon: 77.0 };
const KX = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180), KY = 110574;
export const toLatLon = (x, y) => [ORIGIN.lat + y / KY, ORIGIN.lon + x / KX];
const toXY = (lat, lon) => [(lon - ORIGIN.lon) * KX, (lat - ORIGIN.lat) * KY];

// the ground: flat at 520 m, with one gentle hill east of Hill Road (about 3 % at most)
export function elevation(lat, lon) {
  const [x, y] = toXY(lat, lon);
  return 520 + 14 * Math.exp(-((x - 4350) ** 2 + (y - 700) ** 2) / (2 * 380 ** 2));
}

// ---------------------------------------------------------------- the roads
// [name, kannada, highway, points, tags]; dual carriageways are two one-way ways. India keeps
// left, so the eastbound one is the northern one (the other carriageway is on your right).
const DUAL_LAKE = 5, DUAL_RING = 7;
const R = [];
const road = (name, kn, highway, pts, tags = {}) => R.push({ name, kn, highway, pts, tags });
// Hindi, Telugu and Marathi names for the spoken directions (Kannada is given with each road)
const NAMES = {
  'Bazaar Lane': ['बाज़ार गली', 'బజార్ సందు', 'बाजार गल्ली'], 'Canal Street': ['नहर गली', 'కాలువ వీధి', 'कालवा रस्ता'], 'College Road': ['कॉलेज रोड', 'కాలేజీ రోడ్', 'कॉलेज रोड'],
  'Cross Road': ['क्रॉस रोड', 'క్రాస్ రోడ్', 'क्रॉस रोड'], 'East Road': ['पूर्वी रोड', 'తూర్పు రోడ్', 'पूर्व रस्ता'], 'Garden Cross': ['गार्डन क्रॉस रोड', 'తోట అడ్డ రోడ్', 'गार्डन क्रॉस रोड'],
  'Garden Road': ['गार्डन रोड', 'తోట రోడ్', 'गार्डन रोड'], 'Hill Cross': ['पहाड़ी क्रॉस रोड', 'కొండ అడ్డ రోడ్', 'टेकडी क्रॉस रोड'], 'Hill Road': ['पहाड़ी रोड', 'కొండ రోడ్', 'टेकडी रस्ता'],
  'Lake Road': ['झील रोड', 'చెరువు రోడ్', 'तलाव रस्ता'], 'Lake View Street': ['झील व्यू गली', 'చెరువు వ్యూ వీధి', 'लेक व्ह्यू रस्ता'], 'Market Lane': ['मार्केट लेन', 'మార్కెట్ సందు', 'मार्केट गल्ली'],
  'Market Street': ['बाज़ार सड़क', 'మార్కెట్ వీధి', 'बाजार रस्ता'], 'North Street': ['उत्तरी गली', 'ఉత్తర వీధి', 'उत्तर रस्ता'], 'Park Road': ['पार्क रोड', 'పార్క్ రోడ్', 'पार्क रोड'],
  'Pond Street': ['तालाब गली', 'కుంట వీధి', 'तळे रस्ता'], 'Ring Cross': ['रिंग क्रॉस रोड', 'రింగ్ అడ్డ రోడ్', 'रिंग क्रॉस रोड'], 'Ring Road': ['रिंग रोड', 'రింగ్ రోడ్', 'रिंग रोड'],
  'School Lane': ['स्कूल गली', 'స్కూల్ సందు', 'शाळा गल्ली'], 'South Street': ['दक्षिणी गली', 'దక్షిణ వీధి', 'दक्षिण रस्ता'], 'Station Road': ['स्टेशन रोड', 'స్టేషన్ రోడ్', 'स्टेशन रोड'],
  'Temple Street': ['मंदिर गली', 'గుడి వీధి', 'मंदिर रस्ता'], 'Top Road': ['ऊपरी रोड', 'పై రోడ్', 'वरचा रस्ता'], 'West Road': ['पश्चिमी रोड', 'పడమర రోడ్', 'पश्चिम रस्ता'],
};

// Lake Road: the lakeside boulevard, two lanes each way, 50 km/h; a pedestrian signal at 1000
road('Lake Road', 'ಕೆರೆ ರಸ್ತೆ', 'primary', [[0, DUAL_LAKE], [4400, DUAL_LAKE]], { oneway: 'yes', lanes: '2', maxspeed: '50' });
road('Lake Road', 'ಕೆರೆ ರಸ್ತೆ', 'primary', [[4400, -DUAL_LAKE], [0, -DUAL_LAKE]], { oneway: 'yes', lanes: '2', maxspeed: '50' });
// Ring Road: the fast road, three lanes each way, 60 km/h, over a flyover at Cross Road and
// across East Lake on a long bridge. Each deck and ramp is its own way, as in OSM.
const ringPieces = [[1400, 2550], [2550, 2760, 'ramp'], [2760, 3240, 'deck'], [3240, 3450, 'ramp'], [3450, 3540], [3540, 3820, 'bridge'], [3820, 4400]];
for (const [a, b, kind] of ringPieces) {
  const t = { oneway: 'yes', lanes: '3', maxspeed: '60', ...(kind === 'deck' || kind === 'bridge' ? { bridge: 'yes', layer: '1' } : {}) };
  road('Ring Road', 'ವರ್ತುಲ ರಸ್ತೆ', 'trunk', [[a, 1200 + DUAL_RING], [b, 1200 + DUAL_RING]], t);
  road('Ring Road', 'ವರ್ತುಲ ರಸ್ತೆ', 'trunk', [[b, 1200 - DUAL_RING], [a, 1200 - DUAL_RING]], t);
}
// the slip road from Cross Road (north of the flyover) down to the eastbound Ring Road,
// joining from the left after the flyover
road('Ring Road', 'ವರ್ತುಲ ರಸ್ತೆ', 'trunk_link', [[3000, 1340], [3080, 1290], [3200, 1250], [3330, 1222], [3450, 1200 + DUAL_RING]], { oneway: 'yes', lanes: '1', maxspeed: '40' });

// Station Road: the main north-south street; the limit drops to 30 through the market and
// school stretch, then 40
road('Station Road', 'ಸ್ಟೇಷನ್ ರಸ್ತೆ', 'secondary', [[2000, -400], [2000, 430]], { lanes: '4', maxspeed: '50' });
road('Station Road', 'ಸ್ಟೇಷನ್ ರಸ್ತೆ', 'secondary', [[2000, 430], [2000, 790]], { lanes: '4', maxspeed: '30' });
road('Station Road', 'ಸ್ಟೇಷನ್ ರಸ್ತೆ', 'secondary', [[2000, 790], [2000, 1600]], { lanes: '4', maxspeed: '40' });
// the market: a crowded two-way street, a narrow temple lane and College Road back round
road('Market Street', 'ಮಾರುಕಟ್ಟೆ ಬೀದಿ', 'tertiary', [[2000, 450], [1100, 450]], { lanes: '2', maxspeed: '30', width: '7' });
road('Temple Street', 'ದೇವಸ್ಥಾನ ಬೀದಿ', 'unclassified', [[1100, 450], [1100, 800]], { lanes: '2', maxspeed: '20', width: '6' });
road('College Road', 'ಕಾಲೇಜು ರಸ್ತೆ', 'tertiary', [[0, 800], [2000, 800]], { lanes: '2', maxspeed: '40' });
road('Bazaar Lane', 'ಬಜಾರ್ ಲೇನ್', 'residential', [[2000, 625], [1100, 625]], { oneway: 'yes', maxspeed: '20', width: '5' });
road('Pond Street', 'ಕೊಳದ ಬೀದಿ', 'residential', [[0, 450], [1100, 450]], { maxspeed: '30' });
// the other through roads
road('West Road', 'ಪಶ್ಚಿಮ ರಸ್ತೆ', 'tertiary', [[0, -400], [0, 800]], { lanes: '2', maxspeed: '40' });
road('Cross Road', 'ಕ್ರಾಸ್ ರಸ್ತೆ', 'tertiary', [[3000, -400], [3000, 1800]], { lanes: '2', maxspeed: '40' });
road('Hill Road', 'ಬೆಟ್ಟದ ರಸ್ತೆ', 'tertiary', [[4000, -400], [4000, 1600]], { lanes: '2', maxspeed: '40' });
road('East Road', 'ಪೂರ್ವ ರಸ್ತೆ', 'tertiary', [[4400, -400], [4400, 1600]], { lanes: '2', maxspeed: '40' });
road('Park Road', 'ಉದ್ಯಾನ ರಸ್ತೆ', 'residential', [[1400, 800], [1400, 1600]], { maxspeed: '30' });
road('South Street', 'ದಕ್ಷಿಣ ಬೀದಿ', 'residential', [[0, -400], [4400, -400]], { maxspeed: '30' });
road('Garden Road', 'ತೋಟದ ರಸ್ತೆ', 'residential', [[2000, 600], [4000, 600]], { maxspeed: '30' });
road('North Street', 'ಉತ್ತರ ಬೀದಿ', 'residential', [[1400, 1000], [2000, 1000]], { maxspeed: '30' });
road('Canal Street', 'ಕಾಲುವೆ ಬೀದಿ', 'residential', [[2000, 900], [3540, 900]], { maxspeed: '30' });
road('Top Road', 'ಮೇಲಿನ ರಸ್ತೆ', 'residential', [[1400, 1600], [4400, 1600]], { maxspeed: '30' });
// residential side streets
for (const x of [400, 800, 1200, 1600, 2400, 2800, 3400, 3700]) road(`${['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'][[400, 800, 1200, 1600, 2400, 2800, 3400, 3700].indexOf(x)]} Cross`, 'ಅಡ್ಡ ರಸ್ತೆ', 'residential', [[x, -400], [x, -DUAL_LAKE]], { maxspeed: '30' });
road('Lake View Street', 'ಕೆರೆ ನೋಟ ಬೀದಿ', 'residential', [[1800, DUAL_LAKE], [1800, 450]], { maxspeed: '30' });
for (const x of [2200, 3400, 3700]) road('Garden Cross', 'ತೋಟದ ಅಡ್ಡ ರಸ್ತೆ', 'residential', [[x, DUAL_LAKE], [x, 600]], { maxspeed: '30' });
for (const x of [1400, 1700]) road('Market Lane', 'ಮಾರುಕಟ್ಟೆ ಲೇನ್', 'residential', [[x, 450], [x, 800]], { maxspeed: '20', width: '5' });
road('School Lane', 'ಶಾಲೆ ಲೇನ್', 'residential', [[1700, 800], [1700, 1000]], { maxspeed: '20' });
for (const x of [1700, 2500, 3400]) road('Ring Cross', 'ವರ್ತುಲ ಅಡ್ಡ ರಸ್ತೆ', 'residential', [[x, 1200 + DUAL_RING], [x, 1600]], { maxspeed: '30' });
for (const y of [400, 800]) road('Hill Cross', 'ಬೆಟ್ಟದ ಅಡ್ಡ ರಸ್ತೆ', 'residential', [[4000, y], [4400, y]], { maxspeed: '30' });

// signals: where the main roads meet, and a pedestrian signal on Lake Road
const SIGNALS = [
  [2000, -DUAL_LAKE], [2000, DUAL_LAKE], [3000, -DUAL_LAKE], [3000, DUAL_LAKE], [4000, -DUAL_LAKE], [4000, DUAL_LAKE],
  [1000, -DUAL_LAKE], [1000, DUAL_LAKE],
  [2000, 450], [2000, 800],
  [2000, 1200 - DUAL_RING], [2000, 1200 + DUAL_RING], [4000, 1200 - DUAL_RING], [4000, 1200 + DUAL_RING],
];

// water: Town Lake beside Lake Road, East Lake under the Ring Road bridge
const WATER = [
  { name: 'Town Lake', ring: [[420, 70], [900, 55], [1450, 70], [1580, 160], [1540, 320], [1100, 360], [600, 345], [430, 250]] },
  { name: 'East Lake', ring: [[3570, 760], [3790, 740], [3810, 1000], [3800, 1450], [3580, 1460], [3560, 1100]] },
];
const PARKS = [
  { name: 'Town Park', ring: [[2260, 90], [2760, 90], [2760, 520], [2260, 520]] },
  { name: 'Lakeside Park', ring: [[30, 30], [380, 30], [380, 420], [30, 420]] },
  { name: 'Hill Park', ring: [[4080, 450], [4330, 450], [4330, 760], [4080, 760]] },
];

// ---------------------------------------------------------------- junction nodes
// Every point where two roads meet or cross at the same level must be a shared node of both
// (bridges and their ramps never meet the roads below them).
const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
function onSeg(p, a, b) {
  const minX = Math.min(a[0], b[0]) - 0.01, maxX = Math.max(a[0], b[0]) + 0.01, minY = Math.min(a[1], b[1]) - 0.01, maxY = Math.max(a[1], b[1]) + 0.01;
  if (p[0] < minX || p[0] > maxX || p[1] < minY || p[1] > maxY) return false;
  return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 0.05 * Math.hypot(b[0] - a[0], b[1] - a[1]);
}
function cross(a, b, c, d) {
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  if (t <= 1e-6 || t >= 1 - 1e-6 || u <= 1e-6 || u >= 1 - 1e-6) return null;
  return [Math.round((a[0] + t * r[0]) * 100) / 100, Math.round((a[1] + t * r[1]) * 100) / 100];
}
const elevated = (r) => r.tags.bridge === 'yes';
// ramps and decks of Ring Road meet nothing but each other; nor does the slip road meet
// Cross Road under the flyover except where it starts
const grade = (r) => (elevated(r) ? 1 : 0);
const extra = R.map(() => []);
for (let i = 0; i < R.length; i++)
  for (let j = 0; j < R.length; j++) {
    if (i === j || grade(R[i]) !== grade(R[j])) continue;
    const A = R[i].pts, B = R[j].pts;
    // the ends of j that lie on i
    for (const p of [B[0], B.at(-1)]) for (let k = 1; k < A.length; k++) if (onSeg(p, A[k - 1], A[k])) extra[i].push(p);
    // proper crossings
    if (i < j) for (let k = 1; k < A.length; k++) for (let m = 1; m < B.length; m++) {
      const x = cross(A[k - 1], A[k], B[m - 1], B[m]);
      if (x) { extra[i].push(x); extra[j].push(x); }
    }
  }
// the pedestrian signal and every signal point lies on its roads
for (const s of SIGNALS) R.forEach((r, i) => { for (let k = 1; k < r.pts.length; k++) if (onSeg(s, r.pts[k - 1], r.pts[k])) extra[i].push(s); });
// the ramps of the flyover pass over Cross Road: no junction there
const underFlyover = (p) => p[0] > 2540 && p[0] < 3460 && Math.abs(p[1] - 1200) < 12 && Math.abs(p[0] - 3000) < 5;
R.forEach((r, i) => {
  const all = [...r.pts, ...extra[i].filter((p) => !(underFlyover(p) && (r.name === 'Cross Road' || r.name === 'Ring Road')))];
  // order along the way
  const a = r.pts[0], b = r.pts.at(-1);
  const along = (p) => {
    // distance along the polyline
    let s = 0, best = Infinity, at = 0;
    for (let k = 1; k < r.pts.length; k++) {
      const p0 = r.pts[k - 1], p1 = r.pts[k], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const t = Math.max(0, Math.min(1, ((p[0] - p0[0]) * (p1[0] - p0[0]) + (p[1] - p0[1]) * (p1[1] - p0[1])) / (L * L || 1)));
      const d = Math.hypot(p0[0] + t * (p1[0] - p0[0]) - p[0], p0[1] + t * (p1[1] - p0[1]) - p[1]);
      if (d < best) { best = d; at = s + t * L; }
      s += L;
    }
    return at;
  };
  const seen = new Set();
  r.full = all.map((p) => ({ p, s: along(p) })).sort((u, v) => u.s - v.s).filter((q) => { const k = key(q.p); if (seen.has(k)) return false; seen.add(k); return true; }).map((q) => q.p);
  void a; void b;
});
// Cross Road must not meet Ring Road anywhere under the flyover: drop any such point
for (const r of R) if (r.name === 'Cross Road') r.full = r.full.filter((p) => !(Math.abs(p[1] - 1200) < 12));

// ---------------------------------------------------------------- buildings
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const boxes = []; // things a building must not overlap: [minX, minY, maxX, maxY]
const roadWidth = (r) => {
  if (r.tags.width) return parseFloat(r.tags.width);
  const lanes = parseInt(r.tags.lanes || (r.tags.oneway ? '1' : '2'), 10);
  const rank = { trunk: 6, primary: 5, secondary: 4, tertiary: 3 }[r.highway.replace('_link', '')] || 2;
  return lanes * (rank >= 4 ? 3.4 : 3.0);
};
for (const r of R) {
  const hw = roadWidth(r) / 2 + 2.2; // the carriageway and its footpath
  for (let k = 1; k < r.pts.length; k++) {
    const a = r.pts[k - 1], b = r.pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 6);
    for (let m = 0; m < n; m++) {
      const p = [a[0] + ((b[0] - a[0]) * m) / n, a[1] + ((b[1] - a[1]) * m) / n], q = [a[0] + ((b[0] - a[0]) * (m + 1)) / n, a[1] + ((b[1] - a[1]) * (m + 1)) / n];
      boxes.push([Math.min(p[0], q[0]) - hw, Math.min(p[1], q[1]) - hw, Math.max(p[0], q[0]) + hw, Math.max(p[1], q[1]) + hw]);
    }
  }
}
const bbox = (ring) => [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[0])), Math.max(...ring.map((p) => p[1]))];
for (const w of [...WATER, ...PARKS]) boxes.push(bbox(w.ring).map((v, i) => v + (i < 2 ? -4 : 4)));
// the open promenade between Lake Road and Town Lake
boxes.push([380, 8, 1620, 70]);
const hit = (b) => boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);

// what lines each road: shops, houses, flats, offices; [frontage, depth, setback, kind]
function zone(r, x, y) {
  if (/Market|Temple|Bazaar/.test(r.name)) return [6 + rnd() * 3, 11 + rnd() * 4, 1.2, 'retail'];
  if (r.name === 'Station Road' && y > 380 && y < 860) return [7 + rnd() * 3, 13, 1.2, 'retail'];
  if (r.name === 'Station Road') return [10 + rnd() * 8, 16, 2, rnd() < 0.5 ? 'retail' : 'apartments'];
  if (r.name === 'Ring Road') return [24 + rnd() * 16, 22 + rnd() * 8, 8, rnd() < 0.6 ? 'commercial' : 'apartments'];
  if (r.name === 'College Road') return [14 + rnd() * 6, 16, 3, x > 1450 && x < 1650 ? 'college' : 'apartments'];
  if (r.name === 'Hill Road' || r.name === 'East Road' || r.name === 'Hill Cross') return [15 + rnd() * 6, 16 + rnd() * 4, 5, 'house'];
  if (r.name === 'Lake Road') return [12 + rnd() * 8, 16, 3, rnd() < 0.5 ? 'apartments' : 'retail'];
  return [10 + rnd() * 5, 12 + rnd() * 4, 3, rnd() < 0.75 ? 'house' : 'apartments'];
}
const LEVELS = { retail: [2, 3], apartments: [4, 7], commercial: [4, 9], house: [1, 3], college: [3, 4] };
const buildings = [];
for (const r of R) {
  if (elevated(r) || r.highway.endsWith('_link')) continue;
  const hw = roadWidth(r) / 2 + 2.2;
  for (let k = 1; k < r.pts.length; k++) {
    const a = r.pts[k - 1], b = r.pts[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, nx = -uy, ny = ux;
    for (const side of [1, -1]) {
      // a dual carriageway's buildings stand only on its outer side
      if (r.tags.oneway === 'yes' && /Lake Road|Ring Road/.test(r.name) && side === -1) continue;
      let s = 8;
      while (s < L - 8) {
        const [front, depth, setback, kind] = zone(r, a[0] + ux * s, a[1] + uy * s);
        const off = hw + setback + depth / 2 + 0.3;
        const cx = a[0] + ux * (s + front / 2) + nx * side * off, cy = a[1] + uy * (s + front / 2) + ny * side * off;
        const hx = Math.abs(ux) * front / 2 + Math.abs(nx) * depth / 2, hy = Math.abs(uy) * front / 2 + Math.abs(ny) * depth / 2;
        const box = [cx - hx, cy - hy, cx + hx, cy + hy];
        // gaps between some houses, none along the market
        const gap = kind === 'retail' ? 0.2 : 1 + rnd() * 3;
        if (!hit(box) && cx > -60 && cx < 4460 && cy > -460 && cy < 1860) {
          boxes.push([box[0] - 0.3, box[1] - 0.3, box[2] + 0.3, box[3] + 0.3]);
          const [l0, l1] = LEVELS[kind];
          buildings.push({ box, kind, levels: l0 + Math.floor(rnd() * (l1 - l0 + 1)) });
        }
        s += front + gap;
      }
    }
  }
}
// a temple on Temple Street, a mosque on Pond Street and a church on College Road (their
// plots are taken from the buildings already there)
const WORSHIP = [
  { name: 'Sri Ganesha Temple', religion: 'hindu', building: 'temple', at: [1080, 560] },
  { name: 'Town Mosque', religion: 'muslim', building: 'mosque', at: [650, 475] },
  { name: 'St. Paul’s Church', religion: 'christian', building: 'church', at: [900, 775] },
];
for (const w of WORSHIP) {
  const b = buildings.filter((q) => q.kind !== 'college').sort((p, q) => Math.hypot((p.box[0] + p.box[2]) / 2 - w.at[0], (p.box[1] + p.box[3]) / 2 - w.at[1]) - Math.hypot((q.box[0] + q.box[2]) / 2 - w.at[0], (q.box[1] + q.box[3]) / 2 - w.at[1]))[0];
  if (b) Object.assign(b, { kind: w.building, levels: 1, worship: w });
}

// ---------------------------------------------------------------- write the OSM-style files
let nextId = 9_000_000_000;
const ll = (p) => { const [lat, lon] = toLatLon(p[0], p[1]); return { lat: Number(lat.toFixed(7)), lon: Number(lon.toFixed(7)) }; };
const way = (tags, pts) => ({ type: 'way', id: nextId++, tags, geometry: pts.map(ll) });
const node = (tags, p) => ({ type: 'node', id: nextId++, ...ll(p), tags });
const elements = [];
for (const r of R) elements.push(way({ highway: r.highway, name: r.name, 'name:kn': r.kn, ...(NAMES[r.name] ? { 'name:hi': NAMES[r.name][0], 'name:te': NAMES[r.name][1], 'name:mr': NAMES[r.name][2] } : {}), ...r.tags }, r.full));
for (const s of SIGNALS) elements.push(node({ highway: 'traffic_signals', ...(s[0] === 1000 ? { crossing: 'traffic_signals' } : {}) }, s));
for (const w of WATER) elements.push(way({ natural: 'water', name: w.name }, [...w.ring, w.ring[0]]));
for (const p of PARKS) elements.push(way({ leisure: 'park', name: p.name }, [...p.ring, p.ring[0]]));
const BTAG = { retail: 'retail', apartments: 'apartments', commercial: 'commercial', house: 'house', college: 'college', temple: 'temple', mosque: 'mosque', church: 'church' };
for (const b of buildings) {
  const [x0, y0, x1, y1] = b.box;
  const tags = { building: BTAG[b.kind], 'building:levels': String(b.levels) };
  if (b.kind === 'college') Object.assign(tags, { amenity: 'college', name: 'Town College' });
  if (b.worship) Object.assign(tags, { amenity: 'place_of_worship', religion: b.worship.religion, name: b.worship.name });
  elements.push(way(tags, [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]));
}
// trees in the parks and along the lake promenade
for (const p of PARKS) {
  const [x0, y0, x1, y1] = bbox(p.ring);
  for (let x = x0 + 12; x < x1 - 8; x += 22 + rnd() * 10) for (let y = y0 + 12; y < y1 - 8; y += 22 + rnd() * 10) elements.push(node({ natural: 'tree' }, [x + rnd() * 6, y + rnd() * 6]));
}
for (let x = 430; x < 1560; x += 18) elements.push(node({ natural: 'tree' }, [x, 30 + rnd() * 8]));

const extraEls = [
  ...[[600, -DUAL_LAKE - 6], [1500, DUAL_LAKE + 6], [2000 + 10, 300], [2000 - 10, 1000], [2400, 1200 - DUAL_RING - 9], [3900, 1200 + DUAL_RING + 9], [4000 - 9, 300], [2600, DUAL_LAKE + 6]]
    .map((p) => node({ highway: 'bus_stop', name: 'Bus stop' }, p)),
  way({ amenity: 'fuel', name: 'Fuel station' }, [[2300, 1200 - DUAL_RING - 12], [2360, 1200 - DUAL_RING - 12], [2360, 1200 - DUAL_RING - 45], [2300, 1200 - DUAL_RING - 45], [2300, 1200 - DUAL_RING - 12]]),
  way({ landuse: 'residential' }, [[-60, -460], [4460, -460], [4460, -12], [-60, -12], [-60, -460]]),
  way({ landuse: 'commercial' }, [[1100, 430], [2010, 430], [2010, 640], [1100, 640], [1100, 430]]),
];
const worshipEls = WORSHIP.map((w) => {
  const b = buildings.find((q) => q.worship === w);
  const c = b ? [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2] : w.at;
  const [lat, lon] = toLatLon(c[0], c[1]);
  return { type: 'node', id: nextId++, lat, lon, center: { lat, lon }, tags: { amenity: 'place_of_worship', religion: w.religion, name: w.name } };
});

// the drive through the town that every lesson is a stretch of (tools/routes.config.mjs)
export const TOUR = [
  [20, DUAL_LAKE, /^Lake Road$/, 90],
  [1990, DUAL_LAKE, /^Lake Road$/, 90],
  [2000, 300, /^Station Road$/, 0],
  [1600, 450, /^Market Street$/, 270],
  [1100, 650, /^Temple Street$/, 0],
  [1600, 800, /^College Road$/, 90],
  [2000, 1050, /^Station Road$/, 0],
  [2400, 1200 + DUAL_RING, /^Ring Road$/, 90],
  [3680, 1200 + DUAL_RING, /^Ring Road$/, 90],
  [4000, 700, /^Hill Road$/, 180],
  [3500, -DUAL_LAKE, /^Lake Road$/, 270],
  [2080, -DUAL_LAKE, /^Lake Road$/, 270],
].map(([x, y, re, h]) => [...toLatLon(x, y), re, h]);

const here = dirname(fileURLToPath(import.meta.url));
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raw = join(here, 'raw');
  mkdirSync(raw, { recursive: true });
  const out = (name, els) => writeFileSync(join(raw, `practice-town${name}.json`), JSON.stringify({ version: 0.6, generator: 'practice-town.mjs', elements: els }));
  out('', elements);
  out('.water', []);
  out('.extra', extraEls);
  out('.pois', []);
  out('.worship', worshipEls);
  out('.landmarks', []);
  console.log(`practice town: ${R.length} roads, ${buildings.length} buildings, ${SIGNALS.length} signals, ${elements.length} elements`);
}
