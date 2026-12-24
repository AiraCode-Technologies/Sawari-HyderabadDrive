// Builds the drive lines for guided lessons that leave their world's main route: the U-turn
// through a median opening on the practice town's Lake Road.
//
//   node tools/lesson-routes.mjs        → public/data/lessons/<lesson>.json
//
// Each file holds a `route` in the same shape as a world's own (drive, along, instructions,
// start, speed, length), drawn along that world's roads with the same keep-left offset the data
// builder uses (tools/build-data.mjs). The game swaps it in for the world's route (main.js).
// Run it again after `npm run build-data`: road indices and U-turn openings can change.
import fs from 'node:fs';

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const load = (id) => JSON.parse(fs.readFileSync(`public/data/${id}.json`, 'utf8'));

// ---------------------------------------------------------------- polylines
function cum(p) {
  const c = [0];
  for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return c;
}
// point, height and travel direction (bearing: 0 = +y, clockwise) at distance s along p
function at(p, c, s) {
  s = Math.max(0, Math.min(c[c.length - 1], s));
  let i = 1;
  while (i < c.length - 1 && c[i] < s) i++;
  const a = p[i - 1], b = p[i];
  const t = (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1);
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, h: a[2] + (b[2] - a[2]) * t, dir: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
function project(p, c, x, y) {
  let best = null;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
    const d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
    if (!best || d < best.d) best = { d, s: c[i - 1] + t * (c[i] - c[i - 1]) };
  }
  return best;
}
// a point `off` metres to the left of travel (India keeps left)
const left = (q, off) => ({ ...q, x: q.x - Math.cos(q.dir) * off, y: q.y + Math.sin(q.dir) * off });
// the keep-left offset of a one-way carriageway: the middle of its left lane
const leftLane = (r) => (r.l >= 2 ? r.w / 2 - r.w / r.l / 2 : 0);
const rightLane = (r) => -leftLane(r);

/** Samples along a road from s0 to s1, about every `step` metres, offset by off(s). */
function along(road, s0, s1, off, step = 3.5) {
  const c = cum(road.p);
  const n = Math.max(1, Math.round((s1 - s0) / step));
  const out = [];
  for (let k = 0; k <= n; k++) {
    const s = s0 + ((s1 - s0) * k) / n;
    out.push({ ...left(at(road.p, c, s), off(s)), limit: road.s, road });
  }
  return out;
}

/** The finished route from samples: [{ x, y, h, limit }] plus instructions at given samples. */
function finish(samples, marks, endName) {
  // drop near-duplicates where pieces join
  const pts = [];
  for (const q of samples) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(q.x - last.x, q.y - last.y) > 0.6) pts.push(q);
  }
  const drive = pts.map((q) => [r1(q.x), r1(q.y), r2(q.h)]);
  const a = cum(drive).map(r1);
  const length = a[a.length - 1];
  const instructions = marks.map((m) => {
    let best = 0, bd = Infinity;
    pts.forEach((q, i) => { const d = Math.hypot(q.x - m.x, q.y - m.y); if (d < bd) { bd = d; best = i; } });
    return { at: a[best], type: m.type, street: m.street, x: r1(pts[best].x), y: r1(pts[best].y) };
  });
  const end = drive[drive.length - 1];
  instructions.push({ at: length, type: 'arrive', street: endName, x: end[0], y: end[1] });
  const d1 = drive[Math.min(4, drive.length - 1)];
  return {
    length, drive, along: a, instructions, speed: pts.map((q) => q.limit),
    start: { x: drive[0][0], y: drive[0][1], h: drive[0][2], heading: r1(Math.atan2(d1[0] - drive[0][0], d1[1] - drive[0][1])) },
  };
}

// smooth an offset that changes between pieces, so the line never jumps sideways
function easeOffsets(samples, span = 6) {
  const off = samples.map((q) => q.offRaw ?? 0);
  return samples.map((q, i) => {
    let sum = 0, n = 0;
    for (let k = Math.max(0, i - span); k <= Math.min(samples.length - 1, i + span); k++) { sum += off[k]; n++; }
    return { ...q, off: sum / n };
  });
}

// ---------------------------------------------------------------- the U-turn lesson
// The practice town's Lake Road, heading east: move to the right-hand lane, turn round through
// the median opening at about 1452 m along the tour, and come back along the other carriageway.
const UTURN = { world: 'practice-town', gapAt: 1452, startAt: 1152, street: 'Lake Road' };
function uturnLesson() {
  const w = load(UTURN.world);
  const route = w.route;
  const rc = cum(route.drive);
  const gapOnRoute = (u) => project(route.drive, rc, u.x, u.y);
  const gap = w.uturns.map((u) => ({ u, q: gapOnRoute(u) })).filter((g) => g.q.d < 15).sort((a, b) => Math.abs(a.q.s - UTURN.gapAt) - Math.abs(b.q.s - UTURN.gapAt))[0].u;
  // the two carriageways at the opening: the one we climb and the one coming back down
  const near = w.roads.filter((r) => r.o && r.p.some((p) => Math.hypot(p[0] - gap.x, p[1] - gap.y) < 16));
  const up = near.find((r) => { const c = cum(r.p), q = project(r.p, c, gap.x, gap.y); return Math.abs(Math.sin(at(r.p, c, q.s).dir - gap.dir)) < 0.5 && Math.cos(at(r.p, c, q.s).dir - gap.dir) > 0; });
  const down = near.find((r) => r !== up && Math.cos(at(r.p, cum(r.p), project(r.p, cum(r.p), gap.x, gap.y).s).dir - gap.dir) < -0.8);
  if (!up || !down) throw new Error('U-turn lesson: carriageways at the opening not found');
  const uc = cum(up.p), dc = cum(down.p);
  const sUp = project(up.p, uc, gap.x, gap.y).s, sDown = project(down.p, dc, gap.x, gap.y).s;

  // how far apart the right-hand lane going up and the left-hand lane coming down are: the
  // turn's diameter (a wide U-turn, finishing in the left lane)
  const a = left(at(up.p, uc, sUp), rightLane(up)), b = left(at(down.p, dc, sDown), leftLane(down));
  const R = Math.hypot(a.x - b.x, a.y - b.y) / 2;
  const [sx, sy] = atRoute(route, rc, UTURN.startAt); // about 300 m before the gap
  const s0 = project(up.p, uc, sx, sy).s;
  const sTurn = sUp - R; // the turn starts R before the opening, so its widest point is in the gap
  const laneOff = (s) => {
    // move from the left lane to the right lane between 140 and 60 m before the turn
    const k = Math.max(0, Math.min(1, (s - (sTurn - 140)) / 80));
    return leftLane(up) + (rightLane(up) - leftLane(up)) * (k * k * (3 - 2 * k));
  };
  const climb = along(up, s0, sTurn, laneOff);
  const p1 = climb[climb.length - 1];
  const p2 = left(at(down.p, dc, sDown + R), leftLane(down));
  const cx = (p1.x + p2.x) / 2, cy = (p1.y + p2.y) / 2;
  const turn = [];
  const N = 16;
  for (let k = 1; k < N; k++) {
    const th = (Math.PI * k) / N; // clockwise: a right turn
    const vx = p1.x - cx, vy = p1.y - cy;
    turn.push({ x: cx + vx * Math.cos(th) + vy * Math.sin(th), y: cy - vx * Math.sin(th) + vy * Math.cos(th), h: p1.h + (p2.h - p1.h) * (k / N), limit: 20 });
  }
  const back = along(down, sDown + R, sDown + R + 380, () => leftLane(down));
  const apex = turn[Math.floor(turn.length / 2)];
  return {
    lesson: 'uturn',
    world: UTURN.world,
    route: finish([...climb, ...turn, ...back], [{ ...apex, type: 'uturn', street: UTURN.street }], 'the end of the lesson'),
    notes: { radius: r1(R), gap: { x: gap.x, y: gap.y } },
  };
}
function atRoute(route, rc, s) {
  const q = at(route.drive, rc, s);
  return [q.x, q.y];
}

fs.mkdirSync('public/data/lessons', { recursive: true });
for (const make of [uturnLesson]) {
  const out = make();
  fs.writeFileSync(`public/data/lessons/${out.lesson}.json`, JSON.stringify({ world: out.world, route: out.route }));
  console.log(`${out.lesson}: ${out.route.length} m, ${out.route.drive.length} points, instructions ${out.route.instructions.map((s) => `${Math.round(s.at)}:${s.type}`).join(' ')}`, JSON.stringify(out.notes));
}
