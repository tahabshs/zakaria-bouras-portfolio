import { frequency } from './harmony';
import type { Space } from './space';

/** Of the heavy guitar, next to the clean one. */
const LOUDNESS = 0.14;

interface Note {
  midi: number;
  /** When, on the clock of the audio context. */
  at: number;
  /** From 0 to 1. */
  velocity: number;
  /** From 0, clean, to 1, heavy. */
  drive?: number;
  /** Seconds after which the hand stops the string. Without it the note rings out. */
  hold?: number;
  /** The palm rests on the strings. */
  muted?: boolean;
}

/** The electric guitar. Every string is computed, no recordings: a clean side that floats, and a heavy one that stays clear. */
export class Electric {
  private readonly clean: GainNode;
  private readonly amps: GainNode[];
  /** The loudspeakers. They are only plugged in while the heavy guitar plays, because they need much computing. */
  private readonly speakers: GainNode[] = [];
  private pluggedUntil = 0;
  /** The little of the heavy guitar that reaches the hall. */
  private readonly behind: GainNode;
  private readonly plucks = new Map<number, AudioBuffer>();

  constructor(private readonly context: BaseAudioContext, private readonly out: AudioNode, private readonly space: Space) {
    this.behind = new GainNode(context, { gain: 0.22 });
    this.behind.connect(space.hall);
    this.clean = new GainNode(context);
    this.clean.connect(new GainNode(context, { gain: 0.4 })).connect(out);
    this.clean.connect(new GainNode(context, { gain: 0.36 })).connect(space.echo);
    this.clean.connect(new GainNode(context, { gain: 0.4 })).connect(space.hall);
    this.addChorus(out);
    // The heavy guitar is played twice, once on each side. That makes it wide instead of loud.
    this.amps = [-0.75, 0.75].map((pan) => this.amplifier(pan));
  }

  /** Two copies that drift a little in pitch, one on each side. */
  private addChorus(out: AudioNode): void {
    const { context } = this;
    const drift = new OscillatorNode(context, { frequency: 0.31 });
    for (const side of [-1, 1]) {
      const copy = new DelayNode(context, { delayTime: 0.019 + side * 0.003, maxDelayTime: 0.1 });
      drift.connect(new GainNode(context, { gain: side * 0.0021 })).connect(copy.delayTime);
      this.clean.connect(copy).connect(new StereoPannerNode(context, { pan: side * 0.8 })).connect(new GainNode(context, { gain: 0.22 })).connect(out);
    }
    drift.start();
  }

  /** Two gentle valves one after the other, then a loudspeaker, which lets nothing harsh through. */
  private amplifier(pan: number): GainNode {
    const { context } = this;
    const filter = (type: BiquadFilterType, at: number, Q = 0.7, gain = 0) => new BiquadFilterNode(context, { type, frequency: at, Q, gain });
    // A curve is read from -1 to 1 and cut off hard beyond, so it reaches to where the valve is full anyway.
    const reach = 4;
    const valve = (gain: number, bias: number) => {
      const curve = Float32Array.from({ length: 4097 }, (_, i) => Math.tanh((i / 2048 - 1) * reach + bias) - Math.tanh(bias));
      return [new GainNode(context, { gain: gain / reach }), new WaveShaperNode(context, { curve, oversample: '4x' })];
    };
    const input = new GainNode(context);
    const end = [
      filter('highpass', 130), filter('lowpass', 2400), ...valve(13, 0.16),
      filter('highpass', 60), filter('lowpass', 3200), ...valve(2.4, 0),
      filter('highpass', 85), filter('peaking', 130, 0.9, 1.5), filter('peaking', 480, 0.8, -3.5), filter('peaking', 1500, 0.9, 2),
      filter('lowpass', 2700), filter('lowpass', 3100), new StereoPannerNode(context, { pan }),
    ].reduce<AudioNode>((chain, next) => chain.connect(next), input);
    const speaker = new GainNode(context, { gain: LOUDNESS });
    end.connect(speaker);
    this.speakers.push(speaker);
    return input;
  }

  private plugIn(until: number): void {
    if (!this.pluggedUntil) for (const speaker of this.speakers) { speaker.connect(this.out); speaker.connect(this.behind); }
    this.pluggedUntil = Math.max(this.pluggedUntil, until);
  }

  /** A distorted guitar is equally loud however softly it is played, so its loudness is set here. */
  turnUp(level: number, now: number): void {
    if (this.pluggedUntil) for (const speaker of this.speakers) speaker.gain.setTargetAtTime(LOUDNESS * level, now, 0.1);
  }

  /** Call now and then. */
  rest(now: number): void {
    if (!this.pluggedUntil || now < this.pluggedUntil) return;
    for (const speaker of this.speakers) speaker.disconnect();
    this.pluggedUntil = 0;
  }

  /** One plucked string, worked out sample by sample the first time it is needed (Karplus and Strong, 1983). */
  private plucked(midi: number): AudioBuffer {
    const known = this.plucks.get(midi);
    if (known) return known;
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, Math.floor(rate * (midi < 55 ? 5 : 4)), rate);
    const out = buffer.getChannelData(0);
    const period = rate / frequency(midi) - 0.5;
    const whole = Math.floor(period);
    const part = period - whole;
    // The pick: a soft push, smoothed twice so that it does not hiss, a fifth of the way along the string.
    let [a, b] = [0, 0];
    const push = Float32Array.from({ length: whole + 2 }, () => (b += ((a += (Math.random() * 2 - 1 - a) * 0.42) - b) * 0.5));
    const pick = Math.floor(whole / 5);
    for (let i = 0; i < push.length; i++) out[i] = push[i] - push[(i - pick + push.length) % push.length];
    const keep = 0.9985 - Math.max(0, midi - 52) * 0.00005;
    for (let i = whole + 2; i < out.length; i++) {
      out[i] = keep * ((1 - part) * (out[i - whole] + out[i - whole - 1]) + part * (out[i - whole - 1] + out[i - whole - 2])) * 0.5;
    }
    // All strings are equally loud, whatever the chance in their push was.
    let peak = 0;
    for (let i = 0; i < rate * 0.1; i++) peak = Math.max(peak, Math.abs(out[i]));
    const [rise, fade] = [Math.floor(rate * 0.002), Math.floor(rate * 0.6)];
    for (let i = 0; i < out.length; i++) out[i] *= (0.8 / peak) * Math.min(1, i / rise, (out.length - i) / fade);
    this.plucks.set(midi, buffer);
    return buffer;
  }

  play({ midi, at, velocity, drive = 0, hold, muted = false }: Note): void {
    const { context } = this;
    const buffer = this.plucked(midi);
    const string = (detune: number, tone: number, level: number, late = 0) => {
      const source = new AudioBufferSourceNode(context, { buffer, detune });
      const envelope = new GainNode(context, { gain: level });
      const end = muted ? 0.13 : hold;
      if (end) envelope.gain.setValueAtTime(level, at + late + (muted ? 0.02 : end)).setTargetAtTime(0, at + late + (muted ? 0.02 : end), muted ? 0.035 : 0.03);
      source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: tone, Q: 0.5 })).connect(envelope);
      source.start(at + late);
      if (end) source.stop(at + late + end + 0.3);
      return envelope;
    };
    if (drive < 0.98) {
      const level = velocity * 0.5 * (1 - drive);
      string(0, 900 + velocity * 2900, level).connect(this.clean);
      this.sing(midi, at, level);
    }
    if (drive > 0.02) {
      this.plugIn(at + (hold ?? 5) + 1);
      this.amps.forEach((amp, i) => string(i ? 5 : -4, muted ? 700 : 3000, velocity * 0.55 * drive, i * 0.011).connect(amp));
    }
  }

  /** Under each clean note a soft tone swells and stays a while, as if the hall had kept it. */
  private sing(midi: number, at: number, level: number): void {
    const { context } = this;
    const tone = new OscillatorNode(context, { type: 'triangle', frequency: frequency(midi) });
    const swell = new GainNode(context, { gain: 0 });
    swell.gain.setValueAtTime(0, at).linearRampToValueAtTime(level * 0.3, at + 0.35).setTargetAtTime(0, at + 0.5, 0.9);
    tone.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 1400 })).connect(swell);
    swell.connect(this.space.hall);
    swell.connect(new GainNode(context, { gain: 0.35 })).connect(this.clean);
    tone.start(at);
    tone.stop(at + 3.6);
  }
}
