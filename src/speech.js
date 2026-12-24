// What the voice says, in English and in Kannada (the spoken language of Bengaluru). Each
// phrase is built in both; the audio speaks the Kannada one when the player chose Kannada and
// the device has a Kannada voice, and the English one otherwise.
import { TURN_TEXT } from './nav.js';

const KN_COMPASS = { north: 'ಉತ್ತರ', 'north-east': 'ಈಶಾನ್ಯ', east: 'ಪೂರ್ವ', 'south-east': 'ಆಗ್ನೇಯ', south: 'ದಕ್ಷಿಣ', 'south-west': 'ನೈಋತ್ಯ', west: 'ಪಶ್ಚಿಮ', 'north-west': 'ವಾಯವ್ಯ' };
const KN_TURN = {
  left: 'ಎಡಕ್ಕೆ ತಿರುಗಿ',
  right: 'ಬಲಕ್ಕೆ ತಿರುಗಿ',
  'slight-left': 'ಸ್ವಲ್ಪ ಎಡಕ್ಕೆ ಹೋಗಿ',
  'slight-right': 'ಸ್ವಲ್ಪ ಬಲಕ್ಕೆ ಹೋಗಿ',
  'sharp-left': 'ತೀಕ್ಷ್ಣವಾಗಿ ಎಡಕ್ಕೆ ತಿರುಗಿ',
  'sharp-right': 'ತೀಕ್ಷ್ಣವಾಗಿ ಬಲಕ್ಕೆ ತಿರುಗಿ',
  uturn: 'ಯು-ಟರ್ನ್ ತೆಗೆದುಕೊಳ್ಳಿ',
  continue: 'ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ',
  arrive: 'ತಲುಪಿ',
};

// a distance as spoken: "200 metres", "1.5 kilometres"
function distance(m) {
  if (m >= 950) {
    const km = Math.round(m / 100) / 10;
    return { en: km === 1 ? '1 kilometre' : `${km} kilometres`, kn: `${km} ಕಿಲೋಮೀಟರ್` };
  }
  const n = m >= 300 ? Math.round(m / 100) * 100 : Math.max(50, Math.round(m / 50) * 50);
  return { en: `${n} metres`, kn: `${n} ಮೀಟರ್` };
}
// the street's name for each language: its Kannada name when the map has one
const street = (s) => ({ en: s.street, kn: s.ls || s.street });

/** A turn: "turn right onto Cubbon Road" / "ಬಲಕ್ಕೆ ತಿರುಗಿ ಮತ್ತು ಕಬ್ಬನ್ ರಸ್ತೆ ಪ್ರವೇಶಿಸಿ". */
function turn(s, { lower = false } = {}) {
  const en0 = TURN_TEXT[s.type];
  const en = `${lower ? en0.toLowerCase() : en0}${s.street ? ` onto ${s.street}` : ''}`;
  const st = street(s);
  const kn = !s.street ? KN_TURN[s.type] : s.type === 'continue' ? `${st.kn} ನಲ್ಲಿ ${KN_TURN.continue}` : `${KN_TURN[s.type]} ಮತ್ತು ${st.kn} ಪ್ರವೇಶಿಸಿ`;
  return { en, kn };
}

export const spoken = {
  start(compass, { test = false, lesson = null, lessonNo = 0 } = {}) {
    const c = KN_COMPASS[compass] || compass;
    if (test) return { en: `Your driving test starts now. Head ${compass}, and keep left.`, kn: `ನಿಮ್ಮ ಚಾಲನಾ ಪರೀಕ್ಷೆ ಈಗ ಆರಂಭವಾಗುತ್ತದೆ. ${c} ದಿಕ್ಕಿಗೆ ಹೋಗಿ, ಎಡಭಾಗದಲ್ಲೇ ಇರಿ.` };
    if (lesson) return { en: `${lesson.title}. Head ${compass}, and follow the blue line.`, kn: `ಪಾಠ ${lessonNo}. ${c} ದಿಕ್ಕಿಗೆ ಹೋಗಿ, ನೀಲಿ ಗೆರೆಯನ್ನು ಅನುಸರಿಸಿ.` };
    return { en: `Head ${compass}. Keep left and follow the blue line.`, kn: `${c} ದಿಕ್ಕಿಗೆ ಹೋಗಿ. ಎಡಭಾಗದಲ್ಲೇ ಇರಿ ಮತ್ತು ನೀಲಿ ಗೆರೆಯನ್ನು ಅನುಸರಿಸಿ.` };
  },
  nearDestination(m) {
    const d = distance(m);
    return { en: `In ${d.en}, you will reach your destination.`, kn: `${d.kn} ನಂತರ, ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪುತ್ತೀರಿ.` };
  },
  continueFor(prev, m) {
    const d = distance(m), st = street(prev);
    return { en: `Continue on ${st.en} for ${d.en}.`, kn: `${st.kn} ನಲ್ಲಿ ${d.kn} ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ.` };
  },
  turnIn(s, m) {
    const d = distance(m), t = turn(s, { lower: true });
    return { en: `In ${d.en}, ${t.en}.`, kn: `${d.kn} ನಂತರ, ${t.kn}.` };
  },
  // the last call at the turn itself, with a second turn close behind: "..., then turn left"
  turnNow(s, after) {
    const t = turn(s);
    const thenEn = after ? `, then ${TURN_TEXT[after.type].toLowerCase()}` : '';
    const thenKn = after ? `, ನಂತರ ${KN_TURN[after.type]}` : '';
    return { en: `${t.en}${thenEn}.`, kn: `${t.kn}${thenKn}.` };
  },
  arrived: () => ({ en: 'You have arrived at your destination.', kn: 'ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿದ್ದೀರಿ.' }),
  lessonOver: (passed) => (passed ? { en: 'Lesson passed. Well done.', kn: 'ಪಾಠ ಉತ್ತೀರ್ಣವಾಗಿದೆ. ಶಾಭಾಷ್!' } : { en: 'Lesson over. Have another go.', kn: 'ಪಾಠ ಮುಗಿಯಿತು. ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.' }),
};
