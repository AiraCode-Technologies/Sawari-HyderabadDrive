// Every kind of fault Sawari records: what it is called, the advice on the results screen,
// how many points it costs, and (for the progress page) a guide on the website about it.
// Shared by the game (rules.js) and the account page (progress.js), so it imports nothing.
export const FAULTS = {
  speeding: { what: 'Speeding', guide: 'speed-breakers-speed-limits-hyderabad', advice: 'Watch the limit sign at the bottom right and ease off early.', penalty: 6 },
  keepLeft: { what: 'Drove on the wrong side', guide: 'indicators-and-lane-discipline', advice: 'India drives on the left: stay left of the centre line unless you are overtaking or turning.', penalty: 10 },
  wrongWay: { what: 'Wrong way on a one-way road', guide: 'hyderabad-traffic-rules-guide', advice: 'Follow the route band: it always shows the legal direction.', penalty: 15 },
  offRoad: { what: 'Left the road', guide: 'driving-in-narrow-lanes-blind-corners', advice: 'Slow down before bends and keep the car between the kerbs.', penalty: 6 },
  redLight: { what: 'Ran a red light', guide: 'hyderabad-traffic-rules-guide', advice: 'Stop at the line on red, and on amber unless you are too close to stop safely.', penalty: 20 },
  collision: { what: 'Collision', guide: 'stopping-distance-and-following-gap', advice: 'Leave a bigger gap and check your steering guide before tight spots.', penalty: 15 },
  speedBreaker: { what: 'Speed breaker taken too fast', guide: 'speed-breakers-speed-limits-hyderabad', advice: 'Slow to about 15 km/h for speed breakers: watch for the yellow and black stripes.', penalty: 5 },
  indicator: { what: 'No indicator before a turn', guide: 'indicators-and-lane-discipline', advice: 'Signal at least 30 m before you turn: Q for left, E for right.', penalty: 4 },
  headlights: { what: 'Drove in the dark without headlights', guide: 'night-driving-hyderabad-tips', advice: 'Switch your headlights on before you move off at night: L, or the lamp button.', penalty: 8 },
  reset: { what: 'Put back on the route', advice: 'In a test the examiner would have to step in: follow the directions and stay on the route.', penalty: 10 },
};

// Test-day mode: like a real driving test, one serious fault fails it (it would have put
// someone in danger), and so do more than MAX_MINOR small ones.
export const SERIOUS = new Set(['redLight', 'collision', 'wrongWay', 'keepLeft', 'reset']);
export const MAX_MINOR = 5;
