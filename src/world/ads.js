import * as THREE from 'three';
import { SCRIPT_FONT, city } from '../cities.js';

// Hoarding artwork. Every brand here is invented for the game; the public-service
// messages are generic. The city's own language sits above the English, as on many boards
// (`te` is that line, whatever the language).
export const TELUGU_FONT = SCRIPT_FONT;
const ADS_BY_CITY = {};
ADS_BY_CITY.hyderabad = [
  { bg: ['#7a0f2b', '#b3123c'], te: 'శ్రీ వెంకటేశ్వర సిల్క్స్', en: 'Wedding Silk Collection', sub: 'Abids · Kukatpally · Dilsukhnagar', fg: '#ffd56a' },
  { bg: ['#0f4c75', '#3282b8'], te: 'డెక్కన్ హోమ్స్', en: '2 & 3 BHK Apartments', sub: 'Ready to move · Near ORR', fg: '#ffffff' },
  { bg: ['#3d2c00', '#a87b00'], te: 'చార్మినార్ జ్యువెలర్స్', en: 'Gold · Diamonds · Pearls', sub: 'Since 1965', fg: '#fff3c4' },
  { bg: ['#1b5e20', '#43a047'], te: 'స్వచ్ఛ హైదరాబాద్', en: 'Keep our city clean', sub: 'Use the dustbin', fg: '#ffffff' },
  { bg: ['#b71c1c', '#e53935'], te: 'బిర్యానీ మహల్', en: 'Hyderabadi Dum Biryani', sub: 'Family restaurant · Open till midnight', fg: '#fff8e1' },
  { bg: ['#212121', '#4a148c'], te: 'ప్రేమ కథలు', en: 'In cinemas this Friday', sub: 'A new Telugu film', fg: '#ffd54f' },
  { bg: ['#e65100', '#fb8c00'], te: 'హెల్మెట్ ధరించండి', en: 'Wear a helmet. Arrive safe.', sub: 'Road safety message', fg: '#ffffff' },
  { bg: ['#004d40', '#00897b'], te: 'మెట్రో పాస్', en: 'One card for metro and bus', sub: 'Recharge at any station', fg: '#ffffff' },
];
ADS_BY_CITY.bengaluru = [
  { bg: ['#7a0f2b', '#b3123c'], te: 'ಶ್ರೀ ಲಕ್ಷ್ಮಿ ಸಿಲ್ಕ್ಸ್', en: 'Wedding Silk Collection', sub: 'Chickpet · Jayanagar · Malleshwaram', fg: '#ffd56a' },
  { bg: ['#0f4c75', '#3282b8'], te: 'ನಮ್ಮ ಮನೆ ಹೋಮ್ಸ್', en: '2 & 3 BHK Apartments', sub: 'Ready to move · Near Outer Ring Road', fg: '#ffffff' },
  { bg: ['#3d2c00', '#a87b00'], te: 'ಕಾವೇರಿ ಜ್ಯುವೆಲ್ಲರ್ಸ್', en: 'Gold · Diamonds · Silver', sub: 'Since 1962', fg: '#fff3c4' },
  { bg: ['#1b5e20', '#43a047'], te: 'ಸ್ವಚ್ಛ ಬೆಂಗಳೂರು', en: 'Keep our city clean', sub: 'Use the dustbin', fg: '#ffffff' },
  { bg: ['#4e342e', '#8d6e63'], te: 'ಫಿಲ್ಟರ್ ಕಾಫಿ', en: 'Fresh filter coffee and dosa', sub: 'Darshini · Open from 6 am', fg: '#fff8e1' },
  { bg: ['#212121', '#4a148c'], te: 'ಪ್ರೇಮ ಕಥೆ', en: 'In cinemas this Friday', sub: 'A new Kannada film', fg: '#ffd54f' },
  { bg: ['#e65100', '#fb8c00'], te: 'ಹೆಲ್ಮೆಟ್ ಧರಿಸಿ', en: 'Wear a helmet. Arrive safe.', sub: 'Road safety message', fg: '#ffffff' },
  { bg: ['#4a148c', '#7b1fa2'], te: 'ಮೆಟ್ರೋ ಕಾರ್ಡ್', en: 'One card for metro and bus', sub: 'Recharge at any station', fg: '#ffffff' },
];
ADS_BY_CITY.mumbai = [
  { bg: ['#7a0f2b', '#b3123c'], te: 'महालक्ष्मी सिल्क्स', en: 'Wedding Silk Collection', sub: 'Dadar · Thane · Borivali', fg: '#ffd56a' },
  { bg: ['#0f4c75', '#3282b8'], te: 'सागर होम्स', en: '1 & 2 BHK Apartments', sub: 'Ready to move · Near the station', fg: '#ffffff' },
  { bg: ['#3d2c00', '#a87b00'], te: 'मुंबादेवी ज्वेलर्स', en: 'Gold · Diamonds · Silver', sub: 'Since 1958', fg: '#fff3c4' },
  { bg: ['#1b5e20', '#43a047'], te: 'स्वच्छ मुंबई', en: 'Keep our city clean', sub: 'Use the dustbin', fg: '#ffffff' },
  { bg: ['#bf360c', '#f4511e'], te: 'गरमागरम वडापाव', en: 'Vada pav and cutting chai', sub: 'Open from 6 am', fg: '#fff8e1' },
  { bg: ['#212121', '#4a148c'], te: 'प्रेमकथा', en: 'In cinemas this Friday', sub: 'A new Marathi film', fg: '#ffd54f' },
  { bg: ['#e65100', '#fb8c00'], te: 'हेल्मेट वापरा', en: 'Wear a helmet. Arrive safe.', sub: 'Road safety message', fg: '#ffffff' },
  { bg: ['#004d40', '#00897b'], te: 'मेट्रो कार्ड', en: 'One card for metro and bus', sub: 'Recharge at any station', fg: '#ffffff' },
];
const adsHere = () => ADS_BY_CITY[city().id] || ADS_BY_CITY.hyderabad;

const cache = new Map();
export function adTexture(i) {
  const ADS = adsHere();
  i = ((i % ADS.length) + ADS.length) % ADS.length;
  const key = `${city().id}:${i}`;
  if (cache.has(key)) return cache.get(key);
  const a = ADS[i];
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 512, 256);
  grd.addColorStop(0, a.bg[0]);
  grd.addColorStop(1, a.bg[1]);
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.beginPath();
  g.arc(470, 40, 120, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = a.fg;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `bold 52px ${TELUGU_FONT}`;
  fit(g, a.te, 470, 52, TELUGU_FONT);
  g.fillText(a.te, 26, 92);
  g.fillStyle = '#ffffff';
  g.font = 'bold 40px Arial, sans-serif';
  fit(g, a.en, 470, 40, 'Arial, sans-serif');
  g.fillText(a.en, 26, 158);
  g.globalAlpha = 0.85;
  g.font = '24px Arial, sans-serif';
  g.fillText(a.sub, 26, 212);
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

function fit(g, text, max, size, family) {
  while (g.measureText(text).width > max && size > 18) g.font = `bold ${(size -= 2)}px ${family}`;
}

export const AD_COUNT = ADS_BY_CITY.hyderabad.length; // the same number in every city

// One shared material per advert, so identical hoardings can be drawn together.
const adMats = new Map();
export function adMat(i) {
  const n = AD_COUNT;
  const k = `${city().id}:${((i % n) + n) % n}`;
  if (!adMats.has(k)) adMats.set(k, new THREE.MeshLambertMaterial({ map: adTexture(i), emissive: '#151515' }));
  return adMats.get(k);
}
