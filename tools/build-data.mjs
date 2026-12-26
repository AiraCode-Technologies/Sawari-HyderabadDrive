// Turns raw OSM downloads (tools/raw) into compact per-route world files
// (public/data/<id>.json) plus an index (public/data/routes.json).
// Coordinates are local metres from the route's first waypoint: x east, y north.
// Map data © OpenStreetMap contributors, ODbL.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTES } from './routes.config.mjs';
import { loadDem, terrainGrid } from './terrain.mjs';
import { buildExtras, BUILDING_CLASS } from './extras.mjs';
import { FAMOUS } from './landmarks.config.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const rawDir = join(here, 'raw');
const ELEV = loadDem(join(rawDir, 'dem'));
const outDir = join(here, '..', 'public', 'data');
mkdirSync(outDir, { recursive: true });

const ATTRIBUTION = '© OpenStreetMap contributors (ODbL)';
const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100; // road heights: centimetres, so gentle grades rise evenly
// a road's name in Hindi, Telugu, Kannada and Marathi where the map has it, for the spoken directions
// (speech.js); null when it has none
const langNames = (t) => {
  const out = {};
  for (const l of ['hi', 'te', 'kn', 'mr']) if ((t[`name:${l}`] || '').trim()) out[l] = t[`name:${l}`].trim();
  return Object.keys(out).length ? out : null;
};

// ---------- small geometry helpers ----------
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}
function rng(seed) {
  let s = Math.floor(seed * 4294967296) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function polylineLength(pts) {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]);
  return s;
}
function polygonArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]);
  return a / 2;
}
function centroid(pts) {
  let x = 0, y = 0;
  for (const p of pts) { x += p[0]; y += p[1]; }
  return [x / pts.length, y / pts.length];
}
function pointInPolygon(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function bearing(a, b) {
  return Math.atan2(b[0] - a[0], b[1] - a[1]); // 0 = north, clockwise positive
}
function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
// Point at distance s along a polyline, plus local direction.
function pointAlong(pts, s) {
  for (let i = 1; i < pts.length; i++) {
    const l = dist(pts[i - 1], pts[i]);
    if (s <= l || i === pts.length - 1) {
      const t = l ? Math.min(1, s / l) : 0;
      return {
        p: [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t],
        dir: bearing(pts[i - 1], pts[i]),
        i,
        t,
      };
    }
    s -= l;
  }
  return { p: pts[pts.length - 1], dir: 0, i: pts.length - 1 };
}

// Uniform grid for nearest-thing queries.
class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  key(x, y) { return `${Math.floor(x / this.cell)},${Math.floor(y / this.cell)}`; }
  addBox(minX, minY, maxX, maxY, item) {
    const c = this.cell;
    for (let gx = Math.floor(minX / c); gx <= Math.floor(maxX / c); gx++)
      for (let gy = Math.floor(minY / c); gy <= Math.floor(maxY / c); gy++) {
        const k = `${gx},${gy}`;
        let arr = this.map.get(k);
        if (!arr) this.map.set(k, (arr = []));
        arr.push(item);
      }
  }
  near(x, y, r) {
    const c = this.cell, out = new Set();
    for (let gx = Math.floor((x - r) / c); gx <= Math.floor((x + r) / c); gx++)
      for (let gy = Math.floor((y - r) / c); gy <= Math.floor((y + r) / c); gy++) {
        const arr = this.map.get(`${gx},${gy}`);
        if (arr) for (const it of arr) out.add(it);
      }
    return out;
  }
}

// ---------- road classification ----------
const CLASS = {
  motorway: { lanes: 6, speed: 80, rank: 7, cost: 0.8 },
  trunk: { lanes: 6, speed: 60, rank: 6, cost: 0.85 },
  primary: { lanes: 4, speed: 50, rank: 5, cost: 0.9 },
  secondary: { lanes: 4, speed: 50, rank: 4, cost: 1.0 },
  tertiary: { lanes: 2, speed: 40, rank: 3, cost: 1.15 },
  unclassified: { lanes: 2, speed: 30, rank: 2, cost: 1.4 },
  residential: { lanes: 2, speed: 30, rank: 2, cost: 1.5 },
  living_street: { lanes: 1, speed: 20, rank: 1, cost: 2.5 },
  service: { lanes: 1, speed: 20, rank: 1, cost: 3.0 },
};
function roadInfo(tags) {
  const base = tags.highway.replace('_link', '');
  const cls = CLASS[base] || CLASS.residential;
  const link = tags.highway.endsWith('_link');
  const oneway =
    tags.oneway === 'yes' || tags.oneway === '1' || tags.oneway === '-1' || tags.junction === 'roundabout' ||
    (tags.highway === 'motorway' && tags.oneway !== 'no');
  let lanes = parseInt(tags.lanes, 10);
  if (!(lanes > 0)) lanes = link ? 1 : oneway ? Math.max(1, Math.ceil(cls.lanes / 2)) : cls.lanes;
  const laneW = cls.rank >= 4 ? 3.4 : cls.rank >= 2 ? 3.0 : 2.8;
  let width = parseFloat(tags.width);
  if (!(width > 2 && width < 40)) width = Math.max(link ? 4.5 : 3.5, lanes * laneW);
  let speed = parseInt(tags.maxspeed, 10);
  if (!(speed > 0)) speed = cls.speed;
  return { cls: base, rank: cls.rank, cost: cls.cost * (link ? 1.1 : 1), oneway, reverse: tags.oneway === '-1', lanes, width, speed, link };
}

// ---------- multipolygon ring assembly ----------
function assembleRings(ways) {
  const rings = [];
  const pool = ways.map((w) => w.slice());
  while (pool.length) {
    let ring = pool.shift();
    let guard = 0;
    while (dist(ring[0], ring[ring.length - 1]) > 0.01 && guard++ < 1000) {
      const end = ring[ring.length - 1];
      const idx = pool.findIndex((w) => dist(w[0], end) < 0.01 || dist(w[w.length - 1], end) < 0.01);
      if (idx < 0) break;
      const w = pool.splice(idx, 1)[0];
      ring = ring.concat(dist(w[0], end) < 0.01 ? w.slice(1) : w.slice().reverse().slice(1));
    }
    if (ring.length >= 4) rings.push(ring);
  }
  return rings;
}


// The sea, from OSM's coastline lines (land on the left of each line, water on its right):
// the lines are joined, clipped to the rectangle `rc` {x0, y0, x1, y1}, and closed along its
// edge, going clockwise, from where a line leaves the rectangle to where the next one enters.
// Islands (closed lines wholly inside) become holes. Returns [{ outer, holes }].
function seaAreas(lines, rc) {
  const key = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  // join the ways into chains
  const chains = lines.map((l) => l.slice());
  for (let merged = true; merged; ) {
    merged = false;
    for (let i = 0; i < chains.length && !merged; i++) {
      for (let j = 0; j < chains.length && !merged; j++) {
        if (i === j) continue;
        if (key(chains[i].at(-1)) === key(chains[j][0])) {
          chains[i] = chains[i].concat(chains[j].slice(1));
          chains.splice(j, 1);
          merged = true;
        }
      }
    }
  }
  const W = rc.x1 - rc.x0, H = rc.y1 - rc.y0, PER = 2 * (W + H);
  const inside = (p) => p[0] >= rc.x0 && p[0] <= rc.x1 && p[1] >= rc.y0 && p[1] <= rc.y1;
  // position along the edge, clockwise from the top-left corner
  const param = (p) => {
    const e = 1e-6;
    if (Math.abs(p[1] - rc.y1) < e) return p[0] - rc.x0;
    if (Math.abs(p[0] - rc.x1) < e) return W + (rc.y1 - p[1]);
    if (Math.abs(p[1] - rc.y0) < e) return W + H + (rc.x1 - p[0]);
    return 2 * W + H + (p[1] - rc.y0);
  };
  const corners = [[0, [rc.x0, rc.y1]], [W, [rc.x1, rc.y1]], [W + H, [rc.x1, rc.y0]], [2 * W + H, [rc.x0, rc.y0]]];
  // Liang-Barsky: the part of segment a-b inside the rectangle, as [t0, t1] or null
  const clip = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    let t0 = 0, t1 = 1;
    for (const [pp, q] of [[-dx, a[0] - rc.x0], [dx, rc.x1 - a[0]], [-dy, a[1] - rc.y0], [dy, rc.y1 - a[1]]]) {
      if (pp === 0) { if (q < 0) return null; continue; }
      const r = q / pp;
      if (pp < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return [t0, t1];
  };
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pieces = [], islands = [];
  for (const c of chains) {
    const closed = c.length > 3 && key(c[0]) === key(c.at(-1));
    if (closed && c.every(inside)) { islands.push(c); continue; }
    let cur = inside(c[0]) ? { pts: [c[0]], tin: null } : null;
    for (let i = 1; i < c.length; i++) {
      const a = c[i - 1], b = c[i], t = clip(a, b);
      if (!t) continue;
      if (!cur) { const p = lerp(a, b, t[0]); cur = { pts: [p], tin: param(p) }; }
      if (t[1] < 1) {
        const p = lerp(a, b, t[1]);
        cur.pts.push(p);
        cur.tout = param(p);
        pieces.push(cur);
        cur = null;
      } else cur.pts.push(b);
    }
    // a line that ends inside the rectangle (the data stops there): left out
  }
  const open = pieces.filter((p) => p.tin != null && p.tout != null);
  const rings = [];
  const used = new Set();
  for (const start of open) {
    if (used.has(start)) continue;
    const ring = [];
    let p = start;
    for (let guard = 0; guard < 200; guard++) {
      used.add(p);
      ring.push(...p.pts);
      // the next entry clockwise from where this piece left
      const gap = (q) => ((q.tin - p.tout) % PER + PER) % PER || PER;
      const next = open.filter((q) => !used.has(q) || q === start).sort((a, b) => gap(a) - gap(b))[0];
      if (!next) break;
      const g = gap(next);
      // the rectangle's corners passed on the way, in clockwise order
      corners.map(([ct, cp]) => [((ct - p.tout) % PER + PER) % PER, cp]).filter(([d]) => d > 0 && d < g).sort((a, b) => a[0] - b[0]).forEach(([, cp]) => ring.push(cp));
      if (next === start) break;
      p = next;
    }
    if (ring.length >= 3) rings.push({ outer: ring, holes: [] });
  }
  for (const isl of islands) rings.find((r) => pointInPolygon(isl[0], r.outer))?.holes.push(isl);
  return rings;
}

// ---------- per-route build ----------
// the language a city's boards and street names are written in, beside English
const CITY_LANG = { hyderabad: 'te', bengaluru: 'kn', mumbai: 'mr', none: 'kn' }; // the practice town: Kannada names for the Kannada voice
function buildRoute(def) {
  const lang = CITY_LANG[def.city] || 'te';
  const raw = JSON.parse(readFileSync(join(rawDir, `${def.id}.json`), 'utf8')).elements;
  const waterFile = join(rawDir, `${def.id}.water.json`);
  const waterRel = existsSync(waterFile) ? JSON.parse(readFileSync(waterFile, 'utf8')).elements : [];
  const coastFile = join(rawDir, `${def.id}.coast.json`);
  const coast = existsSync(coastFile) ? JSON.parse(readFileSync(coastFile, 'utf8')).elements.filter((e) => e.geometry) : [];

  const [lat0, lon0] = def.waypoints[0];
  const kx = 111320 * Math.cos((lat0 * Math.PI) / 180), ky = 110574;
  const proj = (lat, lon) => [(lon - lon0) * kx, (lat - lat0) * ky];
  const geo = (g) => g.map((p) => proj(p.lat, p.lon));
  const nodeKey = (p) => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`;

  // ---- roads + graph ----
  const roads = [];
  for (const e of raw) {
    if (e.type !== 'way' || !e.tags?.highway || !e.geometry) continue;
    const t = e.tags;
    if (t.highway === 'service' && /parking_aisle|driveway|drive-through/.test(t.service || '')) continue;
    if (t.area === 'yes' || t.access === 'private' || t.access === 'no') continue;
    // underpasses and tunnels are covered and out of sight: drawing them at street level
    // laid them on top of the roads they pass under (passages through buildings stay)
    if (t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'building_passage') continue;
    const info = roadInfo(t);
    // add a point at least every 4 m so slopes rise in small, even steps (not 10 m facets); the
    // added points get private keys so they never become junctions
    const keys = [], pts = [];
    const orig = geo(e.geometry), rawKeys = e.geometry.map(nodeKey);
    for (let i = 0; i < orig.length; i++) {
      if (i > 0) {
        const a = orig[i - 1], b = orig[i];
        const n = Math.floor(dist(a, b) / 4);
        for (let k = 1; k <= n; k++) {
          const f = k / (n + 1);
          pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
          keys.push(`${rawKeys[i - 1]}>${e.id}:${k}`);
        }
      }
      pts.push(orig[i]);
      keys.push(rawKeys[i]);
    }
    roads.push({
      osm: e.id, name: t.name || t.ref || '', local: (t[`name:${lang}`] || '').trim(), names: langNames(t), ...info, keys, pts,
      // a way on layer 1 or above is a deck over whatever it crosses, bridge tag or not
      // (parts of the Telugu Talli Flyover are tagged only layer=1)
      bridge: (!!t.bridge && t.bridge !== 'no') || ((parseInt(t.layer, 10) || 0) >= 1 && /flyover|bridge|overpass|elevated|skyway/i.test(t.name || '')), tunnel: !!t.tunnel && t.tunnel !== 'no', round: t.junction === 'roundabout',
      // 0 asphalt/concrete, 1 paving stones or setts, 2 unpaved
      surf: /unpaved|gravel|dirt|ground|sand|earth|mud|compacted|fine_gravel/.test(t.surface || '') ? 2 : /paving_stones|sett|cobblestone|bricks/.test(t.surface || '') ? 1 : 0,
      layer: parseInt(t.layer, 10) || 0,
    });
  }

  // node -> incident roads
  const nodeRoads = new Map();
  roads.forEach((r, ri) => r.keys.forEach((k, i) => {
    let arr = nodeRoads.get(k);
    if (!arr) nodeRoads.set(k, (arr = []));
    arr.push([ri, i]);
  }));
  const degree = (k) => {
    let d = 0;
    for (const [ri, i] of nodeRoads.get(k) || []) d += i === 0 || i === roads[ri].keys.length - 1 ? 1 : 2;
    return d;
  };

  // ---- the ground (needed for ramp grades below; heights are added to it further down) ----
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const r of roads) for (const p of r.pts) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  const toLatLon = (x, y) => [lat0 + y / ky, lon0 + x / kx];
  const terr = terrainGrid(def.elevation || ELEV, toLatLon, { minX: minX - 300, minY: minY - 300, maxX: maxX + 300, maxY: maxY + 300 }, 10, 4, 3); // ~70 m smoothing: removes building and monument spikes, keeps real hills
  const e0 = terr.sample(0, 0);
  const ground = (x, y) => terr.sample(x, y) - e0;
  // ---- heights: bridges/flyovers lifted, ramps interpolated ----
  // Bridge chains (connected bridge ways) shorter than 80 m are culverts: keep them low.
  const bridgeIdx = roads.map((r, i) => (r.bridge ? i : -1)).filter((i) => i >= 0);
  const parent = new Map(bridgeIdx.map((i) => [i, i]));
  const find = (i) => (parent.get(i) === i ? i : (parent.set(i, find(parent.get(i))), parent.get(i)));
  for (const i of bridgeIdx)
    for (const k of [roads[i].keys[0], roads[i].keys.at(-1)])
      for (const [rj] of nodeRoads.get(k)) if (roads[rj].bridge && rj !== i) parent.set(find(rj), find(i));
  const chainLen = new Map();
  for (const i of bridgeIdx) chainLen.set(find(i), (chainLen.get(find(i)) || 0) + polylineLength(roads[i].pts));
  const nodeH = new Map();
  for (const i of bridgeIdx) {
    const r = roads[i];
    const H = chainLen.get(find(i)) < 80 ? 0.5 : 6.5 * Math.max(1, r.layer);
    r.lift = H;
    for (const k of r.keys) nodeH.set(k, Math.max(nodeH.get(k) || 0, H));
  }
  // A ramp too short to climb a deck's full height (OSM often marks only the middle of a
  // flyover as the bridge) would be a wall of road: cap the deck's height where such a ramp
  // meets it to what the ramp can climb at RAMP_GRADE, and let the deck itself slope down to
  // that height at the same grade.
  const RAMP_GRADE = 0.065;
  const rampAnchors = (r, s) => {
    const anchors = [];
    for (let i = 0; i < r.pts.length; i++) {
      const k = r.keys[i];
      if (nodeH.has(k)) anchors.push({ i, k, h: nodeH.get(k) });
      else if (i === 0 || i === r.pts.length - 1 || degree(k) > 2) anchors.push({ i, h: 0 });
    }
    return anchors;
  };
  // only where a deck ends: a slip road leaving mid-deck must not pull the deck down
  const deckEnds = new Map();
  for (const i of bridgeIdx) roads[i].keys.forEach((k, j, ks) => deckEnds.set(k, (deckEnds.get(k) || 0) + (j === 0 || j === ks.length - 1 ? 1 : 2)));
  const cap = new Map();
  const ramps = []; // ramps from a deck's end down to the ground, straightened below
  for (const r of roads) {
    if (r.bridge) continue;
    const s = [0];
    for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + dist(r.pts[i - 1], r.pts[i]));
    const anchors = rampAnchors(r, s);
    anchors.forEach((A, a) => {
      if (A.h <= 0.5 || deckEnds.get(A.k) !== 1) return;
      for (const dirSign of [-1, 1]) {
        for (let b = a + dirSign; b >= 0 && b < anchors.length; b += dirSign) {
          if (anchors[b].h > 0) break; // runs on to another deck: not a ramp to the ground
          const run = Math.abs(s[anchors[b].i] - s[A.i]);
          // the ramp climbs the deck's lift plus any rise of the ground towards the deck
          const rise = ground(r.pts[A.i][0], r.pts[A.i][1]) - ground(r.pts[anchors[b].i][0], r.pts[anchors[b].i][1]);
          const most = run * RAMP_GRADE - rise;
          if (deckEnds.get(A.k) === 1 && run < 160) ramps.push({ r, a: A.i, b: anchors[b].i });
          if (most < A.h) cap.set(A.k, Math.min(cap.get(A.k) ?? A.h, Math.max(0.5, most)));
          break;
        }
      }
    });
  }
  // ...but not where the lowered deck would pass too low over a road beside or under it (a
  // service road running along the flyover, a street crossing beneath). There the deck end
  // slopes more steeply, up to RAMP_MAX, so it still clears that road by CLEAR; only when even
  // that is not enough does the deck keep its height (better than a wall: the ramp is steep).
  const RAMP_MAX = 0.1, CLEAR = 5;
  const capGrade = new Map();
  for (const [k, h] of cap) {
    const i0 = bridgeIdx.find((i) => roads[i].keys[0] === k || roads[i].keys.at(-1) === k);
    const r = roads[i0];
    if (!r) continue;
    const from = r.keys[0] === k ? 0 : r.pts.length - 1;
    const linked = new Set(r.keys);
    let s = 0, low = false, g = RAMP_GRADE;
    for (let j = from; j >= 0 && j < r.pts.length && !low; j += from === 0 ? 1 : -1) {
      if (j !== from) s += dist(r.pts[j - (from === 0 ? 1 : -1)], r.pts[j]);
      const lift = h + g * s;
      if (lift >= r.lift || lift >= CLEAR) break;
      const p = r.pts[j];
      for (const o of roads) {
        if (o.bridge || o.keys.some((x) => linked.has(x)) || o.keys.some((x) => nodeH.has(x))) continue;
        for (let m = 1; m < o.pts.length; m++) {
          if (segDist(p, o.pts[m - 1], o.pts[m]) < (o.width + r.width) / 2 - 1) { low = true; break; }
        }
        if (low) break;
      }
      // steepen this end just enough to clear the road here, if that stays within RAMP_MAX
      if (low && s > 0 && (CLEAR - h) / s <= RAMP_MAX) { g = (CLEAR - h) / s; low = false; }
    }
    if (low) cap.delete(k);
    else if (g > RAMP_GRADE) capGrade.set(k, g);
  }
  for (const [k, h] of cap) nodeH.set(k, h);
  // decks first: full height, except sloping down to a capped end (see RAMP_GRADE); a road
  // leaving the deck where it slopes starts from the deck's height there
  for (const r of roads) {
    if (!r.bridge) continue;
    const s = [0];
    for (let i = 1; i < r.pts.length; i++) s.push(s[i - 1] + dist(r.pts[i - 1], r.pts[i]));
    const ends = r.keys.map((k, i) => (cap.has(k) ? { i, h: cap.get(k), g: capGrade.get(k) ?? RAMP_GRADE } : null)).filter(Boolean);
    r.h = r.pts.map((_, i) => ends.reduce((h, e) => Math.min(h, e.h + e.g * Math.abs(s[i] - s[e.i])), r.lift));
    if (ends.length) r.keys.forEach((k, i) => nodeH.set(k, Math.min(nodeH.get(k), r.h[i])));
  }
  for (const r of roads) {
    const n = r.pts.length;
    const s = [0];
    for (let i = 1; i < n; i++) s.push(s[i - 1] + dist(r.pts[i - 1], r.pts[i]));
    if (r.bridge) continue;
    // anchors: elevated nodes (bridge contact) and zero nodes (junctions / ends not on a bridge)
    const anchors = [];
    for (let i = 0; i < n; i++) {
      const k = r.keys[i];
      if (nodeH.has(k)) anchors.push({ i, h: nodeH.get(k) });
      else if (i === 0 || i === n - 1 || degree(k) > 2) anchors.push({ i, h: 0 });
    }
    r.h = r.pts.map((_, i) => {
      let best = 0;
      for (let a = 0; a < anchors.length; a++) {
        const A = anchors[a];
        if (A.h <= 0) continue;
        // distance to the nearest zero anchor on the side of point i
        const dirSign = i >= A.i ? 1 : -1;
        let R = 160;
        for (let b = a + dirSign; b >= 0 && b < anchors.length; b += dirSign)
          if (anchors[b].h === 0) { R = Math.min(R, Math.abs(s[anchors[b].i] - s[A.i])); break; }
        const d = Math.abs(s[i] - s[A.i]);
        best = Math.max(best, A.h * Math.max(0, 1 - d / Math.max(R, 1)));
      }
      return best;
    });
  }

  // ---- real terrain: every height becomes ground elevation + bridge lift ----
  for (const r of roads) {
    r.lh = r.h; // lift above the ground
    let base;
    if (r.bridge) {
      // decks span straight between their ends instead of following the valley or lake below
      const a = ground(r.pts[0][0], r.pts[0][1]), b = ground(r.pts.at(-1)[0], r.pts.at(-1)[1]);
      const total = polylineLength(r.pts) || 1;
      let s = 0;
      base = r.pts.map((p, i) => {
        if (i) s += dist(r.pts[i - 1], p);
        return a + ((b - a) * s) / total;
      });
    } else base = r.pts.map((p) => ground(p[0], p[1]));
    r.h = base.map((v, i) => v + r.lh[i]);
  }
  // a ramp off a deck's end climbs at one steady grade: the ground under it (smoothed
  // elevation data, which can still carry some of the flyover itself) would put kinks in it
  for (const { r, a, b } of ramps) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    const s = [0];
    for (let i = lo + 1; i <= hi; i++) s.push(s[s.length - 1] + dist(r.pts[i - 1], r.pts[i]));
    const total = s[s.length - 1] || 1;
    for (let i = lo + 1; i < hi; i++) {
      r.h[i] = r.h[lo] + ((r.h[hi] - r.h[lo]) * s[i - lo]) / total;
      r.lh[i] = r.h[i] - ground(r.pts[i][0], r.pts[i][1]);
      (r.ramp ??= new Set()).add(i); // left alone by the ground smoothing below
    }
  }

  // ---- give divided roads room for their lanes ----
  // OSM often draws the two carriageways of a divided road closer together than their
  // lanes need (on the Durgam Cheruvu corridor as little as 6.8 m apart for 3 + 3 lanes).
  // Instead of squeezing every lane of the road, nudge the two lines apart where they
  // crowd (up to 3 m each). Shared points move together so side roads stay attached, and
  // the stretch where the two halves meet (a shared node) is left alone.
  {
    const travel = (r, i) => bearing(r.pts[Math.max(0, i - 1)], r.pts[Math.min(r.pts.length - 1, i + 1)]) + (r.reverse ? Math.PI : 0);
    const oneGrid = new Grid(30);
    roads.forEach((r) => {
      if (!r.oneway || r.link) return;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        oneGrid.addBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [r, i]);
      }
    });
    // elevated metro lines (they stand on piers in the median, which then needs real width)
    const metroGrid = new Grid(40);
    {
      const ef = join(rawDir, `${def.id}.extra.json`);
      const els = existsSync(ef) ? JSON.parse(readFileSync(ef, 'utf8')).elements : [];
      for (const e of els) {
        if (e.type !== 'way' || !e.geometry || !/^(subway|light_rail|monorail)$/.test(e.tags?.railway || '')) continue;
        const g = e.geometry.map((q) => proj(q.lat, q.lon));
        for (let i = 1; i < g.length; i++) metroGrid.addBox(Math.min(g[i - 1][0], g[i][0]), Math.min(g[i - 1][1], g[i][1]), Math.max(g[i - 1][0], g[i][0]), Math.max(g[i - 1][1], g[i][1]), [g[i - 1], g[i]]);
      }
    }
    const metroNear = (q) => {
      for (const [a, b] of metroGrid.near(q[0], q[1], 22)) if (segDist(q, a, b) < 20) return true;
      return false;
    };
    const push = new Map();
    for (const r of roads) {
      if (!r.oneway || r.link) continue;
      const cum = [0];
      for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + dist(r.pts[i - 1], r.pts[i]));
      r.pts.forEach((p, i) => {
        const dir = travel(r, i);
        let best = null;
        for (const [o, j] of oneGrid.near(p[0], p[1], 25)) {
          if (o === r || Math.abs(o.h[j] - r.h[i]) > 1.5) continue;
          const oa = o.pts[j - 1], ob = o.pts[j];
          if (Math.abs(angleDiff(dir, bearing(oa, ob) + (o.reverse ? Math.PI : 0))) < 2.5) continue;
          const dd = segDist(p, oa, ob);
          if (!best || dd < best.dd) {
            const dx = ob[0] - oa[0], dy = ob[1] - oa[1], l2 = dx * dx + dy * dy || 1;
            const t = Math.max(0, Math.min(1, ((p[0] - oa[0]) * dx + (p[1] - oa[1]) * dy) / l2));
            best = { dd, o, q: [oa[0] + dx * t, oa[1] + dy * t] };
          }
        }
        if (!best || best.dd < 1.5) return; // converging into one road here
        // a real median between them: a kerbed strip, or room for metro piers where the metro runs above
        const mid = [(p[0] + best.q[0]) / 2, (p[1] + best.q[1]) / 2];
        const need = (r.width + best.o.width) / 2 + (metroNear(mid) ? 3.4 : 1.2) - best.dd;
        if (need <= 0.05) return;
        // leave the stretch near where the two halves join alone
        const shared = new Set(best.o.keys);
        if (r.keys.some((k, j) => shared.has(k) && Math.abs(cum[j] - cum[i]) < 30)) return;
        const m = Math.min(3, need / 2);
        const ux = (p[0] - best.q[0]) / best.dd, uy = (p[1] - best.q[1]) / best.dd;
        const k = r.keys[i];
        const v = push.get(k) || [0, 0, 0];
        v[0] += ux * m; v[1] += uy * m; v[2]++;
        push.set(k, v);
      });
    }
    let moved = 0;
    for (const [k, v] of push) {
      const dx = v[0] / v[2], dy = v[1] / v[2];
      for (const [ri, i] of nodeRoads.get(k) || []) {
        roads[ri].pts[i] = [roads[ri].pts[i][0] + dx, roads[ri].pts[i][1] + dy];
      }
      moved++;
    }
    if (moved) console.log(`   ${moved} points of divided roads moved apart to fit their lanes`);
  }

  // ---- even out road heights ----
  // The terrain is sampled under each carriageway on its own, so on a hillside the two
  // halves of a divided road came out at different heights, and side roads dropped
  // straight off the main road. Real roads are graded: the two carriageways of a divided
  // road meet at a common height, and a side road eases out of a junction with a bigger
  // road at no more than about 6 %. Shared junction points stay identical on every road.
  {
    const flat = (r, i) => !r.bridge && r.lh[i] <= 0.6 && !r.ramp?.has(i);
    const want = roads.map((r) => r.h.slice());
    // (1) paired carriageways: a one-way road with another one-way road alongside running
    // the opposite way, beyond the edge of its own carriageway (a median between them)
    const oneGrid = new Grid(30);
    roads.forEach((r, ri) => {
      if (!r.oneway) return;
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i];
        oneGrid.addBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [ri, i]);
      }
    });
    roads.forEach((r, ri) => {
      if (!r.oneway) return;
      r.pts.forEach((p, i) => {
        if (!flat(r, i)) return;
        const dir = bearing(r.pts[Math.max(0, i - 1)], r.pts[Math.min(r.pts.length - 1, i + 1)]);
        let best = null;
        for (const [oj, k] of oneGrid.near(p[0], p[1], 30)) {
          if (oj === ri) continue;
          const o = roads[oj];
          if (!flat(o, k - 1) || !flat(o, k)) continue;
          const a = o.pts[k - 1], b = o.pts[k];
          const dd = segDist(p, a, b);
          const W = (r.width + o.width) / 2;
          if (dd < W - 0.5 || dd > W + 14) continue;
          if (Math.abs(angleDiff(dir, bearing(a, b))) < 2.6) continue;
          if (best && dd >= best.dd) continue;
          const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
          best = { dd, h: o.h[k - 1] + (o.h[k] - o.h[k - 1]) * t };
        }
        if (best) want[ri][i] = (r.h[i] + best.h) / 2;
      });
    });
    // shared points: one height for every road through them
    // shared points: one height for every road through them, set by the biggest road
    // there (a steep side street must not put a kink in the main road)
    const settleNodes = () => {
      for (const [, inc] of nodeRoads) {
        if (inc.length < 2) continue;
        // roads on the ground decide (a deck or ramp sharing the point keeps its own height)
        const ground = inc.filter(([ri, i]) => flat(roads[ri], i));
        const pool = ground.length ? ground : inc;
        const top = Math.max(...pool.map(([ri]) => roads[ri].rank));
        const main = pool.filter(([ri]) => roads[ri].rank === top);
        const v = main.reduce((acc, [ri, i]) => acc + want[ri][i], 0) / main.length;
        for (const [ri, i] of inc) if (pool.includes(inc.find((q) => q[0] === ri && q[1] === i)) || Math.abs(want[ri][i] - v) < 1.5) want[ri][i] = v;
      }
    };
    settleNodes();
    // (1b) smooth every ground-level road along its length: a real road is graded into
    // even slopes, not draped over every bump of the 10 m terrain model, so it rides
    // smoothly (distance-weighted average over about 30 m each way, a few passes)
    for (let pass = 0; pass < 5; pass++) {
      roads.forEach((r, ri) => {
        const n = r.pts.length;
        if (n < 3) return;
        const h = want[ri], out = h.slice();
        const seg = [];
        for (let i = 1; i < n; i++) seg.push(dist(r.pts[i - 1], r.pts[i]));
        for (let i = 1; i < n - 1; i++) {
          if (!flat(r, i)) continue;
          let sum = h[i], wsum = 1, d = 0;
          for (let k = i - 1; k >= 0; k--) {
            d += seg[k];
            if (d > 30 || !flat(r, k)) break;
            const wt = 1 - d / 31;
            sum += h[k] * wt; wsum += wt;
          }
          d = 0;
          for (let k = i + 1; k < n; k++) {
            d += seg[k - 1];
            if (d > 30 || !flat(r, k)) break;
            const wt = 1 - d / 31;
            sum += h[k] * wt; wsum += wt;
          }
          out[i] = sum / wsum;
        }
        want[ri] = out;
      });
      settleNodes();
    }
    // (1c) junction heights now fixed, the stretches between them ease into them, so a
    // road never steps up or down where it meets another
    const pinned = new Set();
    for (const [, inc] of nodeRoads) if (inc.length > 1) for (const [ri, i] of inc) pinned.add(`${ri}:${i}`);
    for (let pass = 0; pass < 8; pass++) {
      roads.forEach((r, ri) => {
        const n = r.pts.length;
        if (n < 3) return;
        const h = want[ri], out = h.slice();
        for (let i = 1; i < n - 1; i++) {
          if (!flat(r, i) || pinned.has(`${ri}:${i}`)) continue;
          const a = dist(r.pts[i - 1], r.pts[i]), b = dist(r.pts[i], r.pts[i + 1]);
          // the straight line between the neighbours, weighted by distance
          out[i] = 0.5 * h[i] + 0.5 * (h[i - 1] * b + h[i + 1] * a) / ((a + b) || 1);
        }
        want[ri] = out;
      });
    }
    // (2) side roads ease out of junctions with bigger roads
    for (const [, inc] of nodeRoads) {
      if (inc.length < 2) continue;
      const main = Math.max(...inc.map(([ri]) => roads[ri].rank));
      for (const [ri, i0] of inc) {
        const r = roads[ri];
        if (r.rank >= main || r.bridge) continue;
        const h0 = want[ri][i0];
        for (const step of [1, -1]) {
          let s = 0;
          for (let i = i0 + step; i >= 0 && i < r.pts.length && s < 45; i += step) {
            s += dist(r.pts[i - step], r.pts[i]);
            if (!flat(r, i)) break;
            const allow = 0.06 * s + Math.max(0, s - 20) * 0.12;
            want[ri][i] = Math.max(h0 - allow, Math.min(h0 + allow, want[ri][i]));
          }
        }
      }
    }
    settleNodes();
    roads.forEach((r, ri) => { r.h = want[ri]; });
  }

  // ---- routing graph (directed) ----
  const adj = new Map();
  const addEdge = (a, b, ri, ia, ib, len) => {
    let arr = adj.get(a);
    if (!arr) adj.set(a, (arr = []));
    arr.push({ from: a, to: b, ri, ia, ib, len });
  };
  roads.forEach((r, ri) => {
    if (r.tunnel) return;
    for (let i = 1; i < r.keys.length; i++) {
      const len = dist(r.pts[i - 1], r.pts[i]);
      if (!r.oneway || !r.reverse) addEdge(r.keys[i - 1], r.keys[i], ri, i - 1, i, len);
      if (!r.oneway || r.reverse) addEdge(r.keys[i], r.keys[i - 1], ri, i, i - 1, len);
    }
  });
  const nodePos = new Map();
  roads.forEach((r) => r.keys.forEach((k, i) => nodePos.set(k, r.pts[i])));

  // Route-able nodes near a waypoint (optionally only on roads named `on`), best first.
  // `hdg` (degrees, 0 = north, clockwise) keeps only nodes with an outgoing edge
  // heading that way, which picks the right carriageway of a divided road.
  function nearestNodes(p, on, hdg, n = 20) { // 20: road points are every 4 m, so both carriageways stay in reach
    const c = [];
    for (const [k, arr] of adj) {
      const named = arr.filter((e) => {
        const r = roads[e.ri];
        if (r.rank < 2 || (on && !on.test(r.name))) return false;
        if (hdg === undefined) return true;
        return Math.abs(angleDiff(bearing(nodePos.get(k), nodePos.get(e.to)), (hdg * Math.PI) / 180)) < Math.PI / 3;
      });
      if (!named.length) continue;
      c.push({ k, d: dist(nodePos.get(k), p) });
    }
    if (!c.length) throw new Error(`${def.id}: no road near waypoint ${p} matching ${on}`);
    return c.sort((a, b) => a.d - b.d).slice(0, n);
  }
  // Multi-target search: `dst` maps candidate node -> extra cost (its distance from
  // the waypoint), so the cheapest path + snap distance wins.
  function dijkstra(src, dstCost) {
    const dst = new Set(dstCost.keys());
    const D = new Map([[src, 0]]), prev = new Map(), reached = new Set();
    const heap = [[0, src]];
    const goal = nodePos.get(dst.values().next().value);
    while (heap.length) {
      // binary heap pop
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ; ) {
          const l = 2 * i + 1, rr = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]];
          i = m;
        }
      }
      const [f, u] = top;
      if (dst.has(u)) {
        reached.add(u);
        if (reached.size === dst.size) break; // every candidate settled
      }
      const du = D.get(u);
      if (f - dist(nodePos.get(u), goal) * 0.5 > du + 1e-6) continue;
      for (const e of adj.get(u) || []) {
        const r = roads[e.ri];
        const nd = du + e.len * r.cost * (def.prefer.test(r.name) ? 0.35 : 1);
        if (nd < (D.get(e.to) ?? Infinity)) {
          D.set(e.to, nd);
          prev.set(e.to, { from: u, e });
          const pr = nd + dist(nodePos.get(e.to), goal) * 0.5;
          heap.push([pr, e.to]);
          for (let i = heap.length - 1; i > 0; ) {
            const p = (i - 1) >> 1;
            if (heap[p][0] <= heap[i][0]) break;
            [heap[p], heap[i]] = [heap[i], heap[p]];
            i = p;
          }
        }
      }
    }
    let best = null, bc = Infinity;
    for (const [k, extra] of dstCost) if (D.has(k) && D.get(k) + extra < bc) { bc = D.get(k) + extra; best = k; }
    if (!best) return null;
    const edges = [];
    for (let k = best; k !== src; k = prev.get(k).from) edges.push(prev.get(k).e);
    return { edges: edges.reverse(), end: best, cost: bc };
  }
  // Chain the legs: try each start candidate, keep the cheapest complete chain.
  const cands = def.waypoints.map((w) => nearestNodes(proj(w[0], w[1]), w[2], w[3]));
  let edges = null, bestCost = Infinity;
  for (const first of cands[0]) {
    let cur = first.k, acc = [], cost = first.d * 3;
    for (let i = 1; i < cands.length && acc; i++) {
      const leg = dijkstra(cur, new Map(cands[i].map((c) => [c.k, c.d * 3])));
      if (!leg || !leg.edges.length) { acc = null; break; }
      acc = acc.concat(leg.edges);
      cost += leg.cost;
      cur = leg.end;
    }
    if (acc && cost < bestCost) { bestCost = cost; edges = acc; }
  }
  if (!edges) throw new Error(`${def.id}: no path between waypoints`);
  const startNode = edges[0].from;

  // ---- route polyline, drive line (keep left), instructions ----
  const routePts = [nodePos.get(startNode)];
  const routeH = [roads[edges[0].ri].h[edges[0].ia]];
  const routeL = [roads[edges[0].ri].lh[edges[0].ia]]; // lift above the ground
  const segRoad = []; // road index per segment
  for (const e of edges) {
    routePts.push(nodePos.get(e.to));
    routeH.push(roads[e.ri].h[e.ib]);
    routeL.push(roads[e.ri].lh[e.ib]);
    segRoad.push(e.ri);
  }
  // lateral offset to the left of travel (India drives on the left)
  // Keep-left drive line. Recomputed after the carriageway widths are final
  // (divided roads can be narrowed where their halves overlap).
  const computeDrive = () => {
    const segOffset = segRoad.map((ri, k) => {
      const r = roads[ri];
      const w = r.wv ? (r.wv[edges[k].ia] + r.wv[edges[k].ib]) / 2 : r.width; // tapers at deck joints
      if (!r.oneway) return Math.min(w / 4, 2.6);
      return r.lanes >= 2 ? w / 2 - w / r.lanes / 2 : 0;
    });
    return routePts.map((p, i) => {
      const a = routePts[Math.max(0, i - 1)], b = routePts[Math.min(routePts.length - 1, i + 1)];
      const len = dist(a, b) || 1;
      const dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len;
      const o = Math.min(segOffset[Math.max(0, i - 1)], segOffset[Math.min(segOffset.length - 1, i)]);
      // left normal of direction (dx, dy) is (-dy, dx)
      return [r1(p[0] - dy * o), r1(p[1] + dx * o), r2(routeH[i])];
    });
  };
  let drive = computeDrive();
  const along = [0];
  for (let i = 1; i < routePts.length; i++) along.push(along[i - 1] + dist(routePts[i - 1], routePts[i]));

  const instructions = [];
  const nameAt = (seg) => roads[segRoad[seg]].name;
  for (let i = 1; i < routePts.length - 1; i++) {
    const k = edges[i - 1].to;
    const inDir = pointAlong([routePts[i], ...routePts.slice(Math.max(0, i - 6), i).reverse()], 15);
    const outDir = pointAlong(routePts.slice(i), 15);
    const din = bearing(inDir.p, routePts[i]);
    const dout = bearing(routePts[i], outDir.p);
    const turn = angleDiff(din, dout);
    const deg = Math.abs(turn) * 180 / Math.PI;
    const junction = degree(k) > 2;
    const prevName = nameAt(i - 1), nextName = nameAt(i);
    let type = null;
    if (junction && deg > 140) type = 'uturn';
    else if (junction && deg > 100) type = turn > 0 ? 'sharp-right' : 'sharp-left';
    else if (junction && deg > 45) type = turn > 0 ? 'right' : 'left';
    else if (junction && deg > 22) type = turn > 0 ? 'slight-right' : 'slight-left';
    else if (junction && nextName && nextName !== prevName) type = 'continue';
    if (!type) continue;
    // a name change just after the start (the start snapped onto a short link) is no instruction
    if (type === 'continue' && along[i] < 20) continue;
    // following the same road around a bend or roundabout needs no prompt
    if (type.startsWith('slight') && prevName && prevName === nextName) continue;
    const prev = instructions.at(-1);
    // two prompts close together (a short link between carriageways, a slip at a junction) are
    // one manoeuvre: say it once, as the net turn from before the first to after the second
    if (prev && along[i] - prev.at < 50) {
      if (type !== 'continue') {
        const net = angleDiff(prev.din, dout), nd = Math.abs(net) * 180 / Math.PI;
        // (turning round to the left through two turns is a tight left, not a U-turn: in
        // left-hand traffic a U-turn is made to the right)
        prev.type = nd > 140 ? (net > 0 ? 'uturn' : 'sharp-left') : nd > 100 ? (net > 0 ? 'sharp-right' : 'sharp-left') : nd > 45 ? (net > 0 ? 'right' : 'left') : nd > 22 ? (net > 0 ? 'slight-right' : 'slight-left') : 'continue';
        prev.street = nextName || prev.street;
        if (nextName && roads[segRoad[i]].local) prev.ls = roads[segRoad[i]].local; else if (nextName) delete prev.ls;
        if (nextName && roads[segRoad[i]].names) prev.ln = roads[segRoad[i]].names; else if (nextName) delete prev.ln;
      }
      continue;
    }
    // the street's name in the city's language too, for directions spoken in it
    const local = roads[segRoad[i]].local;
    const ln = roads[segRoad[i]].names;
    instructions.push({ at: r1(along[i]), type, street: nextName, ...(local && nextName ? { ls: local } : {}), ...(ln && nextName ? { ln } : {}), x: r1(routePts[i][0]), y: r1(routePts[i][1]), din, from: prevName });
  }
  // a merged prompt that nets out to going straight on along the same road is no prompt at all
  // and a jog that stays on the same street just before the real turn is part of that turn
  for (let j = instructions.length - 1; j >= 0; j--) {
    const s = instructions[j], from = s.from;
    delete s.din;
    delete s.from;
    if (s.type === 'continue' && s.street === instructions[j - 1]?.street) instructions.splice(j, 1);
    else if (s.street && s.street === from && instructions[j + 1] && instructions[j + 1].at - s.at < 80) instructions.splice(j, 1);
  }
  const total = along.at(-1);
  instructions.push({ at: r1(total), type: 'arrive', street: def.name, x: r1(routePts.at(-1)[0]), y: r1(routePts.at(-1)[1]) });
  const startDir = bearing(routePts[0], pointAlong(routePts, 12).p);

  // ---- area of interest: everything within 650 m of the route ----
  // (plus the route's extra `areas`, built the same way though no route drives them)
  const areaLines = (def.areas || []).map((line) => line.map(([lat, lon]) => proj(lat, lon)));
  const areaSegs = [];
  for (const line of [routePts, ...areaLines]) for (let i = 1; i < line.length; i++) areaSegs.push([line[i - 1], line[i]]);
  const routeGrid = new Grid(100);
  areaSegs.forEach(([a, b], i) => routeGrid.addBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), i));
  function routeDist(p, cap = 700) {
    let best = Infinity;
    for (const i of routeGrid.near(p[0], p[1], cap)) best = Math.min(best, segDist(p, areaSegs[i][0], areaSegs[i][1]));
    return best;
  }
  const KEEP = 650;

  // ---- water, parks ----
  const water = [];
  for (const rel of waterRel) {
    const outer = assembleRings(rel.members.filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry).map((m) => geo(m.geometry)));
    const inner = assembleRings(rel.members.filter((m) => m.type === 'way' && m.role === 'inner' && m.geometry).map((m) => geo(m.geometry)));
    for (const o of outer) water.push({ outer: o, holes: inner.filter((h) => pointInPolygon(h[0], o)) });
  }
  const parks = [];
  for (const e of raw) {
    if (e.type !== 'way' || !e.geometry || e.geometry.length < 4) continue;
    const t = e.tags || {};
    const ring = geo(e.geometry);
    if (dist(ring[0], ring.at(-1)) > 0.5) continue;
    if (t.natural === 'water') water.push({ outer: ring, holes: [] });
    else if (t.leisure || t.landuse) parks.push(ring);
  }
  // the sea, where the coast is near (Marine Drive, Juhu, the Sea Link)
  if (coast.length) {
    const xs = routePts.map((p) => p[0]), ys = routePts.map((p) => p[1]), M = 1400;
    const rc = { x0: Math.min(...xs) - M, y0: Math.min(...ys) - M, x1: Math.max(...xs) + M, y1: Math.max(...ys) + M };
    const sea = seaAreas(coast.map((e) => geo(e.geometry)), rc);
    for (const w of sea) { w.sea = true; water.push(w); }
    if (sea.length) console.log(`   sea: ${sea.length} area${sea.length === 1 ? '' : 's'} from ${coast.length} coastline ways`);
  }
  const waterNear = water.filter((w) => w.outer.some((p) => routeDist(p, 2500) < 2500));
  const parksNear = parks.filter((p) => routeDist(centroid(p)) < KEEP);
  const inWater = (p) => waterNear.some((w) => pointInPolygon(p, w.outer) && !w.holes.some((h) => pointInPolygon(p, h)));
  const inSea = (p) => waterNear.some((w) => w.sea && pointInPolygon(p, w.outer) && !w.holes.some((h) => pointInPolygon(p, h)));

  // ---- long bridges and elevated corridors keep clear of what they cross ----
  // A deck spanning straight between its two ends cut into the hills of Jubilee Hills on
  // the 2.4 km Durgam Cheruvu bridge and Road No. 45 corridor, and passed barely a metre
  // above the lake. A real deck keeps about 6.5 m over the ground or the water surface
  // (easing in over 150 m from each end) and changes grade gently (at most 4 %).
  {
    const waterLevel = (p) => {
      for (const w of waterNear) {
        if (!pointInPolygon(p, w.outer) || w.holes.some((h) => pointInPolygon(p, h))) continue;
        w.level ??= (() => {
          const shore = w.outer.filter((_, i) => i % 3 === 0).map((q) => ground(q[0], q[1])).sort((a, b) => a - b);
          return shore[Math.floor(shore.length * 0.3)] - 0.4;
        })();
        return w.level;
      }
      return null;
    };
    for (const r of roads) {
      if (!r.bridge) continue;
      const cum = [0];
      for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + dist(r.pts[i - 1], r.pts[i]));
      const len = cum.at(-1);
      if (len < 300) continue;
      const h = r.h.map((v, i) => {
        const p = r.pts[i];
        const wl = waterLevel(p);
        const floor = Math.max(ground(p[0], p[1]), wl ?? -Infinity);
        const taper = Math.min(1, Math.min(cum[i], len - cum[i]) / 150);
        return Math.max(v, floor + 6.5 * taper);
      });
      // raise neighbours so the grade never exceeds 4 % (only ever raises)
      for (let i = 1; i < h.length; i++) h[i] = Math.max(h[i], h[i - 1] - 0.04 * (cum[i] - cum[i - 1]));
      for (let i = h.length - 2; i >= 0; i--) h[i] = Math.max(h[i], h[i + 1] - 0.04 * (cum[i + 1] - cum[i]));
      // roads joining the deck part-way (slip ramps) rise to meet it, blending back over 80 m
      r.pts.forEach((_, i) => {
        const dh = h[i] - r.h[i];
        if (dh < 0.05) return;
        for (const [oi, j] of nodeRoads.get(r.keys[i]) || []) {
          const o = roads[oi];
          if (o === r) continue;
          for (const step of [1, -1]) {
            let sd = 0;
            for (let k = j + step; k >= 0 && k < o.pts.length; k += step) {
              sd += dist(o.pts[k - step], o.pts[k]);
              if (sd > 80) break;
              o.h[k] += dh * (1 - sd / 80);
              o.lh[k] = o.h[k] - ground(o.pts[k][0], o.pts[k][1]);
            }
          }
          o.h[j] = h[i]; // exactly level where they meet
          o.lh[j] = o.h[j] - ground(o.pts[j][0], o.pts[j][1]);
        }
      });
      r.h = h;
      r.lh = h.map((v, i) => v - ground(r.pts[i][0], r.pts[i][1]));
    }
  }

  // ---- road spatial index (for placement checks) ----
  const roadsNear = roads.filter((r) => r.pts.some((p) => routeDist(p) < KEEP + 100));
  const roadGrid = new Grid(40);
  roadsNear.forEach((r) => {
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i];
      roadGrid.addBox(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), [r, i]);
    }
  });
  const clearOfRoads = (p, margin) => {
    for (const [r, i] of roadGrid.near(p[0], p[1], 30)) if (segDist(p, r.pts[i - 1], r.pts[i]) < r.width / 2 + margin) return false;
    return true;
  };

  // ---- keep buildings off carriageways and footpaths ----
  // OSM footprints and our estimated road widths do not always agree, so any
  // footprint corner inside a road corridor is pushed back to its edge.
  const corridor = (r) => r.width / 2 + (r.rank >= 3 ? 2.4 : r.rank >= 2 ? 1.4 : 0.3) + 0.3;
  function clearRing(ring) {
    // densify long edges so a road crossing an edge is caught too
    let pts = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const n = Math.max(1, Math.ceil(dist(a, b) / 3));
      for (let k = 0; k < n; k++) pts.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, k === 0]);
    }
    let moved = false;
    for (let pass = 0; pass < 2; pass++)
      for (const p of pts)
        for (const [r, i] of roadGrid.near(p[0], p[1], 20)) {
          if (Math.min(r.lh[i - 1], r.lh[i]) > 1) continue; // flyovers pass over buildings
          const a = r.pts[i - 1], b = r.pts[i];
          const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
          const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
          const cx = a[0] + dx * t, cy = a[1] + dy * t;
          const d = Math.hypot(p[0] - cx, p[1] - cy), lim = corridor(r);
          if (d >= lim) continue;
          const nx = d > 1e-3 ? (p[0] - cx) / d : -dy / Math.sqrt(l2), ny = d > 1e-3 ? (p[1] - cy) / d : dx / Math.sqrt(l2);
          p[0] = cx + nx * lim;
          p[1] = cy + ny * lim;
          moved = true;
        }
    // drop the densified points that are not needed (original corners or a real bend)
    if (moved) {
      const keep = pts.filter((p, i) => {
        const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
        const cross = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]));
        return p[2] || cross > 0.6;
      });
      pts = keep;
    } else pts = ring.map((p) => [p[0], p[1]]);
    pts = pts.map((p) => [p[0], p[1]]);
    if (pts.length < 3 || Math.abs(polygonArea(pts)) < 15) return null;
    // a road running through the footprint (not just clipping a corner) means the
    // footprint and the road disagree: drop the building rather than block the road
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    const bx0 = Math.min(...xs), bx1 = Math.max(...xs), by0 = Math.min(...ys), by1 = Math.max(...ys);
    const reach = Math.max(bx1 - bx0, by1 - by0);
    for (const [r, i] of roadGrid.near((bx0 + bx1) / 2, (by0 + by1) / 2, reach)) {
      if (Math.min(r.lh[i - 1], r.lh[i]) > 1) continue;
      const a = r.pts[i - 1], b = r.pts[i];
      const n = Math.max(1, Math.ceil(dist(a, b) / 2));
      for (let k = 0; k <= n; k++) {
        const q = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (q[0] < bx0 || q[0] > bx1 || q[1] < by0 || q[1] > by1) continue;
        if (pointInPolygon(q, pts)) return null;
      }
    }
    return { ring: pts, moved };
  }

  // ---- context from the wider map: land use, rocks, walls, metro, stops, medians ----
  const extraFile = join(rawDir, `${def.id}.extra.json`);
  const extra = existsSync(extraFile) ? JSON.parse(readFileSync(extraFile, 'utf8')).elements : [];
  const X = buildExtras({
    def, extra, geo, proj, ground, roads: roadsNear, roadGrid, routeDist, KEEP, inWater, clearOfRoads, degree,
    H: { hash, rng, dist, polylineLength, polygonArea, centroid, pointInPolygon, segDist, bearing, angleDiff, pointAlong, Grid, r1 },
  });
  // ---- smooth slopes on every road on the ground ----
  // The grading above sets the heights; this last pass rounds off what is left of the
  // kinks (where a side road eased out of a junction, where a stretch met a pinned
  // junction height, where the terrain changed grade), so a slope rises in small, even
  // steps: the 4 m points stay, but the change of grade from one to the next is tiny.
  // Junction points stay where they are (every road through them shares that height),
  // and flyovers, bridges and their ramps keep their own profiles.
  {
    const pinned = new Set();
    for (const [k, inc] of nodeRoads) if (inc.length > 1) pinned.add(k);
    const flatAt = (r, i) => !r.bridge && r.lh[i] <= 0.6 && !r.ramp?.has(i);
    let worstBefore = 0, worstAfter = 0;
    const kink = (r, h, i) => {
      const a = dist(r.pts[i - 1], r.pts[i]), b = dist(r.pts[i], r.pts[i + 1]);
      return a > 0.5 && b > 0.5 ? Math.abs((h[i + 1] - h[i]) / b - (h[i] - h[i - 1]) / a) : 0;
    };
    // junctions first: two junction points close together, each set by a different main
    // road, could sit at quite different heights (a step of a metre or more between them).
    // Junction heights move together, every road through a junction keeping one height,
    // until no step between neighbouring points is steeper than 12 %. A junction that
    // also carries a deck or ramp stays where it is.
    {
      const nodeH = new Map(), fixedNode = new Set();
      for (const k of pinned) {
        const inc = nodeRoads.get(k);
        nodeH.set(k, roads[inc[0][0]].h[inc[0][1]]);
        if (inc.some(([ri, i]) => !flatAt(roads[ri], i))) fixedNode.add(k);
      }
      let fixes = 0;
      for (let pass = 0; pass < 60; pass++) {
        let moved = false;
        for (const r of roads) {
          for (let i = 1; i < r.pts.length; i++) {
            if (!flatAt(r, i - 1) || !flatAt(r, i)) continue;
            const ka = r.keys[i - 1], kb = r.keys[i];
            const pa = nodeH.has(ka), pb = nodeH.has(kb);
            if (!pa && !pb) continue;
            const ha = pa ? nodeH.get(ka) : r.h[i - 1], hb = pb ? nodeH.get(kb) : r.h[i];
            const over = Math.abs(hb - ha) - (0.12 * dist(r.pts[i - 1], r.pts[i]) + 0.03);
            if (over <= 0) continue;
            const sg = Math.sign(hb - ha);
            const ma = pa ? !fixedNode.has(ka) : true, mb = pb ? !fixedNode.has(kb) : true;
            if (!ma && !mb) continue;
            const da = ma && mb ? over / 2 : ma ? over : 0, db = over - da;
            if (da) { if (pa) nodeH.set(ka, ha + sg * da); else r.h[i - 1] = ha + sg * da; }
            if (db) { if (pb) nodeH.set(kb, hb - sg * db); else r.h[i] = hb - sg * db; }
            moved = true;
            fixes++;
          }
        }
        if (!moved) break;
      }
      for (const [k, h] of nodeH) for (const [ri, i] of nodeRoads.get(k)) if (flatAt(roads[ri], i)) roads[ri].h[i] = h;
      if (fixes) console.log(`   ${fixes} steps at junctions eased to 12 % or less`);
    }
    for (const r of roads) {
      const n = r.pts.length;
      if (n < 3) continue;
      const free = r.pts.map((_, i) => i > 0 && i < n - 1 && flatAt(r, i) && flatAt(r, i - 1) && flatAt(r, i + 1) && !pinned.has(r.keys[i]));
      if (!free.some(Boolean)) continue;
      for (let i = 1; i < n - 1; i++) if (free[i]) worstBefore = Math.max(worstBefore, kink(r, r.h, i));
      let h = r.h.slice();
      // each pass moves a point halfway to the straight line through its neighbours
      for (let pass = 0; pass < 60; pass++) {
        const out = h.slice();
        for (let i = 1; i < n - 1; i++) {
          if (!free[i]) continue;
          const a = dist(r.pts[i - 1], r.pts[i]), b = dist(r.pts[i], r.pts[i + 1]);
          out[i] = 0.5 * h[i] + 0.5 * (h[i - 1] * b + h[i + 1] * a) / ((a + b) || 1);
        }
        h = out;
      }
      r.h = h;
      for (let i = 1; i < n - 1; i++) if (free[i]) worstAfter = Math.max(worstAfter, kink(r, r.h, i));
    }
    console.log(`   slopes smoothed: worst change of grade between 4 m steps ${(worstBefore * 100).toFixed(1)}% -> ${(worstAfter * 100).toFixed(1)}%`);
  }

  // ---- one height at every shared point ----
  // Roads that meet share a point, and must share its height to the centimetre or the car
  // feels a step there. Decks span straight between their ends while ramps and ground roads
  // follow the land, so where a deck meets a ramp (Khairatabad flyover) the two could sit
  // 30 cm apart. Every shared point takes one height (a deck's own, if a deck runs through
  // it, as decks are rigid; else the average), and each other road eases into it with a
  // smooth S-curve over up to 40 m, stopping short of its next shared point.
  {
    let worst = 0, fixedPts = 0;
    for (const [k, inc] of nodeRoads) {
      if (inc.length < 2) continue;
      const hs = inc.map(([ri, i]) => roads[ri].h[i]);
      const spread = Math.max(...hs) - Math.min(...hs);
      if (spread < 0.005) continue;
      worst = Math.max(worst, spread);
      fixedPts++;
      const rigid = inc.filter(([ri]) => roads[ri].bridge);
      const use = rigid.length ? rigid : inc;
      const target = use.reduce((a, [ri, i]) => a + roads[ri].h[i], 0) / use.length;
      for (const [ri, i] of inc) {
        const r = roads[ri], d0 = target - r.h[i];
        if (Math.abs(d0) < 1e-4) continue;
        r.h[i] += d0;
        r.lh[i] += d0;
        for (const dir of [1, -1]) {
          // how far this road runs before its next shared point (that one must not move)
          let L = Math.max(12, Math.min(40, Math.abs(d0) / 0.01)), s = 0;
          for (let j = i + dir; j >= 0 && j < r.pts.length; j += dir) {
            s += dist(r.pts[j - dir], r.pts[j]);
            if ((nodeRoads.get(r.keys[j])?.length || 0) > 1) { L = Math.min(L, s); break; }
          }
          s = 0;
          for (let j = i + dir; j >= 0 && j < r.pts.length; j += dir) {
            s += dist(r.pts[j - dir], r.pts[j]);
            if (s >= L) break;
            const w = 0.5 * (1 + Math.cos((Math.PI * s) / L));
            r.h[j] += d0 * w;
            r.lh[j] += d0 * w;
          }
        }
      }
    }
    if (fixedPts) console.log(`   ${fixedPts} shared points given one height (worst step was ${(worst * 100).toFixed(0)} cm)`);
  }

  // deck-end ramps straight again between their (now final) two ends
  for (const { r, a, b } of ramps) {
    const lo = Math.min(a, b), hi = Math.max(a, b);
    let total = 0;
    for (let i = lo + 1; i <= hi; i++) total += dist(r.pts[i - 1], r.pts[i]);
    for (let i = lo + 1, s = 0; i < hi; i++) {
      s += dist(r.pts[i - 1], r.pts[i]);
      const h = r.h[lo] + ((r.h[hi] - r.h[lo]) * s) / (total || 1);
      r.lh[i] += h - r.h[i];
      r.h[i] = h;
    }
  }

  // road heights may also have changed since routing (long decks raised clear of the ground)
  edges.forEach((e, k) => { routeH[k + 1] = roads[e.ri].h[e.ib]; routeL[k + 1] = roads[e.ri].lh[e.ib]; });
  routeH[0] = roads[edges[0].ri].h[edges[0].ia];
  routeL[0] = roads[edges[0].ri].lh[edges[0].ia];
  // ---- width tapers where a road joins a wider deck ----
  // A bridge or flyover that ends (or begins) at a narrower road used to step in width
  // at the joint: a car in the deck's outer lane ran into the narrower road's edge and
  // its embankment wall, and could not get off the deck. Real carriageways taper: the
  // narrower road starts at the deck's width and eases to its own over 40 m.
  for (const r of roads) r.wv = r.pts.map(() => r.width);
  {
    const TAPER = 40;
    let tapered = 0;
    const leave = (r, i) => (i === 0 ? bearing(r.pts[0], r.pts[1]) : bearing(r.pts[i], r.pts[i - 1])); // direction away from an end
    for (const [, inc] of nodeRoads) {
      if (inc.length < 2) continue;
      for (const [ri, i] of inc) {
        const r = roads[ri];
        if (r.pts.length < 2 || (i !== 0 && i !== r.pts.length - 1)) continue;
        let wide = 0;
        for (const [oj, oi] of inc) {
          const o = roads[oj];
          if (oj === ri || o.pts.length < 2 || (oi !== 0 && oi !== o.pts.length - 1)) continue;
          if (o.width <= r.width + 0.3 || !(o.lh[oi] > 0.8 || o.bridge)) continue; // only wider decks
          // a continuation: the two roads leave the joint in roughly opposite directions
          if (Math.abs(angleDiff(leave(r, i), leave(o, oi))) < Math.PI - 0.6) continue;
          wide = Math.max(wide, o.width);
        }
        if (!wide) continue;
        const step = i === 0 ? 1 : -1;
        for (let k = i, d = 0; k >= 0 && k < r.pts.length; k += step) {
          if (k !== i) d += dist(r.pts[k - step], r.pts[k]);
          if (d > TAPER) break;
          const f = 1 - d / TAPER, e = f * f * (3 - 2 * f);
          r.wv[k] = Math.max(r.wv[k], r.width + (wide - r.width) * e);
        }
        tapered++;
      }
    }
    if (tapered) console.log(`   ${tapered} road ends tapered into wider decks`);
  }
  drive = computeDrive(); // widths may have changed

  // ---- buildings ----
  const landmarks = [];
  const buildings = [];
  const bGrid = new Grid(30);
  const oldCity = def.id === 'charminar';
  let droppedBuildings = 0, trimmedBuildings = 0;
  for (const e of raw) {
    if (e.type !== 'way' || !e.tags?.building || !e.geometry || e.geometry.length < 4) continue;
    let ring = geo(e.geometry);
    if (dist(ring[0], ring.at(-1)) < 0.01) ring = ring.slice(0, -1);
    if (ring.length < 3) continue;
    const c = centroid(ring);
    if (routeDist(c) > KEEP) continue;
    const name = e.tags.name || '';
    if (/^Charminar$/i.test(name)) { landmarks.push({ type: 'charminar', x: r1(c[0]), y: r1(c[1]) }); continue; }
    if (/^Buddha Statue/i.test(name)) { landmarks.push({ type: 'buddha', x: r1(c[0]), y: r1(c[1]) }); continue; }
    const cleared = clearRing(ring);
    if (!cleared) { droppedBuildings++; continue; }
    if (cleared.moved) trimmedBuildings++;
    ring = cleared.ring;
    const area = Math.abs(polygonArea(ring));
    if (area < 12) continue;
    const cls = X.classify(e.tags, ring, area, c, oldCity);
    let h = parseFloat(e.tags.height);
    const lv = parseFloat(e.tags['building:levels']);
    if (!(h > 2 && h < 300)) {
      const levels = lv > 0 ? lv : X.levelsFor(cls, area, hash(String(e.id)), oldCity);
      h = cls === 'temple' ? 6 : cls === 'industrial' ? 7 : levels * 3.3 + 0.6;
    }
    if (polygonArea(ring) < 0) ring.reverse(); // counter-clockwise
    buildings.push({ p: ring.map((q) => [r1(q[0]), r1(q[1])]), h: r1(h), c: Math.floor(hash('c' + e.id) * 6), k: BUILDING_CLASS[cls] });
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    bGrid.addBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), ring);
  }

  // ---- buildings must never overlap each other ----
  // Overlaps are tested on footprints pulled in by 0.25 m, so terraced neighbours
  // that share a wall are fine but real overlaps are caught.
  const shrink = (R, d) => {
    const c = centroid(R);
    return R.map((q) => {
      const dx = q[0] - c[0], dy = q[1] - c[1], l = Math.hypot(dx, dy) || 1;
      return [q[0] - (dx / l) * Math.min(d, l * 0.5), q[1] - (dy / l) * Math.min(d, l * 0.5)];
    });
  };
  const segCross = (a, b, c, d) => {
    const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  const ringsOverlap = (A0, B0) => {
    const A = shrink(A0, 0.25), B = shrink(B0, 0.25);
    if (A.some((q) => pointInPolygon(q, B)) || B.some((q) => pointInPolygon(q, A))) return true;
    for (let i = 0; i < A.length; i++)
      for (let j = 0; j < B.length; j++) if (segCross(A[i], A[(i + 1) % A.length], B[j], B[(j + 1) % B.length])) return true;
    return false;
  };
  const kept = new Grid(30);
  const keep = (b) => {
    const xs = b.p.map((q) => q[0]), ys = b.p.map((q) => q[1]);
    kept.addBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), b);
  };
  const overlapsKept = (ring) => {
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 2;
    for (const b of kept.near(cx, cy, reach)) if (ringsOverlap(ring, b.p)) return true;
    return false;
  };
  const overlapsKeptAlive = (ring) => {
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 2;
    for (const b of kept.near(cx, cy, reach)) if (!b.dead && ringsOverlap(ring, b.p)) return true;
    return false;
  };
  let overlapDropped = 0;
  {
    const byArea = buildings.slice().sort((x, y) => Math.abs(polygonArea(y.p)) - Math.abs(polygonArea(x.p)));
    const ok = new Set();
    for (const b of byArea) {
      if (overlapsKept(b.p)) { overlapDropped++; continue; }
      keep(b);
      ok.add(b);
    }
    for (let i = buildings.length - 1; i >= 0; i--) if (!ok.has(buildings[i])) buildings.splice(i, 1);
  }

  // ---- famous places: real names, real footprints, architecture modelled on the building ----
  // The catalogue is tools/landmarks.config.mjs; footprints come from
  // tools/raw/<id>.landmarks.json (fetch-landmarks.mjs) or, by id, from the main extract.
  {
    // every download of this route's city; distance to this route decides
    const lmEls = [];
    const seenEl = new Set();
    for (const rt of ROUTES) {
      if (rt.city !== def.city) continue;
      const f = join(rawDir, `${rt.id}.landmarks.json`);
      if (!existsSync(f)) continue;
      for (const e of JSON.parse(readFileSync(f, 'utf8')).elements) {
        const k = `${e.type}${e.id}`;
        if (!seenEl.has(k)) { seenEl.add(k); lmEls.push(e); }
      }
    }
    const rawById = new Map(raw.filter((e) => e.type === 'way').map((e) => [e.id, e]));
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const hull = (pts) => {
      const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const lo = [], up = [];
      for (const q of p) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
      for (const q of p.reverse()) { while (up.length >= 2 && cross(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
      return lo.slice(0, -1).concat(up.slice(0, -1));
    };
    const ringOf = (e) => {
      if (e.type === 'way' && e.geometry) {
        let r = geo(e.geometry.filter(Boolean));
        if (r.length > 3 && dist(r[0], r.at(-1)) < 0.01) r = r.slice(0, -1);
        return r.length >= 3 ? r : null;
      }
      if (e.type === 'relation' && e.members) {
        const pts = [];
        for (const m of e.members) if (m.role !== 'inner' && m.geometry) pts.push(...geo(m.geometry.filter(Boolean)));
        if (pts.length >= 3) return hull(pts);
      }
      // only its extent is known: the bounding box
      if (e.bounds) {
        const a = proj(e.bounds.minlat, e.bounds.minlon), b = proj(e.bounds.maxlat, e.bounds.maxlon);
        if (b[0] - a[0] > 4 && b[1] - a[1] > 4) return [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
      }
      return null;
    };
    const posOf = (e) => (e.type === 'node' ? proj(e.lat, e.lon) : null);
    // smallest rectangle around a footprint (rotating the hull's edges)
    const minRect = (pts) => {
      const h = hull(pts);
      let best = null;
      for (let i = 0; i < h.length; i++) {
        const a = h[i], b = h[(i + 1) % h.length], L = dist(a, b) || 1;
        const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
        let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (const q of h) {
          const u = q[0] * ux + q[1] * uy, v = -q[0] * uy + q[1] * ux;
          u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
        }
        const area = (u1 - u0) * (v1 - v0);
        if (!best || area < best.area) {
          const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
          best = { area, c: [cu * ux - cv * uy, cu * uy + cv * ux], U: [ux, uy], V: [-uy, ux], su: u1 - u0, sv: v1 - v0 };
        }
      }
      return best;
    };
    const nearestDrive = (c) => {
      let best = null;
      for (const q of drive) { const dd = dist(q, c); if (!best || dd < best.d) best = { d: dd, q }; }
      return best;
    };
    const rectRing = (c, n, w, d) => {
      const t = [-n[1], n[0]];
      return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [c[0] + t[0] * a * w / 2 + n[0] * b * d / 2, c[1] + t[1] * a * w / 2 + n[1] * b * d / 2]);
    };
    const rectClear = (ring) => {
      for (let i = 0; i < 4; i++) {
        const a = ring[i], b = ring[(i + 1) % 4];
        for (let k = 0; k <= 6; k++) if (!clearOfRoads([a[0] + (b[0] - a[0]) * k / 6, a[1] + (b[1] - a[1]) * k / 6], 1.5)) return false;
      }
      return true;
    };
    let placed = 0;
    for (const f of FAMOUS) {
      if (!f.routes.includes(def.id)) continue;
      const nameOf = (e) => e.tags?.['name:en'] || e.tags?.name || '';
      let cands = lmEls.filter((e) => f.match.test(nameOf(e)) && !e.tags?.highway && !e.tags?.railway && !e.tags?.public_transport && !e.tags?.shop?.match?.(/ticket/));
      if (f.osmId && rawById.has(f.osmId)) cands = [rawById.get(f.osmId)];
      if (!cands.length) continue;
      // prefer a real footprint (a building, then any area), then a point
      const scored = cands.map((e) => {
        let ring = ringOf(e);
        const pos = ring ? centroid(ring) : posOf(e);
        // a point only: the biggest real building footprint around it is the place itself
        if (!ring && pos && !f.park) {
          let bestB = null;
          for (const w of raw) {
            if (w.type !== 'way' || !w.tags?.building || !w.geometry || w.geometry.length < 4) continue;
            const g = w.geometry[0];
            const q0 = proj(g.lat, g.lon);
            if (Math.abs(q0[0] - pos[0]) > 120 || Math.abs(q0[1] - pos[1]) > 120) continue;
            const r = geo(w.geometry);
            const cc = centroid(r);
            if (!pointInPolygon(pos, r) && dist(cc, pos) > 35) continue;
            const ar = Math.abs(polygonArea(r));
            if (ar > 600 && (!bestB || ar > bestB.ar)) bestB = { r, ar };
          }
          if (bestB) ring = bestB.r;
        }
        const area = ring ? Math.abs(polygonArea(ring)) : 0;
        const bld = e.tags?.building && e.tags.building !== 'no';
        const score = (f.park ? (e.tags?.leisure || e.tags?.tourism ? 3 : 0) : (bld ? 3 : 0)) + (ring ? 2 : 0) + Math.min(1, area / 5000);
        return { e, ring, pos, score };
      }).filter((c) => c.pos).sort((a, b) => b.score - a.score || routeDist(a.pos, 3000) - routeDist(b.pos, 3000));
      const best = scored[0];
      if (process.env.DEBUG_FAMOUS) console.log('famous?', def.id, f.id, scored.slice(0, 3).map((c) => `${c.e.type}${c.e.id}:${(c.e.tags?.name || '').slice(0, 30)} score ${c.score.toFixed(1)} dist ${Math.round(routeDist(c.pos, 3000))}`).join(' | '));
      if (!best || routeDist(best.pos, 1300) > (f.style === 'buddha' ? 1100 : 900)) continue; // further out the terrain ends (the Buddha stands in the lake)
      if (f.style === 'buddha') {
        landmarks.push({ type: 'buddha', x: r1(best.pos[0]), y: r1(best.pos[1]) });
        placed++;
        continue;
      }
      // a site outline (a campus or plot, not a building): use the biggest building on it
      if (best.ring && !f.park && !(best.e.tags?.building && best.e.tags.building !== 'no') && Math.abs(polygonArea(best.ring)) > 6000) {
        let big = null;
        for (const w of raw) {
          if (w.type !== 'way' || !w.tags?.building || !w.geometry || w.geometry.length < 4) continue;
          const g0 = proj(w.geometry[0].lat, w.geometry[0].lon);
          if (Math.abs(g0[0] - best.pos[0]) > 300 || Math.abs(g0[1] - best.pos[1]) > 300) continue;
          const r = geo(w.geometry);
          if (!pointInPolygon(centroid(r), best.ring)) continue;
          const ar = Math.abs(polygonArea(r));
          if (ar > 500 && (!big || ar > big.ar)) big = { r, ar };
        }
        if (big) { best.ring = big.r; best.pos = centroid(big.r); }
      }
      const near = nearestDrive(best.pos);
      if (f.style === 'gateway') {
        // the park's entrance arch, on its boundary nearest the route, facing the road
        if (!best.ring) continue;
        let q = null;
        for (let i = 0; i < best.ring.length; i++) {
          const a = best.ring[i], b = best.ring[(i + 1) % best.ring.length];
          for (let k = 0; k <= 8; k++) {
            const p = [a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8];
            const dd = nearestDrive(p).d;
            if (!q || dd < q.d) q = { d: dd, p };
          }
        }
        if (!q || q.d > 400) continue;
        const to = nearestDrive(q.p).q;
        let n = [to[0] - q.p[0], to[1] - q.p[1]];
        const L = Math.hypot(n[0], n[1]) || 1;
        n = [n[0] / L, n[1] / L];
        let c = q.p, ok = false;
        for (let k = 0; k < 12 && !ok; k++) {
          ok = rectClear(rectRing(c, n, 11, 3)) && !inWater(c);
          if (!ok) c = [c[0] - n[0] * 2, c[1] - n[1] * 2]; // step into the park
        }
        if (!ok) continue;
        landmarks.push({ type: 'famous', style: 'gateway', id: f.id, n: f.name, te: f.te, x: r1(c[0]), y: r1(c[1]), w: 11, d: 3, a: r1(Math.atan2(n[0], n[1])), h: 7 });
        placed++;
        continue;
      }
      let c, nrm, w, d;
      if (best.ring) {
        const R = minRect(best.ring);
        c = R.c;
        const t = [near.q[0] - c[0], near.q[1] - c[1]];
        // the front faces the route: the rectangle axis pointing most nearly at it
        const du = t[0] * R.U[0] + t[1] * R.U[1], dv = t[0] * R.V[0] + t[1] * R.V[1];
        if (Math.abs(du) > Math.abs(dv)) { nrm = du > 0 ? R.U : [-R.U[0], -R.U[1]]; d = R.su; w = R.sv; }
        else { nrm = dv > 0 ? R.V : [-R.V[0], -R.V[1]]; d = R.sv; w = R.su; }
      } else {
        c = best.pos;
        const t = [near.q[0] - c[0], near.q[1] - c[1]], L = Math.hypot(t[0], t[1]) || 1;
        nrm = [t[0] / L, t[1] / L];
        [w, d] = f.size || [40, 30];
        // a point only: make sure the assumed plot stays off every road
        let ok = false;
        for (let k = 0; k < 15 && !ok; k++) {
          ok = rectClear(rectRing(c, nrm, w, d));
          if (!ok) c = [c[0] - nrm[0] * 3, c[1] - nrm[1] * 3];
        }
        if (!ok) continue;
      }
      if (w < 6 || d < 6) continue;
      const ring = rectRing(c, nrm, w, d);
      // the generic buildings on this plot make way for the real one
      const grown = rectRing(c, nrm, w + 3, d + 3);
      for (let i = buildings.length - 1; i >= 0; i--) {
        const bc = centroid(buildings[i].p);
        if (pointInPolygon(bc, grown)) { buildings[i].dead = true; buildings.splice(i, 1); }
      }
      keep({ p: ring, famous: true });
      const lv = parseFloat(best.e.tags?.['building:levels']);
      const h = f.h || (lv > 0 ? lv * 3.6 : 30);
      landmarks.push({ type: 'famous', style: f.style, id: f.id, n: f.name, te: f.te, x: r1(c[0]), y: r1(c[1]), w: r1(w), d: r1(d), a: r1(Math.atan2(nrm[0], nrm[1])), h: r1(h), ...(f.palette ? { pal: f.palette } : {}) });
      placed++;
    }
    if (placed) console.log(`   ${placed} famous places: ${landmarks.filter((l) => l.type === 'famous' || l.type === 'buddha').map((l) => l.id || l.type).join(', ')}`);
  }

  // ---- continuous street frontage where OSM has no buildings mapped ----
  // Hyderabad streets are lined wall to wall with buildings; OSM coverage has
  // gaps, so narrow plots are filled in along both sides of every road near the
  // route (estimated), set back to the footpath line and never over a road,
  // a junction mouth, water, a park or an existing building.
  const rand = rng(hash(def.id));
  let filler = 0;
  // at-grade railway lines: railway land is never built on
  const railGrid = new Grid(40);
  for (const l of X.rails) {
    if (l.e) continue;
    for (let i = 1; i < l.p.length; i++) railGrid.addBox(Math.min(l.p[i - 1][0], l.p[i][0]), Math.min(l.p[i - 1][1], l.p[i][1]), Math.max(l.p[i - 1][0], l.p[i][0]), Math.max(l.p[i - 1][1], l.p[i][1]), [l.p[i - 1], l.p[i]]);
  }
  const railDist = (q, cap = 60) => {
    let best = Infinity;
    for (const [a, b] of railGrid.near(q[0], q[1], cap)) best = Math.min(best, segDist(q, a, b));
    return best;
  };
  // water a little way behind a plot (a lakefront promenade, not a building plot)
  const waterBehind = (cx, cy, nx, ny, reach) => {
    for (let k = 8; k <= reach; k += 8) if (inWater([cx + nx * k, cy + ny * k])) return true;
    return false;
  };
  const junctionPts = new Grid(40);
  for (const r of roadsNear) r.keys.forEach((k, i) => { if (degree(k) > 2) junctionPts.addBox(r.pts[i][0], r.pts[i][1], r.pts[i][0], r.pts[i][1], r.pts[i]); });
  const nearJunction = (q, d) => {
    for (const j of junctionPts.near(q[0], q[1], d)) if (dist(j, q) < d) return true;
    return false;
  };
  // any road centre line (flyovers included) passing through an estimated plot
  const ringHitsRoad = (ring) => {
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (const [r, i] of roadGrid.near((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 2)) {
      const a = r.pts[i - 1], b = r.pts[i];
      const n = Math.max(1, Math.ceil(dist(a, b) / 1.5));
      for (let k = 0; k <= n; k++) {
        const q = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        if (q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1 && pointInPolygon(q, ring)) return true;
      }
    }
    return false;
  };
  const clearOfCorridors = (q) => {
    for (const [r, i] of roadGrid.near(q[0], q[1], 25)) {
      if (Math.min(r.lh[i - 1], r.lh[i]) > 1) continue;
      if (segDist(q, r.pts[i - 1], r.pts[i]) < corridor(r)) return false;
    }
    return true;
  };
  for (const r of roadsNear) {
    if (r.rank < 2 || r.link || r.cls === 'service' || r.lh.some((v) => v > 0.6)) continue;
    const len = polylineLength(r.pts);
    const main = r.rank >= 3;
    for (const side of [-1, 1]) {
      for (let s = 4; s < len - 4; ) {
        const widthAlong = oldCity ? 4 + rand() * 4 : main ? 6 + rand() * 6 : 7 + rand() * 6;
        const here = s + widthAlong / 2;
        s += widthAlong + (rand() < 0.12 ? 2 + rand() * 4 : 0); // the odd gap or lane between plots
        if (here > len - 3) break;
        const { p, dir } = pointAlong(r.pts, here);
        if (routeDist(p) > 320) continue;
        if (nearJunction(p, r.width / 2 + 9)) continue;
        const depth = oldCity ? 8 + rand() * 5 : 9 + rand() * 7;
        const off = corridor(r) + 0.3 + depth / 2;
        const nx = Math.cos(dir) * side, ny = -Math.sin(dir) * side;
        const cx = p[0] + nx * off, cy = p[1] + ny * off;
        const fx = Math.sin(dir), fy = Math.cos(dir);
        const corners = [
          [cx - fx * widthAlong / 2 - nx * depth / 2, cy - fy * widthAlong / 2 - ny * depth / 2],
          [cx + fx * widthAlong / 2 - nx * depth / 2, cy + fy * widthAlong / 2 - ny * depth / 2],
          [cx + fx * widthAlong / 2 + nx * depth / 2, cy + fy * widthAlong / 2 + ny * depth / 2],
          [cx - fx * widthAlong / 2 + nx * depth / 2, cy - fy * widthAlong / 2 + ny * depth / 2],
        ];
        if (inWater([cx, cy]) || corners.some(inWater)) continue;
        if (!corners.every(clearOfCorridors) || !clearOfCorridors([cx, cy])) continue;
        if (parksNear.some((pk) => pointInPolygon([cx, cy], pk))) continue;
        // no plots wedged between a road and the railway, and lakefronts stay open
        if (railDist([cx, cy]) < depth / 2 + 14) continue;
        if (waterBehind(cx, cy, nx, ny, 70)) continue;
        const ring = polygonArea(corners) < 0 ? corners.slice().reverse() : corners;
        if (overlapsKept(ring) || ringHitsRoad(ring)) continue;
        const shopsHere = main || hash(`${r.osm}${Math.round(here)}`) < 0.25;
        const levels = oldCity ? 1 + Math.floor(rand() * 3) : def.id === 'hitec-city' && main ? 3 + Math.floor(rand() * 5) : shopsHere ? 2 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
        const b = { p: ring.map((q) => [r1(q[0]), r1(q[1])]), h: r1(levels * 3.3 + 0.6), c: Math.floor(rand() * 6), f: 1, k: shopsHere ? BUILDING_CLASS.shops : BUILDING_CLASS.house };
        buildings.push(b);
        keep(b);
        bGrid.addBox(Math.min(...ring.map((q) => q[0])), Math.min(...ring.map((q) => q[1])), Math.max(...ring.map((q) => q[0])), Math.max(...ring.map((q) => q[1])), ring);
        filler++;
      }
    }
  }

  // ---- empty plots behind the frontage (estimated) ----
  // OSM leaves whole blocks of the city unmapped; behind the street frontage they used to
  // show as bare earth. Every open plot near the route gets buildings, set square to the
  // nearest street, never on a road, a footpath, water, a park or green land, the railway's
  // verge or a lakefront (those are lawns, see "ground cover" below).
  let infill = 0;
  const lakeLawns = []; // open lakeside plots made lawns (trees are added with the others)
  {
    const greenLand = X.landuse.filter((l) => ['grass', 'wood', 'scrub', 'cemetery', 'farm', 'rock', 'sand'].includes(l.k));
    const nearWater = (q) => {
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        for (const d of [30, 60, 95]) if (inWater([q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d])) return true;
      }
      return inWater(q);
    };
    const nearestRoadDir = (q) => {
      let best = null, bd = 70;
      for (const [r, i] of roadGrid.near(q[0], q[1], 70)) {
        const d = segDist(q, r.pts[i - 1], r.pts[i]);
        if (d < bd) { bd = d; best = bearing(r.pts[i - 1], r.pts[i]); }
      }
      return best;
    };
    const allPts = [...routePts, ...areaLines.flat()];
    const [bx0, by0] = [Math.min(...allPts.map((p) => p[0])) - 200, Math.min(...allPts.map((p) => p[1])) - 200];
    const [bx1, by1] = [Math.max(...allPts.map((p) => p[0])) + 200, Math.max(...allPts.map((p) => p[1])) + 200];
    // clear of every road and its footpaths at any height: a plot under a ramp or a flyover
    // would stand in its way (clearOfCorridors only looks at roads on the ground)
    const clearOfAllRoads = (q) => {
      for (const [r, i] of roadGrid.near(q[0], q[1], 25)) if (segDist(q, r.pts[i - 1], r.pts[i]) < corridor(r) + 0.5) return false;
      return true;
    };
    const STEP = 15;
    for (let gx = bx0; gx < bx1; gx += STEP)
      for (let gy = by0; gy < by1; gy += STEP) {
        const c0 = [gx + (rand() - 0.5) * 4, gy + (rand() - 0.5) * 4];
        const DBG = process.env.DEBUG_INFILL && process.env.DEBUG_INFILL.split(';').some((t) => { const [a, b] = t.split(',').map(Number); return Math.hypot(a - c0[0], b - c0[1]) < 9; });
        const why = (r) => { if (DBG) console.log('      infill', def.id, Math.round(c0[0]), Math.round(c0[1]), r); };
        if (routeDist(c0) > 180) { why('far'); continue; }
        if (railDist(c0) < 30) { why('rail'); continue; } // the verge's edge
        if (parksNear.some((pk) => pointInPolygon(c0, pk))) { why('park'); continue; }
        if (greenLand.some((l) => pointInPolygon(c0, l.p))) { why('green'); continue; }
        if (!clearOfCorridors(c0)) { why('corridor'); continue; }
        if (nearWater(c0)) {
          // a lakeside plot stays open: a lawn, with a tree or two (planted with the other trees)
          why('water');
          if (!inWater(c0)) {
            const h = STEP / 2 + 0.5;
            X.landuse.push({ k: 'grass', p: [[c0[0] - h, c0[1] - h], [c0[0] + h, c0[1] - h], [c0[0] + h, c0[1] + h], [c0[0] - h, c0[1] + h]].map((q) => [r1(q[0]), r1(q[1])]) });
            lakeLawns.push(c0);
          }
          continue;
        }
        const dir = nearestRoadDir(c0);
        if (dir === null) { why('noroad'); continue; } // far from any street: open land
        const fx = Math.sin(dir), fy = Math.cos(dir), nx = Math.cos(dir), ny = -Math.sin(dir);
        // a full-size plot if it fits, else a smaller house tucked in
        let ring = null;
        for (const [w, d] of [[9 + rand() * 6, 9 + rand() * 7], [8, 8], [6, 6.5]]) {
          const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [c0[0] + fx * (w / 2) * a + nx * (d / 2) * b, c0[1] + fy * (w / 2) * a + ny * (d / 2) * b]);
          if (!corners.every(clearOfCorridors) || !corners.every(clearOfAllRoads) || !clearOfAllRoads(c0) || corners.some(inWater) || corners.some((q) => railDist(q) < 30)) continue;
          const rg = polygonArea(corners) < 0 ? corners.slice().reverse() : corners;
          if (overlapsKept(rg) || ringHitsRoad(rg)) continue;
          ring = rg;
          break;
        }
        if (!ring) { why('nofit'); continue; }
        why('BUILT');
        const levels = oldCity ? 1 + Math.floor(rand() * 3) : def.id === 'hitec-city' ? 3 + Math.floor(rand() * 6) : 2 + Math.floor(rand() * 4);
        const flats = levels >= 4;
        const b = { p: ring.map((q) => [r1(q[0]), r1(q[1])]), h: r1(levels * 3.3 + 0.6), c: Math.floor(rand() * 6), f: 1, k: flats ? BUILDING_CLASS.apartments : BUILDING_CLASS.house };
        buildings.push(b);
        keep(b);
        bGrid.addBox(Math.min(...ring.map((q) => q[0])), Math.min(...ring.map((q) => q[1])), Math.max(...ring.map((q) => q[0])), Math.max(...ring.map((q) => q[1])), ring);
        infill++;
      }
    console.log(`   ${infill} buildings on empty plots behind the frontage`);
  }

  // ---- temples, mosques and churches from OSM places of worship ----
  // A mapped point inside (or right beside) a building gives that building its
  // architecture; a point with no building gets a modest one of its own where
  // there is room. Each place also draws parked two-wheelers, an auto and a
  // flower stall outside, and people gathering (see the pedestrians module).
  const worshipFile = join(rawDir, `${def.id}.worship.json`);
  const worshipRaw = existsSync(worshipFile) ? JSON.parse(readFileSync(worshipFile, 'utf8')).elements : [];
  const worship = [];
  const worshipStalls = [], worshipParked = [];
  for (const e of worshipRaw) {
    const t = e.tags || {};
    const ll = e.center || e;
    if (ll.lat === undefined) continue;
    const pt = proj(ll.lat, ll.lon);
    if (routeDist(pt) > 450) continue;
    // a famous place stands here (Mecca Masjid, Peddamma Temple...): it has its own model
    if (landmarks.some((l) => l.type === 'famous' && dist([l.x, l.y], pt) < Math.max(l.w || 0, l.d || 0) / 2 + 25)) continue;
    const name = (t.name || '').trim();
    const kind = t.religion === 'muslim' || /masjid|mosque|dargah/i.test(name) ? 'mosque' : t.religion === 'christian' || /church|chapel/i.test(name) ? 'church' : 'temple';
    let target = null, bd = 25;
    for (const b of kept.near(pt[0], pt[1], 25)) {
      if (b.dead) continue;
      if (pointInPolygon(pt, b.p)) { target = b; break; }
      const d = dist(centroid(b.p), pt);
      if (d < bd && Math.abs(polygonArea(b.p)) < 2500) { bd = d; target = b; }
    }
    let nr = null;
    for (const [r, i] of roadGrid.near(pt[0], pt[1], 60)) {
      if (r.rank < 2 || r.lh[i] > 0.6) continue;
      const d = segDist(pt, r.pts[i - 1], r.pts[i]);
      if (!nr || d < nr.d) nr = { r, i, d, dir: bearing(r.pts[i - 1], r.pts[i]) };
    }
    if (!target && nr) {
      // a modest building of its own, set back from the road and facing it
      const [wAlong, depth] = kind === 'church' ? [11, 18] : kind === 'mosque' ? [14, 14] : [9, 11];
      const a = nr.r.pts[nr.i - 1], b = nr.r.pts[nr.i];
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const tt = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / l2));
      const sideSign = Math.sign(dx * (pt[1] - a[1]) - dy * (pt[0] - a[0])) < 0 ? 1 : -1;
      const nx = Math.cos(nr.dir) * sideSign, ny = -Math.sin(nr.dir) * sideSign;
      const fx = Math.sin(nr.dir), fy = Math.cos(nr.dir);
      for (const extra of [0, 4, 8]) {
        const off = corridor(nr.r) + 0.5 + depth / 2 + extra;
        const cx = a[0] + dx * tt + nx * off, cy = a[1] + dy * tt + ny * off;
        const ring = [
          [cx - fx * wAlong / 2 - nx * depth / 2, cy - fy * wAlong / 2 - ny * depth / 2],
          [cx + fx * wAlong / 2 - nx * depth / 2, cy + fy * wAlong / 2 - ny * depth / 2],
          [cx + fx * wAlong / 2 + nx * depth / 2, cy + fy * wAlong / 2 + ny * depth / 2],
          [cx - fx * wAlong / 2 + nx * depth / 2, cy - fy * wAlong / 2 + ny * depth / 2],
        ];
        if (!ring.every(clearOfCorridors) || ring.some(inWater) || ringHitsRoad(ring)) continue;
        // a mapped place of worship takes precedence over estimated filler plots
        for (const fb of kept.near(cx, cy, 20)) if (fb.f && ringsOverlap(ring, fb.p)) fb.dead = true;
        if (overlapsKeptAlive(ring)) continue;
        const ccw = polygonArea(ring) < 0 ? ring.slice().reverse() : ring;
        target = { p: ccw.map((q) => [r1(q[0]), r1(q[1])]), h: 6, c: 0, k: BUILDING_CLASS[kind] };
        buildings.push(target);
        keep(target);
        break;
      }
    }
    if (!target) continue;
    target.k = BUILDING_CLASS[kind];
    if (!(target.h > 4)) target.h = 6;
    if (kind === 'temple' && target.h > 14 && Math.abs(polygonArea(target.p)) < 600) target.h = 7;
    if (name && name.length <= 28) {
      target.s ||= [];
      if (!target.s.includes(name)) target.s.unshift(name);
      target.s = target.s.slice(0, 2);
    }
    const c = centroid(target.p);
    worship.push({ x: r1(c[0]), y: r1(c[1]), k: kind, n: name });
    // life outside: parked two-wheelers, an auto waiting for a fare, a flower stall
    if (nr) {
      const r = nr.r, a = r.pts[nr.i - 1], b = r.pts[nr.i];
      const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const tt = Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / l2));
      const sideSign = Math.sign(dx * (c[1] - a[1]) - dy * (c[0] - a[0])) < 0 ? 1 : -1;
      const nx = Math.cos(nr.dir) * sideSign, ny = -Math.sin(nr.dir) * sideSign, fx = Math.sin(nr.dir), fy = Math.cos(nr.dir);
      const bx = a[0] + dx * tt, by = a[1] + dy * tt;
      const hh = r.h[nr.i];
      for (let k = -4; k <= 4; k++) {
        const along = k * 1.1 + 6;
        const q = [bx + fx * along + nx * (r.width / 2 + 0.9), by + fy * along + ny * (r.width / 2 + 0.9)];
        if (!clearOfRoads(q, 0.3)) continue;
        worshipParked.push({ x: r1(q[0]), y: r1(q[1]), h: r1(hh), dir: r1(nr.dir), t: ((k + 9) * 5) % 55, side: sideSign });
      }
      const qa = [bx - fx * 7 + nx * (r.width / 2 + 0.4), by - fy * 7 + ny * (r.width / 2 + 0.4)];
      worshipParked.push({ x: r1(qa[0]), y: r1(qa[1]), h: r1(hh), dir: r1(nr.dir), t: 61, side: sideSign });
      const qs = [bx + nx * (corridor(r) - 0.4), by + ny * (corridor(r) - 0.4)];
      if (clearOfRoads(qs, 0.8)) worshipStalls.push({ x: r1(qs[0]), y: r1(qs[1]), h: r1(hh), dir: r1(nr.dir), t: 4 });
    }
  }
  for (let i = buildings.length - 1; i >= 0; i--) if (buildings[i].dead) buildings.splice(i, 1);

  // ---- real shop, restaurant and bank names onto their buildings ----
  const poiFile = join(rawDir, `${def.id}.pois.json`);
  const pois = existsSync(poiFile) ? JSON.parse(readFileSync(poiFile, 'utf8')).elements : [];
  const bIndex = new Grid(30);
  for (const b of buildings) {
    const xs = b.p.map((q) => q[0]), ys = b.p.map((q) => q[1]);
    bIndex.addBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), b);
  }
  let named = 0;
  const signNames = [];
  for (const e of pois) {
    const name = (e.tags?.name || '').trim();
    if (!name || name.length > 28) continue;
    const ll = e.center || e;
    if (ll.lat === undefined) continue;
    const p = proj(ll.lat, ll.lon);
    if (routeDist(p) > 400) continue;
    let target = null, bd = 25;
    for (const b of bIndex.near(p[0], p[1], 25)) {
      if (pointInPolygon(p, b.p)) { target = b; break; }
      const d = dist(centroid(b.p), p);
      if (d < bd) { bd = d; target = b; }
    }
    if (!target) continue;
    target.s ||= [];
    // keep the local-language name alongside when OSM has one: "English|తెలుగు" / "English|ಕನ್ನಡ"
    const te = (e.tags[`name:${lang}`] || '').trim();
    const label = te && te !== name ? `${name}|${te}` : name;
    if (target.s.length < 2 && !target.s.includes(label)) {
      target.s.push(label);
      named++;
      if (!signNames.includes(name)) signNames.push(name);
    }
  }

  // ---- street stalls and parked vehicles (estimated: OSM does not map these) ----
  const routeRoadSet = new Set(segRoad.map((ri) => roads[ri]));
  const stalls = [], parked = [];
  stalls.push(...worshipStalls);
  parked.push(...worshipParked);
  const sidePoint = (r, s, side, off) => {
    const { p, dir, i } = pointAlong(r.pts, s);
    const rx = Math.cos(dir) * side, ry = -Math.sin(dir) * side;
    return { x: p[0] + rx * off, y: p[1] + ry * off, dir, h: r.h[Math.min(i, r.h.length - 1)], i };
  };
  const nearShops = (q, d = 22) => {
    for (const b of bIndex.near(q[0], q[1], d)) if (b.k === BUILDING_CLASS.shops || b.s) return true;
    return false;
  };
  for (const r of roadsNear) {
    if (r.lift > 1 || r.lh.some((v) => v > 0.6)) continue;
    const len = polylineLength(r.pts);
    // handcarts and tea stalls on the footpaths of busy shopping streets
    if (r.rank >= 3) {
      for (let s = 15; s < len - 10; s += 22) {
        // on a one-way carriageway the outer kerb (left of travel), never the median
        const q = sidePoint(r, s, r.oneway ? (r.reverse ? 1 : -1) : hash(`${r.osm}st${s}`) < 0.5 ? 1 : -1, r.width / 2 + 1.3);
        if (routeDist([q.x, q.y]) > 350 || hash(`${r.osm}sp${s}`) > 0.28 || !nearShops([q.x, q.y])) continue;
        // stalls stand on the footpath, never on any carriageway or inside a building
        if (!clearOfRoads([q.x, q.y], 0.8)) continue;
        let inside = false;
        for (const b of bIndex.near(q.x, q.y, 3)) if (pointInPolygon([q.x, q.y], b.p)) inside = true;
        if (inside) continue;
        stalls.push({ x: r1(q.x), y: r1(q.y), h: r1(q.h), dir: r1(q.dir), t: Math.floor(hash(`${r.osm}t${s}`) * 4) });
      }
    }
    // cars and bikes parked along the kerb of side streets (never on the route itself)
    if (r.rank >= 2 && r.rank <= 4 && !routeRoadSet.has(r) && !r.bridge) {
      for (let s = 10; s < len - 8; s += 7) {
        // one-way streets park on the left kerb of travel; two-way on either side
        const side = r.oneway ? (r.reverse ? -1 : 1) : hash(`${r.osm}ps${s}`) < 0.5 ? 1 : -1;
        const t = Math.floor(hash(`${r.osm}pt${s}`) * 100);
        const bike = t < 55;
        // bikes stand on the footpath, cars half up on it, as on Hyderabad side streets
        const q = sidePoint(r, s, -side, r.width / 2 + (bike ? 0.9 : 0.4));
        if (routeDist([q.x, q.y]) > 300 || hash(`${r.osm}pp${s}`) > 0.32 || !nearShops([q.x, q.y], 18)) continue;
        // never on another road's carriageway (at junctions and where roads run side by side)
        let clash = false;
        for (const [o, oi] of roadGrid.near(q.x, q.y, 20)) if (o !== r && segDist([q.x, q.y], o.pts[oi - 1], o.pts[oi]) < o.width / 2 + 1.1) clash = true;
        if (clash) continue;
        parked.push({ x: r1(q.x), y: r1(q.y), h: r1(q.h), dir: r1(q.dir + (hash(`${r.osm}pd${s}`) < 0.5 ? 0 : Math.PI)), t, side: -side });
      }
    }
  }
  // stalls cluster at bus stops and metro stations too
  for (const b of [...X.busStops, ...X.stations.filter((s) => s.k === 'metro').map((s) => ({ ...s, h: ground(s.x, s.y) }))]) {
    for (let k = 0; k < 2; k++) {
      const a = hash(`${b.x}${b.y}${k}`) * Math.PI * 2;
      const q = [b.x + Math.cos(a) * (6 + k * 3), b.y + Math.sin(a) * (6 + k * 3)];
      if (!clearOfRoads(q, 0.8) || inWater(q)) continue;
      let inside = false;
      for (const bb of bIndex.near(q[0], q[1], 3)) if (pointInPolygon(q, bb.p)) inside = true;
      if (inside) continue;
      stalls.push({ x: r1(q[0]), y: r1(q[1]), h: r1(ground(q[0], q[1])), dir: r1(a), t: Math.floor(hash(`${b.x}t${k}`) * 4) });
    }
  }

  // ---- advertising hoardings on poles beside main roads (estimated) ----
  const hoardings = [];
  for (const r of roadsNear) {
    if (r.rank < 4 || r.lh.some((v) => v > 0.6)) continue;
    const len = polylineLength(r.pts);
    for (let s = 60; s < len - 30; s += 170) {
      const { p, dir } = pointAlong(r.pts, s);
      if (routeDist(p) > 260 || hash(`${r.osm}ad${s}`) > 0.55) continue;
      const side = r.oneway ? (r.reverse ? 1 : -1) : hash(`${r.osm}as${s}`) < 0.5 ? 1 : -1;
      const off = corridor(r) + 1.2;
      const q = [p[0] + Math.cos(dir) * side * off, p[1] - Math.sin(dir) * side * off];
      if (!clearOfCorridors(q) || inWater(q)) continue;
      let blocked = false;
      for (const b of kept.near(q[0], q[1], 6)) if (pointInPolygon(q, b.p)) blocked = true;
      // not up against (or under) a flyover deck
      for (const [o, oi] of roadGrid.near(q[0], q[1], 20)) if (Math.max(o.lh[oi - 1], o.lh[oi]) > 1 && segDist(q, o.pts[oi - 1], o.pts[oi]) < o.width / 2 + 6) blocked = true;
      if (blocked) continue;
      // `dir` is where the board faces: back towards traffic on its side (India keeps left)
      hoardings.push({ x: r1(q[0]), y: r1(q[1]), h: r1(ground(q[0], q[1])), dir: r1(dir + (side > 0 ? 0 : Math.PI)), t: Math.floor(hash(`${r.osm}at${s}`) * 8) });
    }
  }

  // ---- trees: OSM trees, park fill, roadside rows ----
  const trees = [];
  for (const e of raw) if (e.type === 'node' && e.tags?.natural === 'tree') {
    const p = proj(e.lat, e.lon);
    if (routeDist(p) < KEEP && clearOfRoads(p, 0.3)) trees.push([r1(p[0]), r1(p[1]), r1(0.8 + rand() * 0.6), 0]); // mapped trees, kept off the carriageway
  }
  for (const pk of parksNear) {
    const xs = pk.map((q) => q[0]), ys = pk.map((q) => q[1]);
    const area = Math.abs(polygonArea(pk));
    const n = Math.min(120, Math.floor(area / 260));
    for (let k = 0; k < n * 3 && k < 400; k++) {
      const q = [Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)), Math.min(...ys) + rand() * (Math.max(...ys) - Math.min(...ys))];
      if (pointInPolygon(q, pk) && clearOfRoads(q, 2) && !inWater(q)) trees.push([r1(q[0]), r1(q[1]), r1(0.7 + rand() * 0.8), [0, 0, 1, 3][Math.floor(rand() * 4)]]);
    }
  }
  // Street lights and roadside trees, laid out the way Hyderabad roads are:
  //  - divided roads: double-arm lamps on the central median every ~32 m,
  //    and trees in the median where it is wide enough to be planted
  //  - other main roads: single-arm lamps on the footpath edge, alternating sides
  //  - trees along the back of the footpath, never on a carriageway
  // OSM maps almost no lamps or roadside trees here, so these positions are estimated.
  const lights = [];
  const lightSeen = new Set();
  const addLight = (q, ang, type) => {
    const key = `${Math.round(q[0] / 6)},${Math.round(q[1] / 6)}`;
    if (lightSeen.has(key)) return;
    lightSeen.add(key);
    lights.push([r1(q[0]), r1(q[1]), r1(ang), type]);
  };
  const inBuildingAt = (q) => {
    for (const ring of bGrid.near(q[0], q[1], 4)) if (pointInPolygon(q, ring)) return true;
    return false;
  };
  for (const r of roadsNear) {
    if (r.rank < 2 || r.lh.some((v) => v > 1)) continue;
    const len = polylineLength(r.pts);
    // a short link joined to roads at both ends (through a median, a slip) is part of the
    // junction: no lamps or trees of its own (they stood in the middle of the opening)
    if (len < 30 && degree(r.keys[0]) > 1 && degree(r.keys.at(-1)) > 1) continue;
    const travel = r.reverse ? -1 : 1; // +1 when drawing order is the travel direction
    const sw = r.rank >= 3 ? 2.4 : 1.4;
    for (let s = 6; s < len - 3; s += 8) {
      const { p, dir, i } = pointAlong(r.pts, s);
      if (routeDist(p) > 300) continue;
      const m = r.median ? Math.min(r.median[i - 1] ?? 0, r.median[i] ?? 0) : 0;
      const rx = Math.cos(dir) * travel, ry = -Math.sin(dir) * travel; // right of travel
      const k = Math.floor(s / 8);
      if (m > 0.3) {
        // median: centre line between the two carriageways
        const off = r.width / 2 + m;
        const q = [p[0] + rx * off, p[1] + ry * off];
        if (k % 4 === 0 && clearOfRoads(q, 0.25)) addLight(q, dir, 1);
        else if (m > 1.1 && k % 2 === 1 && clearOfRoads(q, 0.4)) trees.push([r1(q[0]), r1(q[1]), r1(0.6 + rand() * 0.3), rand() < 0.6 ? 2 : 3]);
      } else if (r.rank >= 3 && !r.oneway && k % 4 === 0) {
        const side = Math.floor(k / 4) % 2 ? 1 : -1;
        const off = r.width / 2 + 0.55;
        const q = [p[0] + Math.cos(dir) * side * off, p[1] - Math.sin(dir) * side * off];
        if (clearOfRoads(q, 0.35) && !inWater(q) && !inBuildingAt(q)) addLight(q, dir + (Math.PI / 2) * -side, 0);
      } else if (r.rank >= 3 && r.oneway && k % 4 === 0) {
        // one-way carriageway without a median: lamps on its left kerb
        const off = r.width / 2 + 0.55;
        const q = [p[0] - rx * off, p[1] - ry * off];
        if (clearOfRoads(q, 0.35) && !inWater(q) && !inBuildingAt(q)) addLight(q, Math.atan2(rx, ry), 0);
      }
      // trees at the back of the footpath
      if (k % 2 === 0 && rand() < (r.rank >= 3 ? 0.5 : 0.3)) {
        for (const side of r.oneway ? [-travel] : [-1, 1]) {
          const off = r.width / 2 + sw - 0.4;
          const q = [p[0] + Math.cos(dir) * side * off, p[1] - Math.sin(dir) * side * off];
          if (!clearOfRoads(q, sw - 0.6) || inWater(q) || inBuildingAt(q)) continue;
          const roll = rand();
          trees.push([r1(q[0]), r1(q[1]), r1(0.7 + rand() * 0.5), roll < 0.45 ? 0 : roll < 0.75 ? 1 : roll < 0.9 ? 2 : 3]);
        }
      }
    }
  }

  // Flyovers and bridges (the Durgam Cheruvu cable bridge among them) are lit from lamps
  // on their parapets, about every 30 m: on the outer edge of a one-way deck, on both
  // edges (staggered) of a two-way one. They stand on the deck, so they carry its height.
  {
    let n = 0;
    for (const r of roadsNear) {
      if (r.rank < 3 || !r.lh.some((v) => v > 1.5)) continue;
      const len = polylineLength(r.pts);
      const travel = r.reverse ? -1 : 1;
      for (let s = 10, k = 0; s < len - 5; s += 30, k++) {
        const { p, dir, i, t } = pointAlong(r.pts, s);
        if (Math.min(r.lh[i - 1], r.lh[i]) < 1.5 || routeDist(p) > 300) continue;
        const h = r.h[i - 1] + (r.h[i] - r.h[i - 1]) * t;
        const w = r.wv ? r.wv[i - 1] + (r.wv[i] - r.wv[i - 1]) * t : r.width;
        const rx = Math.cos(dir) * travel, ry = -Math.sin(dir) * travel; // right of travel
        const side = r.oneway ? -1 : k % 2 ? 1 : -1; // -1: left of travel (the outer edge)
        const off = w / 2 - 0.15; // on the parapet
        const q = [p[0] + rx * side * off, p[1] + ry * side * off];
        // the arm reaches in over the deck; the base sits on the parapet top
        lights.push([r1(q[0]), r1(q[1]), r1(Math.atan2(-rx * side, -ry * side)), 0, r2(h + 0.5)]);
        n++;
      }
    }
    if (n) console.log(`   ${n} lamps on flyover and bridge parapets`);
  }

  // ---- trees along the railway: the line runs through a green verge, not bare earth ----
  {
    const stationPts = X.stations.map((s) => [s.x, s.y]);
    for (const l of X.rails) {
      if (l.e || l.k !== 'rail') continue;
      const len = polylineLength(l.p);
      for (let s = 6; s < len; s += 9) {
        const { p, dir } = pointAlong(l.p, s);
        if (routeDist(p) > 450) continue;
        if (stationPts.some((q) => dist(q, p) < 70)) continue; // platforms there
        for (const side of [-1, 1]) {
          if (rand() > 0.6) continue;
          const off = 7 + rand() * 4;
          const q = [p[0] + Math.cos(dir) * side * off, p[1] - Math.sin(dir) * side * off];
          if (railDist(q) < 5.5 || !clearOfRoads(q, 2.5) || inWater(q) || inBuildingAt(q)) continue;
          const roll = rand();
          trees.push([r1(q[0]), r1(q[1]), r1(0.7 + rand() * 0.5), roll < 0.5 ? 0 : roll < 0.8 ? 1 : 2]);
        }
      }
    }
  }

  // ---- ground cover where OSM maps nothing (it used to show as bare earth) ----
  // Beside a lake the land between a main road and the water is a planted lawn (Necklace
  // Road and Tank Bund are lined with them); the railway runs through a scrubby green verge;
  // a mapped car park is paved. Each becomes a land-use area (the ground is coloured from
  // these), and the lawns and verges get trees and shrubs.
  {
    let lawns = 0, verges = 0, parking = 0, lawnTrees = 0, vergeShrubs = 0, seafront = 0;
    const quad = (a, b, dir, o0, o1, side) => {
      const nxA = Math.cos(dir) * side, nyA = -Math.sin(dir) * side;
      return [[a[0] + nxA * o0, a[1] + nyA * o0], [b[0] + nxA * o0, b[1] + nyA * o0], [b[0] + nxA * o1, b[1] + nyA * o1], [a[0] + nxA * o1, a[1] + nyA * o1]].map((q) => [r1(q[0]), r1(q[1])]);
    };
    const scatter = (ring, n, ok, put) => {
      const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
      for (let k = 0, tries = 0; k < n && tries < n * 5; tries++) {
        const q = [Math.min(...xs) + rand() * (Math.max(...xs) - Math.min(...xs)), Math.min(...ys) + rand() * (Math.max(...ys) - Math.min(...ys))];
        if (!pointInPolygon(q, ring) || !ok(q)) continue;
        put(q);
        k++;
      }
    };
    const plantable = (q, clear = 2.5) => clearOfRoads(q, clear) && !inWater(q) && !inBuildingAt(q) && railDist(q, 20) > 6;
    // lakefront lawns: 10 m strips from the back of the footpath to the water's edge
    for (const r of roadsNear) {
      if (r.rank < 3 || r.lh.some((v) => v > 0.6)) continue;
      const len = polylineLength(r.pts);
      const o0 = corridor(r) + 0.2;
      for (let s = 0; s + 10 <= len; s += 10) {
        const A = pointAlong(r.pts, s), B = pointAlong(r.pts, s + 10);
        if (routeDist(A.p) > 400) continue;
        for (const side of [-1, 1]) {
          const nx = Math.cos(A.dir) * side, ny = -Math.sin(A.dir) * side;
          let reach = 0, toRail = 0, built = false, sea = false;
          // (up to 90 m to the water; on open shore with nothing built, up to 160 m)
          for (let k = o0 + 4; k <= 160; k += 4) {
            const q = [A.p[0] + nx * k, A.p[1] + ny * k];
            if (railDist(q, 20) < 17) { toRail = k; break; } // the railway's verge starts here
            if (inBuildingAt(q) || !clearOfRoads(q, 0.5)) built = true; // (a lawn runs on past a kiosk or a promenade lane)
            if (built && k > 90) break;
            if (inWater(q)) { reach = k + 3; sea = inSea(q); break; } // a little past the edge: no dry seam
          }
          // the open land between the road and a railway running alongside: green verge too
          if (!reach && !built && toRail >= o0 + 8) {
            const ring = quad(A.p, B.p, A.dir, o0, toRail + 1, side);
            X.landuse.push({ k: 'verge', p: ring });
            verges++;
            scatter(ring, Math.round(((toRail - o0) * 10) / 220), (q) => plantable(q), (q) => {
              if (rand() < 0.55) { X.shrubs.push([r1(q[0]), r1(q[1]), r1(0.6 + rand() * 0.7)]); vergeShrubs++; }
              else { const roll = rand(); trees.push([r1(q[0]), r1(q[1]), r1(0.7 + rand() * 0.5), roll < 0.5 ? 0 : roll < 0.8 ? 1 : 2]); lawnTrees++; }
            });
            continue;
          }
          if (reach < o0 + 6) continue;
          const ring = quad(A.p, B.p, A.dir, o0, reach, side);
          // by the sea: a paved promenade to the sea wall (Marine Drive), or where the shore is
          // wide, a sandy beach (Juhu); no lawn and no trees
          if (sea) {
            X.landuse.push({ k: reach - o0 > 40 ? 'sand' : 'promenade', p: ring });
            seafront++;
            continue;
          }
          X.landuse.push({ k: 'grass', p: ring });
          lawns++;
          // a tree every ~250 m² or so, more near the road (the promenade's shade)
          scatter(ring, Math.round(((reach - o0) * 10) / 260), (q) => plantable(q), (q) => {
            const roll = rand();
            trees.push([r1(q[0]), r1(q[1]), r1(0.7 + rand() * 0.6), roll < 0.35 ? 0 : roll < 0.6 ? 1 : roll < 0.8 ? 3 : 2]);
            lawnTrees++;
          });
        }
      }
    }
    // railway verges: 30 m either side of the track (roads and buildings stand on it; no shrubs at stations: platforms)
    const stationPts = X.stations.map((s) => [s.x, s.y]);
    for (const l of X.rails) {
      if (l.e) continue; // every line on the ground (the same ones buildings keep clear of)
      const len = polylineLength(l.p);
      for (let s = 0; s + 10 <= len; s += 10) {
        const A = pointAlong(l.p, s), B = pointAlong(l.p, s + 10);
        if (routeDist(A.p) > 500) continue;
        for (const side of [-1, 1]) {
          const ring = quad(A.p, B.p, A.dir, 3, 30, side);
          X.landuse.push({ k: 'verge', p: ring });
          verges++;
          if (stationPts.some((q) => dist(q, A.p) < 70)) continue;
          scatter(ring, 2, (q) => plantable(q, 2) && railDist(q, 20) > 4, (q) => { X.shrubs.push([r1(q[0]), r1(q[1]), r1(0.6 + rand() * 0.7)]); vergeShrubs++; });
        }
      }
    }
    // car parks: paved
    for (const e of raw) {
      if (e.type !== 'way' || e.tags?.amenity !== 'parking' || !e.geometry || e.geometry.length < 4) continue;
      const ring = geo(e.geometry);
      if (dist(ring[0], ring.at(-1)) > 0.5 || routeDist(centroid(ring)) > KEEP) continue;
      X.landuse.push({ k: 'parking', p: ring.slice(0, -1).map((q) => [r1(q[0]), r1(q[1])]) });
      parking++;
    }
    // a grid of service lanes with nothing built between them (a car park drawn only as its
    // aisles): the area they span is paved too
    {
      const svc = roadsNear.filter((r) => r.cls === 'service' && r.lh.every((v) => v <= 0.6) && routeDist(r.pts[0]) < KEEP);
      const parent = svc.map((_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (let i = 0; i < svc.length; i++)
        for (let j = i + 1; j < svc.length; j++)
          if (svc[i].pts.some((p) => svc[j].pts.some((q) => dist(p, q) < 12))) parent[find(i)] = find(j);
      const groups = new Map();
      svc.forEach((r, i) => { const g = find(i); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); });
      for (const rs of groups.values()) {
        if (rs.length < 5) continue;
        // convex hull of the lanes, pulled in to the outer lanes' edges
        const pts = rs.flatMap((r) => r.pts.map((q) => [q[0], q[1]])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lo = [], hi = [];
        for (const p of pts) { while (lo.length >= 2 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
        for (const p of pts.slice().reverse()) { while (hi.length >= 2 && cross(hi.at(-2), hi.at(-1), p) <= 0) hi.pop(); hi.push(p); }
        const hull = lo.slice(0, -1).concat(hi.slice(0, -1));
        const area = Math.abs(polygonArea(hull));
        if (hull.length < 3 || area < 2500) continue;
        const c = centroid(hull);
        if (parksNear.some((pk) => pointInPolygon(c, pk)) || inWater(c)) continue;
        let built = 0;
        for (const ring of bGrid.near(c[0], c[1], Math.sqrt(area))) if (pointInPolygon(centroid(ring), hull)) built++;
        if (built * 600 > area) continue; // a campus or housing with service lanes, not a car park
        X.landuse.push({ k: 'parking', p: hull.map((q) => [r1(q[0]), r1(q[1])]) });
        parking++;
      }
    }
    for (const c of lakeLawns) {
      if (rand() > 0.45) continue;
      const q = [c[0] + (rand() - 0.5) * 10, c[1] + (rand() - 0.5) * 10];
      if (!plantable(q)) continue;
      const roll = rand();
      trees.push([r1(q[0]), r1(q[1]), r1(0.7 + rand() * 0.6), roll < 0.35 ? 0 : roll < 0.6 ? 1 : roll < 0.8 ? 3 : 2]);
      lawnTrees++;
    }
    console.log(`   ground cover: ${lawns} lakefront lawn strips (${lawnTrees} trees), ${verges} railway verge strips (${vergeShrubs} shrubs), ${parking} car parks, ${seafront} sea-front strips`);
  }

  // ---- traffic signals ----
  const signals = [];
  for (const e of raw) {
    if (e.type !== 'node' || e.tags?.highway !== 'traffic_signals') continue;
    const p = proj(e.lat, e.lon);
    if (routeDist(p) > KEEP) continue;
    const k = nodeKey(e);
    const dirs = [];
    for (const [ri, i] of nodeRoads.get(k) || []) {
      const r = roads[ri];
      if (i > 0) dirs.push(r1(bearing(r.pts[i - 1], r.pts[i])));
      if (i < r.pts.length - 1) dirs.push(r1(bearing(r.pts[i], r.pts[i + 1])));
    }
    if (!dirs.length) continue;
    signals.push(signalAt(k, p));
  }

  // A signal at junction node k: the direction of every arm, each arm's width, and pole
  // positions on the left kerb of each approach, checked to be clear of every carriageway.
  function signalAt(k, p) {
    const dirs = [], ws = [];
    for (const [ri, i] of nodeRoads.get(k) || []) {
      const r = roads[ri];
      if (i > 0) { dirs.push(r1(bearing(r.pts[i - 1], r.pts[i]))); ws.push(r1(r.width)); }
      if (i < r.pts.length - 1) { dirs.push(r1(bearing(r.pts[i], r.pts[i + 1]))); ws.push(r1(r.width)); }
    }
    const [ri0, i0] = nodeRoads.get(k)[0];
    const h = roads[ri0].h[i0];
    const poles = [];
    const seen = [];
    dirs.forEach((dir, n) => {
      if (seen.some((o) => Math.abs(Math.atan2(Math.sin(o - dir), Math.cos(o - dir))) < 0.35)) return;
      seen.push(dir);
      const fx = Math.sin(dir), fy = Math.cos(dir), lx = -Math.cos(dir), ly = Math.sin(dir);
      // as close to the junction as the kerb allows (the crossing road may take the first spots)
      search: for (const back of [4, 7, 10, 13]) {
        for (const out of [0.9, 1.5, 2.2, 3]) {
          const q = [p[0] - fx * back + lx * (ws[n] / 2 + out), p[1] - fy * back + ly * (ws[n] / 2 + out)];
          if (clearOfRoads(q, 0.3) && !inBuildingAt(q) && !inWater(q)) { poles.push([r1(q[0]), r1(q[1]), dir]); break search; }
        }
      }
    });
    return { x: r1(p[0]), y: r1(p[1]), h: r1(h), w: Math.max(...ws), dirs, ws, poles };
  }

  // ---- more signals at busy junctions on the route ----
  // OSM maps only some of the city's signals. Where main roads cross on or right beside the
  // route with nothing mapped nearby, add them: every carriageway node of the junction gets
  // one, the biggest junctions first, and never within 150 m of another signalled junction.
  const osmSignals = signals.length;
  {
    const cands = [];
    for (const [k, inc] of nodeRoads) {
      const rs = inc.map(([ri]) => roads[ri]);
      if (rs.some((r) => r.bridge || r.tunnel || r.round)) continue;
      if (inc.some(([ri, i]) => roads[ri].lh[i] > 1)) continue; // not up on a flyover
      let arms = 0, armsMain = 0;
      for (const [ri, i] of inc) {
        const r = roads[ri], n = i === 0 || i === r.keys.length - 1 ? 1 : 2;
        arms += n;
        if (r.rank >= 3 && !r.link) armsMain += n;
      }
      if (arms < 3 || armsMain < 3) continue; // a real crossing of main roads, not a side street
      if (Math.max(...rs.map((r) => r.rank)) < 4) continue; // at least one secondary road or bigger
      if (new Set(rs.map((r) => r.name || r.osm)).size < 2) continue; // two different roads meet
      const [ri, i] = inc[0];
      const p = roads[ri].pts[i];
      if (routeDist(p) > 40) continue;
      cands.push({ k, p, score: rs.reduce((a, r) => a + r.rank, 0) });
    }
    // group the nodes of each junction (dual carriageways cross at up to four nodes)
    const groups = [];
    for (const c of cands.sort((a, b) => b.score - a.score)) {
      const g = groups.find((g) => g.nodes.some((n) => Math.hypot(n.p[0] - c.p[0], n.p[1] - c.p[1]) < 35));
      if (g) { g.nodes.push(c); g.score = Math.max(g.score, c.score); } else groups.push({ nodes: [c], score: c.score });
    }
    const taken = signals.map((s) => [s.x, s.y]);
    for (const g of groups.sort((a, b) => b.score - a.score)) {
      const cx = g.nodes.reduce((a, n) => a + n.p[0], 0) / g.nodes.length, cy = g.nodes.reduce((a, n) => a + n.p[1], 0) / g.nodes.length;
      if (taken.some(([x, y]) => Math.hypot(x - cx, y - cy) < 150)) continue;
      taken.push([cx, cy]);
      for (const n of g.nodes) signals.push(signalAt(n.k, n.p));
    }
  }
  // the signals of one junction run on one cycle (keyed to the junction's centre)
  for (const s of signals) {
    const near = signals.filter((o) => Math.hypot(o.x - s.x, o.y - s.y) < 40);
    s.g = [r1(near.reduce((a, o) => a + o.x, 0) / near.length), r1(near.reduce((a, o) => a + o.y, 0) / near.length)];
  }

  // ---- landmark: Durgam Cheruvu cable bridge pylons, Tank Bund statues ----
  const cable = roadsNear.filter((r) => /Durgam Cheruvu Bridge/i.test(r.name) && r.bridge);
  if (cable.length) {
    // The cable-stayed span is the stretch over the lake: find the longest run of
    // bridge deck above water and stand the two pylons on it.
    let best = null;
    for (const r of cable) {
      const len = polylineLength(r.pts);
      let run = null;
      for (let s = 0; s <= len; s += 5) {
        if (inWater(pointAlong(r.pts, s).p)) {
          if (!run) run = { r, a: s, b: s };
          run.b = s;
        } else if (run) {
          if (!best || run.b - run.a > best.b - best.a) best = run;
          run = null;
        }
      }
      if (run && (!best || run.b - run.a > best.b - best.a)) best = run;
    }
    if (best) {
      // The real bridge: two pylons, one at each side of the lake, with a 233.85 m main
      // span between them (and 96 m back spans), so the lake itself is left clear.
      // Centre that span on the stretch over the water.
      const MAIN = 233.85, mid = (best.a + best.b) / 2, deckLen = polylineLength(best.r.pts);
      const at = [mid - MAIN / 2, mid + MAIN / 2].filter((s) => s > 5 && s < deckLen - 5);
      for (const s of at.length === 2 ? at : [mid]) {
        const { p, dir, i: pi } = pointAlong(best.r.pts, s);
        // the other deck alongside: the pylon portal straddles both, centred on the median
        let pair = null;
        for (const o of cable) {
          if (o === best.r) continue;
          for (let k = 1; k < o.pts.length; k++) {
            const dd = segDist(p, o.pts[k - 1], o.pts[k]);
            if (dd < 30 && (!pair || dd < pair.dd)) {
              const a = o.pts[k - 1], b = o.pts[k], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
              const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
              pair = { dd, q: [a[0] + dx * t, a[1] + dy * t], w: o.width };
            }
          }
        }
        const c = pair ? [(p[0] + pair.q[0]) / 2, (p[1] + pair.q[1]) / 2] : p;
        const w = pair ? pair.dd + (best.r.width + pair.w) / 2 : best.r.width;
        landmarks.push({ type: 'pylon', x: r1(c[0]), y: r1(c[1]), dir: r1(dir), w: r1(w), h: r1(best.r.h[Math.min(pi, best.r.h.length - 1)]), span: at.length === 2 ? MAIN : 0, toMid: at.length === 2 ? Math.sign(mid - s) : 0 });
      }
    }
  }
  // ---- landmark: the Bandra–Worli Sea Link's main tower ----
  // OSM has the decks but not the tower: the main cable-stayed tower stands over the Bandra
  // channel (about 19.0368 N, 72.8177 E), between the two decks, with 250 m spans each way.
  const seaLink = roadsNear.filter((r) => /Sea Link/i.test(r.name) && r.bridge);
  if (seaLink.length) {
    const want = proj(19.0368, 72.8177);
    let best = null;
    for (const r of seaLink)
      for (let k = 1; k < r.pts.length; k++) {
        const d = segDist(want, r.pts[k - 1], r.pts[k]);
        if (!best || d < best.d) best = { d, r, k };
      }
    if (best && best.d < 200) {
      const { r, k } = best, a = r.pts[k - 1], b = r.pts[k], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((want[0] - a[0]) * dx + (want[1] - a[1]) * dy) / l2));
      const p = [a[0] + dx * t, a[1] + dy * t], dir = Math.atan2(dx, dy);
      // the other deck alongside: the tower stands on the median between them
      let pair = null;
      for (const o of seaLink) {
        if (o === r) continue;
        for (let j = 1; j < o.pts.length; j++) {
          const dd = segDist(p, o.pts[j - 1], o.pts[j]);
          if (dd < 40 && (!pair || dd < pair.dd)) pair = { dd, o, j };
        }
      }
      const c = pair ? (() => { const q0 = pair.o.pts[pair.j - 1], q1 = pair.o.pts[pair.j], ex = q1[0] - q0[0], ey = q1[1] - q0[1], m2 = ex * ex + ey * ey || 1; const u = Math.max(0, Math.min(1, ((p[0] - q0[0]) * ex + (p[1] - q0[1]) * ey) / m2)); return [(p[0] + q0[0] + ex * u) / 2, (p[1] + q0[1] + ey * u) / 2]; })() : p;
      const w = pair ? pair.dd + r.width : r.width;
      landmarks.push({ type: 'pylon', x: r1(c[0]), y: r1(c[1]), dir: r1(dir), w: r1(w), h: r1(r.h[Math.min(k, r.h.length - 1)]), span: 0, toMid: 0, top: 95, reach: 230 });
      console.log(`   Sea Link tower ${Math.round(best.d)} m from the published position`);
    }
  }
  const tankBund = roadsNear.filter((r) => /^Tank Bund Road$/i.test(r.name));
  for (const r of tankBund) {
    const len = polylineLength(r.pts);
    for (let s = 20; s < len - 10; s += 45) {
      const { p, dir } = pointAlong(r.pts, s);
      for (const side of [-1, 1]) {
        const off = r.width / 2 + 3.2;
        const q = [p[0] + Math.cos(dir) * side * off, p[1] - Math.sin(dir) * side * off];
        const probe = [p[0] + Math.cos(dir) * side * (off + 25), p[1] - Math.sin(dir) * side * (off + 25)];
        if (inWater(probe) && clearOfRoads(q, 1)) landmarks.push({ type: 'statue', x: r1(q[0]), y: r1(q[1]), dir: r1(dir + (side > 0 ? -Math.PI / 2 : Math.PI / 2)) });
      }
    }
  }

  // ---- last clean-up: nothing may sit inside or on top of something else ----
  {
    const bOut = buildings;
    const bIdx = new Grid(30);
    const boxOf = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
    bOut.forEach((b) => { b._box = boxOf(b.p); bIdx.addBox(...b._box, b); });
    const shrunk = (p, m) => { const c = centroid(p); return p.map((q) => { const dx = q[0] - c[0], dy = q[1] - c[1], L = Math.hypot(dx, dy) || 1; return [q[0] - (dx / L) * m, q[1] - (dy / L) * m]; }); };
    // buildings overlapping each other (their walls flickered): the smaller one goes
    const gone = new Set();
    // an estimated building (frontage, plots) touching any road's carriageway, at any height
    for (const b of bOut) {
      if (!b.f) continue;
      const pts = b.p.concat(b.p.map((q, i) => { const n = b.p[(i + 1) % b.p.length]; return [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2]; }), [centroid(b.p)]);
      if (pts.some((q) => [...roadGrid.near(q[0], q[1], 15)].some(([r, i]) => segDist(q, r.pts[i - 1], r.pts[i]) < r.width / 2))) gone.add(b);
    }
    const byArea = bOut.slice().sort((x, y) => Math.abs(polygonArea(y.p)) - Math.abs(polygonArea(x.p)));
    for (const b of byArea) {
      if (gone.has(b)) continue;
      const [x0, y0, x1, y1] = b._box;
      for (const o of bIdx.near((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) / 2 + 2)) {
        if (o === b || gone.has(o)) continue;
        if (o._box[0] > x1 || o._box[2] < x0 || o._box[1] > y1 || o._box[3] < y0) continue;
        if (shrunk(o.p, 0.4).some((q) => pointInPolygon(q, b.p)) || shrunk(b.p, 0.4).some((q) => pointInPolygon(q, o.p))) gone.add(o);
      }
    }
    for (let i = bOut.length - 1; i >= 0; i--) if (gone.has(bOut[i])) bOut.splice(i, 1);
    const inBld = (q) => {
      for (const b of bIdx.near(q[0], q[1], 1)) if (!gone.has(b) && q[0] > b._box[0] - 0.3 && q[0] < b._box[2] + 0.3 && q[1] > b._box[1] - 0.3 && q[1] < b._box[3] + 0.3 && pointInPolygon(q, b.p)) return true;
      return false;
    };
    const onCarriageway = (q, margin) => {
      for (const [r, i] of roadGrid.near(q[0], q[1], 15)) {
        if (Math.max(r.lh[i - 1], r.lh[i]) > 0.8) continue;
        if (segDist(q, r.pts[i - 1], r.pts[i]) < r.width / 2 + margin) return true;
      }
      return false;
    };
    const before = [trees.length, lights.length, parked.length, stalls.length];
    for (let i = trees.length - 1; i >= 0; i--) if (inBld(trees[i])) trees.splice(i, 1);
    for (let i = lights.length - 1; i >= 0; i--) if (inBld(lights[i])) lights.splice(i, 1);
    for (let i = parked.length - 1; i >= 0; i--) if (inBld([parked[i].x, parked[i].y]) || onCarriageway([parked[i].x, parked[i].y], -0.3)) parked.splice(i, 1);
    for (let i = stalls.length - 1; i >= 0; i--) if (inBld([stalls[i].x, stalls[i].y]) || onCarriageway([stalls[i].x, stalls[i].y], 1.0)) stalls.splice(i, 1);
    // the plaza round the Charminar is open: no buildings clipping the monument
    for (const l of landmarks) {
      if (l.type !== 'charminar') continue;
      for (let i = bOut.length - 1; i >= 0; i--) if (dist(centroid(bOut[i].p), [l.x, l.y]) < 30) { gone.add(bOut[i]); bOut.splice(i, 1); }
    }
    // famous models: step back off any road their plot reaches
    for (const l of landmarks) {
      if (l.type !== 'famous' || l.style === 'gateway') continue;
      const fx = Math.sin(l.a), fy = Math.cos(l.a), rx = Math.cos(l.a), ry = -Math.sin(l.a);
      const hits = () => {
        for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [-0.5, -0.25, 0, 0.25, 0.5])
          if (onCarriageway([l.x + rx * u * l.w + fx * v * l.d, l.y + ry * u * l.w + fy * v * l.d], 0.5)) return true;
        return false;
      };
      for (let k = 0; k < 20 && hits(); k++) { l.x = r1(l.x - fx * 1.5); l.y = r1(l.y - fy * 1.5); } // away from the road it faces
      for (let k = 0; k < 6 && hits(); k++) { l.w = r1(l.w * 0.9); l.d = r1(l.d * 0.9); }
    }
    const after = [trees.length, lights.length, parked.length, stalls.length];
    console.log(`   clean-up: ${gone.size} overlapping buildings, ${before[0] - after[0]} trees, ${before[1] - after[1]} lights, ${before[2] - after[2]} parked, ${before[3] - after[3]} stalls removed`);
  }

  // ---- output ----
  const rev = (r, arr) => (r.reverse ? arr.slice().reverse() : arr);
  // The open approach ramps of an underpass dip below the street; drawn at street level
  // they lay across the road above them. Leave out any that do (unless the route uses it).
  const onOther = (r, p, h) => {
    for (const [o, j] of roadGrid.near(p[0], p[1], 15)) {
      if (o === r || /underpass/i.test(o.name)) continue;
      if (segDist(p, o.pts[j - 1], o.pts[j]) < o.width / 2 && Math.abs((o.h[j - 1] + o.h[j]) / 2 - h) < 1) return true;
    }
    return false;
  };
  const hiddenRamps = new Set(roadsNear.filter((r) => /underpass/i.test(r.name) && !routeRoadSet.has(r) && r.pts.some((p, i) => i > 0 && i < r.pts.length - 1 && onOther(r, p, r.h[i]))));
  // a raised slip road mapped alongside the route's own deck, inside its width (the Hebbal
  // flyover's loops merge into the main deck that way): drawn, its parapet and side wall stand
  // in the lane being driven, so it is left out
  const routeDecks = [...routeRoadSet];
  for (const r of roadsNear) {
    if (routeRoadSet.has(r) || !r.link || !r.lh.some((v) => v > 0.8)) continue;
    let inside = 0;
    r.pts.forEach((p, i) => {
      if (routeDecks.some((rr) => rr.pts.some((q, j) => j > 0 && segDist(p, rr.pts[j - 1], q) < rr.width / 2 + r.width / 2 - 0.3 && Math.abs(rr.h[j] - r.h[i]) < 3))) inside++;
    });
    if (inside >= Math.max(3, r.pts.length * 0.25)) hiddenRamps.add(r);
  }
  if (hiddenRamps.size) console.log(`   ${hiddenRamps.size} ramps left out (under or squeezed against the route's roads)`);
  // a service road through a famous building's plot (a station or palace yard): the model
  // stands over it, so traffic would drive through the walls. Left out unless the route uses it.
  let throughFamous = 0;
  for (const r of roadsNear) {
    if (r.cls !== 'service' || routeRoadSet.has(r) || hiddenRamps.has(r)) continue;
    const inside = (p) => landmarks.some((l) => {
      if (l.type !== 'famous' || l.style === 'gateway') return false;
      const dx = p[0] - l.x, dy = p[1] - l.y;
      const u = dx * Math.cos(l.a) - dy * Math.sin(l.a), v = dx * Math.sin(l.a) + dy * Math.cos(l.a);
      return Math.abs(u) < l.w / 2 - 3 && Math.abs(v) < l.d / 2 - 3;
    });
    let hit = false;
    for (let i = 1; i < r.pts.length && !hit; i++) {
      const a = r.pts[i - 1], b = r.pts[i], n = Math.max(1, Math.ceil(dist(a, b) / 2));
      for (let k = 0; k <= n && !hit; k++) hit = inside([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
    }
    if (hit) { hiddenRamps.add(r); throughFamous++; }
  }
  if (throughFamous) console.log(`   ${throughFamous} service roads through a famous building's plot left out`);
  const outRoads = roadsNear.filter((r) => !hiddenRamps.has(r)).map((r) => {
    const o = {
      n: r.name, k: r.cls, w: r1(r.width), l: r.lanes, o: r.oneway ? 1 : 0, s: r.speed,
      p: rev(r, r.pts).map((q, i) => [r1(q[0]), r1(q[1]), r2(rev(r, r.h)[i])]),
      b: r.bridge && r.lift > 1 ? 1 : 0,
    };
    if (r.surf) o.f = r.surf;
    if (r.round) o.rb = 1;
    // which points are a structure (deck or ramp) rather than a road on the ground: the
    // game used to guess from the height above the terrain, which levelling can change
    if (r.lh.some((v) => v > 0.8)) o.u = rev(r, r.lh).map((v) => (v > 0.8 ? 1 : 0));
    if (r.median && r.median.some((m) => m > 0)) o.m = rev(r, r.median);
    if (r.wv && r.wv.some((v) => Math.abs(v - r.width) > 0.05)) o.wv = rev(r, r.wv).map(r1); // tapers into wider decks
    return o;
  });
  // speed breakers sit on the road as finally graded (they were placed before the levelling;
  // the game draws a hump at its own height, so a few centimetres off shows as a floating hump)
  for (const b of X.bumps) {
    let best = null;
    for (const r of outRoads) {
      if (r.b) continue;
      for (let i = 1; i < r.p.length; i++) {
        const a = r.p[i - 1], c = r.p[i];
        const dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((b.x - a[0]) * dx + (b.y - a[1]) * dy) / l2));
        const d = Math.hypot(a[0] + dx * t - b.x, a[1] + dy * t - b.y), h = a[2] + (c[2] - a[2]) * t;
        if (d < r.w / 2 + 0.5 && Math.abs(h - b.h) < 1.5 && (!best || d < best.d)) best = { d, h };
      }
    }
    if (best) b.h = r2(best.h);
  }
  const xs = drive.map((d) => d[0]), ys = drive.map((d) => d[1]);
  const bounds = { minX: Math.min(...xs) - KEEP, minY: Math.min(...ys) - KEEP, maxX: Math.max(...xs) + KEEP, maxY: Math.max(...ys) + KEEP };

  // water surfaces sit at the shoreline elevation
  const waterOut = waterNear.map((w) => {
    const shore = w.outer.filter((_, i) => i % 3 === 0).map((q) => ground(q[0], q[1])).sort((a, b) => a - b);
    const level = shore[Math.floor(shore.length * 0.3)] - 0.4;
    return { o: w.outer.map((q) => [r1(q[0]), r1(q[1])]), h: w.holes.map((h) => h.map((q) => [r1(q[0]), r1(q[1])])), l: r1(level) };
  });

  // terrain grid over the playable area (centimetres above the start, base64 int16; whole
  // decimetres turned every gentle slope into flat terraces with 10 cm steps between them)
  const TD = 10, pad = 200;
  const tx0 = Math.floor((bounds.minX - pad) / TD) * TD, ty0 = Math.floor((bounds.minY - pad) / TD) * TD;
  const tnx = Math.ceil((bounds.maxX + pad - tx0) / TD) + 1, tny = Math.ceil((bounds.maxY + pad - ty0) / TD) + 1;
  const zi = new Int16Array(tnx * tny);
  let zmin = Infinity, zmax = -Infinity;
  for (let j = 0; j < tny; j++)
    for (let i = 0; i < tnx; i++) {
      const v = ground(tx0 + i * TD, ty0 + j * TD);
      zmin = Math.min(zmin, v);
      zmax = Math.max(zmax, v);
      zi[j * tnx + i] = Math.round(v * 100);
    }
  if (zmin < -327 || zmax > 327) throw new Error(`${def.id}: terrain ${zmin.toFixed(0)}..${zmax.toFixed(0)} m is outside what centimetres in int16 can hold (+-327 m)`);
  const terrain = { x0: tx0, y0: ty0, d: TD, nx: tnx, ny: tny, s: 100, z: Buffer.from(zi.buffer).toString('base64') };

  const world = {
    id: def.id, city: def.city, name: def.name, area: def.area, blurb: def.blurb, difficulty: def.difficulty,
    origin: { lat: lat0, lon: lon0, elevation: Math.round(e0) }, attribution: def.synthetic ? 'A made-up town for Sawari’s lessons (not a real place)' : ATTRIBUTION + '; terrain: Mapzen/AWS Terrain Tiles (SRTM)', generated: new Date().toISOString(),
    bounds, terrain,
    landuse: X.landuse.map((l) => ({ k: l.k, p: l.p.map((q) => [r1(q[0]), r1(q[1])]) })),
    rocks: X.rocks, shrubs: X.shrubs, walls: X.walls, rails: X.rails, stations: X.stations,
    busStops: X.busStops, fuel: X.fuel, bumps: X.bumps, uturns: X.uturns, stalls, parked, hoardings, worship,
    style: { charminar: 'old', 'hitec-city': 'tech', 'banjara-hills': 'upscale', indiranagar: 'upscale' }[def.id] || 'central',
    route: {
      length: r1(total), drive, along: along.map(r1), instructions,
      start: { x: drive[0][0], y: drive[0][1], h: drive[0][2], heading: r1(startDir) },
      speed: segRoad.map((ri) => roads[ri].speed),
    },
    roads: outRoads,
    buildings,
    water: waterOut,
    parks: parksNear.map((pk) => pk.map((q) => [r1(q[0]), r1(q[1])])),
    trees, lights, signals, landmarks, sf: 1, // sf: every road says which of its points are a structure (u)
  };
  const json = JSON.stringify(world);
  writeFileSync(join(outDir, `${def.id}.json`), json);
  console.log(
    `${def.id}: route ${(total / 1000).toFixed(2)} km, ${instructions.length} instructions, ${outRoads.length} roads, ` +
      `${buildings.length} buildings (${filler} filler), ${trees.length} trees, ${lights.length} lights, ${signals.length} signals (${signals.length - osmSignals} added), ` +
      `${landmarks.length} landmarks, ${(json.length / 1e6).toFixed(2)} MB`,
  );
  const routeRise = drive.map((d) => d[2]);
  console.log(
    `   terrain ${zmin.toFixed(0)}..${zmax.toFixed(0)} m (start ${Math.round(e0)} m asl, route ${Math.min(...routeRise).toFixed(1)}..${Math.max(...routeRise).toFixed(1)} m), ` +
      `${X.landuse.length} land-use areas, ${X.rocks.length} rocks, ${X.shrubs.length} shrubs, ${X.walls.length} walls, ${X.rails.length} rail/metro lines, ` +
      `${X.stations.length} stations, ${X.busStops.length} bus stops, ${X.fuel.length} petrol pumps, ${X.bumps.length} speed breakers, ` +
      `${outRoads.filter((r) => r.m).length} roads with medians, ${X.uturns.length} U-turns, ${lights.length} lights, ${named} shop names, ${stalls.length} stalls, ${parked.length} parked, ` +
      `${trimmedBuildings} buildings trimmed off roads, ${droppedBuildings} dropped, ${overlapDropped} overlapping removed`,
  );
  console.log('   ' + instructions.map((s) => `${Math.round(s.at)}m ${s.type} ${s.street}`).join(' | '));
  const seq = [];
  segRoad.forEach((ri, i) => {
    const n = roads[ri].name || `(${roads[ri].cls})`;
    const l = dist(routePts[i], routePts[i + 1]);
    if (seq.length && seq.at(-1)[0] === n) seq.at(-1)[1] += l; else seq.push([n, l]);
  });
  console.log('   roads: ' + seq.map(([n, l]) => `${n} ${Math.round(l)}m`).join(' > '));
  return { id: def.id, city: def.city, ...(def.hidden ? { hidden: true } : {}), name: def.name, area: def.area, blurb: def.blurb, difficulty: def.difficulty, length: r1(total), turns: instructions.length - 1 };
}

// --only=<id>[,<id>]: build just those routes, keeping the others' entries in routes.json
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const before = only && existsSync(join(outDir, 'routes.json')) ? JSON.parse(readFileSync(join(outDir, 'routes.json'), 'utf8')).routes : [];
const built = new Map(ROUTES.filter((r) => !only || only.includes(r.id)).map((r) => [r.id, buildRoute(r)]));
const index = ROUTES.map((r) => built.get(r.id) || before.find((b) => b.id === r.id)).filter(Boolean);
writeFileSync(join(outDir, 'routes.json'), JSON.stringify({ attribution: ATTRIBUTION, routes: index }, null, 2));
console.log('wrote routes.json');
