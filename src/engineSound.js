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
    this.wph = 0;
    this.phase = 0;
    this.next = 1;
    this.cyl = 0;
    this.rpm = 850;
    this.load = 0;
    this.seed = 12345;
    this.P = []; // active pulses: [age in samples, amplitude, decay, noise weight]
    for (let i = 0; i < 24; i++) this.P.push([1e9, 0, 1, 0]);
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
    slot[0] = 0; slot[1] = a; slot[2] = decay; slot[3] = noise;
    this.k = (this.k + 1) % this.P.length;
    this.cyl = (this.cyl + 1) % this.imb.length;
  }
  process(inputs, outputs, params) {
    const out = outputs[0][0];
    const sr = sampleRate;
    const rpmT = params.rpm[0], loadT = params.load[0];
    const rise = 0.00025 * sr, echo = Math.round(0.0042 * sr);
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
        if (te > 0) s -= 0.38 * p[1] * (Math.exp(-te / (p[2] * 1.4)) - Math.exp(-te / rise));
        p[0] = t + 1;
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
  diesel: { label: 'Diesel', opts: { decayK: 1.5, noiseAdd: 0.45, imb: [1.0, 0.8, 1.12, 0.88] }, pipe: 75, pipeGain: 6, muffler: 330, open: 0.7, gain: 1.05 },
  v8: { label: 'V8 muscle', opts: { cyls: 8, imb: [1.15, 0.85, 1.05, 0.9, 1.2, 0.8, 1.0, 0.95], gaps: [0.78, 1.22, 1.0, 1.0, 0.86, 1.14, 1.08, 0.92], decayK: 1.3 }, pipe: 65, pipeGain: 8, muffler: 380, open: 1.2, gain: 1.25 },
  sport: { label: 'Sporty turbo', opts: { decayK: 0.8, noiseAdd: 0.1 }, pipe: 150, pipeGain: 6, muffler: 600, open: 1.5, gain: 1.05 },
  thumper: { label: 'Single-cylinder thumper', opts: { cyls: 1, imb: [1.4], decayK: 1.8 }, pipe: 85, pipeGain: 7, muffler: 360, open: 1, gain: 1.15 },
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
  const grit = ctx.createWaveShaper();
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(1.6 * x) / Math.tanh(1.6); }
  grit.curve = c; grit.oversample = '2x';
  // the muffler: closed and soft at idle, opening up with throttle and revs
  const muffler = ctx.createBiquadFilter();
  muffler.type = 'lowpass'; muffler.frequency.value = 400; muffler.Q.value = 0.8;
  const level = ctx.createGain();
  level.gain.value = 0;
  node.connect(hp).connect(pipe).connect(grit).connect(muffler).connect(level).connect(dest);
  const P = node.parameters;
  return {
    node,
    stop() {
      node.disconnect();
      level.disconnect();
    },
    set({ rpm, load, r, overrun, shifting, inside, t }) {
      P.get('rpm').setTargetAtTime(rpm, t, 0.02);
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
