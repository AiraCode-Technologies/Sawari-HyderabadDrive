// What the voice says, in English, Hindi, Telugu, Kannada and Marathi. Each phrase is built in all five;
// the audio speaks the player's chosen language when the device has a voice for it, and the
// English one otherwise (audio.js).
import { TURN_TEXT } from './nav.js';
import { city } from './cities.js';

const LANGS = ['hi', 'te', 'kn', 'mr'];
const COMPASS = {
  hi: { north: 'उत्तर', 'north-east': 'उत्तर-पूर्व', east: 'पूर्व', 'south-east': 'दक्षिण-पूर्व', south: 'दक्षिण', 'south-west': 'दक्षिण-पश्चिम', west: 'पश्चिम', 'north-west': 'उत्तर-पश्चिम' },
  te: { north: 'ఉత్తరం', 'north-east': 'ఈశాన్యం', east: 'తూర్పు', 'south-east': 'ఆగ్నేయం', south: 'దక్షిణం', 'south-west': 'నైరుతి', west: 'పడమర', 'north-west': 'వాయవ్యం' },
  mr: { north: 'उत्तर', 'north-east': 'ईशान्य', east: 'पूर्व', 'south-east': 'आग्नेय', south: 'दक्षिण', 'south-west': 'नैऋत्य', west: 'पश्चिम', 'north-west': 'वायव्य' },
  kn: { north: 'ಉತ್ತರ', 'north-east': 'ಈಶಾನ್ಯ', east: 'ಪೂರ್ವ', 'south-east': 'ಆಗ್ನೇಯ', south: 'ದಕ್ಷಿಣ', 'south-west': 'ನೈಋತ್ಯ', west: 'ಪಶ್ಚಿಮ', 'north-west': 'ವಾಯವ್ಯ' },
};
// the turn on its own ("turn right")
const TURN = {
  hi: { left: 'बाएँ मुड़िए', right: 'दाएँ मुड़िए', 'slight-left': 'हल्का बाएँ चलिए', 'slight-right': 'हल्का दाएँ चलिए', 'sharp-left': 'पूरा बाएँ मुड़िए', 'sharp-right': 'पूरा दाएँ मुड़िए', uturn: 'यू-टर्न लीजिए', continue: 'सीधे चलते रहिए', arrive: 'पहुँचिए' },
  te: { left: 'ఎడమవైపు తిరగండి', right: 'కుడివైపు తిరగండి', 'slight-left': 'కొంచెం ఎడమవైపు వెళ్లండి', 'slight-right': 'కొంచెం కుడివైపు వెళ్లండి', 'sharp-left': 'పూర్తిగా ఎడమవైపు తిరగండి', 'sharp-right': 'పూర్తిగా కుడివైపు తిరగండి', uturn: 'యు-టర్న్ తీసుకోండి', continue: 'నేరుగా వెళ్తూ ఉండండి', arrive: 'చేరుకోండి' },
  mr: { left: 'डावीकडे वळा', right: 'उजवीकडे वळा', 'slight-left': 'थोडे डावीकडे जा', 'slight-right': 'थोडे उजवीकडे जा', 'sharp-left': 'पूर्ण डावीकडे वळा', 'sharp-right': 'पूर्ण उजवीकडे वळा', uturn: 'यू-टर्न घ्या', continue: 'सरळ पुढे जात राहा', arrive: 'पोहोचा' },
  kn: { left: 'ಎಡಕ್ಕೆ ತಿರುಗಿ', right: 'ಬಲಕ್ಕೆ ತಿರುಗಿ', 'slight-left': 'ಸ್ವಲ್ಪ ಎಡಕ್ಕೆ ಹೋಗಿ', 'slight-right': 'ಸ್ವಲ್ಪ ಬಲಕ್ಕೆ ಹೋಗಿ', 'sharp-left': 'ತೀಕ್ಷ್ಣವಾಗಿ ಎಡಕ್ಕೆ ತಿರುಗಿ', 'sharp-right': 'ತೀಕ್ಷ್ಣವಾಗಿ ಬಲಕ್ಕೆ ತಿರುಗಿ', uturn: 'ಯು-ಟರ್ನ್ ತೆಗೆದುಕೊಳ್ಳಿ', continue: 'ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ', arrive: 'ತಲುಪಿ' },
};
// Telugu joins a turn to the street as "having turned right, go into X"
const TE_PART = { left: 'ఎడమవైపు తిరిగి', right: 'కుడివైపు తిరిగి', 'slight-left': 'కొంచెం ఎడమవైపుకు వెళ్లి', 'slight-right': 'కొంచెం కుడివైపుకు వెళ్లి', 'sharp-left': 'పూర్తిగా ఎడమవైపు తిరిగి', 'sharp-right': 'పూర్తిగా కుడివైపు తిరిగి', uturn: 'యు-టర్న్ తీసుకుని' };

// a distance as spoken: "200 metres", "1.5 kilometres" (Telugu in the form that takes
// "after" and "for")
function distance(m) {
  if (m >= 950) {
    const km = Math.round(m / 100) / 10;
    return { en: km === 1 ? '1 kilometre' : `${km} kilometres`, hi: `${km} किलोमीटर`, te: `${km} కిలోమీటర్ల`, kn: `${km} ಕಿಲೋಮೀಟರ್`, mr: `${km} किलोमीटर` };
  }
  const n = m >= 300 ? Math.round(m / 100) * 100 : Math.max(50, Math.round(m / 50) * 50);
  return { en: `${n} metres`, hi: `${n} मीटर`, te: `${n} మీటర్ల`, kn: `${n} ಮೀಟರ್`, mr: `${n} मीटर` };
}
// The street's name in each language: the map's name in that script when it has one (s.ln,
// or s.ls in the city's own script); otherwise the English name, which the voice reads as it is.
function street(s) {
  const out = { en: s.street };
  for (const l of LANGS) out[l] = s.ln?.[l] || (l === city().lang && s.ls) || s.street;
  return out;
}

/** A turn: "turn right onto Cubbon Road", in each language. */
function turn(s, { lower = false } = {}) {
  const en0 = TURN_TEXT[s.type];
  const out = { en: `${lower ? en0.toLowerCase() : en0}${s.street ? ` onto ${s.street}` : ''}` };
  if (!s.street) {
    for (const l of LANGS) out[l] = TURN[l][s.type];
    return out;
  }
  const st = street(s);
  if (s.type === 'continue') {
    out.hi = `${st.hi} पर सीधे चलते रहिए`;
    out.te = `${st.te} లో నేరుగా వెళ్తూ ఉండండి`;
    out.kn = `${st.kn} ನಲ್ಲಿ ${TURN.kn.continue}`;
    out.mr = `${st.mr} वरून ${TURN.mr.continue}`;
  } else {
    out.hi = `${TURN.hi[s.type]}, ${st.hi} पर`;
    out.te = TE_PART[s.type] ? `${TE_PART[s.type]} ${st.te} లోకి వెళ్లండి` : TURN.te[s.type];
    out.kn = `${TURN.kn[s.type]} ಮತ್ತು ${st.kn} ಪ್ರವೇಶಿಸಿ`;
    out.mr = `${TURN.mr[s.type]} आणि ${st.mr} वर जा`;
  }
  return out;
}

// What the voice says when a fault is recorded: what happened, and what to do now.
const FAULT_WORDS = {
  speeding: { en: 'You are over the speed limit. Slow down.', hi: 'आप गति सीमा से तेज़ चल रहे हैं। धीमे चलिए।', te: 'మీరు వేగ పరిమితిని దాటారు. వేగం తగ్గించండి.', kn: 'ನೀವು ವೇಗದ ಮಿತಿಯನ್ನು ಮೀರಿದ್ದೀರಿ. ನಿಧಾನಿಸಿ.', mr: 'तुम्ही वेगमर्यादा ओलांडली आहे. वेग कमी करा.' },
  keepLeft: { en: 'Keep left. You are on the wrong side of the road.', hi: 'बाईं ओर रहिए। आप सड़क की गलत तरफ़ हैं।', te: 'ఎడమవైపు ఉండండి. మీరు రోడ్డుకు తప్పు వైపున ఉన్నారు.', kn: 'ಎಡಕ್ಕೆ ಇರಿ. ನೀವು ರಸ್ತೆಯ ತಪ್ಪು ಬದಿಯಲ್ಲಿದ್ದೀರಿ.', mr: 'डावीकडून चला. तुम्ही रस्त्याच्या चुकीच्या बाजूला आहात.' },
  wrongWay: { en: 'Wrong way. This is a one-way road.', hi: 'गलत दिशा। यह वन-वे सड़क है।', te: 'తప్పు దిశ. ఇది వన్-వే రోడ్డు.', kn: 'ತಪ್ಪು ದಿಕ್ಕು. ಇದು ಏಕಮುಖ ರಸ್ತೆ.', mr: 'चुकीची दिशा. हा एकेरी मार्ग आहे.' },
  offRoad: { en: 'You have left the road. Steer back on.', hi: 'आप सड़क से बाहर चले गए हैं। वापस सड़क पर आइए।', te: 'మీరు రోడ్డు దాటి వెళ్లారు. తిరిగి రోడ్డు మీదకు రండి.', kn: 'ನೀವು ರಸ್ತೆಯಿಂದ ಹೊರಗೆ ಹೋಗಿದ್ದೀರಿ. ಮತ್ತೆ ರಸ್ತೆಗೆ ಬನ್ನಿ.', mr: 'तुम्ही रस्त्यावरून बाहेर गेला आहात. परत रस्त्यावर या.' },
  redLight: { en: 'You ran a red light.', hi: 'आपने लाल बत्ती पार कर दी।', te: 'మీరు రెడ్ లైట్ దాటారు.', kn: 'ನೀವು ಕೆಂಪು ದೀಪವನ್ನು ದಾಟಿದ್ದೀರಿ.', mr: 'तुम्ही लाल सिग्नल तोडला.' },
  collision: { en: 'Collision. Leave a bigger gap.', hi: 'टक्कर हो गई। ज़्यादा दूरी रखिए।', te: 'ఢీకొట్టారు. ఎక్కువ దూరం ఉంచండి.', kn: 'ಡಿಕ್ಕಿ ಆಯಿತು. ಹೆಚ್ಚು ಅಂತರ ಇಡಿ.', mr: 'धडक झाली. जास्त अंतर ठेवा.' },
  speedBreaker: { en: 'Too fast over the speed breaker.', hi: 'स्पीड ब्रेकर पर बहुत तेज़ चले।', te: 'స్పీడ్ బ్రేకర్ మీద చాలా వేగంగా వెళ్లారు.', kn: 'ಸ್ಪೀಡ್ ಬ್ರೇಕರ್ ಮೇಲೆ ತುಂಬಾ ವೇಗವಾಗಿ ಹೋದಿರಿ.', mr: 'स्पीड ब्रेकरवरून खूप वेगाने गेलात.' },
  indicator: { en: 'You turned without an indicator.', hi: 'आपने इंडिकेटर दिए बिना मोड़ लिया।', te: 'మీరు ఇండికేటర్ వేయకుండా తిరిగారు.', kn: 'ನೀವು ಇಂಡಿಕೇಟರ್ ಹಾಕದೆ ತಿರುಗಿದಿರಿ.', mr: 'तुम्ही इंडिकेटर न देता वळलात.' },
  headlights: { en: 'Switch your headlights on.', hi: 'हेडलाइट जलाइए।', te: 'హెడ్‌లైట్లు వేయండి.', kn: 'ಹೆಡ್‌ಲೈಟ್ ಹಾಕಿ.', mr: 'हेडलाइट चालू करा.' },
};

export const spoken = {
  start(compass, { test = false, lesson = null, lessonNo = 0 } = {}) {
    const c = (l) => COMPASS[l][compass] || compass;
    if (test) return {
      en: `Your driving test starts now. Head ${compass}, and keep left.`,
      hi: `आपका ड्राइविंग टेस्ट अब शुरू होता है। ${c('hi')} की ओर चलिए, और बाईं ओर रहिए।`,
      te: `మీ డ్రైవింగ్ పరీక్ష ఇప్పుడు మొదలవుతుంది. ${c('te')} వైపు వెళ్లండి, ఎడమవైపునే ఉండండి.`,
      kn: `ನಿಮ್ಮ ಚಾಲನಾ ಪರೀಕ್ಷೆ ಈಗ ಆರಂಭವಾಗುತ್ತದೆ. ${c('kn')} ದಿಕ್ಕಿಗೆ ಹೋಗಿ, ಎಡಭಾಗದಲ್ಲೇ ಇರಿ.`,
      mr: `तुमची ड्रायव्हिंग टेस्ट आता सुरू होत आहे. ${c('mr')} दिशेला जा, आणि डावीकडून चला.`,
    };
    if (lesson) return {
      en: `${lesson.title}. Head ${compass}, and follow the blue line.`,
      hi: `पाठ ${lessonNo}। ${c('hi')} की ओर चलिए, और नीली लाइन के साथ चलिए।`,
      te: `పాఠం ${lessonNo}. ${c('te')} వైపు వెళ్లండి, నీలి గీతను అనుసరించండి.`,
      kn: `ಪಾಠ ${lessonNo}. ${c('kn')} ದಿಕ್ಕಿಗೆ ಹೋಗಿ, ನೀಲಿ ಗೆರೆಯನ್ನು ಅನುಸರಿಸಿ.`,
      mr: `पाठ ${lessonNo}. ${c('mr')} दिशेला जा, आणि निळी रेषा पाळा.`,
    };
    return {
      en: `Head ${compass}. Keep left and follow the blue line.`,
      hi: `${c('hi')} की ओर चलिए। बाईं ओर रहिए और नीली लाइन के साथ चलिए।`,
      te: `${c('te')} వైపు వెళ్లండి. ఎడమవైపునే ఉండి నీలి గీతను అనుసరించండి.`,
      kn: `${c('kn')} ದಿಕ್ಕಿಗೆ ಹೋಗಿ. ಎಡಭಾಗದಲ್ಲೇ ಇರಿ ಮತ್ತು ನೀಲಿ ಗೆರೆಯನ್ನು ಅನುಸರಿಸಿ.`,
      mr: `${c('mr')} दिशेला जा. डावीकडून चला आणि निळी रेषा पाळा.`,
    };
  },
  nearDestination(m) {
    const d = distance(m);
    return {
      en: `In ${d.en}, you will reach your destination.`,
      hi: `${d.hi} बाद, आप अपनी मंज़िल पर पहुँच जाएँगे।`,
      te: `${d.te} తర్వాత, మీరు మీ గమ్యస్థానానికి చేరుకుంటారు.`,
      kn: `${d.kn} ನಂತರ, ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪುತ್ತೀರಿ.`,
      mr: `${d.mr} नंतर, तुम्ही तुमच्या ठिकाणी पोहोचाल.`,
    };
  },
  continueFor(prev, m) {
    const d = distance(m), st = street(prev);
    return {
      en: `Continue on ${st.en} for ${d.en}.`,
      hi: `${st.hi} पर ${d.hi} तक सीधे चलते रहिए।`,
      te: `${st.te} లో ${d.te} వరకు నేరుగా వెళ్తూ ఉండండి.`,
      kn: `${st.kn} ನಲ್ಲಿ ${d.kn} ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ.`,
      mr: `${st.mr} वरून ${d.mr} पर्यंत सरळ पुढे जात राहा.`,
    };
  },
  turnIn(s, m) {
    const d = distance(m), t = turn(s, { lower: true });
    return { en: `In ${d.en}, ${t.en}.`, hi: `${d.hi} बाद, ${t.hi}।`, te: `${d.te} తర్వాత, ${t.te}.`, kn: `${d.kn} ನಂತರ, ${t.kn}.`, mr: `${d.mr} नंतर, ${t.mr}.` };
  },
  // the last call at the turn itself, with a second turn close behind: "..., then turn left"
  turnNow(s, after) {
    const t = turn(s);
    if (!after) return { en: `${t.en}.`, hi: `${t.hi}।`, te: `${t.te}.`, kn: `${t.kn}.`, mr: `${t.mr}.` };
    return {
      en: `${t.en}, then ${TURN_TEXT[after.type].toLowerCase()}.`,
      hi: `${t.hi}, फिर ${TURN.hi[after.type]}।`,
      te: `${t.te}, తర్వాత ${TURN.te[after.type]}.`,
      kn: `${t.kn}, ನಂತರ ${TURN.kn[after.type]}.`,
      mr: `${t.mr}, नंतर ${TURN.mr[after.type]}.`,
    };
  },
  /** A short spoken warning when a fault is recorded (faults.js keys). */
  fault: (key) => FAULT_WORDS[key] || null,
  arrived: () => ({ en: 'You have arrived at your destination.', hi: 'आप अपनी मंज़िल पर पहुँच गए हैं।', te: 'మీరు మీ గమ్యస్థానానికి చేరుకున్నారు.', kn: 'ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿದ್ದೀರಿ.', mr: 'तुम्ही तुमच्या ठिकाणी पोहोचला आहात.' }),
  lessonOver: (passed) => (passed
    ? { en: 'Lesson passed. Well done.', hi: 'पाठ पास हो गया। शाबाश!', te: 'పాఠం పాసయ్యారు. శభాష్!', kn: 'ಪಾಠ ಉತ್ತೀರ್ಣವಾಗಿದೆ. ಶಾಭಾಷ್!', mr: 'पाठ उत्तीर्ण झाला. शाब्बास!' }
    : { en: 'Lesson over. Have another go.', hi: 'पाठ ख़त्म हुआ। एक बार और कोशिश कीजिए।', te: 'పాఠం ముగిసింది. మళ్లీ ప్రయత్నించండి.', kn: 'ಪಾಠ ಮುಗಿಯಿತು. ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ.', mr: 'पाठ संपला. पुन्हा प्रयत्न करा.' }),
};
