// The engine of a 1.2 L four-cylinder petrol car, made the way a real one makes its
// sound: as a train of combustion pulses, not as steady tones.
//
// A four-stroke four-cylinder fires twice per crank turn, so pulses arrive at rpm / 30
// per second (28 a second at idle, about 200 at the redline). Each pulse is a short
// pressure burst: a fast rise, a decay of a few milliseconds, some combustion noise that
// grows with throttle, and a weaker, inverted echo from the exhaust pipe. The four
// cylinders are never quite equal and never fire at exactly even intervals, which gives
// the lumpy idle and the low rumble real engines have. The pulse train then goes through
// the exhaust: a resonance and a muffler that opens up with throttle and revs.
//
// The pulses are generated sample by sample in an AudioWorklet, from a source string
// (no extra file to serve). Browsers without AudioWorklet keep the older tone engine.

const PROCESSOR = `
class SawariEngine extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 850, minValue: 0, maxValue: 9000, automationRate: 'k-rate' },
      { name: 'load', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.cyls = o.cyls || 4;              // cylinders (firing rate = rpm * cyls / 120)
    this.imb = o.imb || [1.0, 0.84, 1.09, 0.91]; // each cylinder a little different
    this.gaps = o.gaps || null;           // uneven firing intervals (a V8's burble)
    this.decayK = o.decayK || 1;          // longer, slower pulses for big or diesel engines
    this.noiseAdd = o.noiseAdd || 0;      // diesel clatter
    this.whine = o.whine || 0;            // electric motor: a tone instead of pulses
    this.echoMs = o.echoMs || 4.2;        // exhaust pipe length: the delay of its reflection
    this.echoGain = o.echoGain ?? 0.38;   // and how strong it comes back
    this.knock = o.knock || 0;            // diesel: a hard metallic clack at each injection
    this.turbo = o.turbo || 0;            // turbo whistle, spooling up with boost
    this.spool = 0; this.tph = 0; this.bov = 0; this.lastLoad = 0;
    this.wph = 0;
    this.phase = 0;
    this.next = 1;
    this.cyl = 0;
    this.rpm = 850;
    this.load = 0;
    this.seed = 12345;
    this.P = []; // active pulses: [age in samples, amplitude, decay, noise weight]
    for (let i = 0; i < 24; i++) this.P.push([1e9, 0, 1, 0, 0]);
    this.k = 0;
  }
  rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  fire(sr) {
    const r = Math.min(1, Math.max(0, (this.rpm - 850) / 5350));
    const L = this.load;
    // stronger with throttle; a closed throttle at speed still pops softly (overrun)
    const spread = 0.16 * (1 - r) + 0.05;
    const a = this.imb[this.cyl] * (1 - spread + 2 * spread * this.rnd()) * (0.32 + 0.68 * L);
    const f = (this.rpm * this.cyls) / 120;
    const decay = Math.min(0.0036, Math.max(0.0007, 0.3 / f)) * sr * this.decayK; // samples
    const noise = 0.22 + 0.55 * L + this.noiseAdd;
    const slot = this.P[this.k];
    slot[0] = 0; slot[1] = a; slot[2] = decay; slot[3] = noise; slot[4] = this.knock * (0.6 + 0.4 * L) * (0.8 + 0.4 * this.rnd());
    this.k = (this.k + 1) % this.P.length;
    this.cyl = (this.cyl + 1) % this.imb.length;
  }
  process(inputs, outputs, params) {
    const out = outputs[0][0];
    const sr = sampleRate;
    const rpmT = params.rpm[0], loadT = params.load[0];
    const rise = 0.00025 * sr, echo = Math.round(this.echoMs * 0.001 * sr), clack = 0.00018 * sr;
    for (let i = 0; i < out.length; i++) {
      this.rpm += (rpmT - this.rpm) * 0.0012;
      this.load += (loadT - this.load) * 0.0025;
      if (this.whine) {
        // electric: a motor whine that rises with speed, plus a softer octave above
        this.wph += (this.rpm / 6) / sr;
        const x = this.wph * 2 * Math.PI;
        out[i] = this.whine * (0.25 + 0.75 * this.load) * (Math.sin(x) + 0.35 * Math.sin(2 * x) + 0.12 * Math.sin(3.01 * x)) * 0.12;
        continue;
      }
      const f = (this.rpm * this.cyls) / 120;
      this.phase += f / sr;
      if (this.phase >= this.next) {
        this.phase -= this.next;
        // firing intervals wander a little, most at idle
        const r = Math.min(1, Math.max(0, (this.rpm - 850) / 5350));
        const j = 0.035 * (1 - r) + 0.006;
        this.next = (this.gaps ? this.gaps[this.cyl % this.gaps.length] : 1) + (this.rnd() * 2 - 1) * j;
        this.fire(sr);
      }
      let s = 0;
      for (const p of this.P) {
        const t = p[0];
        if (t > p[2] * 7 + echo) continue;
        // the pulse: a quick rise and an exponential decay, with combustion roughness
        if (t < p[2] * 7) {
          const env = Math.exp(-t / p[2]) - Math.exp(-t / rise);
          s += p[1] * env * (1 + p[3] * (this.rnd() * 2 - 1));
        }
        // the reflection from the end of the exhaust pipe: later, weaker, inverted
        const te = t - echo;
        if (te > 0) s -= this.echoGain * p[1] * (Math.exp(-te / (p[2] * 1.4)) - Math.exp(-te / rise));
        // diesel injection clatter: a very short, bright burst right at the start
        if (p[4] && t < clack * 8) s += p[4] * Math.exp(-t / clack) * (this.rnd() * 2 - 1);
        p[0] = t + 1;
      }
      if (this.turbo) {
        // the turbo spools up slowly with throttle and revs, whistles, and dumps with a
        // hiss (the blow-off valve) when the throttle snaps shut
        const r = Math.min(1, Math.max(0, (this.rpm - 1500) / 4500));
        this.spool += ((this.load * r) - this.spool) * (this.load > this.spool ? 0.00012 : 0.0006);
        if (this.lastLoad - this.load > 0.002 && this.spool > 0.3) this.bov = Math.max(this.bov, this.spool);
        this.lastLoad = this.load;
        this.tph += (1600 + this.spool * 5200) / sr;
        s += this.turbo * this.spool * this.spool * 0.05 * Math.sin(this.tph * 2 * Math.PI);
        if (this.bov > 0.001) { s += this.turbo * this.bov * 0.09 * (this.rnd() * 2 - 1); this.bov *= 0.99985; }
      }
      out[i] = s * 0.5;
    }
    return true;
  }
}
registerProcessor('sawari-engine', SawariEngine);
`;

// Engine voices. "petrol4" is the standard engine everyone has; the others come with the
// Engine sounds pack. Each is the same pulse model with a different engine behind it:
// cylinder count, firing pattern, pulse length, clatter, and the exhaust's note.
export const ENGINES = {
  petrol4: { label: 'Standard petrol', opts: {}, pipe: 95, pipeGain: 5, muffler: 420, open: 1, gain: 1 },
  // slow-revving, long pulses, a hard clack at every injection and a low turbo
  diesel: { label: 'Diesel', rpmK: 0.72, opts: { decayK: 1.7, noiseAdd: 0.3, knock: 0.55, echoMs: 6.5, echoGain: 0.3, turbo: 0.5, imb: [1.0, 0.8, 1.12, 0.88] }, pipe: 70, pipeGain: 4, body: [190, 7, 1.6], muffler: 300, open: 0.65, gain: 0.85, drive: 2.4 },
  // eight cylinders on a cross-plane crank: uneven pairs of firings give the lumpy burble;
  // a big, low-revving engine with a long pipe and a deep chest
  v8: { label: 'V8 muscle', rpmK: 0.78, opts: { cyls: 8, imb: [1.35, 0.7, 1.2, 0.75, 1.3, 0.7, 1.15, 0.8], gaps: [0.55, 1.45, 0.7, 1.3, 0.6, 1.4, 0.75, 1.25], decayK: 1.6, echoMs: 7.5, echoGain: 0.45 }, pipe: 55, pipeGain: 10, body: [110, 6, 1], muffler: 300, open: 1.1, gain: 0.5, drive: 3 },
  // high-revving, short pulses, a short free-flowing pipe with rasp, and a turbo whistle
  // with a blow-off hiss when you lift
  sport: { label: 'Sporty turbo', rpmK: 1.25, opts: { decayK: 0.6, noiseAdd: 0.15, echoMs: 2.4, echoGain: 0.5, turbo: 1, imb: [1.0, 0.95, 1.04, 0.97] }, pipe: 160, pipeGain: 5, body: [1300, 6, 1.4], muffler: 700, open: 1.8, gain: 1.05, drive: 2 },
  thumper: { label: 'Single-cylinder thumper', rpmK: 0.9, opts: { cyls: 1, imb: [1.4], decayK: 1.8, echoMs: 5.5 }, pipe: 85, pipeGain: 7, muffler: 360, open: 1, gain: 1.15 },
  electric: { label: 'Electric hum', opts: { whine: 1 }, pipe: 300, pipeGain: 0, muffler: 2400, open: 1, gain: 1.4 },
};

// Builds the engine and its exhaust, connected to `dest`. Resolves to an object with
// set({ rpm, load, r, overrun, t }) or to null when the browser cannot run worklets.
const loaded = new WeakSet();
export async function createPulseEngine(ctx, dest, type = 'petrol4') {
  if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return null;
  if (!loaded.has(ctx)) {
    const url = URL.createObjectURL(new Blob([PROCESSOR], { type: 'application/javascript' }));
    try {
      await ctx.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    loaded.add(ctx);
  }
  const V = ENGINES[type] || ENGINES.petrol4;
  const node = new AudioWorkletNode(ctx, 'sawari-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: V.opts });
  // the pulses all push one way: take out the offset and the sub-audible thump
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass'; hp.frequency.value = 28; hp.Q.value = 0.7;
  // the exhaust's own resonance: the deep, round note of a small car's pipe
  const pipe = ctx.createBiquadFilter();
  pipe.type = 'peaking'; pipe.frequency.value = V.pipe; pipe.Q.value = 1.2; pipe.gain.value = V.pipeGain;
  // a little grit when worked hard
  // the engine's body: a boxy diesel block, a V8's chest, a sports exhaust's rasp
  const body = ctx.createBiquadFilter();
  body.type = 'peaking';
  [body.frequency.value, body.gain.value, body.Q.value] = V.body || [400, 0, 1];
  const grit = ctx.createWaveShaper();
  const n = 1024, c = new Float32Array(n), d = V.drive || 1.6;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(d * x) / Math.tanh(d); }
  grit.curve = c; grit.oversample = '2x';
  // the muffler: closed and soft at idle, opening up with throttle and revs
  const muffler = ctx.createBiquadFilter();
  muffler.type = 'lowpass'; muffler.frequency.value = 400; muffler.Q.value = 0.8;
  const level = ctx.createGain();
  level.gain.value = 0;
  node.connect(hp).connect(pipe).connect(body).connect(grit).connect(muffler).connect(level).connect(dest);
  const P = node.parameters;
  return {
    node,
    stop() {
      node.disconnect();
      level.disconnect();
    },
    set({ rpm, load, r, overrun, shifting, inside, t }) {
      P.get('rpm').setTargetAtTime(rpm * (V.rpmK || 1), t, 0.02);
      P.get('load').setTargetAtTime(load, t, 0.03);
      pipe.frequency.setTargetAtTime(V.pipe + r * 110, t, 0.1);
      muffler.frequency.setTargetAtTime((overrun ? V.muffler * 0.8 : V.muffler) + (load * 1400 + r * 1600) * V.open, t, 0.06);
      const g = (0.7 + load * 0.3 + r * 0.4) * (overrun ? 0.75 : 1) * (shifting ? 0.6 : 1) * (inside ? 0.85 : 1) * V.gain;
      level.gain.setTargetAtTime(g * GAIN, t, shifting ? 0.03 : 0.08);
    },
  };
}

// overall loudness: measured to match the older tone engine over a drive (idle, a
// full-throttle pull, a gear change, cruising and coasting)
const GAIN = 0.22;

// A short rev of an engine voice on the start page, so players can hear it before choosing.
let previewCtx = null, previewing = null;
export async function previewEngine(type) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  previewCtx = previewCtx || new AC();
  await previewCtx.resume?.();
  previewing?.stop();
  const out = previewCtx.createGain();
  out.gain.value = 0.9;
  out.connect(previewCtx.destination);
  const e = await createPulseEngine(previewCtx, out, type);
  if (!e) return;
  previewing = e;
  const t0 = previewCtx.currentTime;
  // idle, a blip of the throttle up to 4,500 rpm, and back down
  const steps = [[0, 900, 0.1], [0.5, 4500, 1], [1.4, 4500, 0.6], [1.6, 1000, 0], [2.4, 900, 0.1]];
  for (const [dt, rpm, load] of steps) {
    const r = Math.min(1, Math.max(0, (rpm - 850) / 5350));
    setTimeout(() => e.set({ rpm, load, r, overrun: load === 0, shifting: false, inside: false, t: previewCtx.currentTime }), dt * 1000);
  }
  setTimeout(() => { if (previewing === e) { e.stop(); previewing = null; } }, 3000);
  return t0;
}
