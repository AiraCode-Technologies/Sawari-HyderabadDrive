import * as THREE from 'three';
import { mergeColored, m4 } from '../util.js';
import { SCRIPT_FONT } from '../cities.js';

// Each city's famous places, each modelled on the real building's architecture and
// signed with its real name (English and the city's language: Telugu, Kannada). Built in a local frame: x across the
// front, y up, z back from the road; the front (z = -d/2) faces the route.
// l: { style, n, te, x, y, w, d, a, h, pal }.

const TAU = Math.PI * 2;

function parts() {
  const list = [];
  const P = {
    list,
    box: (w, h, d, x, y, z, color, ry = 0) => list.push({ geo: new THREE.BoxGeometry(w, h, d), color, matrix: m4(x, y, z, 0, ry, 0) }),
    cyl: (rt, rb, h, x, y, z, color, seg = 16) => list.push({ geo: new THREE.CylinderGeometry(rt, rb, h, seg), color, matrix: m4(x, y, z) }),
    dome: (r, x, y, z, color, sy = 1, seg = 16) => list.push({ geo: new THREE.SphereGeometry(r, seg, Math.max(4, seg / 2), 0, TAU, 0, Math.PI / 2), color, matrix: m4(x, y, z, 0, 0, 0, 1, sy, 1) }),
    lathe: (profile, x, y, z, color, seg = 24) => list.push({ geo: new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg), color, matrix: m4(x, y, z) }),
    geo: (geo, color, matrix) => list.push({ geo, color, matrix }),
  };
  return P;
}

// a plain sign board: the English name, the local-language name beneath
function board(en, te, w, h, bg = '#1d2b3a', fg = '#ffffff') {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = Math.max(128, Math.round((1024 * h) / w));
  const g = cv.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const two = te && cv.height >= 150;
  let size = Math.round(cv.height * (two ? 0.42 : 0.6));
  g.font = `bold ${size}px sans-serif`;
  while (g.measureText(en).width > cv.width * 0.92 && size > 12) g.font = `bold ${(size -= 2)}px sans-serif`;
  g.fillText(en, cv.width / 2, two ? cv.height * 0.36 : cv.height / 2);
  if (two) {
    let ts = Math.round(cv.height * 0.3);
    g.font = `${ts}px ${SCRIPT_FONT}`;
    while (g.measureText(te).width > cv.width * 0.92 && ts > 10) g.font = `${(ts -= 2)}px ${SCRIPT_FONT}`;
    g.fillText(te, cv.width / 2, cv.height * 0.76);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  m.rotation.y = Math.PI; // plane faces -z: the road
  return m;
}

// ---------- the styles ----------
const S = {};

// Shopping mall: a wide podium with glass bands, a tall glass atrium over the entrance,
// a canopy and the mall's name across the atrium (Inorbit, GVK One, City Center).
S.mall = (l, P, signs) => {
  const [wall, glass, accent] = l.pal || ['#e9e4da', '#2b6cb0', '#f2a33a'];
  const { w, d, h } = l, hp = h * 0.8;
  P.box(w, hp, d, 0, hp / 2, 0, wall);
  for (let k = 0; k < 4; k++) P.box(w * 0.97, 1.8, 0.4, 0, 3.2 + (k * (hp - 4)) / 4, -d / 2 - 0.15, glass);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) P.box(0.4, 1.8, d * 0.9, s * (w / 2 + 0.15), 3.2 + (k * (hp - 4)) / 4, 0, glass);
  const aw = Math.min(w * 0.34, 40);
  P.box(aw, h, 8, 0, h / 2, -d / 2 + 3, glass);
  P.box(aw + 1, 1.4, 8.6, 0, h + 0.7, -d / 2 + 3, accent);
  P.box(aw * 1.15, 0.6, 7, 0, 5.2, -d / 2 - 3.2, accent); // entrance canopy
  for (const s of [-1, 1]) P.cyl(0.35, 0.35, 5, s * aw * 0.5, 2.5, -d / 2 - 6, '#d9d9d9', 10);
  P.box(w * 0.98, 2.4, 0.5, 0, hp - 1.6, -d / 2 - 0.3, accent); // signage band
  const sg = board(l.n, l.te, aw * 0.9, aw * 0.9 * 0.28, accent === '#f2a33a' ? '#1f3b70' : '#ffffff', accent === '#f2a33a' ? '#ffffff' : '#1d2b3a');
  sg.position.set(0, h - 4, -d / 2 - 1.1);
  signs.push(sg);
};

// IT office tower: a glass block with white floor bands, slim fins and a crown, the
// company's name on top (Cyber Gateway, TCS Deccan Park).
S['it-office'] = (l, P, signs) => {
  const { w, d, h } = l;
  P.box(w, h, d, 0, h / 2, 0, '#3f6f8f');
  for (let y = 3.6; y < h; y += 3.6) P.box(w + 0.25, 0.45, d + 0.25, 0, y, 0, '#dfe6ea');
  for (let x = -w / 2 + 2; x <= w / 2 - 2; x += 4) P.box(0.25, h, 0.6, x, h / 2, -d / 2 - 0.2, '#c9d3da');
  P.box(w * 0.94, 2.4, d * 0.94, 0, h + 1.2, 0, '#c4ccd2');
  P.box(w * 1.02, 4, d * 1.02, 0, 2, 0, '#9fb3c2'); // lobby
  const sg = board(l.n, null, Math.min(w * 0.8, 36), Math.min(w * 0.8, 36) * 0.14, '#1d2b3a', '#ffffff');
  sg.position.set(0, h + 1.2, -d * 0.47 - 0.05);
  signs.push(sg);
};

// Cyber Towers: the ring of curved glass that started HITEC City, open at the front,
// banded floor by floor, with a round entrance block.
S['cyber-towers'] = (l, P, signs) => {
  const { h } = l;
  const R = Math.max(22, Math.min(l.w, l.d) * 0.5), T = Math.min(16, R * 0.45);
  const open = 0.9; // gap at the front (radians)
  const a0 = -Math.PI / 2 + open / 2, a1 = -Math.PI / 2 - open / 2 + TAU;
  const ring = (r0, r1, hh, y, color) => {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, r1, a0, a1, false);
    sh.absarc(0, 0, r0, a1, a0, true);
    const g = new THREE.ExtrudeGeometry(sh, { depth: hh, bevelEnabled: false, curveSegments: 40 });
    g.rotateX(-Math.PI / 2); // shape plane -> ground, extrude upwards; shape +y becomes -z (the front)
    P.geo(g, color, m4(0, y, 0));
  };
  ring(R - T, R, h, 0, '#4a7fa6');
  for (let y = 3.8; y < h; y += 3.8) ring(R - T - 0.15, R + 0.15, 0.45, y, '#e6ecf0');
  ring(R - T - 0.2, R + 0.2, 1.6, h, '#d3dbe1');
  P.cyl(9, 9, 12, 0, 6, -R + T / 2, '#7fa8c7', 24);
  P.dome(9, 0, 12, -R + T / 2, '#e6ecf0', 0.5, 24);
  const sg = board(l.n, l.te, 16, 4, '#13324f', '#ffffff');
  sg.position.set(0, 15, -R - 1);
  signs.push(sg);
};

// Prasads IMAX: a great drum of dark glass beside Hussain Sagar, a glass lobby in front.
S.drum = (l, P, signs) => {
  const { h } = l;
  const r = Math.max(16, Math.min(l.w, l.d) * 0.46);
  P.cyl(r, r, h, 0, h / 2, 0, '#2f3a44', 40);
  for (let y = 5; y < h - 2; y += 6) P.cyl(r + 0.2, r + 0.2, 1.4, 0, y, 0, '#5b86a8', 40);
  P.cyl(r + 0.4, r + 0.4, 1.2, 0, h + 0.6, 0, '#c9d2d8', 40);
  P.box(r * 1.2, 11, 9, 0, 5.5, -r + 2, '#6fa0c4');
  const sg = board('IMAX', 'Prasads · ప్రసాద్స్', 18, 6, '#0b4f9c', '#ffffff');
  sg.position.set(0, h - 6, -r - 0.6);
  signs.push(sg);
};

// Hotel tower: a podium and a slab with balcony bands and a glass spine (ITC Kohenur,
// Trident, Taj Deccan).
S['hotel-tower'] = (l, P, signs) => {
  const { w, d, h } = l;
  P.box(w, 8, d, 0, 4, 0, '#d8cfc0');
  const tw = w * 0.72, td = Math.max(12, d * 0.55);
  P.box(tw, h, td, 0, h / 2, d * 0.05, '#efe8dc');
  for (let y = 10; y < h; y += 3.3) P.box(tw + 0.3, 0.35, td + 0.3, 0, y, d * 0.05, '#c9bfae');
  P.box(tw * 0.18, h + 2, 0.5, 0, (h + 2) / 2, d * 0.05 - td / 2 - 0.2, '#5a7f99');
  P.box(tw * 0.9, 3, td * 0.9, 0, h + 1.5, d * 0.05, '#bfa77a');
  P.box(w * 0.45, 0.5, 6, 0, 5, -d / 2 - 2.8, '#bfa77a'); // porte-cochère
  const sg = board(l.n, null, Math.min(tw * 0.8, 26), Math.min(tw * 0.8, 26) * 0.16, '#3a2f22', '#f3d9a4');
  sg.position.set(0, h + 1.5, d * 0.05 - td * 0.45 - 0.1);
  signs.push(sg);
};

// Heritage hotel (Taj Krishna): long cream wings under red-tiled roofs, an arched porch.
S['heritage-hotel'] = (l, P, signs) => {
  const { w, d } = l, h = Math.min(l.h, 22);
  P.box(w, h, d, 0, h / 2, 0, '#eadcc2');
  const roof = new THREE.Shape();
  roof.moveTo(-d / 2 - 0.8, 0);
  roof.lineTo(0, 4.5);
  roof.lineTo(d / 2 + 0.8, 0);
  roof.closePath();
  const rg = new THREE.ExtrudeGeometry(roof, { depth: w + 1.6, bevelEnabled: false });
  rg.rotateY(Math.PI / 2);
  P.geo(rg, '#9a4b2f', m4(-w / 2 - 0.8, h, 0));
  for (let y = 3.4; y < h - 1; y += 3.4) for (let x = -w / 2 + 3; x < w / 2 - 2; x += 4) P.box(1.6, 1.9, 0.3, x, y, -d / 2 - 0.1, '#6b5a44');
  P.box(14, 7, 6, 0, 3.5, -d / 2 - 3, '#f2e7d2');
  for (const x of [-5, 0, 5]) P.box(3, 4.5, 6.2, x, 2.3, -d / 2 - 3, '#4b3d2c');
  const sg = board(l.n, l.te, 12, 2.6, '#3a2f22', '#f3d9a4');
  sg.position.set(0, 8.5, -d / 2 - 6.1);
  signs.push(sg);
};

// Telangana Secretariat: white tiers in Deccan style, a tall central block crowned by two
// great domes with gold finials, domed pavilions on every corner, an arcade along the front.
S.secretariat = (l, P, signs) => {
  const { w, d } = l, white = '#f2efe6', trim = '#d8c9a0', gold = '#c9a227';
  const w0 = Math.min(w, 170), d0 = Math.min(d, 120);
  P.box(w0, 18, d0, 0, 9, 0, white);
  P.box(w0 + 1, 1.2, d0 + 1, 0, 18.6, 0, trim);
  for (let k = 0; k < 11; k++) P.box(w0 / 14, 9, 0.6, -w0 / 2 + (w0 / 11) * (k + 0.5), 5, -d0 / 2 - 0.2, '#b9b3a4'); // arcade
  P.box(w0 * 0.62, 12, d0 * 0.62, 0, 25, 0, white);
  P.box(w0 * 0.62 + 1, 1, d0 * 0.62 + 1, 0, 31.5, 0, trim);
  P.box(w0 * 0.24, 26, d0 * 0.3, 0, 45, 0, white);
  for (const s of [-1, 1]) {
    P.cyl(w0 * 0.055, w0 * 0.055, 6, s * w0 * 0.065, 61, 0, white, 24);
    P.dome(w0 * 0.06, s * w0 * 0.065, 64, 0, '#ece6d6', 1.2, 24);
    P.cyl(0.2, 1.2, 4, s * w0 * 0.065, 64 + w0 * 0.072 + 1.5, 0, gold, 8);
  }
  for (const [cx, cz, y, r] of [[w0 / 2 - 6, d0 / 2 - 6, 18.6, 5], [-w0 / 2 + 6, d0 / 2 - 6, 18.6, 5], [w0 / 2 - 6, -d0 / 2 + 6, 18.6, 5], [-w0 / 2 + 6, -d0 / 2 + 6, 18.6, 5], [w0 * 0.31 - 4, -d0 * 0.31 + 4, 32, 3.5], [-w0 * 0.31 + 4, -d0 * 0.31 + 4, 32, 3.5], [w0 * 0.31 - 4, d0 * 0.31 - 4, 32, 3.5], [-w0 * 0.31 + 4, d0 * 0.31 - 4, 32, 3.5]]) {
    P.cyl(r, r, 3, cx, y + 1.5, cz, white, 16);
    P.dome(r, cx, y + 3, cz, '#ece6d6', 1.1, 16);
    P.cyl(0.1, 0.6, 2, cx, y + 3 + r * 1.1 + 1, cz, gold, 8);
  }
  const sg = board(l.n, l.te, 34, 5, '#f5f1e6', '#5a3d12');
  sg.position.set(0, 4, -d0 / 2 - 12);
  signs.push(sg);
  P.box(36, 6, 1, 0, 3, -d0 / 2 - 11.4, trim); // gate wall behind the name
};

// Dr. B.R. Ambedkar's statue (125 ft) on its round, pillared base.
S['tall-statue'] = (l, P, signs) => {
  const r = Math.max(14, Math.min(l.w, l.d) * 0.42), cream = '#efe7d6', bronze = '#5d4a33';
  P.cyl(r, r + 1, 14, 0, 7, 0, cream, 40);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    P.cyl(0.6, 0.6, 12, Math.cos(a) * (r + 1.6), 7, Math.sin(a) * (r + 1.6), '#f6f1e5', 10);
  }
  P.cyl(r + 2.4, r + 2.4, 1.2, 0, 14.4, 0, '#d8ccb2', 40);
  P.cyl(r * 0.55, r * 0.6, 6, 0, 18, 0, cream, 32);
  const y0 = 21, S2 = 1.25;
  for (const s of [-1, 1]) P.box(2.4 * S2, 15 * S2, 2.8 * S2, s * 1.5 * S2, y0 + 7.5 * S2, 0, bronze);
  P.cyl(3.4 * S2, 4.2 * S2, 13 * S2, 0, y0 + (15 + 6.5) * S2, 0, '#3e4a5c', 16); // blue suit
  P.box(9 * S2, 2.2 * S2, 4.2 * S2, 0, y0 + 28 * S2, 0, '#3e4a5c');
  P.cyl(1.2 * S2, 1.4 * S2, 2 * S2, 0, y0 + 30 * S2, 0, bronze, 12);
  list(P, new THREE.SphereGeometry(2.4 * S2, 14, 10), bronze, m4(0, y0 + 32.6 * S2, 0));
  // right arm raised, pointing ahead; the left holds the Constitution
  P.geo(new THREE.BoxGeometry(1.5 * S2, 1.5 * S2, 9 * S2), '#3e4a5c', m4(-4.6 * S2, y0 + 28.5 * S2, -3.5 * S2, -0.55, 0, 0));
  P.box(1.6 * S2, 8 * S2, 1.6 * S2, 4.6 * S2, y0 + 24 * S2, 0, '#3e4a5c');
  P.box(2.6 * S2, 3.2 * S2, 0.9 * S2, 4.6 * S2, y0 + 20 * S2, -1.2 * S2, '#2a2520');
  const sg = board(l.n, l.te, 16, 3.2, '#3b2f20', '#f3e2b8');
  sg.position.set(0, 4, -r - 1.3);
  signs.push(sg);
};
const list = (P, geo, color, matrix) => P.geo(geo, color, matrix);

// Telangana Martyrs' Memorial: an eternal flame in stainless steel rising from a lamp.
S.flame = (l, P, signs) => {
  const h = l.h || 54, steel = '#c8ced3';
  P.cyl(26, 27, 3, 0, 1.5, 0, '#9a948a', 48);
  P.lathe([[0, 0], [16, 0], [21, 3], [23, 7], [19, 9], [0, 9]], 0, 3, 0, '#b8bfc5', 48); // the diya
  const fh = h - 12, prof = [[0, 0], [10, fh * 0.06], [13.5, fh * 0.2], [13, fh * 0.38], [10.5, fh * 0.56], [7, fh * 0.72], [3.5, fh * 0.86], [0, fh]];
  P.lathe(prof, 0, 12, 0, steel, 48);
  const sg = board(l.n, l.te, 22, 4, '#2c2f33', '#ffffff');
  sg.position.set(0, 2.5, -28.5);
  signs.push(sg);
};

// Birla Mandir: white marble on Naubath Pahad; a pillared hall and a curving shikhara
// crowned with an amalaka and a gold kalash.
S.shikhara = (l, P, signs) => {
  const { w, d } = l, marble = '#f5f3ee';
  const w0 = Math.min(w, 46), d0 = Math.min(d, 46);
  P.box(w0, 4, d0, 0, 2, 0, '#e4dfd4');
  P.box(w0 * 0.55, 8, d0 * 0.4, 0, 8, -d0 * 0.18, marble);
  P.dome(w0 * 0.14, 0, 12, -d0 * 0.18, marble, 0.8);
  const H = Math.max(22, (l.h || 36) - 8), R0 = Math.min(w0, d0) * 0.2;
  const prof = [];
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    prof.push([R0 * (1 - 0.82 * t * t) * (1 + 0.04 * Math.sin(t * 40)), t * H]);
  }
  prof.push([0, H]);
  P.lathe(prof, 0, 4, d0 * 0.12, marble, 16);
  list(P, new THREE.TorusGeometry(R0 * 0.22, R0 * 0.08, 8, 16), marble, m4(0, 4 + H + 0.3, d0 * 0.12, Math.PI / 2, 0, 0));
  P.cyl(0.15, 0.7, 2.2, 0, 4 + H + 1.6, d0 * 0.12, '#c9a227', 8);
  const sg = board(l.n, l.te, 12, 2.6, '#f5f3ee', '#7a2c12');
  sg.position.set(0, 2.2, -d0 / 2 - 0.2);
  signs.push(sg);
};

// Peddamma Temple: a painted Dravidian gopuram over the gate, tier on tier, a barrel
// roof with gold kalashas, and the hall behind.
S.gopuram = (l, P, signs) => {
  const { w, d } = l, tiers = ['#e8c27a', '#d9826b', '#7fb3a8', '#e6d4a8', '#c96f6f', '#8fb0d6', '#e8c27a'];
  P.box(w, 2.2, 0.6, 0, 1.1, -d / 2, '#e6dccb');
  P.box(w * 0.6, 7, d * 0.5, 0, 3.5, d * 0.1, '#efe6d4');
  let y = 0, gw = Math.min(14, w * 0.5), gd = 7;
  P.box(gw, 6, gd, 0, 3, -d / 2 + gd / 2, '#efe6d4');
  y = 6;
  for (let k = 0; k < 7; k++) {
    const tw = gw * (1 - k * 0.1), td = gd * (1 - k * 0.07);
    P.box(tw, 2.4, td, 0, y + 1.2, -d / 2 + gd / 2, tiers[k]);
    P.box(tw + 0.3, 0.3, td + 0.3, 0, y + 2.45, -d / 2 + gd / 2, '#f3eadb');
    y += 2.6;
  }
  list(P, new THREE.CylinderGeometry(gd * 0.35, gd * 0.35, gw * 0.4, 12, 1, false, 0, Math.PI), '#d9a441', m4(0, y, -d / 2 + gd / 2, 0, 0, Math.PI / 2));
  for (let k = -2; k <= 2; k++) P.cyl(0.12, 0.45, 1.6, k * gw * 0.08, y + gd * 0.35 + 0.6, -d / 2 + gd / 2, '#c9a227', 8);
  const sg = board(l.n, l.te, 9, 2.2, '#7a1f12', '#ffe9b0');
  sg.position.set(0, 6.6, -d / 2 - 0.4);
  signs.push(sg);
};

// Mecca Masjid: a long prayer hall of grey granite, its front a row of great arches,
// octagonal minarets with arcaded galleries and small domes at the corners.
S['grand-mosque'] = (l, P, signs) => {
  const { w, d, h } = l, granite = '#8e8a83', dark = '#3b3a37';
  const w0 = Math.min(w, 70), d0 = Math.min(d, 60), hh = Math.min(h, 22);
  P.box(w0, hh, d0, 0, hh / 2, 0, granite);
  const n = 5, aw = w0 / (n + 2);
  for (let k = 0; k < n; k++) {
    const x = -w0 / 2 + aw * (k + 1.5);
    P.box(aw * 0.62, hh * 0.58, 0.5, x, hh * 0.29 + 0.5, -d0 / 2 - 0.1, dark);
    P.geo(new THREE.CylinderGeometry(aw * 0.31, aw * 0.31, 0.5, 16, 1, false, -Math.PI / 2, Math.PI), dark, m4(x, hh * 0.58 + 0.5, -d0 / 2 - 0.1, Math.PI / 2, 0, 0));
  }
  for (let x = -w0 / 2 + 1; x <= w0 / 2 - 1; x += 2) P.box(1, 1.2, 1, x, hh + 0.6, -d0 / 2 + 0.5, granite); // crenellation
  for (const s of [-1, 1]) {
    const mx = s * (w0 / 2 - 2.5), mz = -d0 / 2 + 2.5, mh = hh + 10;
    P.cyl(2.6, 2.9, mh, mx, mh / 2, mz, granite, 8);
    for (const y of [hh + 0.5, mh - 3]) P.cyl(3.4, 3.4, 0.8, mx, y, mz, '#a29c93', 8);
    P.cyl(2.2, 2.2, 2.4, mx, mh + 1.2, mz, '#a29c93', 8);
    P.dome(2.4, mx, mh + 2.4, mz, granite, 1.1, 12);
  }
  const sg = board(l.n, l.te, 14, 2.8, '#2b2a27', '#e8e2d6');
  sg.position.set(0, 2.2, -d0 / 2 - 4);
  signs.push(sg);
};

// Palace (Chowmahalla) and museum (Salar Jung): cream walls, two storeys of arcades,
// a pedimented portico, balustrades and domed corner pavilions (the museum a central dome).
const palace = (l, P, signs, museum) => {
  const { w, d } = l, cream = '#efe6d2', trim = '#c9b48a', dark = '#6d5a3e';
  const w0 = Math.min(w, 110), d0 = Math.min(d, 70), hh = Math.min(l.h, 18);
  P.box(w0, hh, d0, 0, hh / 2, 0, cream);
  for (const [y, ah] of [[2.8, 4.6], [hh / 2 + 2.2, 3.8]])
    for (let x = -w0 / 2 + 2.5; x <= w0 / 2 - 2.5; x += 3.6) P.box(1.9, ah, 0.4, x, y + ah / 2 - 2, -d0 / 2 - 0.1, dark);
  P.box(w0 + 0.6, 0.8, d0 + 0.6, 0, hh / 2 - 0.4, 0, trim);
  for (let x = -w0 / 2; x <= w0 / 2; x += 1.2) P.box(0.3, 1, 0.3, x, hh + 0.5, -d0 / 2, trim);
  P.box(w0 * 0.22, hh + 2, 6, 0, (hh + 2) / 2, -d0 / 2 - 2.5, cream);
  const ped = new THREE.Shape();
  ped.moveTo(-w0 * 0.12, 0);
  ped.lineTo(0, 3.5);
  ped.lineTo(w0 * 0.12, 0);
  ped.closePath();
  P.geo(new THREE.ExtrudeGeometry(ped, { depth: 1, bevelEnabled: false }), trim, m4(0, hh + 2, -d0 / 2 - 5.6));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w0 / 2 - 2.5), z = sz * (d0 / 2 - 2.5);
    for (const [ox, oz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.box(0.3, 3, 0.3, x + ox * 1.6, hh + 1.5, z + oz * 1.6, cream);
    P.dome(2.3, x, hh + 3, z, '#f3ead8', 1, 12);
  }
  if (museum) {
    P.cyl(8, 8, 4, 0, hh + 2, 0, cream, 24);
    P.dome(8, 0, hh + 4, 0, '#f3ead8', 1.1, 24);
  }
  const sg = board(l.n, l.te, 16, 3, '#f3ead8', '#5a3d12');
  sg.position.set(0, hh + 0.6, -d0 / 2 - 5.2);
  signs.push(sg);
};
S.palace = (l, P, signs) => palace(l, P, signs, false);
S.museum = (l, P, signs) => palace(l, P, signs, true);

// Indo-Saracenic (Telangana High Court, Osmania General Hospital): stone with white
// bands, rows of arched windows, a great central dome on a drum and corner turrets.
S['indo-saracenic'] = (l, P, signs) => {
  const { w, d } = l, stone = /high court/i.test(l.n) ? '#b9614a' : '#d6c39a', white = '#f1ece2', dark = '#4b3a2c';
  const w0 = Math.min(w, 130), d0 = Math.min(d, 60), hh = Math.min(l.h, 22);
  P.box(w0, hh, d0, 0, hh / 2, 0, stone);
  for (let y = 4; y < hh; y += 5.5) P.box(w0 + 0.3, 0.6, d0 + 0.3, 0, y, 0, white);
  for (let y = 1.5; y < hh - 3; y += 5.5) for (let x = -w0 / 2 + 3; x <= w0 / 2 - 3; x += 4.5) P.box(1.8, 3, 0.4, x, y + 1.6, -d0 / 2 - 0.1, dark);
  P.cyl(9, 9, 8, 0, hh + 4, 0, stone, 24);
  P.dome(9.5, 0, hh + 8, 0, white, 1.15, 24);
  P.cyl(0.15, 0.8, 3, 0, hh + 8 + 11 + 1.5, 0, '#c9a227', 8);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (w0 / 2 - 3), z = sz * (d0 / 2 - 3);
    P.cyl(2.8, 2.8, hh + 6, x, (hh + 6) / 2, z, stone, 8);
    P.dome(3, x, hh + 6, z, white, 1.2, 12);
  }
  const sg = board(l.n, l.te, 18, 3.2, '#f1ece2', '#5a2a18');
  sg.position.set(0, 3.2, -d0 / 2 - 2);
  signs.push(sg);
};

// A park's entrance arch: two pillars with domed caps and the name across the top.
S.gateway = (l, P, signs) => {
  const w = l.w || 11, h = l.h || 7, sand = '#d6b98c';
  for (const s of [-1, 1]) {
    P.box(1.4, h, 1.4, s * w / 2, h / 2, 0, sand);
    P.dome(0.9, s * w / 2, h, 0, '#c9a227', 1.2, 10);
  }
  P.box(w + 1.6, 1.6, 1.6, 0, h - 1.2, 0, sand);
  for (const flip of [false, true]) {
    const sg = board(l.n, l.te, w * 0.92, 1.4, '#2f5d3a', '#ffffff');
    sg.position.set(0, h - 1.2, flip ? 0.85 : -0.85);
    if (flip) sg.rotation.y = 0;
    signs.push(sg);
  }
};

// ---------- placing them ----------
// ---------- Bengaluru ----------

// Vidhana Soudha (and Vikasa Soudha): grey granite in the neo-Dravidian style. Four storeys
// on a plinth, a broad flight of steps up to a portico of twelve columns, a set-back upper
// storey under the great central dome, and smaller domes on the four corners.
S.soudha = (l, P, signs) => {
  const { w, d } = l, stone = '#c9c2b2', dark = '#a79f8f', trim = '#ddd6c6', domeC = '#d3ccbd';
  const w0 = Math.min(w, 200), d0 = Math.min(d, 110), H = Math.min(l.h || 46, 46);
  const body = H * 0.42, roof = 2 + body + 1.2;
  P.box(w0, 2, d0, 0, 1, 0, dark); // plinth
  P.box(w0, body, d0, 0, 2 + body / 2, 0, stone);
  P.box(w0 + 1, 1.2, d0 + 1, 0, 2 + body + 0.6, 0, trim); // cornice
  for (let f = 0; f < 4; f++) for (let x = -w0 / 2 + 4; x < w0 / 2 - 3; x += 5) P.box(1.8, 2.2, 0.3, x, 4.6 + (f * (body - 4)) / 4, -d0 / 2 - 0.1, '#5b5548');
  // the portico and its steps stay within a few metres of the front (the lawn, not the road)
  const pw = Math.min(56, w0 * 0.3), pd = 5;
  for (let k = 0; k < 5; k++) P.box(pw + 10 - k * 2, 0.4, 7 - k * 1.2, 0, 0.2 + k * 0.4, -d0 / 2 - 3.5 + k * 0.6, trim);
  for (let k = 0; k < 12; k++) P.cyl(0.8, 0.85, body - 1, -pw / 2 + (pw / 11) * k, 2 + (body - 1) / 2, -d0 / 2 - pd + 1, '#e1dacb', 12);
  P.box(pw + 3, 2.4, pd + 0.6, 0, 2 + body - 0.2, -d0 / 2 - pd / 2 + 0.6, trim);
  P.box(w0 * 0.42, H * 0.14, d0 * 0.5, 0, roof + H * 0.07, 0, stone); // the upper storey
  const top = roof + H * 0.14, r = Math.min(w0, d0) * 0.11;
  P.cyl(r * 1.05, r * 1.05, 4, 0, top + 2, 0, trim, 24); // drum
  P.dome(r, 0, top + 4, 0, domeC, 1.15, 24);
  P.cyl(0.25, 0.9, 3, 0, top + 4 + r * 1.15 + 1.5, 0, '#c9a227', 8); // finial
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * (w0 / 2 - 7), cz = sz * (d0 / 2 - 7);
    P.cyl(4, 4, 3, cx, roof + 1.5, cz, trim, 16);
    P.dome(4, cx, roof + 3, cz, domeC, 1.1, 16);
    P.cyl(0.1, 0.5, 1.6, cx, roof + 3 + 4.4 + 0.8, cz, '#c9a227', 8);
  }
  const sg = board(l.n, l.te, 26, 4.4, '#f1ece0', '#3d3326');
  sg.position.set(0, 2.6, -d0 / 2 - 6.4);
  signs.push(sg);
};

// Red-brick colonial buildings with white trim: the High Court (Attara Kacheri) and the
// State Central Library in Cubbon Park. Two storeys of white-framed windows, a portico of
// white columns and a triangular pediment over the entrance.
S.colonnade = (l, P, signs) => {
  const { w, d } = l, red = '#a8432f', white = '#efe9dc';
  const w0 = Math.min(w, 120), d0 = Math.min(d, 50), h = Math.min(l.h || 16, 20);
  P.box(w0, 1.2, d0, 0, 0.6, 0, '#cfc6b4');
  P.box(w0, h, d0, 0, 1.2 + h / 2, 0, red);
  P.box(w0 + 0.8, 1, d0 + 0.8, 0, 1.2 + h + 0.5, 0, white); // cornice
  for (const y of [1.2 + h * 0.28, 1.2 + h * 0.68]) for (let x = -w0 / 2 + 3; x < w0 / 2 - 2; x += 4.5) {
    P.box(2, 2.8, 0.25, x, y, -d0 / 2 - 0.1, white);
    P.box(1.4, 2.2, 0.3, x, y, -d0 / 2 - 0.15, '#3b2e26');
  }
  const pw = Math.min(28, w0 * 0.35), pd = 5;
  for (let k = 0; k < 8; k++) P.cyl(0.55, 0.6, h - 1, -pw / 2 + (pw / 7) * k, 1.2 + (h - 1) / 2, -d0 / 2 - pd + 0.6, white, 12);
  P.box(pw + 2, 1.4, pd + 0.4, 0, 1.2 + h - 0.3, -d0 / 2 - pd / 2, white);
  const tri = new THREE.Shape();
  tri.moveTo(-pw / 2 - 1, 0);
  tri.lineTo(0, 4.5);
  tri.lineTo(pw / 2 + 1, 0);
  tri.closePath();
  P.geo(new THREE.ExtrudeGeometry(tri, { depth: 1.2, bevelEnabled: false }), white, m4(0, 1.2 + h + 0.4, -d0 / 2 - pd - 0.1));
  const sg = board(l.n, l.te, 16, 3, '#f3ead8', '#6b2416');
  sg.position.set(0, 2.2, -d0 / 2 - pd - 0.8);
  signs.push(sg);
};

// A church: the nave with its gable to the road and a pitched tile roof, lower aisles, and
// either a dome over the crossing (St. Mark's) or a tower and spire at the front.
S.church = (l, P, signs) => {
  const { w, d } = l, domed = /mark/i.test(l.n), white = domed ? '#efe8d8' : '#d9cdb5', roofC = '#7b3a2a';
  const w0 = Math.min(w, 45), d0 = Math.min(d, 30), h = 11, nw = Math.min(w0 * 0.5, 16);
  P.box(w0 * 0.9, h * 0.6, d0 * 0.8, 0, h * 0.3, d0 * 0.05, white); // aisles
  P.box(nw, h, d0, 0, h / 2, 0, white); // nave
  const gable = new THREE.Shape();
  gable.moveTo(-nw / 2 - 0.6, 0);
  gable.lineTo(0, 5);
  gable.lineTo(nw / 2 + 0.6, 0);
  gable.closePath();
  P.geo(new THREE.ExtrudeGeometry(gable, { depth: d0 + 1, bevelEnabled: false }), roofC, m4(0, h, -d0 / 2 - 0.5));
  for (let z = -d0 / 2 + 3; z < d0 / 2 - 2; z += 4) for (const s of [-1, 1]) P.box(0.3, 3, 1, s * (w0 * 0.45 + 0.1), h * 0.32, z, '#4c5a6e'); // windows
  P.box(3, 4.5, 0.3, 0, 2.25, -d0 / 2 - 0.1, '#4a3526'); // the door
  if (domed) {
    P.cyl(5, 5, 4, 0, h + 5, d0 * 0.15, white, 20);
    P.dome(5, 0, h + 7, d0 * 0.15, '#cfc6b2', 1.2, 20);
    P.box(0.3, 2.2, 0.3, 0, h + 7 + 6 + 1.1, d0 * 0.15, '#c9a227');
    P.box(1.2, 0.3, 0.3, 0, h + 7 + 6 + 1.5, d0 * 0.15, '#c9a227');
  } else {
    const th = Math.max(18, (l.h || 30) * 0.62);
    P.box(5.5, th, 5.5, 0, th / 2, -d0 / 2 + 2.75, white);
    P.box(2, 2, 0.3, 0, th - 3, -d0 / 2 - 0.05, '#f6f2e6'); // the clock
    P.geo(new THREE.ConeGeometry(3.6, (l.h || 30) - th, 4), '#5d5a55', m4(0, th + ((l.h || 30) - th) / 2, -d0 / 2 + 2.75, 0, Math.PI / 4, 0));
  }
  const sg = board(l.n, l.te, 10, 2.2, '#f5f1e6', '#3d2b1f');
  sg.position.set(0, 1.6, -d0 / 2 - 2.5);
  signs.push(sg);
};

// A cricket stadium (M. Chinnaswamy): an oval bowl of stands, a canopy over the upper tier,
// the green field inside and tall floodlight towers around it.
S.stadium = (l, P, signs) => {
  const { w, d } = l, h = Math.min(l.h || 24, 26);
  const rx = Math.min(w, 200) / 2, rz = Math.min(d, 180) / 2;
  P.geo(new THREE.LatheGeometry([[0.7, 0], [0.7, 1.5], [0.97, h], [1, h], [1, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 48), '#c3c0b8', m4(0, 0, 0, 0, 0, 0, rx, 1, rz));
  P.geo(new THREE.LatheGeometry([[0.9, h + 3], [1.02, h + 3.6]].map(([r, y]) => new THREE.Vector2(r, y)), 48), '#f2f2ef', m4(0, 0, 0, 0, 0, 0, rx, 1, rz));
  P.geo(new THREE.CylinderGeometry(1, 1, 0.3, 40), '#4d8a3a', m4(0, 0.15, 0, 0, 0, 0, rx * 0.69, 1, rz * 0.69));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + 0.5, x = Math.cos(a) * rx * 0.98, z = Math.sin(a) * rz * 0.98;
    P.cyl(0.5, 0.9, h + 24, x, (h + 24) / 2, z, '#9aa1a8', 8);
    P.box(7, 4, 1, x, h + 25, z, '#e9edf0', -a + Math.PI / 2);
  }
  const sg = board(l.n, l.te, 26, 4, '#1d3557', '#ffffff');
  sg.position.set(0, 3.2, -rz - 0.6);
  signs.push(sg);
};

// Where a famous model stands clear of every road at ground level, with a footpath's width to
// spare: moves l.x, l.y the shortest way that clears (up to 20 m) and returns the scale to draw
// it at (1 unless even that fails; then the placement that reaches least onto the roads).
// X0..Z1: the drawn extent, in the model's own axes.
const FOOTPATH = 2;
function clearOfRoads(l, index, T, X0, X1, Z0, Z1) {
  if (l.style === 'gateway') return 1;
  const fx = Math.sin(l.a), fy = Math.cos(l.a), rx = Math.cos(l.a), ry = -Math.sin(l.a);
  const oval = l.style === 'stadium';
  const ax = Math.min(l.w, 200) / 2, az = Math.min(l.d, 180) / 2;
  const pts = [], step = 2;
  for (let a = X0; a <= X1 + 1e-6; a += Math.min(step, X1 - X0)) for (let z = Z0; z <= Z1 + 1e-6; z += Math.min(step, Z1 - Z0)) {
    if (oval && (a / ax) ** 2 + (z / az) ** 2 > 1) continue;
    pts.push([rx * a - fx * z, ry * a - fy * z]);
  }
  // how badly a placement sits on the roads: 10 for each point on a carriageway, 1 for each
  // within a footpath's width of one; gives up counting past `limit`
  const cost = (cx, cy, s, limit) => {
    let c = 0;
    for (const [u, v] of pts) {
      const x = cx + u * s, y = cy + v * s, h = T.at(x, y);
      if (!index.carriagewayAt(x, y, h, FOOTPATH, -3, 3)) continue;
      c += index.carriagewayAt(x, y, h, 0, -3, 3) ? 10 : 1;
      if (c >= limit) return c;
    }
    return c;
  };
  let best = { c: cost(l.x, l.y, 1, Infinity), x: l.x, y: l.y, s: 1 };
  if (best.c === 0) return 1;
  // the largest size first, and at each size the shortest move
  search: for (const s of [1, 0.9, 0.8, 0.7, 0.6]) {
    for (let r = 0; r <= 20; r++) for (let k = 0; k < (r ? 16 : 1); k++) {
      const t = (k / 16) * TAU, cx = l.x + Math.cos(t) * r, cy = l.y + Math.sin(t) * r;
      const c = cost(cx, cy, s, best.c);
      if (c < best.c) best = { c, x: cx, y: cy, s };
      if (best.c === 0) break search;
    }
  }
  // nowhere fully clear: the placement that reaches least onto the roads
  l.x = best.x; l.y = best.y;
  return best.s;
}

export function buildFamous(list0, group, quality, T, index) {
  for (const l of list0) {
    if (l.type !== 'famous' || !S[l.style]) continue;
    const P = parts();
    const signs = [];
    S[l.style](l, P, signs);
    const g = new THREE.Group();
    const geom = mergeColored(P.list);
    const mesh = new THREE.Mesh(geom, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = quality.shadows;
    mesh.receiveShadow = true;
    g.add(mesh);
    for (const s of signs) g.add(s);
    // stand level on sloping ground: rest on the highest corner, a stone plinth below
    const fx = Math.sin(l.a), fy = Math.cos(l.a), rx = Math.cos(l.a), ry = -Math.sin(l.a);
    // what is drawn, kept within the mapped footprint: a style drawn smaller than its plot (the
    // Vidhana Soudha stands in lawns) gets no plinth slab or invisible wall out to the plot's edge
    geom.computeBoundingBox();
    const bb = geom.boundingBox;
    const X0 = Math.max(-l.w / 2, bb.min.x), X1 = Math.min(l.w / 2, bb.max.x);
    const Z0 = Math.max(-l.d / 2, bb.min.z), Z1 = Math.min(l.d / 2, bb.max.z);
    // Off the roads, footpath included. The data steps each plot back off the roads, but only
    // tests a coarse grid on it, so a big plot can still reach over a road between the points
    // (the Municipal Corporation Building stood 3 m into D N Road). Test what is drawn, every
    // 3 m, at ground level (a flyover above does not count); if it reaches a road, move it the
    // shortest way that clears, up to 20 m, and only if that fails draw it smaller.
    const sc = index ? clearOfRoads(l, index, T, X0, X1, Z0, Z1) : 1;
    if (sc !== 1) g.scale.set(sc, 1, sc);
    l.drawn = [X0 * sc, X1 * sc, Z0 * sc, Z1 * sc]; // what stands on the ground, in its own axes (tests)
    // local x runs along (rx, ry); local -z is the front, along (fx, fy)
    const corners = [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]].map(([a, z]) => [l.x + rx * a * sc - fx * z * sc, l.y + ry * a * sc - fy * z * sc]);
    const gs = corners.map(([x, y]) => T.at(x, y)).concat(T.at(l.x, l.y));
    // on a slope it is set into the hill: floor at the average ground, a plinth down to the lowest
    const low = Math.min(...gs), base = gs.reduce((a, v) => a + v, 0) / gs.length, top = base;
    if (base - low > 0.3 && l.style !== 'gateway') {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0 + 1, base - low + 1, Z1 - Z0 + 1), new THREE.MeshLambertMaterial({ color: '#b9b2a6' }));
      plinth.position.set((X0 + X1) / 2, -(base - low + 1) / 2 + 0.2, (Z0 + Z1) / 2);
      g.add(plinth);
    }
    g.position.set(l.x, l.style === 'gateway' ? T.at(l.x, l.y) : base, -l.y);
    g.rotation.y = -l.a; // local -z (the front) turns to bearing l.a: towards the route
    group.add(g);
    // solid to drive into: the footprint's edges (a gateway's two pillars)
    if (index) {
      if (l.style === 'gateway') {
        for (const s of [-1, 1]) index.ring(l.x + rx * s * l.w / 2, l.y + ry * s * l.w / 2, 0.8, top + 7, 'post');
      } else if (l.style === 'stadium') {
        // the oval bowl, not its bounding box (no invisible corners)
        const ax = (Math.min(l.w, 200) / 2) * sc, az = (Math.min(l.d, 180) / 2) * sc, N = 24;
        const pt = (k) => { const t = (k / N) * TAU; return [l.x + rx * Math.cos(t) * ax + fx * Math.sin(t) * az, l.y + ry * Math.cos(t) * ax + fy * Math.sin(t) * az]; };
        for (let k = 0; k < N; k++) { const a = pt(k), b = pt(k + 1); index.addWall(a[0], a[1], b[0], b[1], top + l.h, 'building'); }
      } else {
        for (let i = 0; i < 4; i++) {
          const a = corners[i], b = corners[(i + 1) % 4];
          index.addWall(a[0], a[1], b[0], b[1], top + l.h, 'building');
        }
      }
    }
  }
}
