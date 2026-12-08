import * as THREE from 'three';
import { mergeByMaterial } from '../util.js';
import {
  createCarModel, createInterior, profileMesh, plateTexture, grilleTexture, canvasTexture, wheel, wheelMaterials, lampMaterials, shadowBlob, seat,
} from './carModel.js';
import { specOf } from './specs.js';
import { randomSkin } from '../skinTones.js';


// The drivable vehicles other than the car: a mid-size SUV, a double-cab pickup and a
// commuter motorbike, built the same way as the car (curved body profiles, PBR paint and glass,
// alloy wheels, a full dashboard for the driver's view) and with the same interface, so the
// game drives any of them alike. Every lamp, lens and plate is seated on the body's own surface
// (carModel.js: seat), a few millimetres proud, as on a real vehicle.
// Local frame: forward = -Z, right = +X, up = +Y, origin on the ground midway between the axles.

export function createVehicleModel(id, color) {
  if (id === 'suv') return createBodied(SUV, color);
  if (id === 'pickup') return createBodied(PICKUP, color);
  if (id === 'bike') return createBike(color);
  return createCarModel(color);
}

function materials(color) {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color, metalness: 0.55, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 }),
    gloss: new THREE.MeshPhysicalMaterial({ color: '#0c0d0f', metalness: 0.3, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
    plastic: new THREE.MeshStandardMaterial({ color: '#1a1b1e', roughness: 0.75 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#eceef0', metalness: 1, roughness: 0.12 }),
    satin: new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.7, roughness: 0.35 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0f1820', metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.8, envMapIntensity: 1.5 }),
  };
}

// ---------- four-wheelers (SUV, pickup) ----------
// d: W, bevel, wheelR, axle (half wheelbase), track, the profile shapes (lower body, the
// bonnet for the driver's view, glasshouse, roof skin), pillars, door lines, and callbacks for
// the lamps and the parts particular to the vehicle. `interior` moves the car's dashboard to
// this vehicle's driver's eye (y up, z along).
function createBodied(d, color) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const m = materials(color);
  const W = d.W;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    body.add(o);
    return o;
  };
  const shape = (draw) => { const s = new THREE.Shape(); draw(s); return s; };
  const lower = shape(d.lower);
  const lowerMesh = profileMesh(lower, W, m.paint, d.bevel, 4);
  body.add(lowerMesh);
  const bonnetMesh = profileMesh(shape(d.bonnet), W, m.paint, d.bevel, 4);
  bonnetMesh.visible = false;
  body.add(bonnetMesh);
  const cabinMesh = profileMesh(shape(d.cabin), W - 0.24, m.glass, 0.06, 3);
  body.add(cabinMesh);
  body.add(profileMesh(shape(d.roof), W - 0.2, m.paint, 0.03, 2));
  const pillar = (ax, ay, bx, by, x0) => {
    const a = new THREE.Vector3(x0, ay, -ax), b = new THREE.Vector3(x0, by, -bx);
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.03, a.distanceTo(b), 0.08), m.gloss);
    o.position.copy(a).add(b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    body.add(o);
  };
  const seam = new THREE.MeshBasicMaterial({ color: '#141414' });
  for (const s of [-1, 1]) {
    for (const p of d.pillars) pillar(...p, s * (W / 2 - 0.1));
    for (const z of d.seams) add(new THREE.BoxGeometry(0.01, d.seamH, 0.008), seam, s * (W / 2 + 0.003), d.seamY, z, 0.05);
    for (const z of d.handles) add(new THREE.BoxGeometry(0.03, 0.03, 0.17), m.chrome, s * (W / 2 + 0.012), d.handleY, z);
    // wheel-arch liners, and black flares round the arches
    for (const z of [-d.axle, d.axle]) {
      const flare = add(new THREE.TorusGeometry(d.archR, 0.045, 5, 18, Math.PI), m.plastic, s * (W / 2 - 0.015), d.archY, z, 0, Math.PI / 2);
      flare.scale.set(1, 1, 1.5);
      const liner = add(new THREE.CylinderGeometry(d.archR - 0.04, d.archR - 0.04, W - 0.08, 16, 1, true, 0, Math.PI), m.plastic, 0, d.archY, z, 0, 0, Math.PI / 2);
      liner.material = new THREE.MeshStandardMaterial({ color: '#0d0d0e', roughness: 1, side: THREE.BackSide });
    }
  }
  // lamps: seated on the lower body's own surface
  const L = lampMaterials();
  const on = (geo, mat, x, y, end, depth, proud = 0.004) => {
    const q = seat(lower, y, end, depth, proud);
    return add(geo, mat, x, y, q.z, q.tilt);
  };
  const flat = (geo, mat, x, y, end, proud = 0.004) => {
    const q = seat(lower, y, end, 0, proud);
    return add(geo, mat, x, y, q.z, q.tilt, end > 0 ? Math.PI : 0);
  };
  d.front({ on, flat, add, m, L, W });
  d.back({ on, flat, add, m, L, W });
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.012, 0.05, 0.13), s < 0 ? L.indMat.left : L.indMat.right, s * (W / 2 + 0.002), d.repeater[0], d.repeater[1]);
  d.extras?.({ add, m, L, W, body });

  const wheels = [];
  const mats = { ...wheelMaterials(), gloss: m.gloss };
  for (const [x, z, front] of [[-1, -1, true], [1, -1, true], [-1, 1, false], [1, 1, false]]) {
    const w = wheel(mats, x, front, d.wheelR);
    w.steer.position.set((x * d.track) / 2, d.wheelR, z * d.axle);
    root.add(w.steer);
    wheels.push({ ...w, front });
  }
  const interior = createInterior();
  interior.group.position.set(0, d.interior[0], d.interior[1]);
  body.add(interior.group);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  cabinMesh.castShadow = false;
  interior.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  for (const w of wheels) { mergeByMaterial(w.spin); mergeByMaterial(w.steer, { dynamic: [w.spin] }); }
  mergeByMaterial(interior.wheelSpin);
  mergeByMaterial(body, { keep: [lowerMesh, bonnetMesh, cabinMesh], dynamic: [interior.wheelSpin, interior.floor, interior.group] });
  const blob = shadowBlob(d.L + 0.8, W + 0.7);
  blob.castShadow = false;
  root.add(blob);
  return {
    root, body, wheels, interior, paint: m.paint,
    lights: { headMat: L.headMat, tailMat: L.tailMat, indMat: L.indMat, revMat: L.revMat },
    setColor(c) { m.paint.color.set(c); },
    setCockpit(on) {
      lowerMesh.visible = !on;
      bonnetMesh.visible = on;
      interior.floor.visible = on;
    },
  };
}

// A mid-size SUV: tall square nose, long roof, upright tailgate, cladding round the arches.
const SUV = {
  L: 4.45, W: 1.84, bevel: 0.12, wheelR: 0.36, axle: 1.35, track: 1.58,
  archR: 0.51, archY: 0.38, seamY: 0.74, seamH: 0.62, seams: [-1.0, 0.22, 1.24], handles: [-0.3, 0.84], handleY: 1.0,
  repeater: [0.96, -1.66],
  interior: [0.22, -0.04],
  lower: (s) => {
    s.moveTo(2.16, 0.36);
    s.lineTo(2.23, 0.5);
    s.quadraticCurveTo(2.27, 0.8, 2.21, 0.93);
    s.quadraticCurveTo(2.12, 1.01, 1.72, 1.04);
    s.quadraticCurveTo(1.32, 1.07, 1.02, 1.1);
    s.lineTo(-1.8, 1.13);
    s.quadraticCurveTo(-2.2, 1.14, -2.23, 0.98);
    s.lineTo(-2.24, 0.52);
    s.lineTo(-2.16, 0.36);
    s.lineTo(-1.86, 0.36);
    s.absarc(-1.35, 0.38, 0.51, Math.PI + 0.06, -0.06, true);
    s.lineTo(0.84, 0.36);
    s.absarc(1.35, 0.38, 0.51, Math.PI + 0.06, -0.06, true);
    s.lineTo(2.16, 0.36);
  },
  bonnet: (s) => {
    s.moveTo(0.95, 0.7);
    s.lineTo(2.23, 0.5);
    s.quadraticCurveTo(2.27, 0.8, 2.21, 0.93);
    s.quadraticCurveTo(2.12, 1.01, 1.72, 1.04);
    s.quadraticCurveTo(1.32, 1.07, 1.02, 1.1);
    s.lineTo(0.95, 1.1);
  },
  cabin: (s) => {
    s.moveTo(1.04, 1.08);
    s.lineTo(0.3, 1.62);
    s.quadraticCurveTo(-0.5, 1.72, -1.92, 1.66);
    s.quadraticCurveTo(-2.1, 1.62, -2.17, 1.36);
    s.lineTo(-2.19, 1.12);
    s.lineTo(1.04, 1.08);
  },
  roof: (s) => {
    s.moveTo(0.34, 1.635);
    s.quadraticCurveTo(-0.5, 1.745, -1.92, 1.685);
    s.lineTo(-1.92, 1.635);
    s.quadraticCurveTo(-0.5, 1.695, 0.3, 1.585);
    s.lineTo(0.34, 1.635);
  },
  pillars: [[1.02, 1.1, 0.3, 1.61], [-0.22, 1.13, -0.26, 1.69], [-1.18, 1.13, -1.2, 1.69], [-2.16, 1.14, -1.95, 1.66]],
  front: ({ on, flat, add, m, L }) => {
    flat(new THREE.PlaneGeometry(0.92, 0.26), new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.6 }), 0, 0.68, 1, 0.003);
    on(new THREE.BoxGeometry(0.96, 0.03, 0.03), m.chrome, 0, 0.82, 1, 0.03, 0.006);
    on(new THREE.BoxGeometry(1.1, 0.08, 0.05), m.satin, 0, 0.43, 1, 0.05, 0.01); // skid plate
    flat(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: plateTexture('TS 09 FK 7710'), roughness: 0.5 }), 0, 0.54, 1, 0.005);
    for (const s of [-1, 1]) {
      const ind = s < 0 ? L.indMat.left : L.indMat.right;
      on(new THREE.BoxGeometry(0.4, 0.12, 0.05), m.gloss, s * 0.57, 0.86, 1, 0.05, 0.004);
      for (const k of [0, 1]) on(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 18).rotateX(Math.PI / 2), L.headMat, s * (0.45 + k * 0.12), 0.865, 1, 0.02, 0.008);
      on(new THREE.BoxGeometry(0.38, 0.018, 0.02), L.drlMat, s * 0.57, 0.795, 1, 0.02, 0.006);
      on(new THREE.BoxGeometry(0.08, 0.07, 0.02), ind, s * 0.72, 0.862, 1, 0.02, 0.008);
      on(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16).rotateX(Math.PI / 2), L.headMat, s * 0.64, 0.5, 1, 0.02, 0.005);
    }
  },
  back: ({ on, flat, add, m, L }) => {
    flat(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: plateTexture('TS 09 FK 7710'), roughness: 0.5 }), 0, 0.74, -1, 0.005);
    add(new THREE.BoxGeometry(1.5, 0.14, 0.1), m.plastic, 0, 0.45, 2.2);
    add(new THREE.BoxGeometry(0.3, 0.025, 0.03), L.tailMat, 0, 1.6, 2.04); // high-level brake light inside the tailgate glass
    for (const s of [-1, 1]) {
      const ind = s < 0 ? L.indMat.left : L.indMat.right;
      on(new THREE.BoxGeometry(0.2, 0.2, 0.05), L.tailMat, s * 0.62, 1.02, -1, 0.05, 0.004);
      on(new THREE.BoxGeometry(0.2, 0.06, 0.03), ind, s * 0.62, 0.885, -1, 0.03, 0.004);
      on(new THREE.BoxGeometry(0.12, 0.05, 0.03), L.revMat, s * 0.6, 0.8, -1, 0.03, 0.004);
    }
  },
  extras: ({ add, m, W }) => {
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.05, 0.16, 1.6), m.plastic, s * (W / 2 - 0.005), 0.46, 0); // side cladding
      add(new THREE.BoxGeometry(0.045, 0.045, 1.9), m.satin, s * (W / 2 - 0.2), 1.74, 0.55); // roof rails
      for (const z of [-0.35, 1.45]) add(new THREE.BoxGeometry(0.05, 0.05, 0.08), m.plastic, s * (W / 2 - 0.2), 1.715, z);
    }
  },
};

// A double-cab pickup: long bonnet, four-door cab, open load bed with a tailgate.
const PICKUP = {
  L: 5.25, W: 1.86, bevel: 0.11, wheelR: 0.38, axle: 1.54, track: 1.6,
  archR: 0.53, archY: 0.42, seamY: 0.8, seamH: 0.6, seams: [-1.15, -0.02, 0.78], handles: [-0.45, 0.5], handleY: 1.02,
  repeater: [1.0, -1.9],
  interior: [0.24, -0.2],
  lower: (s) => {
    s.moveTo(2.56, 0.42);
    s.lineTo(2.63, 0.56);
    s.quadraticCurveTo(2.68, 0.86, 2.6, 0.98);
    s.quadraticCurveTo(2.48, 1.06, 2.0, 1.08);
    s.quadraticCurveTo(1.55, 1.1, 1.18, 1.13);
    s.lineTo(-0.82, 1.16);
    s.lineTo(-0.82, 0.82);
    s.lineTo(-2.6, 0.82);
    s.lineTo(-2.63, 0.48);
    s.lineTo(-2.56, 0.42);
    s.lineTo(-2.07, 0.42);
    s.absarc(-1.54, 0.42, 0.53, Math.PI + 0.06, -0.06, true);
    s.lineTo(1.01, 0.42);
    s.absarc(1.54, 0.42, 0.53, Math.PI + 0.06, -0.06, true);
    s.lineTo(2.56, 0.42);
  },
  bonnet: (s) => {
    s.moveTo(1.1, 0.75);
    s.lineTo(2.63, 0.56);
    s.quadraticCurveTo(2.68, 0.86, 2.6, 0.98);
    s.quadraticCurveTo(2.48, 1.06, 2.0, 1.08);
    s.quadraticCurveTo(1.55, 1.1, 1.18, 1.13);
    s.lineTo(1.1, 1.13);
  },
  cabin: (s) => {
    s.moveTo(1.2, 1.12);
    s.lineTo(0.42, 1.7);
    s.quadraticCurveTo(0.0, 1.78, -0.72, 1.76);
    s.lineTo(-0.8, 1.18);
    s.lineTo(1.2, 1.12);
  },
  roof: (s) => {
    s.moveTo(0.46, 1.705);
    s.quadraticCurveTo(0.0, 1.8, -0.74, 1.785);
    s.lineTo(-0.73, 1.735);
    s.quadraticCurveTo(0.0, 1.75, 0.42, 1.655);
    s.lineTo(0.46, 1.705);
  },
  pillars: [[1.18, 1.14, 0.42, 1.69], [0.02, 1.15, 0.0, 1.77], [-0.78, 1.17, -0.74, 1.76]],
  front: ({ on, flat, add, m, L }) => {
    flat(new THREE.PlaneGeometry(0.98, 0.3), new THREE.MeshStandardMaterial({ map: grilleTexture(), roughness: 0.6 }), 0, 0.75, 1, 0.003);
    on(new THREE.BoxGeometry(1.02, 0.035, 0.03), m.chrome, 0, 0.91, 1, 0.03, 0.006);
    on(new THREE.BoxGeometry(1.0, 0.035, 0.03), m.chrome, 0, 0.6, 1, 0.03, 0.006);
    add(new THREE.BoxGeometry(1.7, 0.16, 0.12), m.plastic, 0, 0.48, -2.6); // bumper
    // the plate on the bumper's face
    add(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: plateTexture('TS 09 UB 3092'), roughness: 0.5 }), 0, 0.48, -2.665, 0, Math.PI);
    for (const s of [-1, 1]) {
      const ind = s < 0 ? L.indMat.left : L.indMat.right;
      on(new THREE.BoxGeometry(0.36, 0.14, 0.05), m.gloss, s * 0.62, 0.88, 1, 0.05, 0.004);
      for (const k of [0, 1]) on(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 18).rotateX(Math.PI / 2), L.headMat, s * (0.52 + k * 0.12), 0.89, 1, 0.02, 0.008);
      on(new THREE.BoxGeometry(0.34, 0.018, 0.02), L.drlMat, s * 0.62, 0.8, 1, 0.02, 0.006);
      on(new THREE.BoxGeometry(0.07, 0.07, 0.02), ind, s * 0.765, 0.885, 1, 0.02, 0.008);
      on(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16).rotateX(Math.PI / 2), L.headMat, s * 0.62, 0.62, 1, 0.02, 0.005);
    }
  },
  back: ({ on, flat, add, m, L, W }) => {
    // the tailgate (its outer face at z = 2.635) carries the plate's neighbours: tall lamp
    // clusters at each corner, set into it; the plate sits on the body below the bed
    flat(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: plateTexture('TS 09 UB 3092'), roughness: 0.5 }), 0, 0.64, -1, 0.005);
    add(new THREE.BoxGeometry(1.76, 0.12, 0.16), m.satin, 0, 0.47, 2.66); // step bumper
    const face = 2.635;
    for (const s of [-1, 1]) {
      const ind = s < 0 ? L.indMat.left : L.indMat.right, x = s * (W / 2 - 0.08);
      add(new THREE.BoxGeometry(0.1, 0.14, 0.03), L.tailMat, x, 1.1, face + 0.004 - 0.015);
      add(new THREE.BoxGeometry(0.1, 0.08, 0.03), ind, x, 0.98, face + 0.004 - 0.015);
      add(new THREE.BoxGeometry(0.1, 0.07, 0.03), L.revMat, x, 0.89, face + 0.004 - 0.015);
    }
    add(new THREE.BoxGeometry(0.3, 0.025, 0.03), L.tailMat, 0, 1.68, 0.76); // high-level brake light in the cab's back window
  },
  extras: ({ add, m, W, L }) => {
    // the load bed: side walls, front wall, tailgate, a dark liner on the floor, rail caps
    const liner = new THREE.MeshStandardMaterial({ color: '#202124', roughness: 0.9 });
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.07, 0.4, 1.78), m.paint, s * (W / 2 - 0.035), 1.02, 1.71);
      add(new THREE.BoxGeometry(0.09, 0.03, 1.8), m.plastic, s * (W / 2 - 0.035), 1.235, 1.71);
      add(new THREE.BoxGeometry(0.06, 0.06, 1.5), m.satin, s * (W / 2 + 0.02), 0.36, -0.2); // side step
    }
    add(new THREE.BoxGeometry(W - 0.02, 0.4, 0.07), m.paint, 0, 1.02, 0.855);
    add(new THREE.BoxGeometry(W - 0.02, 0.4, 0.07), m.paint, 0, 1.02, 2.6);
    add(new THREE.BoxGeometry(0.5, 0.05, 0.02), m.chrome, 0, 1.12, 2.637);
    add(new THREE.BoxGeometry(W - 0.15, 0.015, 1.7), liner, 0, 0.83, 1.72);
  },
};

// ---------- the motorbike ----------
// A 150 cc commuter with its rider. The front wheel, fork, headlamp, handlebar, mirrors and
// instruments turn together about the steering head; the whole bike and rider lean into bends
// (game.js leans `body`, which the wheels are part of).
function bikeWheel(mats, front) {
  const spin = new THREE.Group();
  const R = 0.31;
  const prof = [[0.235, -0.04], [0.27, -0.048], [0.3, -0.04], [R, -0.02], [R + 0.002, 0], [R, 0.02], [0.3, 0.04], [0.27, 0.048], [0.235, 0.04]].map(([r, y]) => new THREE.Vector2(r, y));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(prof, 26), mats.tyre);
  tyre.rotation.z = Math.PI / 2;
  spin.add(tyre);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.014, 6, 28), mats.rim);
  rim.rotation.y = Math.PI / 2;
  spin.add(rim);
  for (let k = 0; k < 6; k++) {
    // six-spoke alloy
    const a = (k * Math.PI) / 3;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.024), mats.rim);
    sp.position.set(0, Math.cos(a) * 0.12, Math.sin(a) * 0.12);
    sp.rotation.x = a;
    spin.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 14), mats.rim);
  hub.rotation.z = Math.PI / 2;
  spin.add(hub);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(front ? 0.13 : 0.11, front ? 0.13 : 0.11, 0.008, 22), mats.disc);
  disc.rotation.z = Math.PI / 2;
  disc.position.x = front ? -0.05 : 0.05;
  spin.add(disc);
  return spin;
}

function createBike(color) {
  const S = specOf('bike'), R = S.wheelR, half = S.wheelbase / 2;
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const m = materials(color);
  const mats = wheelMaterials();
  const dark = new THREE.MeshStandardMaterial({ color: '#2b2d31', metalness: 0.4, roughness: 0.55 });
  const leather = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.85 });
  const L = lampMaterials();
  const put = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz);
    parent.add(o);
    return o;
  };
  const add = (...a) => put(body, ...a);
  // a tube between two points
  const tube = (parent, r, mat, a, b) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 10), mat);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    parent.add(o);
    return o;
  };
  const shape = (draw) => { const s = new THREE.Shape(); draw(s); return s; };

  // fuel tank, side panels, seat and tail cowl (side profiles, x forward)
  const tank = profileMesh(shape((s) => {
    s.moveTo(0.4, 0.86);
    s.quadraticCurveTo(0.38, 1.04, 0.18, 1.1);
    s.quadraticCurveTo(-0.05, 1.12, -0.2, 1.02);
    s.lineTo(-0.22, 0.86);
    s.lineTo(0.4, 0.86);
  }), 0.34, m.paint, 0.07, 3);
  body.add(tank);
  add(new THREE.BoxGeometry(0.25, 0.17, 0.3), m.paint, 0, 0.8, 0.3); // side panels
  const seatMesh = profileMesh(shape((s) => {
    s.moveTo(-0.18, 1.0);
    s.quadraticCurveTo(-0.5, 0.96, -0.86, 0.99);
    s.quadraticCurveTo(-0.96, 0.98, -0.95, 0.9);
    s.lineTo(-0.2, 0.88);
    s.lineTo(-0.18, 1.0);
  }), 0.27, leather, 0.05, 2);
  body.add(seatMesh);
  const cowl = shape((s) => {
    s.moveTo(-0.72, 0.9);
    s.lineTo(-1.0, 0.97);
    s.quadraticCurveTo(-1.04, 0.93, -1.02, 0.88);
    s.lineTo(-0.76, 0.82);
    s.lineTo(-0.72, 0.9);
  });
  body.add(profileMesh(cowl, 0.2, m.paint, 0.03, 2));
  // tail lamp set into the cowl's back face, the number plate below it on the hugger
  const tq = seat(cowl, 0.92, -1, 0.03, 0.004);
  add(new THREE.BoxGeometry(0.12, 0.05, 0.03), L.tailMat, 0, 0.92, tq.z, tq.tilt);
  add(new THREE.BoxGeometry(0.14, 0.02, 0.34), m.plastic, 0, 0.8, 0.98, -0.35); // rear hugger
  const plate = new THREE.MeshStandardMaterial({ map: plateTexture('TS 09 EK 2207', { bike: true }), roughness: 0.5 });
  add(new THREE.PlaneGeometry(0.2, 0.12), plate, 0, 0.72, 1.11, 0.15);
  add(new THREE.BoxGeometry(0.22, 0.14, 0.012), m.plastic, 0, 0.72, 1.104, 0.15);
  // rear indicators: amber lenses at the ends of short stalks beside the plate
  for (const s of [-1, 1]) {
    tube(body, 0.012, m.plastic, [s * 0.04, 0.83, 1.0], [s * 0.15, 0.83, 1.0]);
    add(new THREE.BoxGeometry(0.05, 0.035, 0.045), s < 0 ? L.indMat.left : L.indMat.right, s * 0.17, 0.83, 1.0);
  }

  // engine, cylinder with cooling fins, exhaust and silencer, frame, swingarm, shocks, pegs
  add(new THREE.BoxGeometry(0.26, 0.26, 0.36), dark, 0, 0.42, 0.04);
  const cyl = add(new THREE.BoxGeometry(0.2, 0.2, 0.18), m.satin, 0, 0.62, -0.18, -0.45);
  for (let k = 0; k < 5; k++) put(cyl, new THREE.BoxGeometry(0.24, 0.012, 0.22), m.satin, 0, -0.08 + k * 0.04, 0);
  tube(body, 0.035, m.chrome, [0.06, 0.52, -0.22], [0.15, 0.32, 0.1]);
  tube(body, 0.035, m.chrome, [0.15, 0.32, 0.1], [0.17, 0.42, 0.42]);
  const muffler = tube(body, 0.055, m.chrome, [0.17, 0.42, 0.38], [0.18, 0.52, 0.82]);
  muffler.material = m.chrome;
  tube(body, 0.03, dark, [0, 1.0, -0.5], [0, 0.6, -0.08]); // down tube
  tube(body, 0.025, dark, [0, 1.02, -0.48], [0, 0.88, 0.3]); // backbone under the tank and seat
  for (const s of [-1, 1]) {
    tube(body, 0.022, dark, [s * 0.09, 0.4, 0.16], [s * 0.08, R, half]); // swingarm
    tube(body, 0.026, m.chrome, [s * 0.11, 0.36, 0.56], [s * 0.11, 0.86, 0.42]); // shock
    tube(body, 0.014, m.satin, [s * 0.06, 0.36, 0.0], [s * 0.2, 0.36, 0.0]); // footpeg
  }
  // rear wheel, rear mudguard
  const rearSpin = bikeWheel(mats, false);
  const rearHold = new THREE.Group();
  rearHold.position.set(0, R, half);
  rearHold.add(rearSpin);
  body.add(rearHold);
  put(rearHold, new THREE.TorusGeometry(R + 0.04, 0.02, 4, 16, Math.PI * 0.55), m.plastic, 0, 0, 0, 0, Math.PI / 2, Math.PI * 0.05);

  // the steering: fork, front wheel and mudguard, headlamp nacelle, handlebar, instruments
  const head = new THREE.Group(); // pivots about the steering head
  head.position.set(0, R, -0.5);
  body.add(head);
  const frontSpin = bikeWheel(mats, true);
  const frontHold = new THREE.Group();
  frontHold.position.set(0, 0, -(half - 0.5));
  frontHold.add(frontSpin);
  head.add(frontHold);
  put(frontHold, new THREE.TorusGeometry(R + 0.03, 0.02, 4, 16, Math.PI * 0.5), m.paint, 0, 0, 0, 0, Math.PI / 2, Math.PI * 0.25);
  for (const s of [-1, 1]) tube(head, 0.024, m.chrome, [s * 0.075, 0, -(half - 0.5)], [s * 0.075, 0.7, 0.02]);
  // headlamp nacelle with the lens seated in its front face
  const nacelle = shape((s) => {
    s.moveTo(0.18, 0.5);
    s.quadraticCurveTo(0.24, 0.62, 0.17, 0.74);
    s.lineTo(0.02, 0.76);
    s.lineTo(0.02, 0.5);
    s.lineTo(0.18, 0.5);
  });
  const nac = profileMesh(nacelle, 0.24, m.paint, 0.04, 2);
  head.add(nac);
  const nq = seat(nacelle, 0.62, 1, 0.02, 0.006);
  put(head, new THREE.CylinderGeometry(0.065, 0.065, 0.02, 22).rotateX(Math.PI / 2), L.headMat, 0, 0.62, nq.z, nq.tilt);
  const dq = seat(nacelle, 0.545, 1, 0.012, 0.005);
  put(head, new THREE.BoxGeometry(0.12, 0.012, 0.012), L.drlMat, 0, 0.545, dq.z, dq.tilt);
  // front indicators on stalks either side of the nacelle
  for (const s of [-1, 1]) {
    tube(head, 0.011, m.plastic, [s * 0.1, 0.56, -0.08], [s * 0.2, 0.56, -0.08]);
    put(head, new THREE.BoxGeometry(0.05, 0.035, 0.045), s < 0 ? L.indMat.left : L.indMat.right, s * 0.22, 0.56, -0.08);
  }
  // handlebar, grips, levers, mirrors
  tube(head, 0.016, m.satin, [-0.33, 0.8, 0.14], [0.33, 0.8, 0.14]);
  for (const s of [-1, 1]) {
    tube(head, 0.022, leather, [s * 0.24, 0.8, 0.14], [s * 0.36, 0.8, 0.14]);
    tube(head, 0.008, m.satin, [s * 0.15, 0.81, 0.11], [s * 0.3, 0.8, 0.06]);
    tube(head, 0.008, m.satin, [s * 0.2, 0.8, 0.14], [s * 0.26, 1.02, 0.18]);
    put(head, new THREE.CylinderGeometry(0.055, 0.055, 0.015, 16), dark, s * 0.27, 1.05, 0.19, Math.PI / 2 - 0.2);
  }
  // instruments: a speedometer pod facing the rider (drawn by gauges.draw below)
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 256;
  gaugeCanvas.height = 128;
  const gaugeTex = new THREE.CanvasTexture(gaugeCanvas);
  gaugeTex.colorSpace = THREE.SRGBColorSpace;
  put(head, new THREE.BoxGeometry(0.22, 0.12, 0.05), dark, 0, 0.82, 0.08, -0.6);
  put(head, new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshBasicMaterial({ map: gaugeTex }), 0, 0.825, 0.107, -0.6);
  const gctx = gaugeCanvas.getContext('2d');
  let lastDraw = 0;
  const gauges = {
    draw(st, now) {
      if (now - lastDraw < 120) return;
      lastDraw = now;
      const g = gctx;
      g.fillStyle = '#0b0d10';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#e8f0f6';
      g.font = 'bold 64px sans-serif';
      g.textAlign = 'center';
      g.fillText(String(Math.round(st.kmh)), 128, 78);
      g.font = '18px sans-serif';
      g.fillStyle = '#8fa3b3';
      g.fillText('km/h', 128, 104);
      g.fillStyle = '#ffb020';
      g.fillText(st.gear, 220, 40);
      // rev bar across the top
      const r = Math.min(1, st.rpm / S.redline);
      g.fillStyle = r > 0.85 ? '#ff4a3a' : '#3fd0ff';
      g.fillRect(16, 10, 224 * r, 8);
      if (st.blinkLeft) { g.fillStyle = '#25d366'; g.fillText('◀', 26, 46); }
      if (st.blinkRight) { g.fillStyle = '#25d366'; g.fillText('▶', 230, 70); }
      gaugeTex.needsUpdate = true;
    },
  };

  // the rider: helmet, jacket, jeans, gloves on the grips, feet on the pegs
  const rider = new THREE.Group();
  body.add(rider);
  const jacket = new THREE.MeshStandardMaterial({ color: '#2d3440', roughness: 0.8 });
  const jeans = new THREE.MeshStandardMaterial({ color: '#2c3e5a', roughness: 0.85 });
  const helmet = new THREE.MeshPhysicalMaterial({ color: '#eef0f2', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  const visor = new THREE.MeshPhysicalMaterial({ color: '#0d1116', roughness: 0.04, metalness: 0.5, clearcoat: 1 });
  const trimBlack = new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.6 });
  const skin = new THREE.MeshStandardMaterial({ color: randomSkin(), roughness: 0.8 });
  put(rider, new THREE.BoxGeometry(0.38, 0.52, 0.24), jacket, 0, 1.3, 0.22, -0.32);
  put(rider, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), skin, 0, 1.58, 0.12);
  // a full-face helmet: a shell longer front to back, a smoked visor across the front, the chin
  // bar below it, a black rim round the neck, visor pivots, a rear vent and a stripe over the
  // top in the bike's colour (Sphere angles: phi 3/2 pi faces forward, -z)
  const hel = new THREE.Group();
  hel.position.set(0, 1.69, 0.08);
  hel.scale.set(0.96, 1, 1.12);
  rider.add(hel);
  const HR = 0.15, F = Math.PI * 1.5;
  put(hel, new THREE.SphereGeometry(HR, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.6), helmet, 0, 0, 0); // shell, down to below the ears
  put(hel, new THREE.SphereGeometry(HR + 0.003, 28, 10, F - 0.82, 1.64, Math.PI * 0.4, Math.PI * 0.2), visor, 0, 0, 0); // visor
  put(hel, new THREE.SphereGeometry(HR, 24, 6, F - 0.95, 1.9, Math.PI * 0.6, Math.PI * 0.14), helmet, 0, 0, 0); // chin bar
  put(hel, new THREE.CylinderGeometry(HR * 0.93, HR * 0.86, 0.035, 24, 1, true), trimBlack, 0, -HR * 0.38, 0).material.side = THREE.DoubleSide; // rim round the neck
  for (const sx of [-1, 1]) put(hel, new THREE.CylinderGeometry(0.018, 0.018, 0.01, 12), trimBlack, sx * (HR + 0.002), 0.005, -0.02, 0, 0, Math.PI / 2); // visor pivots
  put(hel, new THREE.BoxGeometry(0.05, 0.02, 0.05), trimBlack, 0, HR * 0.62, HR * 0.72, -0.7); // rear vent
  put(hel, new THREE.TorusGeometry(HR + 0.002, 0.011, 6, 36, Math.PI - 0.62).rotateZ(0.42), m.paint, 0, 0, 0, 0, Math.PI / 2); // stripe, from above the visor to the nape
  for (const s of [-1, 1]) {
    tube(rider, 0.05, jacket, [s * 0.19, 1.48, 0.2], [s * 0.24, 1.2, -0.05]); // upper arm
    tube(rider, 0.045, jacket, [s * 0.24, 1.2, -0.05], [s * 0.3, 1.1, -0.32]); // forearm to the grip
    put(rider, new THREE.SphereGeometry(0.045, 10, 8), leather, s * 0.31, 1.1, -0.35);
    tube(rider, 0.075, jeans, [s * 0.11, 1.02, 0.25], [s * 0.17, 0.72, -0.12]); // thigh
    tube(rider, 0.06, jeans, [s * 0.17, 0.72, -0.12], [s * 0.15, 0.4, 0.02]); // shin
    put(rider, new THREE.BoxGeometry(0.09, 0.08, 0.24), leather, s * 0.15, 0.37, -0.02);
  }

  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const blob = shadowBlob(2.5, 0.95);
  blob.castShadow = false;
  root.add(blob);
  const dummy = new THREE.Object3D(); // the car's steering wheel and cabin floor: none here
  const floor = new THREE.Object3D();
  return {
    root, body, paint: m.paint,
    // the front "wheel" the game steers is the whole steering head
    wheels: [{ steer: head, spin: frontSpin, front: true, bikeHead: true }, { steer: rearHold, spin: rearSpin, front: false }],
    interior: { group: new THREE.Group(), wheelSpin: dummy, floor, gauges, display: { draw() {} } },
    lights: { headMat: L.headMat, tailMat: L.tailMat, indMat: L.indMat, revMat: L.revMat },
    setColor(c) { m.paint.color.set(c); },
    setCockpit(on) { rider.visible = !on; },
  };
}
