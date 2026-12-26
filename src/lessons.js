// Guided lessons: a short stretch of the practice town's tour, chosen for one skill, with a
// coach that speaks up before each thing to watch for, and a pass mark at the end.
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

// Lessons come in chapters, in order; finishing a chapter earns its badge (lessonBadges.js).
// Every lesson is driven in the practice town (tools/practice-town.mjs), a made-up town that
// belongs to no city, so the same lessons serve every city. Its boards and the coach's voice
// follow the city the player chose (`kn`, `hi`, `te`, `mr`: what the coach says in each language).
export const CHAPTERS = [
  { id: 'start', name: 'Starting out' },
  { id: 'oldcity', name: 'Market streets' },
  { id: 'junctions', name: 'Junctions and turns' },
  { id: 'fast', name: 'Faster roads' },
  { id: 'night', name: 'Evening and night' },
  { id: 'final', name: 'The final drive' },
];

const TOWN = 'practice-town';
export const LESSONS = [
  {
    id: 'keep-left',
    chapter: 'start',
    title: 'Keep left',
    route: TOWN, from: 0, to: 900, place: 'Lake Road', time: 'noon', traffic: 'low',
    skill: 'Staying in your lane on a divided road',
    about: 'India drives on the left. On a divided road like Lake Road, your place is the left lane, with the median on your right.',
    tips: [
      'Keep the blue band under your car: it marks the left lane.',
      'Overtake only on the right, then move back to the left.',
      'The limit is 50 km/h, but 40 is plenty to learn at.',
    ],
    keys: ['keepLeft', 'offRoad', 'collision'],
    cues: [
      { at: 15, text: 'Pull away gently and settle into the left lane.', kn: 'ನಿಧಾನವಾಗಿ ಹೊರಡಿ ಮತ್ತು ಎಡ ಲೇನ್‌ನಲ್ಲಿ ಇರಿ.', hi: 'धीरे से गाड़ी आगे बढ़ाइए और बाईं लेन में आ जाइए।', te: 'నెమ్మదిగా బయలుదేరి ఎడమ లేన్‌లో కుదురుకోండి.', mr: 'हळूच गाडी पुढे घ्या आणि डाव्या लेनमध्ये राहा.' },
      { at: 330, text: 'Look well ahead, not just at the bonnet. It keeps the car straight.', kn: 'ಬಾನೆಟ್ ಮಾತ್ರ ನೋಡಬೇಡಿ, ದೂರ ಮುಂದೆ ನೋಡಿ. ಆಗ ಕಾರು ನೇರವಾಗಿ ಹೋಗುತ್ತದೆ.', hi: 'सिर्फ़ बोनट पर नहीं, दूर आगे देखिए। इससे कार सीधी चलती है।', te: 'బానెట్ మాత్రమే కాదు, దూరంగా ముందుకు చూడండి. అప్పుడు కారు నేరుగా వెళ్తుంది.', mr: 'फक्त बॉनेटकडे नाही, दूर पुढे पाहा. त्यामुळे गाडी सरळ चालते.' },
      { at: 780, text: 'Nearly done. Hold your lane to the end.', kn: 'ಬಹುತೇಕ ಮುಗಿಯಿತು. ಕೊನೆಯವರೆಗೂ ನಿಮ್ಮ ಲೇನ್‌ನಲ್ಲೇ ಇರಿ.', hi: 'लगभग हो गया। आख़िर तक अपनी लेन में रहिए।', te: 'దాదాపు అయిపోయింది. చివరి వరకు మీ లేన్‌లోనే ఉండండి.', mr: 'जवळजवळ झाले. शेवटपर्यंत तुमच्या लेनमध्येच राहा.' },
    ],
    guide: 'indicators-and-lane-discipline',
  },
  {
    id: 'steady-speed',
    chapter: 'start',
    title: 'Keeping to the limit',
    route: TOWN, from: 0, to: 1850, place: 'Lake Road', time: 'morning', traffic: 'medium',
    skill: 'Holding a steady speed under the limit',
    about: 'Lake Road in the morning: a long, straight road beside the lake, where it is easy to creep over the limit without noticing.',
    tips: [
      'Check the speedometer every few seconds, not just at the start.',
      'Pick a speed a little under the limit, like 45, and hold it.',
      'Ease off the accelerator early rather than braking hard.',
    ],
    keys: ['speeding', 'keepLeft', 'collision'],
    cues: [
      { at: 15, text: 'The limit here is 50. Build up to about 45 and hold it.', kn: 'ಇಲ್ಲಿ ವೇಗ ಮಿತಿ 50. ಸುಮಾರು 45ಕ್ಕೆ ವೇಗ ಹೆಚ್ಚಿಸಿ, ಅಲ್ಲೇ ಇರಿಸಿ.', hi: 'यहाँ सीमा 50 है। लगभग 45 तक रफ़्तार बढ़ाइए और उसी पर रहिए।', te: 'ఇక్కడ వేగ పరిమితి 50. సుమారు 45 వరకు వేగం పెంచి అలాగే ఉంచండి.', mr: 'इथे वेगमर्यादा 50 आहे. वेग सुमारे 45 पर्यंत वाढवा आणि तसाच ठेवा.' },
      { at: 700, text: 'Glance at your speed. Long straight roads make it creep up.', kn: 'ನಿಮ್ಮ ವೇಗ ನೋಡಿಕೊಳ್ಳಿ. ಉದ್ದವಾದ ನೇರ ರಸ್ತೆಯಲ್ಲಿ ವೇಗ ತಾನಾಗಿ ಹೆಚ್ಚುತ್ತದೆ.', hi: 'अपनी रफ़्तार देखिए। लंबी सीधी सड़क पर यह अपने आप बढ़ जाती है।', te: 'మీ వేగం చూసుకోండి. పొడవైన నేరు రోడ్డుపై వేగం తనంతట తానే పెరుగుతుంది.', mr: 'तुमचा वेग पाहा. लांब सरळ रस्त्यावर तो आपोआप वाढतो.' },
      { at: 1600, text: 'Last stretch. Keep it steady to the end.', kn: 'ಕೊನೆಯ ಭಾಗ. ಕೊನೆಯವರೆಗೂ ಒಂದೇ ವೇಗದಲ್ಲಿ ಇರಿ.', hi: 'आख़िरी हिस्सा। आख़िर तक एक जैसी रफ़्तार रखिए।', te: 'చివరి భాగం. చివరి వరకు ఒకే వేగంతో ఉండండి.', mr: 'शेवटचा टप्पा. शेवटपर्यंत स्थिर चालवा.' },
    ],
    guide: 'speed-breakers-speed-limits-hyderabad',
  },
  {
    id: 'median-gaps',
    chapter: 'start',
    title: 'Gaps in the median',
    route: TOWN, from: 8240, to: 10080, place: 'Lake Road', time: 'noon', traffic: 'high',
    skill: 'Watching for vehicles turning across',
    about: 'Lake Road has openings in its median where autos, bikes and cars turn round or cut across. In busy traffic, someone may pull out right in front of you.',
    tips: [
      'Spot each gap from a distance: the median kerb stops.',
      'Ease off as you pass a gap, and cover the brake.',
      'Keep left, so a vehicle coming through the gap has room to see you.',
    ],
    keys: ['collision', 'keepLeft', 'offRoad'],
    cues: [
      { at: 10, text: 'Busy traffic, and several gaps in the median. Watch for anyone turning across.', kn: 'ಹೆಚ್ಚು ಟ್ರಾಫಿಕ್, ಡಿವೈಡರ್‌ನಲ್ಲಿ ಹಲವು ತೆರಪುಗಳಿವೆ. ಅಡ್ಡ ತಿರುಗುವವರನ್ನು ಗಮನಿಸಿ.', hi: 'भारी ट्रैफ़िक, और डिवाइडर में कई कट हैं। बीच से मुड़ने वालों पर नज़र रखिए।', te: 'రద్దీ ట్రాఫిక్, డివైడర్‌లో చాలా ఖాళీలు ఉన్నాయి. అడ్డంగా తిరిగేవారిని గమనించండి.', mr: 'जड वाहतूक, आणि दुभाजकात अनेक मोकळ्या जागा. कोणी आडवे वळत आहे का ते पाहा.' },
      { at: 1100, text: 'More gaps to come. Same again: ease off and look.', kn: 'ಇನ್ನೂ ತೆರಪುಗಳಿವೆ. ಮತ್ತೆ ಹಾಗೆಯೇ: ವೇಗ ಕಡಿಮೆ ಮಾಡಿ, ಗಮನಿಸಿ.', hi: 'आगे और कट हैं। फिर वही: रफ़्तार कम कीजिए और देखिए।', te: 'ముందు ఇంకా ఖాళీలు ఉన్నాయి. మళ్లీ అలాగే: వేగం తగ్గించి గమనించండి.', mr: 'पुढे आणखी मोकळ्या जागा आहेत. पुन्हा तसेच: वेग कमी करा आणि पाहा.' },
    ],
    guide: 'u-turns-in-hyderabad',
  },
  {
    id: 'signals',
    chapter: 'start',
    title: 'Traffic signals',
    route: TOWN, from: 600, to: 2300, place: 'Lake Road', time: 'noon', traffic: 'medium',
    skill: 'Stopping at the line, and when to go',
    about: 'Lake Road has a signal at a pedestrian crossing, then a signal junction where you turn left onto Station Road. Plan each one from a distance.',
    tips: [
      'Red: stop behind the white stop line, not on it.',
      'Amber: stop, unless you are so close that stopping would be unsafe.',
      'Green: go only if the junction ahead is clear.',
    ],
    keys: ['redLight', 'collision'],
    cues: [{ at: 15, text: 'Two signals ahead: a crossing, then a junction. Watch the lights early.', kn: 'ಮುಂದೆ ಎರಡು ಸಿಗ್ನಲ್‌ಗಳಿವೆ: ಒಂದು ಕ್ರಾಸಿಂಗ್, ನಂತರ ಜಂಕ್ಷನ್. ದೀಪಗಳನ್ನು ಮೊದಲೇ ಗಮನಿಸಿ.', hi: 'आगे दो सिग्नल हैं: एक क्रॉसिंग, फिर एक चौराहा। बत्तियों पर पहले से नज़र रखिए।', te: 'ముందు రెండు సిగ్నళ్లు: ఒక క్రాసింగ్, తర్వాత ఒక కూడలి. లైట్లను ముందుగానే గమనించండి.', mr: 'पुढे दोन सिग्नल आहेत: एक क्रॉसिंग, मग एक चौक. दिवे आधीच पाहा.' }],
    guide: 'hyderabad-traffic-rules-guide',
  },
  {
    id: 'lakeside-signal',
    chapter: 'start',
    title: 'Lakeside signal',
    route: TOWN, from: 8240, to: 9400, place: 'Lake Road', time: 'noon', traffic: 'medium',
    skill: 'Reading a signal from far away',
    about: 'Back along Lake Road, past two median gaps, to the signal at Cross Road. A signal you can see from a long way off gives you time to plan.',
    tips: [
      'As soon as you see the signal, ask: will it change before I get there?',
      'Lift off early if it has been green for a while.',
      'Stop behind the line, and wait for green.',
    ],
    keys: ['redLight', 'collision', 'keepLeft'],
    cues: [
      { at: 10, text: 'A long straight to a signal. Keep left, and watch the light from far off.', kn: 'ಸಿಗ್ನಲ್‌ವರೆಗೆ ಉದ್ದವಾದ ನೇರ ರಸ್ತೆ. ಎಡಭಾಗದಲ್ಲಿರಿ, ದೂರದಿಂದಲೇ ದೀಪ ಗಮನಿಸಿ.', hi: 'सिग्नल तक लंबी सीधी सड़क। बाईं ओर रहिए, और दूर से ही बत्ती देखिए।', te: 'సిగ్నల్ వరకు పొడవైన నేరు రోడ్డు. ఎడమవైపు ఉండండి, దూరం నుంచే లైట్ గమనించండి.', mr: 'सिग्नलपर्यंत लांब सरळ रस्ता. डावीकडून चला, आणि दिवा दुरूनच पाहा.' },
      { at: 600, text: 'Can you see the signal? Ask yourself: will it change before I get there?', kn: 'ಸಿಗ್ನಲ್ ಕಾಣುತ್ತಿದೆಯೇ? ನಾನು ತಲುಪುವ ಮೊದಲು ಅದು ಬದಲಾಗಬಹುದೇ ಎಂದು ಯೋಚಿಸಿ.', hi: 'सिग्नल दिख रहा है? ख़ुद से पूछिए: क्या मेरे पहुँचने से पहले यह बदलेगा?', te: 'సిగ్నల్ కనిపిస్తోందా? నేను చేరేలోపు అది మారుతుందా అని ఆలోచించండి.', mr: 'सिग्नल दिसतोय का? स्वतःला विचारा: मी पोहोचेपर्यंत तो बदलेल का?' },
    ],
    guide: 'hyderabad-traffic-rules-guide',
  },
  {
    id: 'turns',
    chapter: 'oldcity',
    title: 'Round the market',
    route: TOWN, from: 2300, to: 3800, place: 'Market Street', time: 'noon', traffic: 'medium',
    skill: 'Signalling every turn',
    about: 'Left off Station Road into Market Street, right into narrow Temple Street, then right again onto College Road. Three turns, and each needs an indicator first.',
    tips: [
      'Indicate about 30 metres before the turn: Q for left, E for right.',
      'Slow down before the turn, not in it.',
      'Watch for people stepping out, and autos stopping without warning.',
    ],
    keys: ['indicator', 'collision', 'wrongWay'],
    cues: [{ at: 8, text: 'Three turns ahead. I will remind you to indicate.', kn: 'ಮುಂದೆ ಮೂರು ತಿರುವುಗಳಿವೆ. ಇಂಡಿಕೇಟರ್ ಹಾಕಲು ನಾನು ನೆನಪಿಸುತ್ತೇನೆ.', hi: 'आगे तीन मोड़ हैं। इंडिकेटर देने की याद मैं दिलाऊँगा।', te: 'ముందు మూడు మలుపులు. ఇండికేటర్ వేయమని నేను గుర్తు చేస్తాను.', mr: 'पुढे तीन वळणे आहेत. इंडिकेटर द्यायची आठवण मी करून देईन.' }],
    guide: 'driving-in-narrow-lanes-blind-corners',
  },
  {
    id: 'speed-zones',
    chapter: 'oldcity',
    title: 'Changing speed limits',
    route: TOWN, from: 1500, to: 3500, place: 'Lake Road to Temple Street', time: 'noon', traffic: 'medium',
    skill: 'Slowing down when the limit drops',
    about: 'From Lake Road into the market the limit falls from 50 to 30, then to 20 in Temple Street. Each drop comes with a sign, and the speed you were doing is suddenly too fast.',
    tips: [
      'The limit is shown on your speedometer: watch it change.',
      'Be at the new speed by the time you pass the sign, not after it.',
      'Narrow streets and people crossing are why the limit is so low.',
    ],
    keys: ['speeding', 'redLight', 'collision'],
    cues: [
      { at: 10, text: 'The limit drops twice on this stretch: from 50, to 30, then 20.', kn: 'ಈ ಭಾಗದಲ್ಲಿ ವೇಗ ಮಿತಿ ಎರಡು ಬಾರಿ ಇಳಿಯುತ್ತದೆ: 50ರಿಂದ 30, ನಂತರ 20.', hi: 'इस हिस्से में सीमा दो बार घटती है: 50 से 30, फिर 20।', te: 'ఈ భాగంలో వేగ పరిమితి రెండుసార్లు తగ్గుతుంది: 50 నుంచి 30, తర్వాత 20.', mr: 'या टप्प्यात वेगमर्यादा दोनदा कमी होते: 50 वरून 30, मग 20.' },
      { at: 780, text: 'Coming into the 30 zone by the market. Ease off.', kn: 'ಮಾರುಕಟ್ಟೆ ಬಳಿ 30ರ ವಲಯ ಬರುತ್ತಿದೆ. ವೇಗ ಕಡಿಮೆ ಮಾಡಿ.', hi: 'बाज़ार के पास 30 वाला क्षेत्र आ रहा है। रफ़्तार कम कीजिए।', te: 'మార్కెట్ దగ్గర 30 జోన్ వస్తోంది. వేగం తగ్గించండి.', mr: 'बाजाराजवळ 30 चा झोन येत आहे. वेग कमी करा.' },
      { at: 1700, text: 'Temple Street is 20. Slow right down now.', kn: 'ದೇವಸ್ಥಾನ ಬೀದಿಯಲ್ಲಿ ಮಿತಿ 20. ಈಗಲೇ ತುಂಬಾ ನಿಧಾನವಾಗಿ ಹೋಗಿ.', hi: 'मंदिर गली में सीमा 20 है। अब बहुत धीमे चलिए।', te: 'గుడి వీధిలో పరిమితి 20. ఇప్పుడే బాగా నెమ్మదించండి.', mr: 'मंदिर रस्त्यावर मर्यादा 20 आहे. आता वेग खूप कमी करा.' },
    ],
    guide: 'speed-breakers-speed-limits-hyderabad',
  },
  {
    id: 'speed-breakers',
    chapter: 'oldcity',
    title: 'Speed breakers',
    route: TOWN, from: 3360, to: 4450, place: 'Temple Street', time: 'noon', traffic: 'medium',
    skill: 'Slowing down in time for humps',
    about: 'Temple Street and College Road: narrow, slow streets with a speed breaker every couple of hundred metres. Some have faded paint.',
    tips: [
      'Slow to about 15 km/h before the hump, not on it.',
      'Look for yellow and black stripes, or the vehicle ahead bouncing.',
      'Cross straight on, then pick up speed again.',
    ],
    keys: ['speedBreaker', 'collision'],
    // breakers added for the lesson (metres along the whole tour), besides the town's own at
    // about 3583, 3816 and 3956 m
    bumps: [3450, 4150, 4330],
    cues: [{ at: 2, text: 'Six speed breakers on these streets. The first comes soon: ease off.', kn: 'ಈ ಬೀದಿಗಳಲ್ಲಿ ಆರು ಸ್ಪೀಡ್ ಬ್ರೇಕರ್‌ಗಳಿವೆ. ಮೊದಲನೆಯದು ಬೇಗ ಬರುತ್ತದೆ: ವೇಗ ಕಡಿಮೆ ಮಾಡಿ.', hi: 'इन गलियों में छह स्पीड ब्रेकर हैं। पहला जल्दी आएगा: रफ़्तार कम कीजिए।', te: 'ఈ వీధుల్లో ఆరు స్పీడ్ బ్రేకర్లు ఉన్నాయి. మొదటిది త్వరలో వస్తుంది: వేగం తగ్గించండి.', mr: 'या रस्त्यांवर सहा स्पीड ब्रेकर आहेत. पहिला लवकरच येईल: वेग कमी करा.' }],
    guide: 'speed-breakers-speed-limits-hyderabad',
  },
  {
    id: 'pathergatti',
    chapter: 'oldcity',
    title: 'Through the bazaar',
    route: TOWN, from: 2460, to: 3300, place: 'Market Street', time: 'noon', traffic: 'dense',
    skill: 'Driving slowly through crowds and stops',
    about: 'Market Street, lined with shops and stalls. Autos stop anywhere, people step out between cars, and there are two speed breakers on the way.',
    tips: [
      'Stay slow: the crowd sets the speed, not the limit.',
      'Leave room in front: whatever stops ahead will stop suddenly.',
      'Take each speed breaker slowly, even in a queue.',
    ],
    keys: ['collision', 'speeding', 'speedBreaker'],
    cues: [
      { at: 10, text: 'A busy market street. Go slowly and keep room in front of you.', kn: 'ಜನನಿಬಿಡ ಮಾರುಕಟ್ಟೆ ಬೀದಿ. ನಿಧಾನವಾಗಿ ಹೋಗಿ, ಮುಂದೆ ಜಾಗ ಬಿಡಿ.', hi: 'भीड़ भरी बाज़ार की सड़क। धीरे चलिए और आगे जगह छोड़िए।', te: 'రద్దీగా ఉండే మార్కెట్ వీధి. నెమ్మదిగా వెళ్లి ముందు ఖాళీ ఉంచండి.', mr: 'गर्दीचा बाजार रस्ता. हळू चला आणि पुढे जागा ठेवा.' },
      { at: 600, text: 'Autos pull in and out here. Be ready to stop.', kn: 'ಇಲ್ಲಿ ಆಟೋಗಳು ಎಲ್ಲೆಂದರಲ್ಲಿ ನಿಲ್ಲುತ್ತವೆ. ನಿಲ್ಲಿಸಲು ಸಿದ್ಧರಾಗಿ.', hi: 'यहाँ ऑटो कहीं भी रुकते और निकलते हैं। रुकने के लिए तैयार रहिए।', te: 'ఇక్కడ ఆటోలు ఎక్కడైనా ఆగుతాయి, బయలుదేరుతాయి. ఆపడానికి సిద్ధంగా ఉండండి.', mr: 'इथे रिक्षा अचानक थांबतात आणि निघतात. थांबायला तयार राहा.' },
    ],
    guide: 'sharing-the-road-autos-buses-two-wheelers',
  },
  {
    id: 'uturn',
    chapter: 'junctions',
    title: 'U-turn at a median gap',
    route: TOWN, data: 'uturn', place: 'Lake Road', length: 690, time: 'noon', traffic: 'medium',
    skill: 'Turning round through a gap in the median',
    about: 'Divided roads close most junctions, so to go back the way you came you turn round through a gap in the median. Drive along Lake Road, turn round at the gap, and come back the other way.',
    tips: [
      'Indicate right and move into the right-hand lane well before the gap.',
      'Slow right down, and give way to traffic coming the other way.',
      'Turn into the left lane of the other side, then pick up speed.',
    ],
    keys: ['indicator', 'collision', 'offRoad'],
    cues: [
      { at: 15, text: 'The gap is about 300 metres ahead, on your right.', kn: 'ಡಿವೈಡರ್‌ನ ತೆರಪು ಸುಮಾರು 300 ಮೀಟರ್ ಮುಂದೆ, ನಿಮ್ಮ ಬಲಭಾಗದಲ್ಲಿದೆ.', hi: 'डिवाइडर का कट लगभग 300 मीटर आगे, आपकी दाईं ओर है।', te: 'డివైడర్ ఖాళీ సుమారు 300 మీటర్ల ముందు, మీ కుడివైపు ఉంది.', mr: 'मोकळी जागा सुमारे 300 मीटर पुढे, तुमच्या उजवीकडे आहे.' },
      { at: 115, text: 'Indicate right ({right}) and move into the right-hand lane.', kn: 'ಬಲ ಇಂಡಿಕೇಟರ್ ಹಾಕಿ, ಬಲ ಲೇನ್‌ಗೆ ಬನ್ನಿ.', hi: 'दायाँ इंडिकेटर दीजिए और दाईं लेन में आइए।', te: 'కుడి ఇండికేటర్ వేసి కుడి లేన్‌లోకి రండి.', mr: 'उजवा इंडिकेटर द्या आणि उजव्या लेनमध्ये या.' },
      { at: 225, text: 'Slow right down. Wait for a gap in the oncoming traffic, then turn.', kn: 'ತುಂಬಾ ನಿಧಾನ ಮಾಡಿ. ಎದುರಿನಿಂದ ಬರುವ ಟ್ರಾಫಿಕ್‌ನಲ್ಲಿ ಅವಕಾಶ ಸಿಕ್ಕಾಗ ತಿರುಗಿ.', hi: 'बहुत धीमे हो जाइए। सामने से आते ट्रैफ़िक में जगह का इंतज़ार कीजिए, फिर मुड़िए।', te: 'బాగా నెమ్మదించండి. ఎదురుగా వచ్చే ట్రాఫిక్‌లో ఖాళీ కోసం ఆగి, తర్వాత తిరగండి.', mr: 'वेग खूप कमी करा. समोरून येणाऱ्या वाहतुकीत जागा मिळेपर्यंत थांबा, मग वळा.' },
      { at: 330, text: 'Now keep left on the way back.', kn: 'ಈಗ ಹಿಂತಿರುಗುವಾಗ ಎಡಭಾಗದಲ್ಲೇ ಇರಿ.', hi: 'अब वापसी में बाईं ओर रहिए।', te: 'ఇప్పుడు తిరిగి వెళ్లేటప్పుడు ఎడమవైపు ఉండండి.', mr: 'आता परत जाताना डावीकडून चला.' },
    ],
    guide: 'u-turns-in-hyderabad',
  },
  {
    id: 'rush-hour',
    chapter: 'junctions',
    title: 'Rush hour on Station Road',
    route: TOWN, from: 4600, to: 5400, place: 'Station Road', time: 'morning', traffic: 'dense',
    skill: 'A speed breaker and a signal in heavy traffic',
    about: 'Station Road at office time: a speed breaker, then the signal at Ring Road, with traffic nose to tail. Patience is the skill here.',
    tips: [
      'Keep a gap to the car in front, even when it crawls.',
      'Slow for the speed breaker before you reach it.',
      'Stop at the line on red, even if others creep forward.',
    ],
    keys: ['redLight', 'speedBreaker', 'collision'],
    // a speed breaker added for the lesson (metres along the whole tour)
    bumps: [4720],
    cues: [{ at: 10, text: 'Office traffic. A speed breaker, then a signal. Keep your gap.', kn: 'ಕಚೇರಿ ಸಮಯದ ಟ್ರಾಫಿಕ್. ಮೊದಲು ಸ್ಪೀಡ್ ಬ್ರೇಕರ್, ನಂತರ ಸಿಗ್ನಲ್. ಅಂತರ ಕಾಯ್ದುಕೊಳ್ಳಿ.', hi: 'दफ़्तर का ट्रैफ़िक। एक स्पीड ब्रेकर, फिर सिग्नल। आगे की गाड़ी से दूरी रखिए।', te: 'ఆఫీసు ట్రాఫిక్. ఒక స్పీడ్ బ్రేకర్, తర్వాత సిగ్నల్. ముందు వాహనం నుంచి దూరం ఉంచండి.', mr: 'ऑफिसची वाहतूक. आधी स्पीड ब्रेकर, मग सिग्नल. अंतर ठेवा.' }],
    guide: 'driving-in-traffic-jams-tips',
  },
  {
    id: 'inorbit-junctions',
    chapter: 'junctions',
    title: 'Junction after junction',
    route: TOWN, from: 3700, to: 5300, place: 'College Road', time: 'noon', traffic: 'medium',
    skill: 'Signals close together, a left turn and a right',
    about: 'Along College Road to the signal at Station Road and left, then on to the next signal and right onto Ring Road. Each light needs its own decision.',
    tips: [
      'Treat every signal on its own: a green behind you means nothing for the next one.',
      'Indicate early, and move to the correct side of the road before the turn.',
      'Do not stop inside a junction: wait behind the line until there is space.',
    ],
    keys: ['redLight', 'indicator', 'collision'],
    cues: [{ at: 10, text: 'Two signal junctions close together, a left turn and a right turn. Take them one at a time.', kn: 'ಹತ್ತಿರ ಹತ್ತಿರ ಎರಡು ಸಿಗ್ನಲ್ ಜಂಕ್ಷನ್‌ಗಳು, ಒಂದು ಎಡ ಮತ್ತು ಒಂದು ಬಲ ತಿರುವು. ಒಂದೊಂದಾಗಿ ಎದುರಿಸಿ.', hi: 'पास-पास दो सिग्नल वाले चौराहे, एक बायाँ मोड़ और एक दायाँ मोड़। एक-एक करके लीजिए।', te: 'దగ్గర దగ్గరగా రెండు సిగ్నల్ కూడళ్లు, ఒక ఎడమ మలుపు, ఒక కుడి మలుపు. ఒక్కొక్కటిగా తీసుకోండి.', mr: 'जवळजवळ दोन सिग्नल चौक, एक डावे वळण आणि एक उजवे वळण. एका वेळी एकच घ्या.' }],
    guide: 'indicators-and-lane-discipline',
  },
  {
    id: 'jubilee-turns',
    chapter: 'junctions',
    title: 'Right, and right again',
    route: TOWN, from: 6500, to: 8700, place: 'Hill Road', time: 'noon', traffic: 'medium',
    skill: 'Following directions through a run of turns',
    about: 'Off the lake bridge to the signal at Hill Road and right, down the hill past three speed breakers, then right again at the signal onto Lake Road. Listen to the directions and get in lane early.',
    tips: [
      'Listen for the next turn, then indicate as soon as it is close.',
      'For a right turn, move towards the centre of the road first.',
      'The limit changes from 60 to 40, then 50: keep an eye on it.',
    ],
    keys: ['indicator', 'redLight', 'speeding'],
    cues: [{ at: 10, text: 'Two right turns, each at a signal. I will tell you each one.', kn: 'ಎರಡು ಬಲ ತಿರುವುಗಳು, ಪ್ರತಿಯೊಂದೂ ಸಿಗ್ನಲ್‌ನಲ್ಲಿ. ಪ್ರತಿಯೊಂದನ್ನೂ ನಾನು ಹೇಳುತ್ತೇನೆ.', hi: 'दो दाएँ मोड़, दोनों सिग्नल पर। हर एक मैं बताऊँगा।', te: 'రెండు కుడి మలుపులు, రెండూ సిగ్నల్ దగ్గర. ప్రతిదీ నేను చెబుతాను.', mr: 'दोन उजवी वळणे, प्रत्येक सिग्नलवर. प्रत्येक वेळी मी सांगेन.' }],
    guide: 'mirrors-and-blind-spots',
  },
  {
    id: 'following-gap',
    chapter: 'fast',
    title: 'Keeping your distance',
    route: TOWN, from: 7020, to: 9150, place: 'Hill Road and Lake Road', time: 'noon', traffic: 'dense',
    skill: 'A safe gap to the vehicle in front',
    about: 'Down Hill Road and back along Lake Road in dense traffic. Most crashes in a city are someone running into the back of someone else. The fix is space.',
    tips: [
      'Keep at least two seconds behind the vehicle ahead: count as it passes a lamp post.',
      'If someone cuts in, drop back again.',
      'Look past the car in front to see brake lights further ahead.',
    ],
    keys: ['collision', 'keepLeft', 'speeding'],
    cues: [
      { at: 10, text: 'Dense traffic. Keep two seconds behind the car in front.', kn: 'ಹೆಚ್ಚು ಟ್ರಾಫಿಕ್. ಮುಂದಿನ ಕಾರಿನಿಂದ ಎರಡು ಸೆಕೆಂಡುಗಳ ಅಂತರ ಇರಿಸಿ.', hi: 'घना ट्रैफ़िक। आगे की कार से दो सेकंड पीछे रहिए।', te: 'దట్టమైన ట్రాఫిక్. ముందు కారుకు రెండు సెకన్లు వెనుక ఉండండి.', mr: 'दाट वाहतूक. पुढच्या गाडीच्या दोन सेकंद मागे राहा.' },
      { at: 1250, text: 'Check your gap: is it still two seconds?', kn: 'ನಿಮ್ಮ ಅಂತರ ನೋಡಿಕೊಳ್ಳಿ: ಇನ್ನೂ ಎರಡು ಸೆಕೆಂಡುಗಳಿದೆಯೇ?', hi: 'अपनी दूरी देखिए: क्या अब भी दो सेकंड है?', te: 'మీ దూరం చూసుకోండి: ఇంకా రెండు సెకన్లు ఉందా?', mr: 'अंतर तपासा: अजून दोन सेकंद आहे का?' },
    ],
    guide: 'stopping-distance-and-following-gap',
  },
  {
    id: 'flyover',
    chapter: 'fast',
    title: 'Over a flyover',
    route: TOWN, from: 5250, to: 6500, place: 'Ring Road', time: 'noon', traffic: 'medium',
    skill: 'Keeping your lane up top, and merging at the bottom',
    about: 'The Ring Road flyover carries you over the Cross Road junction. At the far end it comes down, and traffic from Cross Road joins from your left.',
    tips: [
      'Pick your lane at the foot of the ramp and stay in it over the top.',
      'Keep to the limit, and ease off before the ramp down.',
      'At the bottom, check your left mirror for traffic joining.',
    ],
    keys: ['speeding', 'collision', 'offRoad'],
    cues: [
      { at: 10, text: 'The flyover is ahead. Pick the left lane and stay in it.', kn: 'ಮುಂದೆ ಮೇಲ್ಸೇತುವೆ ಇದೆ. ಎಡ ಲೇನ್ ಆಯ್ದು ಅದರಲ್ಲೇ ಇರಿ.', hi: 'आगे फ़्लाईओवर है। बाईं लेन चुनिए और उसी में रहिए।', te: 'ముందు ఫ్లైఓవర్ ఉంది. ఎడమ లేన్ ఎంచుకుని అందులోనే ఉండండి.', mr: 'पुढे उड्डाणपूल आहे. डावी लेन निवडा आणि त्यातच राहा.' },
      { at: 290, text: 'Up onto the flyover. Hold your lane on the ramp.', kn: 'ಮೇಲ್ಸೇತುವೆ ಏರುತ್ತಿದ್ದೇವೆ. ಏರಿನಲ್ಲಿ ನಿಮ್ಮ ಲೇನ್‌ನಲ್ಲೇ ಇರಿ.', hi: 'फ़्लाईओवर पर चढ़िए। रैंप पर अपनी लेन में रहिए।', te: 'ఫ్లైఓవర్ పైకి ఎక్కండి. ర్యాంప్ మీద మీ లేన్‌లోనే ఉండండి.', mr: 'उड्डाणपुलावर चढा. रॅम्पवर तुमची लेन सोडू नका.' },
      { at: 600, text: 'Over the top. No need to change lanes up here.', kn: 'ಮೇಲೆ ಬಂದಿದ್ದೇವೆ. ಇಲ್ಲಿ ಲೇನ್ ಬದಲಿಸುವ ಅಗತ್ಯವಿಲ್ಲ.', hi: 'ऊपर पहुँच गए। यहाँ लेन बदलने की ज़रूरत नहीं।', te: 'పైకి చేరుకున్నారు. ఇక్కడ లేన్ మార్చాల్సిన అవసరం లేదు.', mr: 'आता वरच्या भागावर. इथे लेन बदलण्याची गरज नाही.' },
      { at: 960, text: 'The ramp down. Ease off now.', kn: 'ಇಳಿಜಾರು ಬರುತ್ತಿದೆ. ಈಗ ವೇಗ ಕಡಿಮೆ ಮಾಡಿ.', hi: 'उतरने वाला रैंप। अब रफ़्तार कम कीजिए।', te: 'కిందికి దిగే ర్యాంప్. ఇప్పుడు వేగం తగ్గించండి.', mr: 'उताराचा रॅम्प. आता वेग कमी करा.' },
      { at: 1110, text: 'Traffic joins from your left at the bottom. Check your mirror.', kn: 'ಕೆಳಗೆ ಎಡಭಾಗದಿಂದ ವಾಹನಗಳು ಸೇರುತ್ತವೆ. ಕನ್ನಡಿ ನೋಡಿ.', hi: 'नीचे बाईं ओर से ट्रैफ़िक जुड़ता है। अपना शीशा देखिए।', te: 'కింద ఎడమవైపు నుంచి ట్రాఫిక్ కలుస్తుంది. మీ అద్దం చూడండి.', mr: 'खाली डावीकडून वाहतूक येऊन मिळते. आरसा पाहा.' },
    ],
    guide: 'driving-on-flyovers-hyderabad',
  },
  {
    id: 'cable-bridge',
    chapter: 'fast',
    title: 'Over the lake bridge',
    route: TOWN, from: 6300, to: 7300, place: 'East Lake', time: 'evening', traffic: 'medium',
    skill: 'A long bridge at speed, then a signal',
    about: 'Down off the flyover and across the long bridge over East Lake, to the signal at Hill Road. On the bridge the road is wide and fast, and the view pulls your eyes away.',
    tips: [
      'On the bridge, hold your lane and keep to 60.',
      'Enjoy the view only in glances: keep your eyes on the road.',
      'Plan the signal at the far end before you reach it.',
    ],
    keys: ['redLight', 'speeding', 'keepLeft'],
    cues: [
      { at: 10, text: 'The bridge over the lake is ahead, then a signal.', kn: 'ಮುಂದೆ ಕೆರೆಯ ಮೇಲಿನ ಸೇತುವೆ, ನಂತರ ಸಿಗ್ನಲ್.', hi: 'आगे झील पर पुल है, फिर एक सिग्नल।', te: 'ముందు చెరువుపై వంతెన ఉంది, తర్వాత ఒక సిగ్నల్.', mr: 'पुढे तलावावरचा पूल आहे, मग एक सिग्नल.' },
      { at: 220, text: 'Onto the bridge. Hold your lane, and keep to 60.', kn: 'ಸೇತುವೆಯ ಮೇಲೆ. ನಿಮ್ಮ ಲೇನ್‌ನಲ್ಲಿರಿ, 60 ಮೀರಬೇಡಿ.', hi: 'पुल पर आ गए। अपनी लेन में रहिए, और 60 तक रखिए।', te: 'వంతెన మీదకు వచ్చారు. మీ లేన్‌లోనే ఉండి, 60 లోపు ఉంచండి.', mr: 'पुलावर. तुमची लेन सोडू नका, आणि 60 च्या आत राहा.' },
    ],
    guide: 'hyderabad-flyovers-and-underpasses',
  },
  {
    id: 'lane-discipline',
    chapter: 'fast',
    title: 'Lane discipline',
    route: TOWN, from: 5010, to: 6900, place: 'Ring Road', time: 'noon', traffic: 'high',
    skill: 'Staying in one lane on a fast, busy road',
    about: 'Two kilometres of the fast Ring Road with busy traffic, over the flyover and the lake bridge. Weaving between lanes gains seconds and causes crashes.',
    tips: [
      'Choose the left lane and stay in it.',
      'Change lanes only to pass, with an indicator and a look in the mirror.',
      'Keep to the limit even when others go faster.',
    ],
    keys: ['keepLeft', 'speeding', 'collision'],
    cues: [
      { at: 10, text: 'A long, busy road. Pick the left lane and stay in it.', kn: 'ಉದ್ದವಾದ, ಜನನಿಬಿಡ ರಸ್ತೆ. ಎಡ ಲೇನ್ ಆಯ್ದು ಅದರಲ್ಲೇ ಇರಿ.', hi: 'लंबी, व्यस्त सड़क। बाईं लेन चुनिए और उसी में रहिए।', te: 'పొడవైన, రద్దీ రోడ్డు. ఎడమ లేన్ ఎంచుకుని అందులోనే ఉండండి.', mr: 'लांब, गर्दीचा रस्ता. डावी लेन निवडा आणि त्यातच राहा.' },
      { at: 950, text: 'Halfway. No weaving: hold your lane.', kn: 'ಅರ್ಧ ದಾರಿ ಬಂತು. ಅತ್ತಿತ್ತ ನುಗ್ಗಬೇಡಿ: ನಿಮ್ಮ ಲೇನ್‌ನಲ್ಲೇ ಇರಿ.', hi: 'आधा रास्ता। इधर-उधर मत कीजिए: अपनी लेन में रहिए।', te: 'సగం దూరం. అటూ ఇటూ మారకండి: మీ లేన్‌లోనే ఉండండి.', mr: 'अर्धा रस्ता झाला. इकडेतिकडे जाऊ नका: तुमची लेन सोडू नका.' },
    ],
    guide: 'indicators-and-lane-discipline',
  },
  {
    id: 'dusk-lights',
    chapter: 'night',
    title: 'Lights at dusk',
    route: TOWN, from: 0, to: 1500, place: 'Lake Road', time: 'evening', traffic: 'low',
    skill: 'Switching your headlights on as the light fades',
    about: 'Lake Road as the sun goes down. Dusk is when drivers forget their lights: you can still see, but others cannot see you.',
    tips: [
      'Headlights on as soon as street lights come on: press L, or tap the lamp button.',
      'The low sun can dazzle: slow down if you cannot see well.',
      'Watch for cycles and people walking in the half-light.',
    ],
    keys: ['headlights', 'speeding', 'keepLeft'],
    cues: [
      { at: 3, text: 'The street lights are on. Switch your headlights on too.', kn: 'ಬೀದಿ ದೀಪಗಳು ಹತ್ತಿವೆ. ನಿಮ್ಮ ಹೆಡ್‌ಲೈಟ್‌ಗಳನ್ನೂ ಹಾಕಿ.', hi: 'सड़क की बत्तियाँ जल गई हैं। अपनी हेडलाइट भी जलाइए।', te: 'వీధి దీపాలు వెలిగాయి. మీ హెడ్‌లైట్లు కూడా వేయండి.', mr: 'रस्त्यावरचे दिवे लागले आहेत. तुमचे हेडलाइटही चालू करा.', unlessLights: true },
      { at: 700, text: 'Dusk hides people in dark clothes. Look along the footpath.', kn: 'ಮುಸ್ಸಂಜೆಯಲ್ಲಿ ಕಪ್ಪು ಬಟ್ಟೆಯವರು ಸರಿಯಾಗಿ ಕಾಣುವುದಿಲ್ಲ. ಫುಟ್‌ಪಾತ್ ಕಡೆ ಗಮನಿಸಿ.', hi: 'शाम के धुंधलके में गहरे कपड़ों वाले लोग नहीं दिखते। फ़ुटपाथ पर नज़र रखिए।', te: 'సంధ్య వేళ ముదురు బట్టల్లో ఉన్నవారు కనిపించరు. ఫుట్‌పాత్ వెంట చూడండి.', mr: 'संध्याकाळी गडद कपड्यातले लोक दिसत नाहीत. फुटपाथकडे लक्ष ठेवा.' },
    ],
    guide: 'headlights-high-beam-hazard-lights',
  },
  {
    id: 'night',
    chapter: 'night',
    title: 'Driving at night',
    route: TOWN, from: 0, to: 1850, place: 'Lake Road', time: 'night', traffic: 'low',
    skill: 'Headlights, speed and seeing people in the dark',
    about: 'Lake Road after dark. You start with your lights off: switching them on is part of the lesson.',
    tips: [
      'Headlights on before you move: press L, or tap the lamp button.',
      'You see less at night, so drive slower than in the day.',
      'Watch the roadside for people walking and for cycles without lights.',
    ],
    keys: ['headlights', 'speeding', 'collision'],
    cues: [
      { at: 3, text: 'It is dark. Switch your headlights on.', kn: 'ಕತ್ತಲಾಗಿದೆ. ಹೆಡ್‌ಲೈಟ್‌ಗಳನ್ನು ಹಾಕಿ.', hi: 'अँधेरा है। अपनी हेडलाइट जलाइए।', te: 'చీకటిగా ఉంది. మీ హెడ్‌లైట్లు వేయండి.', mr: 'अंधार झाला आहे. हेडलाइट चालू करा.', unlessLights: true },
      { at: 400, text: 'Keep your speed down. Your lights only reach so far.', kn: 'ವೇಗ ಕಡಿಮೆ ಇರಿಸಿ. ನಿಮ್ಮ ದೀಪಗಳು ಸ್ವಲ್ಪ ದೂರ ಮಾತ್ರ ತಲುಪುತ್ತವೆ.', hi: 'रफ़्तार कम रखिए। आपकी बत्तियाँ एक हद तक ही रोशनी देती हैं।', te: 'వేగం తక్కువగా ఉంచండి. మీ లైట్లు కొంత దూరం వరకే చూపిస్తాయి.', mr: 'वेग कमी ठेवा. तुमचे दिवे फार दूरपर्यंत पोहोचत नाहीत.' },
      { at: 1100, text: 'Watch the footpath on your left for people walking.', kn: 'ಎಡಭಾಗದ ಫುಟ್‌ಪಾತ್‌ನಲ್ಲಿ ನಡೆಯುವವರನ್ನು ಗಮನಿಸಿ.', hi: 'बाईं ओर फ़ुटपाथ पर चलते लोगों पर नज़र रखिए।', te: 'మీ ఎడమవైపు ఫుట్‌పాత్‌పై నడిచేవారిని గమనించండి.', mr: 'डाव्या फुटपाथवर चालणाऱ्या लोकांकडे लक्ष ठेवा.' },
    ],
    guide: 'night-driving-hyderabad-tips',
  },
  {
    id: 'old-city-night',
    chapter: 'night',
    title: 'Market streets by night',
    route: TOWN, from: 2300, to: 3800, place: 'Market Street', time: 'night', traffic: 'medium',
    skill: 'Narrow streets, humps and turns in the dark',
    about: 'The market streets after dark. The speed breakers are harder to see, the turns come quickly, and the streets are still full of people.',
    tips: [
      'Lights on before you move.',
      'Faded speed breakers are almost invisible at night: slow down early.',
      'Indicate every turn, and watch for people stepping out.',
    ],
    keys: ['headlights', 'speedBreaker', 'indicator', 'collision'],
    cues: [{ at: 2, text: 'It is dark in the market. Headlights on.', kn: 'ಮಾರುಕಟ್ಟೆಯಲ್ಲಿ ಕತ್ತಲಾಗಿದೆ. ಹೆಡ್‌ಲೈಟ್ ಹಾಕಿ.', hi: 'बाज़ार में अँधेरा है। हेडलाइट जलाइए।', te: 'మార్కెట్‌లో చీకటిగా ఉంది. హెడ్‌లైట్లు వేయండి.', mr: 'बाजारात अंधार आहे. हेडलाइट चालू करा.', unlessLights: true }],
    guide: 'driving-in-narrow-lanes-blind-corners',
  },
  {
    id: 'evening-rush',
    chapter: 'night',
    title: 'Evening rush on Lake Road',
    route: TOWN, from: 8240, to: 10080, place: 'Lake Road', time: 'evening', traffic: 'dense',
    skill: 'Signals and brake lights in the evening rush',
    about: 'Lake Road at going-home time: median gaps and a signal, with dense traffic and the light fading.',
    tips: [
      'Headlights on: it is getting dark.',
      'Watch the brake lights two or three cars ahead.',
      'Stop at the line for every red, however close the car behind is.',
    ],
    keys: ['headlights', 'redLight', 'collision'],
    cues: [
      { at: 3, text: 'Evening traffic. Headlights on.', kn: 'ಸಂಜೆಯ ಟ್ರಾಫಿಕ್. ಹೆಡ್‌ಲೈಟ್ ಹಾಕಿ.', hi: 'शाम का ट्रैफ़िक। हेडलाइट जलाइए।', te: 'సాయంత్రం ట్రాఫిక్. హెడ్‌లైట్లు వేయండి.', mr: 'संध्याकाळची वाहतूक. हेडलाइट चालू करा.', unlessLights: true },
      { at: 30, text: 'Watch the brake lights two or three cars ahead.', kn: 'ಮುಂದಿನ ಎರಡು ಮೂರು ಕಾರುಗಳ ಬ್ರೇಕ್ ದೀಪಗಳನ್ನು ಗಮನಿಸಿ.', hi: 'दो-तीन गाड़ियाँ आगे की ब्रेक लाइटों पर नज़र रखिए।', te: 'రెండు మూడు కార్ల ముందున్న బ్రేక్ లైట్లను గమనించండి.', mr: 'पुढच्या दोन-तीन गाड्यांचे ब्रेक लाइट पाहा.' },
    ],
    guide: 'night-driving-hyderabad-tips',
  },
  {
    id: 'grand-tour',
    chapter: 'final',
    title: 'The final drive',
    route: TOWN, from: 2300, to: 7300, place: 'Across the town', time: 'noon', traffic: 'medium',
    skill: 'Everything together, start to finish',
    about: 'Across the whole town: the market streets, signals, falling speed limits, speed breakers, the Ring Road flyover and the lake bridge. Use everything the lessons taught.',
    tips: [
      'Stop for the signals, and slow down as the limit drops.',
      'Indicate every turn, and take every speed breaker slowly.',
      'Stay calm in the traffic: smooth beats quick.',
    ],
    keys: ['redLight', 'speeding', 'indicator', 'speedBreaker', 'collision', 'wrongWay'],
    bumps: [3450, 4150, 4330],
    cues: [{ at: 10, text: 'Your final lesson. Everything you have learned, on one drive.', kn: 'ನಿಮ್ಮ ಕೊನೆಯ ಪಾಠ. ನೀವು ಕಲಿತ ಎಲ್ಲವೂ ಒಂದೇ ಚಾಲನೆಯಲ್ಲಿ.', hi: 'आपका आख़िरी पाठ। जो कुछ सीखा है, सब एक ड्राइव में।', te: 'మీ చివరి పాఠం. నేర్చుకున్నదంతా ఒకే డ్రైవ్‌లో.', mr: 'तुमचा शेवटचा पाठ. तुम्ही शिकलेले सगळे, एकाच ड्राइव्हमध्ये.' }],
    guide: 'defensive-driving-tips-india',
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
    if (h.kind === 'bump') return { at: h.at - 70, text: 'Speed breaker ahead. Slow to about 15 km/h.', kn: 'ಮುಂದೆ ಸ್ಪೀಡ್ ಬ್ರೇಕರ್ ಇದೆ. ಗಂಟೆಗೆ ಸುಮಾರು 15 ಕಿಲೋಮೀಟರ್‌ಗೆ ವೇಗ ಇಳಿಸಿ.', hi: 'आगे स्पीड ब्रेकर है। रफ़्तार लगभग 15 किलोमीटर प्रति घंटा कर लीजिए।', te: 'ముందు స్పీడ్ బ్రేకర్ ఉంది. వేగాన్ని గంటకు సుమారు 15 కిలోమీటర్లకు తగ్గించండి.', mr: 'पुढे स्पीड ब्रेकर. वेग ताशी सुमारे 15 किलोमीटर करा.' };
    if (h.kind === 'signal') return { at: h.at - 110, text: 'Traffic signal ahead. Be ready to stop at the line.', kn: 'ಮುಂದೆ ಟ್ರಾಫಿಕ್ ಸಿಗ್ನಲ್ ಇದೆ. ಗೆರೆಯ ಬಳಿ ನಿಲ್ಲಲು ಸಿದ್ಧರಾಗಿ.', hi: 'आगे ट्रैफ़िक सिग्नल है। लाइन पर रुकने के लिए तैयार रहिए।', te: 'ముందు ట్రాఫిక్ సిగ్నల్ ఉంది. గీత దగ్గర ఆగడానికి సిద్ధంగా ఉండండి.', mr: 'पुढे ट्रॅफिक सिग्नल. रेषेवर थांबायला तयार राहा.' };
    if (h.kind === 'uturn') return { at: h.at - 80, text: 'A gap in the median ahead. Vehicles may turn across: ease off.', kn: 'ಮುಂದೆ ಡಿವೈಡರ್‌ನಲ್ಲಿ ತೆರಪು ಇದೆ. ವಾಹನಗಳು ಅಡ್ಡ ಬರಬಹುದು: ವೇಗ ಕಡಿಮೆ ಮಾಡಿ.', hi: 'आगे डिवाइडर में कट है। गाड़ियाँ बीच से मुड़ सकती हैं: रफ़्तार कम कीजिए।', te: 'ముందు డివైడర్‌లో ఖాళీ ఉంది. వాహనాలు అడ్డంగా తిరగవచ్చు: వేగం తగ్గించండి.', mr: 'पुढे दुभाजकात मोकळी जागा. वाहने आडवी वळू शकतात: वेग कमी करा.' };
    if (h.turn === 'uturn') return null; // the U-turn lesson's own cues cover it
    return { at: h.at - 75, text: `${h.side === 'left' ? 'Left' : 'Right'} turn coming. Indicate now: ${key(h.side)}.`, kn: `${h.side === 'left' ? 'ಎಡ' : 'ಬಲ'} ತಿರುವು ಬರುತ್ತಿದೆ. ಈಗ ಇಂಡಿಕೇಟರ್ ಹಾಕಿ.`, hi: `${h.side === 'left' ? 'बायाँ' : 'दायाँ'} मोड़ आ रहा है। अभी इंडिकेटर दीजिए।`, te: `${h.side === 'left' ? 'ఎడమ' : 'కుడి'} మలుపు వస్తోంది. ఇప్పుడే ఇండికేటర్ వేయండి.`, mr: `${h.side === 'left' ? 'डावे' : 'उजवे'} वळण येत आहे. आता इंडिकेटर द्या.` };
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
