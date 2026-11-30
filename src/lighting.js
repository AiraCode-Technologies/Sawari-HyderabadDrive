import * as THREE from 'three';

// Time of day: sun, sky, fog and exposure, plus everything that lights up after
// dark — street lamps (with glow and pools of light on the road), lit windows,
// the player's headlights and the lamps of the traffic around.
export const TIMES = {
  morning: { label: 'Morning', clock: 8.25, sun: [-0.72, 0.42, 0.3], sunColor: '#ffdcae', sunI: 2.5, hemi: ['#e3e8ee', '#7a705a', 0.85], top: '#6c9fd0', horizon: '#efdcc4', ground: '#7d7356', fog: ['#e6dccd', 240, 1050], exposure: 1.0, lamps: 0, windows: 0 },
  noon: { label: 'Midday', clock: 12.5, sun: [-0.55, 0.78, 0.42], sunColor: '#fff0d4', sunI: 2.9, hemi: ['#dfe9f2', '#7f7458', 0.95], top: '#5d97cf', horizon: '#d9e3e8', ground: '#7d7356', fog: ['#d9e3e8', 260, 1100], exposure: 1.05, lamps: 0, windows: 0 },
  evening: { label: 'Evening', clock: 18.4, sun: [0.82, 0.2, -0.25], sunColor: '#ffa860', sunI: 1.7, hemi: ['#f0c8a6', '#4f4436', 0.55], top: '#35558a', horizon: '#f39b62', ground: '#4d4334', fog: ['#c98d6c', 200, 950], exposure: 1.08, lamps: 0.75, windows: 0.55 },
  night: { label: 'Night', clock: 21.5, sun: [0.3, 0.75, 0.35], sunColor: '#9fb4dc', sunI: 0.28, hemi: ['#4a5878', '#1a1a20', 0.32], top: '#04060d', horizon: '#1c2536', ground: '#0f0f12', fog: ['#121824', 90, 650], exposure: 1.15, lamps: 1, windows: 1 },
};

function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

export class Lighting {
  constructor(game, tod) {
    this.game = game;
    this.t = TIMES[tod] || TIMES.noon;
    this.dark = this.t.lamps > 0;
    this.headlights = this.dark;
    const { scene, sun, sky, worldGroup, renderer } = game;
    const t = this.t;
    sun.color.set(t.sunColor);
    sun.intensity = t.sunI;
    game.sunDir.set(...t.sun).normalize();
    this.hemi = game.hemi;
    this.hemi.color.set(t.hemi[0]);
    this.hemi.groundColor.set(t.hemi[1]);
    this.hemi.intensity = t.hemi[2];
    for (const s of [sky, game.envDome]) {
      if (!s) continue;
      s.material.uniforms.top.value.set(t.top);
      s.material.uniforms.horizon.value.set(t.horizon);
      s.material.uniforms.ground.value.set(t.ground);
    }
    scene.fog.color.set(t.fog[0]);
    scene.fog.near = t.fog[1];
    scene.fog.far = t.fog[2];
    renderer.toneMappingExposure = t.exposure;

    // windows and street lamps
    for (const m of worldGroup.userData.nightWindows || []) m.emissiveIntensity = t.windows * 0.9;
    const lampMat = worldGroup.userData.lampMat;
    if (lampMat && this.dark) {
      lampMat.emissive.set('#ffd9a0');
      lampMat.emissiveIntensity = 2.2;
    }
    const tex = this.dark ? glowTexture() : null;
    const lamps = worldGroup.userData.lamps || [];
    if (this.dark && lamps.length) {
      // halos round each lamp head
      const pos = new Float32Array(lamps.length * 3);
      lamps.forEach((l, i) => pos.set([l[0], l[2] - 0.15, -l[1]], i * 3));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const halo = new THREE.Points(g, new THREE.PointsMaterial({ size: 5, map: tex, color: '#ffcf8a', transparent: true, opacity: 0.85 * t.lamps, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      halo.frustumCulled = false;
      scene.add(halo);
      // warm pools of light on the street below each lamp
      const pool = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color('#ffb85c').multiplyScalar(0.42 * t.lamps), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }),
        lamps.length,
      );
      const m = new THREE.Matrix4();
      lamps.forEach((l, i) => {
        const h = game.index.standAt(l[0], l[1]);
        m.makeTranslation(l[0], h + 0.06, -l[1]);
        pool.setMatrixAt(i, m);
      });
      pool.frustumCulled = false;
      scene.add(pool);
      this.extra = [halo, pool];
    }

    // the player's headlights: two spot lamps (kept, with intensity 0 when off)
    if (this.dark) {
      this.beams = [];
      // from the vehicle's own headlamps (one on the motorbike)
      for (const [bx, by, bz] of game.spec?.beams || [[-0.62, 0.72, -2.0], [0.62, 0.72, -2.0]]) {
        const spot = new THREE.SpotLight('#fff3dc', 0, 70, 0.42, 0.55, 1.4);
        spot.position.set(bx, by, bz);
        spot.target.position.set(bx * 1.45, 0, bz - 20);
        game.car.root.add(spot, spot.target);
        this.beams.push(spot);
      }
      // traffic lamps: white pairs in front, red pairs behind
      this.maxLamps = 400;
      // each glow sits on a real lamp of the vehicle and is as big as that lamp allows (a
      // scooter's small headlamp, a bus's broad one): sizes per point, in metres
      const mk = (color) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.maxLamps * 3), 3));
        g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(this.maxLamps), 1));
        g.setDrawRange(0, 0);
        const mat = new THREE.ShaderMaterial({
          uniforms: { map: { value: tex }, color: { value: new THREE.Color(color) }, scale: { value: 400 } },
          vertexShader: 'attribute float size; uniform float scale; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
          fragmentShader: 'uniform sampler2D map; uniform vec3 color; void main() { vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(color * t.rgb, t.a); }',
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const p = new THREE.Points(g, mat);
        p.frustumCulled = false;
        scene.add(p);
        return p;
      };
      this.front = mk('#fff1d6');
      this.rear = mk('#ff3020');
    }
    this.setHeadlights(this.headlights);
  }

  setHeadlights(on) {
    this.headlights = on;
    const c = this.game.car.lights;
    c.headMat.emissive.set(on ? '#fff6e0' : '#c9d4de');
    c.headMat.emissiveIntensity = on ? 2.2 : 0.6;
    for (const b of this.beams || []) b.intensity = on ? 90 : 0;
  }

  update() {
    if (!this.front) return;
    const vs = this.game.traffic.vehicles;
    const F = this.front.geometry.attributes, Rr = this.rear.geometry.attributes;
    let nf = 0, nr = 0;
    // perspective scale for the glow sizes (as three.js does for points: half the canvas height)
    const sc = this.game.renderer.domElement.height / 2 / Math.tan((this.game.camera.fov * Math.PI) / 360);
    this.front.material.uniforms.scale.value = this.rear.material.uniforms.scale.value = sc;
    for (const v of vs) {
      if (!v.lamps || nf + v.lamps.front.length > this.maxLamps || nr + v.lamps.rear.length > this.maxLamps) continue;
      const hd = (v.visHeading ?? v.heading) + (v.yawOff || 0);
      const fx = Math.sin(hd), fy = Math.cos(hd), rx = fy, ry = -fx;
      // lamp positions in the vehicle's own frame (forward = -z, right = +x): exactly on its lamps
      for (const [lx, ly, lz, ls] of v.lamps.front) {
        F.position.array.set([v.x + fx * -lz + rx * lx, v.h + ly, -(v.y + fy * -lz + ry * lx)], nf * 3);
        F.size.array[nf++] = ls * 2.8; // (a car: about the same glow as before; a scooter smaller, a bus larger)
      }
      for (const [lx, ly, lz, ls] of v.lamps.rear) {
        Rr.position.array.set([v.x + fx * -lz + rx * lx, v.h + ly, -(v.y + fy * -lz + ry * lx)], nr * 3);
        Rr.size.array[nr++] = ls * 2.0;
      }
    }
    this.front.geometry.setDrawRange(0, nf);
    this.rear.geometry.setDrawRange(0, nr);
    F.position.needsUpdate = F.size.needsUpdate = Rr.position.needsUpdate = Rr.size.needsUpdate = true;
  }
}
