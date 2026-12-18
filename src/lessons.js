// Guided lessons: a short stretch of a real route, chosen for one skill, with a coach that
// speaks up before each thing to watch for, and a pass mark at the end.
//
// A lesson drives part of a route (`from` to `to`, metres along its drive line), or its own
// drive line on that route's roads (`data`: public/data/lessons/<data>.json, made by
// tools/lesson-routes.mjs, for a U-turn or a flyover the routes never take), at a set time
// of day and traffic. It fails on any of its `keys` faults (plus being put back on the route)
// or a score under PASS_SCORE. Coach cues come from the lesson's own `cues` and from what is
// on the stretch: speed breakers, signals, median openings and turns.
import { segDist } from './util.js';
import { turnSide } from './nav.js';

export const PASS_SCORE = 80;
const STORE = 'sawari-lessons';

export const LESSONS = [
  {
    id: 'keep-left',
    title: 'Keep left',
    route: 'tank-bund', from: 0, to: 900, time: 'noon', traffic: 'low',
    skill: 'Staying in your lane on a divided road',
    about: 'India drives on the left. On a divided road like Tank Bund, your place is the left lane, with the median on your right.',
    tips: [
      'Keep the blue band under your car: it marks the left lane.',
      'Overtake only on the right, then move back to the left.',
      'The limit is 60 km/h, but 40 is plenty to learn at.',
    ],
    keys: ['keepLeft', 'offRoad', 'collision'],
    cues: [
      { at: 15, text: 'Pull away gently and settle into the left lane.' },
      { at: 330, text: 'Look well ahead, not just at the bonnet. It keeps the car straight.' },
      { at: 780, text: 'Nearly done. Hold your lane to the end.' },
    ],
    guide: 'tank-bund-road-driving-guide',
  },
  {
    id: 'signals',
    title: 'Traffic signals',
    route: 'banjara-hills', from: 0, to: 560, time: 'noon', traffic: 'medium',
    skill: 'Stopping at the line, and when to go',
    about: 'Road No. 1 climbs from Masab Tank through two signal junctions. Plan each one from a distance.',
    tips: [
      'Red: stop behind the white stop line, not on it.',
      'Amber: stop, unless you are so close that stopping would be unsafe.',
      'Green: go only if the junction ahead is clear.',
    ],
    keys: ['redLight', 'collision'],
    cues: [{ at: 15, text: 'Two signal junctions ahead. Watch the lights early.' }],
    guide: 'hyderabad-traffic-rules-guide',
  },
  {
    id: 'turns',
    title: 'Round the Charminar',
    route: 'charminar', from: 560, to: 1130, time: 'noon', traffic: 'medium',
    skill: 'Signalling every turn',
    about: 'Up Charminar Road, left round the Charminar, then into the Old City. Three turns, and each needs an indicator first.',
    tips: [
      'Indicate about 30 metres before the turn: Q for left, E for right.',
      'Slow down before the turn, not in it.',
      'Watch for people stepping out, and autos stopping without warning.',
    ],
    keys: ['indicator', 'collision', 'wrongWay'],
    cues: [{ at: 15, text: 'Three turns ahead. I will remind you to indicate.' }],
    guide: 'charminar-old-city-driving-guide',
  },
  {
    id: 'speed-breakers',
    title: 'Speed breakers',
    route: 'charminar', from: 1095, to: 1530, time: 'noon', traffic: 'medium',
    skill: 'Slowing down in time for humps',
    about: 'The Old City lanes behind the Charminar: narrow, 30 km/h, and a speed breaker every hundred metres or so. Many have faded paint.',
    tips: [
      'Slow to about 15 km/h before the hump, not on it.',
      'Look for yellow and black stripes, or the vehicle ahead bouncing.',
      'Cross straight on, then pick up speed again.',
    ],
    keys: ['speedBreaker', 'collision'],
    // breakers added for the lesson (metres along the full route), placed like the game's other
    // estimated ones; the route already has one at about 1294 m
    bumps: [1160, 1400, 1470],
    cues: [{ at: 2, text: 'Four speed breakers in these lanes. The first comes soon: ease off.' }],
    guide: 'speed-breakers-speed-limits-hyderabad',
  },
  {
    id: 'uturn',
    title: 'U-turn at a median gap',
    route: 'banjara-hills', data: 'uturn', length: 590, time: 'noon', traffic: 'medium',
    skill: 'Turning round through a gap in the median',
    about: 'Divided roads in Hyderabad close most junctions, so to go back the way you came you turn round through a gap in the median. Climb Road No. 1, turn round at the gap, and come back down.',
    tips: [
      'Indicate right and move into the right-hand lane well before the gap.',
      'Slow right down, and give way to traffic coming down the other side.',
      'Turn into the left lane of the other side, then pick up speed.',
    ],
    keys: ['indicator', 'collision', 'offRoad'],
    cues: [
      { at: 15, text: 'The gap is about 300 metres ahead, on your right.' },
      { at: 115, text: 'Indicate right ({right}) and move into the right-hand lane.' },
      { at: 225, text: 'Slow right down. Wait for a gap in the traffic coming down, then turn.' },
      { at: 330, text: 'Now keep left on the way down.' },
    ],
    guide: 'u-turns-in-hyderabad',
  },
  {
    id: 'flyover',
    title: 'Over a flyover',
    route: 'banjara-hills', data: 'flyover', place: 'Masab Tank', length: 1060, time: 'noon', traffic: 'medium',
    skill: 'Keeping your lane up top, and merging at the bottom',
    about: 'The Masab Tank flyover carries you over the junction below. At the far end it comes down into Mahavir Marg, where traffic from the road underneath joins from your left.',
    tips: [
      'Pick your lane at the foot of the ramp and stay in it over the top.',
      'Keep to the limit, and ease off before the far ramp: it is steeper.',
      'At the bottom, check your left mirror for traffic joining, and be ready to stop at the signal.',
    ],
    keys: ['speeding', 'collision', 'offRoad'],
    cues: [
      { at: 10, text: 'Up onto the flyover. Pick the left lane and stay in it.' },
      { at: 560, text: 'Over the top. No need to change lanes up here.' },
      { at: 830, text: 'The ramp down is steeper. Ease off now.' },
      { at: 885, text: 'Traffic joins from your left at the bottom. Check your mirror, and be ready to stop at the signal.' },
    ],
    guide: 'driving-on-flyovers-hyderabad',
  },
  {
    id: 'night',
    title: 'Driving at night',
    route: 'necklace-road', from: 0, to: 1800, time: 'night', traffic: 'low',
    skill: 'Headlights, speed and seeing people in the dark',
    about: 'Necklace Road after dark. You start with your lights off: switching them on is part of the lesson.',
    tips: [
      'Headlights on before you move: press L, or tap the lamp button.',
      'You see less at night, so drive slower than in the day.',
      'Watch the roadside for people walking and for cycles without lights.',
    ],
    keys: ['headlights', 'speeding', 'collision'],
    cues: [
      { at: 3, text: 'It is dark. Switch your headlights on.', unlessLights: true },
      { at: 400, text: 'Keep your speed down. Your lights only reach so far.' },
      { at: 1100, text: 'Watch the footpath on your left for people walking.' },
    ],
    guide: 'night-driving-hyderabad-tips',
  },
];

export const lessonById = (id) => LESSONS.find((l) => l.id === id);
export const lessonNumber = (l) => LESSONS.indexOf(l) + 1;
/** Metres of road a lesson covers. */
export const lessonLength = (l) => l.length ?? l.to - l.from;

// What each lesson fault means as a line on the results checklist
export const CHECKS = {
  keepLeft: 'Kept to the left of the road',
  offRoad: 'Stayed on the road',
  collision: 'No collisions',
  speedBreaker: 'Every speed breaker taken slowly',
  redLight: 'Stopped for every red light',
  indicator: 'Indicated before every turn',
  wrongWay: 'Went the right way on one-way roads',
  headlights: 'Headlights on in the dark',
  speeding: 'Kept to the speed limit',
  reset: 'Finished without being put back on the route',
};

/** The lesson's result from the drive's faults and score. */
export function lessonResult(lesson, faults, score) {
  const keys = [...lesson.keys, 'reset'];
  const checks = keys.map((k) => {
    const n = faults.filter((f) => f.key === k).length;
    return { key: k, label: CHECKS[k], ok: n === 0, n };
  });
  if (!checks.find((c) => c.key === 'reset').n) checks.pop(); // only listed when it happened
  checks.push({ key: 'score', label: `A score of ${PASS_SCORE} or more`, ok: score >= PASS_SCORE, n: score });
  return { passed: checks.every((c) => c.ok), checks };
}

// ---------------------------------------------------------------- the stretch of road

/** A route cut down to the lesson's stretch, in the same shape the game reads. */
export function sliceRoute(route, from, to) {
  const pts = route.drive;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = cum[cum.length - 1];
  to = Math.min(to, L);
  const at = (s) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    return { i, p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
  };
  const a = at(from), b = at(to);
  const keep = [];
  for (let i = a.i; i < b.i; i++) keep.push(i);
  const drive = [a.p, ...keep.map((i) => pts[i]), b.p];
  const speed = route.speed ? [route.speed[Math.max(0, a.i - 1)], ...keep.map((i) => route.speed[i]), route.speed[Math.max(0, b.i - 1)]] : undefined;
  const sc = [0];
  for (let i = 1; i < drive.length; i++) sc.push(sc[i - 1] + Math.hypot(drive[i][0] - drive[i - 1][0], drive[i][1] - drive[i - 1][1]));
  const length = sc[sc.length - 1];
  const scale = L / route.length; // instructions are measured along the route's centre line
  const instructions = route.instructions
    .map((s) => ({ ...s, at: s.at * scale - from }))
    .filter((s) => s.type !== 'arrive' && s.at > 5 && s.at < length - 15);
  const end = drive[drive.length - 1];
  instructions.push({ at: length, type: 'arrive', street: 'the end of the lesson', x: end[0], y: end[1] });
  const d1 = drive[Math.min(drive.length - 1, 1)];
  return {
    length, drive, speed, along: sc, instructions,
    start: { x: drive[0][0], y: drive[0][1], h: drive[0][2], heading: Math.atan2(d1[0] - drive[0][0], d1[1] - drive[0][1]) },
  };
}

/** Speed breakers a lesson adds (metres along the full route), across the carriageway the
 *  route is on, shaped like the ones the data builder places (tools/extras.mjs). */
export function addLessonBumps(world, positions) {
  const pts = world.route.drive;
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  world.bumps = world.bumps || [];
  for (const s of positions || []) {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const t = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, h = a[2] + (b[2] - a[2]) * t;
    let best = null;
    for (const r of world.roads) {
      for (let k = 1; k < r.p.length; k++) {
        const p0 = r.p[k - 1], p1 = r.p[k];
        if (Math.abs(p0[2] - h) > 2) continue;
        const q = segDist(x, y, p0[0], p0[1], p1[0], p1[1]);
        if (q.d < r.w / 2 && (!best || q.d < best.d)) best = { q, p0, p1, r, d: q.d };
      }
    }
    if (!best) continue;
    const { p0, p1, q, r } = best;
    world.bumps.push({
      x: p0[0] + (p1[0] - p0[0]) * q.t, y: p0[1] + (p1[1] - p0[1]) * q.t, h: p0[2] + (p1[2] - p0[2]) * q.t,
      dir: Math.atan2(p1[0] - p0[0], p1[1] - p0[1]), w: r.w,
    });
  }
}

/** Where along the stretch each thing to watch for is: [{ at, kind, side? }]. */
function hazards(world, route) {
  const pts = route.drive, cum = route.along;
  // h: the thing's height, when known; one on the road below a flyover deck (or above an
  // underpass) is not on this drive
  const find = (x, y, max, h) => {
    let best = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const q = segDist(x, y, a[0], a[1], b[0], b[1]);
      if (h !== undefined && a.length > 2 && Math.abs(a[2] + q.t * (b[2] - a[2]) - h) > 2.5) continue;
      if (q.d < max && (!best || q.d < best.d)) best = { d: q.d, s: cum[i - 1] + q.t * (cum[i] - cum[i - 1]) };
    }
    return best?.s;
  };
  const out = [];
  const add = (list, kind, max) => {
    for (const o of list || []) {
      const s = find(o.x, o.y, max, o.h);
      // one cue per place: a junction's several signal heads, a hump's two halves
      if (s !== undefined && !out.some((h) => h.kind === kind && Math.abs(h.at - s) < 40)) out.push({ at: s, kind });
    }
  };
  // a hump the car will cross: within its half-width of the drive line
  for (const o of world.bumps || []) {
    const s = find(o.x, o.y, o.w / 2 + 0.5, o.h);
    if (s !== undefined && !out.some((h) => h.kind === 'bump' && Math.abs(h.at - s) < 25)) out.push({ at: s, kind: 'bump' });
  }
  add(world.signals, 'signal', 14);
  add(world.uturns, 'uturn', 14);
  for (const s of route.instructions) {
    const side = turnSide(s.type);
    if (side && !s.type.startsWith('slight')) out.push({ at: s.at, kind: 'turn', side, turn: s.type });
  }
  // the gap a U-turn goes through is not a hazard to warn about: it is the turn
  const turns = out.filter((h) => h.turn === 'uturn');
  return out.filter((h) => h.kind !== 'uturn' || !turns.some((t) => Math.abs(t.at - h.at) < 40)).sort((a, b) => a.at - b.at);
}

/** Every cue for the lesson, in order: [{ at, text, unlessLights? }]. */
export function lessonCues(lesson, world, route, touch) {
  const key = (side) => (touch ? `tap the ${side} arrow` : side === 'left' ? 'press Q' : 'press E');
  const auto = hazards(world, route).map((h) => {
    if (h.kind === 'bump') return { at: h.at - 70, text: 'Speed breaker ahead. Slow to about 15 km/h.' };
    if (h.kind === 'signal') return { at: h.at - 110, text: 'Traffic signal ahead. Be ready to stop at the line.' };
    if (h.kind === 'uturn') return { at: h.at - 80, text: 'A gap in the median ahead. Vehicles may turn across: ease off.' };
    if (h.turn === 'uturn') return null; // the U-turn lesson's own cues cover it
    return { at: h.at - 75, text: `${h.side === 'left' ? 'Left' : 'Right'} turn coming. Indicate now: ${key(h.side)}.` };
  }).filter(Boolean);
  const own = lesson.cues.map((c) => ({ ...c, text: c.text.replace('{right}', key('right')).replace('{left}', key('left')) }));
  const all = [...own, ...auto].filter((c) => c.at > 0).sort((a, b) => a.at - b.at);
  // the same words twice within a few seconds (two turns back to back) are said once
  return all.filter((c, i) => !all.slice(0, i).some((o) => o.text === c.text && c.at - o.at < 40));
}

// ---------------------------------------------------------------- progress in this browser

export function lessonProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORE) || '{}');
  } catch {
    return {};
  }
}

export function saveLessonResult(id, passed, score) {
  const all = lessonProgress();
  const was = all[id] || {};
  all[id] = { passed: !!(was.passed || passed), best: Math.max(was.best || 0, score), tries: (was.tries || 0) + 1, at: new Date().toISOString().slice(0, 10) };
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    /* no storage: progress lasts this visit only */
  }
  return all[id];
}
