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

// Lessons come in chapters, in order; finishing a chapter earns its badge (lessonBadges.js)
export const CHAPTERS = [
  { id: 'start', name: 'Starting out' },
  { id: 'oldcity', name: 'The Old City' },
  { id: 'junctions', name: 'Junctions and turns' },
  { id: 'fast', name: 'Faster roads' },
  { id: 'night', name: 'Evening and night' },
  { id: 'final', name: 'The final drive' },
];

export const LESSONS = [
  {
    id: 'keep-left',
    chapter: 'start',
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
    id: 'steady-speed',
    chapter: 'start',
    title: 'Keeping to the limit',
    route: 'tank-bund', from: 0, to: 1671, time: 'morning', traffic: 'medium',
    skill: 'Holding a steady speed under the limit',
    about: 'The whole of Tank Bund in the morning: a wide, straight road where it is easy to creep over 60 km/h without noticing.',
    tips: [
      'Check the speedometer every few seconds, not just at the start.',
      'Pick a speed a little under the limit, like 50, and hold it.',
      'Ease off the accelerator early rather than braking hard.',
    ],
    keys: ['speeding', 'keepLeft', 'collision'],
    cues: [
      { at: 15, text: 'The limit here is 60. Build up to about 50 and hold it.' },
      { at: 700, text: 'Glance at your speed. Long straight roads make it creep up.' },
      { at: 1450, text: 'Last stretch. Keep it steady to the end.' },
    ],
    guide: 'tank-bund-road-driving-guide',
  },
  {
    id: 'median-gaps',
    chapter: 'start',
    title: 'Gaps in the median',
    route: 'tank-bund', from: 100, to: 1150, time: 'noon', traffic: 'high',
    skill: 'Watching for vehicles turning across',
    about: 'Tank Bund has openings in its median where autos, bikes and cars turn round or cut across. In busy traffic, someone may pull out right in front of you.',
    tips: [
      'Spot each gap from a distance: the median kerb stops.',
      'Ease off as you pass a gap, and cover the brake.',
      'Keep left, so a vehicle coming through the gap has room to see you.',
    ],
    keys: ['collision', 'keepLeft', 'offRoad'],
    cues: [
      { at: 10, text: 'Busy traffic. Three median gaps ahead: watch for anyone turning across.' },
      { at: 600, text: 'Two gaps done, one to come. Same again: ease off and look.' },
    ],
    guide: 'u-turns-in-hyderabad',
  },
  {
    id: 'signals',
    chapter: 'start',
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
    id: 'lakeside-signal',
    chapter: 'start',
    title: 'Lakeside signal',
    route: 'necklace-road', from: 4200, to: 4993, place: 'Necklace Road', time: 'noon', traffic: 'medium',
    skill: 'Reading a signal from far away',
    about: 'The end of Necklace Road, past a median gap, to the signal by the lake. A signal you can see from a long way off gives you time to plan.',
    tips: [
      'As soon as you see the signal, ask: will it change before I get there?',
      'Lift off early if it has been green for a while.',
      'Stop behind the line, and wait for green.',
    ],
    keys: ['redLight', 'collision', 'keepLeft'],
    cues: [
      { at: 10, text: 'A median gap first, then a signal near the end. Keep left.' },
    ],
    guide: 'hyderabad-traffic-rules-guide',
  },
  {
    id: 'turns',
    chapter: 'oldcity',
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
    id: 'speed-zones',
    chapter: 'oldcity',
    title: 'Changing speed limits',
    route: 'charminar', from: 150, to: 1060, time: 'noon', traffic: 'medium',
    skill: 'Slowing down when the limit drops',
    about: 'Towards the Charminar the limit falls from 60 to 50, then to 30 in the Old City. Each drop comes with a sign, and the speed you were doing is suddenly too fast.',
    tips: [
      'The limit is shown on your speedometer: watch it change.',
      'Be at the new speed by the time you pass the sign, not after it.',
      'Narrow streets and people crossing are why the limit is 30.',
    ],
    keys: ['speeding', 'redLight', 'collision'],
    cues: [
      { at: 10, text: 'The limit drops twice on this stretch: from 60, to 50, then 30.' },
      { at: 520, text: 'Coming into the 50 zone. Ease off.' },
      { at: 820, text: 'The Old City is 30. Slow right down now.' },
    ],
    guide: 'speed-breakers-speed-limits-hyderabad',
  },
  {
    id: 'speed-breakers',
    chapter: 'oldcity',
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
    id: 'pathergatti',
    chapter: 'oldcity',
    title: 'Through the bazaar',
    route: 'charminar', from: 1540, to: 2110, place: 'Pathergatti', time: 'noon', traffic: 'dense',
    skill: 'Driving slowly through crowds and stops',
    about: 'Pathergatti Road, lined with shops under its stone arcades. Autos stop anywhere, people step out between cars, and the road bends left twice.',
    tips: [
      'Stay slow even though the limit rises to 60: the crowd sets the speed.',
      'Indicate for each left turn, and check for bikes on your left.',
      'Leave room in front: whatever stops ahead will stop suddenly.',
    ],
    keys: ['indicator', 'collision', 'speeding'],
    cues: [
      { at: 10, text: 'A busy market road. Go slowly and keep room in front of you.' },
      { at: 400, text: 'Autos pull in and out here. Be ready to stop.' },
    ],
    guide: 'charminar-old-city-driving-guide',
  },
  {
    id: 'uturn',
    chapter: 'junctions',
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
    id: 'rush-hour',
    chapter: 'junctions',
    title: 'Rush hour in HITEC City',
    route: 'hitec-city', from: 100, to: 800, place: 'HITEC City', time: 'morning', traffic: 'dense',
    skill: 'A signal and a speed breaker in heavy traffic',
    about: 'HITEC City Road at office time: a signal, then a speed breaker, with traffic nose to tail. Patience is the skill here.',
    tips: [
      'Keep a gap to the car in front, even when it crawls.',
      'Stop at the line on red, even if others creep forward.',
      'Slow for the speed breaker before you reach it.',
    ],
    keys: ['redLight', 'speedBreaker', 'collision'],
    // a speed breaker added for the lesson (metres along the full route), like the Old City ones
    bumps: [560],
    cues: [
      { at: 10, text: 'Office traffic. A signal soon, then a speed breaker. Keep your gap.' },
    ],
    guide: 'hyderabad-traffic-hotspots-peak-hours',
  },
  {
    id: 'inorbit-junctions',
    chapter: 'junctions',
    title: 'Junction after junction',
    route: 'hitec-city', from: 1150, to: 1900, place: 'Inorbit Mall Road', time: 'noon', traffic: 'medium',
    skill: 'Signals close together, and a left turn between them',
    about: 'Near Inorbit Mall the signals come one after another, with a left turn onto Inorbit Mall Road in between. Each light needs its own decision.',
    tips: [
      'Treat every signal on its own: a green behind you means nothing for the next one.',
      'Indicate left early, and move to the left lane before the turn.',
      'Do not stop inside a junction box: wait behind the line until there is space.',
    ],
    keys: ['redLight', 'indicator', 'collision'],
    cues: [
      { at: 10, text: 'Several signals close together, and a left turn. Take them one at a time.' },
    ],
    guide: 'indicators-and-lane-discipline',
  },
  {
    id: 'jubilee-turns',
    chapter: 'junctions',
    title: 'Left, left, right',
    route: 'hitec-city', from: 5850, to: 7372, place: 'Jubilee Hills', time: 'noon', traffic: 'medium',
    skill: 'Following directions through a run of turns',
    about: 'Into Jubilee Hills: left onto Road No. 1 at a signal, left again onto Road No. 36, then right. Listen to the directions and get in lane early.',
    tips: [
      'Listen for the next turn, then indicate as soon as it is close.',
      'For a right turn, move towards the centre of the road first.',
      'The limit changes between 50 and 60: keep an eye on it.',
    ],
    keys: ['indicator', 'redLight', 'speeding'],
    cues: [
      { at: 10, text: 'Three turns and two signals ahead. I will tell you each one.' },
    ],
    guide: 'hitec-city-to-jubilee-hills-drive',
  },
  {
    id: 'following-gap',
    chapter: 'fast',
    title: 'Keeping your distance',
    route: 'necklace-road', from: 1800, to: 3600, time: 'noon', traffic: 'dense',
    skill: 'A safe gap to the vehicle in front',
    about: 'Necklace Road in dense traffic. Most crashes in a city are someone running into the back of someone else. The fix is space.',
    tips: [
      'Keep at least two seconds behind the vehicle ahead: count as it passes a lamp post.',
      'If someone cuts in, drop back again.',
      'Look past the car in front to see brake lights further ahead.',
    ],
    keys: ['collision', 'keepLeft', 'speeding'],
    cues: [
      { at: 10, text: 'Dense traffic. Keep two seconds behind the car in front.' },
      { at: 900, text: 'Halfway. Check your gap: is it still two seconds?' },
    ],
    guide: 'stopping-distance-and-following-gap',
  },
  {
    id: 'flyover',
    chapter: 'fast',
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
    id: 'cable-bridge',
    chapter: 'fast',
    title: 'Over Durgam Cheruvu Bridge',
    route: 'hitec-city', from: 2050, to: 3300, place: 'Durgam Cheruvu', time: 'evening', traffic: 'medium',
    skill: 'Two signals, then a long bridge at speed',
    about: 'Through two signals and onto the cable bridge over Durgam Cheruvu lake. Up on the bridge the road is wide and fast, and the view pulls your eyes away.',
    tips: [
      'Plan each of the two signals before the bridge.',
      'On the bridge, hold your lane and keep to 60.',
      'Enjoy the view only in glances: keep your eyes on the road.',
    ],
    keys: ['redLight', 'speeding', 'keepLeft'],
    cues: [
      { at: 10, text: 'Two signals, then the bridge over the lake.' },
      { at: 620, text: 'Onto the bridge. Hold your lane, and keep to 60.' },
    ],
    guide: 'hyderabad-flyovers-and-underpasses',
  },
  {
    id: 'lane-discipline',
    chapter: 'fast',
    title: 'Lane discipline',
    route: 'hitec-city', from: 3300, to: 5300, place: 'Road No. 45', time: 'noon', traffic: 'high',
    skill: 'Staying in one lane on a fast, busy road',
    about: 'Two kilometres of fast road towards Jubilee Hills with busy traffic. Weaving between lanes gains seconds and causes crashes.',
    tips: [
      'Choose the left lane and stay in it.',
      'Change lanes only to pass, with an indicator and a look in the mirror.',
      'Keep to the limit even when others go faster.',
    ],
    keys: ['keepLeft', 'speeding', 'collision'],
    cues: [
      { at: 10, text: 'A long, busy road. Pick the left lane and stay in it.' },
      { at: 1000, text: 'Halfway. No weaving: hold your lane.' },
    ],
    guide: 'indicators-and-lane-discipline',
  },
  {
    id: 'dusk-lights',
    chapter: 'night',
    title: 'Lights at dusk',
    route: 'necklace-road', from: 0, to: 1500, time: 'evening', traffic: 'low',
    skill: 'Switching your headlights on as the light fades',
    about: 'Necklace Road as the sun goes down. Dusk is when drivers forget their lights: you can still see, but others cannot see you.',
    tips: [
      'Headlights on as soon as street lights come on: press L, or tap the lamp button.',
      'The low sun can dazzle: slow down if you cannot see well.',
      'Watch for cycles and people walking in the half-light.',
    ],
    keys: ['headlights', 'speeding', 'keepLeft'],
    cues: [
      { at: 3, text: 'The street lights are on. Switch your headlights on too.', unlessLights: true },
      { at: 700, text: 'Dusk hides people in dark clothes. Look along the footpath.' },
    ],
    guide: 'headlights-high-beam-hazard-lights',
  },
  {
    id: 'night',
    chapter: 'night',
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
  {
    id: 'old-city-night',
    chapter: 'night',
    title: 'Old City by night',
    route: 'charminar', from: 1095, to: 1800, place: 'Old City', time: 'night', traffic: 'medium',
    skill: 'Narrow lanes, humps and turns in the dark',
    about: 'The lanes behind the Charminar after dark. The speed breakers are harder to see, the turns come quickly, and the streets are still full of people.',
    tips: [
      'Lights on before you move.',
      'Faded speed breakers are almost invisible at night: slow down early.',
      'Indicate every turn, and watch for people stepping out.',
    ],
    keys: ['headlights', 'speedBreaker', 'indicator', 'collision'],
    bumps: [1160, 1400, 1470],
    cues: [
      { at: 2, text: 'It is dark in the lanes. Headlights on.', unlessLights: true },
    ],
    guide: 'driving-in-narrow-lanes-blind-corners',
  },
  {
    id: 'evening-rush',
    chapter: 'night',
    title: 'Evening rush on Road No. 1',
    route: 'banjara-hills', from: 1100, to: 2000, place: 'Road No. 1', time: 'evening', traffic: 'dense',
    skill: 'Signals and brake lights in the evening rush',
    about: 'Road No. 1 at going-home time: a median gap and three signals, with dense traffic and the light fading.',
    tips: [
      'Headlights on: it is getting dark.',
      'Watch the brake lights two or three cars ahead.',
      'Stop at the line for every red, however close the car behind is.',
    ],
    keys: ['headlights', 'redLight', 'collision'],
    cues: [
      { at: 3, text: 'Evening traffic. Headlights on.', unlessLights: true },
      { at: 30, text: 'Three signals in under a kilometre. Plan each one.' },
    ],
    guide: 'night-driving-hyderabad-tips',
  },
  {
    id: 'grand-tour',
    chapter: 'final',
    title: 'The final drive',
    route: 'charminar', from: 0, to: 2110, place: 'Charminar and Pathergatti', time: 'noon', traffic: 'medium',
    skill: 'Everything together, start to finish',
    about: 'The whole Charminar route: signals, falling speed limits, turns round the Charminar, speed breakers in the lanes and the bazaar. Use everything the lessons taught.',
    tips: [
      'Stop for the signals, and slow down as the limit drops.',
      'Indicate every turn, and take every speed breaker slowly.',
      'Stay calm in the crowds: smooth beats quick.',
    ],
    keys: ['redLight', 'speeding', 'indicator', 'speedBreaker', 'collision', 'wrongWay'],
    bumps: [1160, 1400, 1470],
    cues: [
      { at: 10, text: 'Your final lesson. Everything you have learned, on one drive.' },
    ],
    guide: 'charminar-old-city-driving-guide',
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
  all[id] = {
    passed: !!(was.passed || passed), best: Math.max(was.best || 0, score), tries: (was.tries || 0) + 1, at: new Date().toISOString().slice(0, 10),
    // passed on the very first go (for the "Natural" badge)
    ...(was.first || (passed && !was.tries) ? { first: true } : {}),
    ...(passed ? { passedAt: was.passedAt || new Date().toISOString().slice(0, 10) } : was.passedAt ? { passedAt: was.passedAt } : {}),
  };
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    /* no storage: progress lasts this visit only */
  }
  return all[id];
}

/** This browser's progress and the account's, together: a lesson passed on either counts. */
export function mergeLessonProgress(a = {}, b = {}) {
  const out = { ...a };
  for (const [id, r] of Object.entries(b || {})) {
    const l = out[id];
    if (!l) { out[id] = r; continue; }
    out[id] = {
      passed: !!(l.passed || r.passed), best: Math.max(l.best || 0, r.best || 0), tries: Math.max(l.tries || 0, r.tries || 0),
      at: [l.at, r.at].filter(Boolean).sort().pop(),
      ...(l.first || r.first ? { first: true } : {}),
      ...(l.passedAt || r.passedAt ? { passedAt: [l.passedAt, r.passedAt].filter(Boolean).sort()[0] } : {}),
    };
  }
  return out;
}

/** Replaces this browser's progress (after merging in the account's). */
export function setLessonProgress(all) {
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    /* no storage */
  }
}
