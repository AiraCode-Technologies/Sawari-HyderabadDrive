// A line drawing for each guided lesson, for the skill it teaches: our own, drawn on a 24 x 24
// grid like the routes' symbols. The start page and the lesson badges (lessonBadges.js) use them.
export const LESSON_ICONS = {
  // a divided road with an arrow up the left lane
  'keep-left': '<path d="M5 3v18M19 3v18"/><path d="M12 4v16" stroke-dasharray="2.2 2.4"/><path d="M8.5 18V8M6.5 10l2-2 2 2"/>',
  // a traffic light on its pole
  'signals': '<rect x="8" y="2.5" width="8" height="15.5" rx="2.2"/><circle cx="12" cy="6.4" r="1.5"/><circle cx="12" cy="10.2" r="1.5"/><circle cx="12" cy="14" r="1.5"/><path d="M12 18v3.5"/>',
  // a road turning, with the turn arrow
  'turns': '<path d="M7 21v-7a4.5 4.5 0 0 1 4.5-4.5H19"/><path d="M16 6.5l3 3-3 3"/>',
  // a hump in the road, and chevrons saying slow down
  'speed-breakers': '<path d="M2 18.5h4.5c1.8 0 2.7-5 5.5-5s3.7 5 5.5 5H22"/><path d="M9 4.5l3 2.5 3-2.5M9 8.5l3 2.5 3-2.5"/>',
  // up one side, round the end of the median and back down the other
  'uturn': '<path d="M7.5 21V10a4.5 4.5 0 0 1 9 0v5.5"/><path d="M13.8 13l2.7 2.8 2.7-2.8"/><rect x="11" y="15" width="2" height="6" rx="1"/>',
  // a deck curving over the road below, on two piers
  'flyover': '<path d="M2 15.5C6.5 8 17.5 8 22 15.5"/><path d="M2 18.5C6.5 11 17.5 11 22 18.5" opacity=".55"/><path d="M8.5 12.2V21M15.5 12.2V21"/><path d="M2 21h20"/>',
  // a headlamp throwing its beams, under the moon
  'night': '<path d="M10 11.5H8.6a3.5 3.5 0 0 0 0 7H10z"/><path d="M13 12.4l7-1.2M13 15h7.5M13 17.6l7 1.2"/><path d="M16.8 3.2a3.3 3.3 0 1 0 3.6 4.5 2.7 2.7 0 0 1-3.6-4.5z"/>',
  // a speedometer, its needle under the limit
  'steady-speed': '<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l3.8-4.8"/><path d="M6 13.4l1.2.7M12 8.5v1.4M18 13.4l-1.2.7"/><circle cx="12" cy="17" r="1"/>',
  // a divided road, the median broken by a gap, and a car cutting across it
  'median-gaps': '<path d="M4 3v18M20 3v18"/><path d="M12 3v6.5M12 14.5V21"/><path d="M7 12h9.5"/><path d="M14.5 10l2 2-2 2"/>',
  // a traffic light standing by the water
  'lakeside-signal': '<rect x="9" y="2.5" width="6" height="11" rx="1.6"/><circle cx="12" cy="5.6" r="1"/><circle cx="12" cy="8.2" r="1"/><circle cx="12" cy="10.8" r="1"/><path d="M12 13.5v3.5"/><path d="M3 20c1.5-.9 3-.9 4.5 0s3 .9 4.5 0 3-.9 4.5 0 3 .9 4.5 0"/>',
  // a round speed-limit sign
  'speed-zones': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="6.5" opacity=".5"/><text x="12" y="15" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" stroke="none" font-family="system-ui, sans-serif">30</text>',
  // a market stall with its scalloped awning
  'pathergatti': '<path d="M3 9l2-5h14l2 5"/><path d="M3 9c0 1.4 1 2.2 2.2 2.2S7.5 10.4 7.5 9c0 1.4 1 2.2 2.2 2.2S12 10.4 12 9c0 1.4 1 2.2 2.2 2.2s2.3-.8 2.3-2.2c0 1.4 1 2.2 2.2 2.2S21 10.4 21 9"/><path d="M5 11v9h14v-9"/><path d="M10 20v-5h4v5"/>',
  // a clock face at office time
  'rush-hour': '<circle cx="12" cy="13" r="8"/><path d="M12 8.5V13l3 2"/><path d="M5 4.5L3 6.5M19 4.5l2 2"/>',
  // a crossroads, seen from above
  'inorbit-junctions': '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3" stroke-dasharray="1.5 1.6"/>',
  // a route that turns one way and then the other
  'jubilee-turns': '<path d="M17 21v-5H8V9h7V4.5"/><path d="M12.2 6.8L15 4l2.8 2.8"/>',
  // two cars, one behind the other, with the gap between them marked
  'following-gap': '<rect x="8" y="2.5" width="8" height="5.5" rx="1.5"/><rect x="8" y="16" width="8" height="5.5" rx="1.5"/><path d="M12 9.5v5M10.4 11l1.6-1.5 1.6 1.5M10.4 13l1.6 1.5 1.6-1.5"/>',
  // a cable-stayed pylon over the lake
  'cable-bridge': '<path d="M12 3v13"/><path d="M12 5L3.5 15M12 5l8.5 10M12 8.5L7 15M12 8.5l5 6.5"/><path d="M2 15h20"/><path d="M3 19.5c1.5-.9 3-.9 4.5 0s3 .9 4.5 0 3-.9 4.5 0 3 .9 4.5 0"/>',
  // three lanes, with an arrow staying in the left one
  'lane-discipline': '<path d="M4 3v18M20 3v18"/><path d="M9.3 4v16M14.7 4v16" stroke-dasharray="2 2.4"/><path d="M6.6 17V8M5 9.6l1.6-1.6 1.6 1.6"/>',
  // the sun setting on the horizon
  'dusk-lights': '<path d="M3 17h18"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 6.5v2.2M5.2 9.7l1.5 1.5M18.8 9.7l-1.5 1.5"/><path d="M6.5 20.5h11"/>',
  // a minaret and an arch under the crescent moon
  'old-city-night': '<path d="M4.5 21V10.5M7 21V10.5M4.5 10.5c0-1.4.5-2.4 1.25-3 .75.6 1.25 1.6 1.25 3"/><path d="M10.5 21v-5a3 3 0 0 1 6 0v5M3 21h18"/><path d="M17.5 3a3 3 0 1 0 3.3 4.2 2.4 2.4 0 0 1-3.3-4.2z"/>',
  // the back of a car, its brake lights on
  'evening-rush': '<path d="M4 13l2-5h12l2 5v4.5H4z"/><path d="M4 13h16"/><circle cx="7.5" cy="15.3" r="1.1" fill="currentColor"/><circle cx="16.5" cy="15.3" r="1.1" fill="currentColor"/><path d="M6 17.5V20M18 17.5V20"/>',
  // a map pin on the finish
  'grand-tour': '<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><path d="M9.6 8.2h4.8v3.6H9.6zM12 8.2v3.6M9.6 10h4.8"/>',
};

/** A 24 x 24 line icon as an <svg>; `paths` is the drawing's inner markup. */
export const lineSvg = (paths, cls = '') =>
  `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
