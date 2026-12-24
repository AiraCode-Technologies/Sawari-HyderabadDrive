// Badges for the guided lessons: milestones (first lesson, 5, 10, all of them), one for each
// chapter finished, and two for passing well. Worked out from the lesson progress (lessons.js),
// which is kept in this browser and on the player's account, so they follow the player around.
// Each badge is drawn as a medal: our own line icon on a bronze, silver or gold disc.
import { LESSONS, CHAPTERS, PASS_SCORE } from './lessons.js';
import { LESSON_ICONS } from './lessonIcons.js';

const GLYPHS = {
  // a chequered flag
  flag: '<path d="M7 21V4"/><path d="M7 4h11l-2.5 4 2.5 4H7"/><path d="M10.5 4v8M14 4v8M7 8h9.5" opacity=".45"/>',
  // a learner's L plate
  lplate: '<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M10 8.5v7h5"/>',
  // a shield with a tick
  shield: '<path d="M12 3l7 3v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
  // a graduate's cap
  cap: '<path d="M2.5 9.5L12 5.5l9.5 4L12 13.5z"/><path d="M6.5 11.3v4.4c1.6 2 9.4 2 11 0v-4.4"/><path d="M21.5 9.5V15"/>',
  // a star
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  // a target, hit in the middle
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  // the Charminar
  charminar: '<path d="M3 21h18"/><path d="M4.5 21V8.5M6.5 21V8.5M17.5 21V8.5M19.5 21V8.5"/><path d="M4.5 8.5c0-1.4.5-2.4 1-2.9.5.5 1 1.5 1 2.9M17.5 8.5c0-1.4.5-2.4 1-2.9.5.5 1 1.5 1 2.9"/><path d="M6.5 11h11"/><path d="M9 21v-4.2a3 3 0 0 1 6 0V21"/>',
  // a trophy
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5.5H5.5a2.8 2.8 0 0 0 2.8 4M16 5.5h2.5a2.8 2.8 0 0 1-2.8 4"/><path d="M12 13v3.5M9 20.5h6M10 16.5h4v4h-4z"/>',
};

const inChapter = (c) => LESSONS.filter((l) => l.chapter === c);
const passedIds = (prog) => LESSONS.filter((l) => prog[l.id]?.passed).map((l) => l.id);
const chapterCount = (prog, c) => inChapter(c).filter((l) => prog[l.id]?.passed).length;

// tier: the medal's metal. `icon` is an emoji for the share card and its caption.
export const LESSON_BADGES = [
  { id: 'lesson_first', tier: 'bronze', glyph: GLYPHS.flag, icon: '🏁', name: 'First lesson', desc: 'Pass your first guided lesson.', goal: 1, count: (p) => passedIds(p).length },
  { id: 'lesson_five', tier: 'bronze', glyph: GLYPHS.lplate, icon: '🔰', name: 'Learner', desc: 'Pass 5 lessons.', goal: 5, count: (p) => passedIds(p).length },
  { id: 'lesson_ten', tier: 'silver', glyph: GLYPHS.shield, icon: '🛡️', name: 'Getting there', desc: 'Pass 10 lessons.', goal: 10, count: (p) => passedIds(p).length },
  ...CHAPTERS.filter((c) => c.id !== 'final').map((c) => ({
    id: `chapter_${c.id}`, tier: 'silver', chapter: c.id,
    glyph: { start: LESSON_ICONS['keep-left'], oldcity: LESSON_ICONS.pathergatti, junctions: LESSON_ICONS.signals, fast: LESSON_ICONS.flyover, night: LESSON_ICONS.night }[c.id] || GLYPHS.shield,
    icon: { start: '🛣️', oldcity: '🛍️', junctions: '🚦', fast: '🌉', night: '🌙' }[c.id] || '🏅',
    name: { start: 'Road ready', oldcity: 'Market master', junctions: 'Junction master', fast: 'Fast-road pro', night: 'Night owl' }[c.id] || c.name,
    desc: `Pass every lesson in “${c.name}”.`, goal: inChapter(c.id).length, count: (p) => chapterCount(p, c.id),
  })),
  { id: 'lesson_natural', tier: 'silver', glyph: GLYPHS.star, icon: '⭐', name: 'Natural', desc: 'Pass 5 lessons on your first try.', goal: 5, count: (p) => LESSONS.filter((l) => p[l.id]?.first).length },
  { id: 'lesson_top', tier: 'gold', glyph: GLYPHS.target, icon: '🎯', name: 'Top marks', desc: 'Score 95 or more in 5 lessons.', goal: 5, count: (p) => LESSONS.filter((l) => (p[l.id]?.best || 0) >= 95 && p[l.id]?.passed).length },
  { id: 'lesson_final', tier: 'gold', glyph: GLYPHS.trophy, icon: '🏆', name: 'Final drive', desc: 'Pass the final drive across the practice town.', goal: 1, count: (p) => (p['grand-tour']?.passed ? 1 : 0) },
  { id: 'lesson_all', tier: 'gold', glyph: GLYPHS.cap, icon: '🎓', name: 'Graduate', desc: `Pass all ${LESSONS.length} lessons.`, goal: LESSONS.length, count: (p) => passedIds(p).length },
];

/** Every lesson badge with progress: [{ id, name, desc, icon, tier, glyph, earned, progress, goal }]. */
export function lessonBadges(prog) {
  return LESSON_BADGES.map((b) => {
    const progress = Math.min(b.goal, b.count(prog || {}));
    return { ...b, progress, earned: progress >= b.goal };
  });
}

/** The badges `after` has that `before` did not (to say "New badge" on the results screen). */
export function newLessonBadges(before, after) {
  const had = new Set(lessonBadges(before).filter((b) => b.earned).map((b) => b.id));
  return lessonBadges(after).filter((b) => b.earned && !had.has(b.id));
}

/** A badge as a medal: the line icon on a disc of its metal (grey until it is earned). */
export function medalSvg(b, size = 48) {
  const on = b.earned;
  const metal = { bronze: ['#d9955a', '#8c5226'], silver: ['#dfe6ec', '#8a96a3'], gold: ['#ffd36b', '#b7801d'] }[b.tier] || ['#ccc', '#888'];
  const [light, dark] = on ? metal : ['#5c6873', '#3a444d'];
  const ink = on ? '#2a1a08' : '#9aa6b1';
  const gid = `m-${b.id}-${on ? 1 : 0}`;
  return `<svg class="medal" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>
    <circle cx="24" cy="24" r="22" fill="url(#${gid})"/>
    <circle cx="24" cy="24" r="17.5" fill="none" stroke="${ink}" stroke-opacity=".28" stroke-width="1.2" stroke-dasharray="2 2.4"/>
    <g transform="translate(12 12)" fill="none" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" color="${ink}">${b.glyph}</g>
  </svg>`;
}

export const PASS_NOTE = `A pass is a score of ${PASS_SCORE} or more with no key faults.`;
