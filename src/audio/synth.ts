const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Standard tuning, low E first. */
export const OPEN_STRINGS = [40, 45, 50, 55, 59, 64];

/** An electric guitar without recordings: every string is computed, then sent through pickup, amplifier, echo and room. */
export class Synth {
  private context?: AudioContext;
  private clean!: GainNode;
  private dirty!: GainNode;
  private master!: GainNode;
  private readonly notes = new Map<number, AudioBuffer>();

  /** Must first be called from a click, tap or key press. */
  start(): AudioContext {
    if (!this.context) this.context = this.build(new AudioContext());
    if (this.context.state === 'suspended') void this.context.resume();
    return this.context;
  }

  private build(context: AudioContext): AudioContext {
    const limiter = new DynamicsCompressorNode(context, { threshold: -16, ratio: 6, release: 0.25 });
    this.master = new GainNode(context, { gain: 0.55 });
    this.master.connect(limiter).connect(context.destination);

    const amplifier = new GainNode(context, { gain: 1 });
    amplifier.connect(this.master);
    this.clean = new GainNode(context, { gain: 1 });
    this.clean.connect(amplifier);

    this.dirty = new GainNode(context, { gain: 14 });
    const curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 3.2));
    this.dirty
      .connect(new BiquadFilterNode(context, { type: 'highpass', frequency: 110 }))
      .connect(new WaveShaperNode(context, { curve, oversample: '4x' }))
      .connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 3600, Q: 0.6 }))
      .connect(new GainNode(context, { gain: 0.24 }))
      .connect(amplifier);

    // A slow echo and a long room, for the ambient side of his music.
    const echo = new DelayNode(context, { delayTime: 0.43, maxDelayTime: 1 });
    const again = new GainNode(context, { gain: 0.38 });
    const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: 2100 });
    const echoes = new GainNode(context, { gain: 0.34 });
    amplifier.connect(echo).connect(dull).connect(again).connect(echo);
    dull.connect(echoes).connect(this.master);

    const length = context.sampleRate * 3.6;
    const impulse = context.createBuffer(2, length, context.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
    const room = new GainNode(context, { gain: 0.3 });
    amplifier.connect(room).connect(new ConvolverNode(context, { buffer: impulse })).connect(this.master);
    return context;
  }

  /** One plucked string, worked out sample by sample the first time a note is needed (Karplus and Strong, 1983). */
  private plucked(context: AudioContext, midi: number): AudioBuffer {
    const known = this.notes.get(midi);
    if (known) return known;
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.floor(rate * (midi < 55 ? 4.2 : 3.2)), rate);
    const out = buffer.getChannelData(0);
    const period = rate / frequency(midi) - 0.5;
    const whole = Math.floor(period);
    const part = period - whole;
    // The pick: a soft burst of noise, a sixth of the way along the string.
    let last = 0;
    const burst = Float32Array.from({ length: whole + 2 }, () => (last += (Math.random() * 2 - 1 - last) * 0.5));
    const pick = Math.floor(whole / 6);
    for (let i = 0; i < burst.length; i++) out[i] = burst[i] - (i >= pick ? burst[i - pick] : 0);
    const keep = 0.9978 - Math.max(0, midi - 52) * 0.00005;
    for (let i = whole + 2; i < out.length; i++) {
      out[i] = keep * ((1 - part) * (out[i - whole] + out[i - whole - 1]) + part * (out[i - whole - 1] + out[i - whole - 2])) * 0.5;
    }
    const fade = Math.floor(rate * 0.4);
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    this.notes.set(midi, buffer);
    return buffer;
  }

  /** `drive` from 0, clean, to 1, overdriven. */
  play(midi: number, velocity = 0.7, drive = 0, delay = 0): void {
    const context = this.start();
    const source = new AudioBufferSourceNode(context, { buffer: this.plucked(context, midi) });
    const pickup = new BiquadFilterNode(context, { type: 'peaking', frequency: 2700, Q: 1.2, gain: 7 });
    const tone = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1500 + velocity * 3600 });
    source.connect(pickup).connect(tone);
    tone.connect(new GainNode(context, { gain: velocity * 0.6 * (1 - drive * 0.8) })).connect(this.clean);
    if (drive > 0.02) tone.connect(new GainNode(context, { gain: velocity * 0.5 * drive })).connect(this.dirty);
    source.start(context.currentTime + delay);
  }
}
