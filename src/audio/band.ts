import { chordAt, frequency, heavy, STEP, STEPS_PER_BAR, STEPS_PER_CHORD, type Chord } from './harmony';
import { Electric } from './electric';
import { Space } from './space';

/** How far ahead notes are handed to the browser, in seconds. */
const AHEAD = 0.18;

/** The heavy riff, two bars of sixteenths: S rings until the next letter, T does so on the turn, m is muted with the palm. */
const RIFF = 'S.....mmS...mmmmS.....mmS..T..S.';
/** Which string is picked on each eighth while the film is still soft. */
const PICKING = [0, 2, 3, 5, 4, 3, 2, 4];

interface Answer { midi: number; left: number }

/**
 * The music the visitor plays in. A slow pad and a bass always carry on. The more is played, the more joins in:
 * a heartbeat, answers in time to what was played, picked chords, a drum. Left alone, it grows quiet again.
 */
export class Band {
  /** How much is being played, from 0 to 1. */
  energy = 0;
  /** In the short film the band plays by itself: soft at 0, the hard riff towards 1. `null` elsewhere. */
  film: number | null = null;
  /** Called for every note the film plays, so that the guitar on stage can move with it. */
  onString: ((string: number, power: number, at: number) => void) | null = null;
  private readonly electric: Electric;
  private readonly space: Space;
  private readonly bed: GainNode;
  private readonly drums: GainNode;
  private readonly snare: AudioBuffer;
  private answers: Answer[] = [];
  private step = 0;
  private next = 0;
  private busyUntil = 0;

  constructor(private readonly context: BaseAudioContext, out: AudioNode) {
    this.space = new Space(context, out);
    this.electric = new Electric(context, out, this.space);
    this.bed = new GainNode(context, { gain: 1 });
    this.bed.connect(out);
    this.bed.connect(new GainNode(context, { gain: 0.5 })).connect(this.space.hall);
    this.drums = new GainNode(context, { gain: 1 });
    this.drums.connect(out);
    this.drums.connect(new GainNode(context, { gain: 0.16 })).connect(this.space.hall);
    this.snare = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate);
    const data = this.snare.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (context.sampleRate * 0.055));
  }

  /** Starts at the beginning of the first chord. */
  begin(at: number): void {
    this.step = 0;
    this.next = at;
    this.answers = [];
    this.energy = 0;
  }

  /** Call often: plays everything that is due until a moment after `now`. */
  advance(now: number): void {
    // After a pause the music goes on from here instead of catching up.
    this.electric.rest(now);
    this.electric.turnUp(0.35 + 0.65 * (this.film ?? 1), now);
    if (this.next < now - 0.5) this.next = now + 0.05;
    while (this.next < now + AHEAD) {
      this.playStep(this.step, this.next);
      this.step++;
      this.next += STEP;
      this.energy *= 0.978;
    }
  }

  /** The visitor strikes a string. It always fits the chord of the moment. */
  strike(string: number, velocity: number, now: number, octave = 0): void {
    const chord = chordAt(Math.max(0, this.step - 1));
    const drive = this.film ?? 0;
    this.sound(drive > 0.5 ? heavy(chord, string) : chord.strings[string] + 12 * octave, velocity, now, drive);
  }

  /** The visitor plucks the cable: low at the bottom of the window, high at the top. */
  strikeAt(height: number, velocity: number, now: number): void {
    const { strings } = chordAt(Math.max(0, this.step - 1));
    const notes = [...strings, ...strings.slice(1).map((midi) => midi + 12)];
    this.sound(notes[Math.round(height * (notes.length - 1))], velocity, now, this.film ?? 0);
  }

  private sound(midi: number, velocity: number, now: number, drive: number): void {
    // Strings hit at the same moment follow each other closely, as under a pick. Wild strokes do not pile up.
    const at = Math.max(now, this.busyUntil);
    if (at - now > 0.16) return;
    this.busyUntil = at + 0.018;
    this.electric.play({ midi, at, velocity, drive });
    this.energy = Math.min(1, this.energy + 0.05);
    if (drive < 0.3) this.answers = [...this.answers, { midi: midi < 64 ? midi + 12 : midi, left: 2 }].slice(-8);
  }

  private playStep(step: number, at: number): void {
    const chord = chordAt(step);
    const inBar = step % STEPS_PER_BAR;
    const inChord = step % STEPS_PER_CHORD;
    const drive = this.film ?? 0;
    if (inChord === 0) {
      this.pad(chord, at, 1 - drive * 0.5);
      this.bass(chord.root, at, STEP * 30, 0.055 * (1 - drive * 0.6));
    }
    if (this.film !== null) this.playFilm(chord, inChord, at, drive);
    if (drive > 0.3) return;

    const { energy } = this;
    if (energy > 0.12 && (inBar === 0 || inBar === 10)) this.kick(at, 0.16 * Math.min(1, energy * 2.4) * (inBar ? 0.6 : 1));
    if (energy > 0.5 && inChord === 22) this.bass(chord.root + 7, at, STEP * 8, 0.04);
    if (energy > 0.62 && inBar === 8) this.hit(at, 0.05 * energy);
    if (step % 2 === 0) {
      const answer = this.answers.shift();
      if (answer) {
        // By now the chord may have changed, so the answer moves to its nearest note.
        this.electric.play({ midi: nearest(answer.midi, chord), at, velocity: 0.1 + answer.left * 0.055 });
        if (answer.left > 1) this.answers.push({ ...answer, left: answer.left - 1 });
      } else if (energy > 0.35) {
        this.electric.play({ midi: chord.strings[PICKING[(step / 2) % 8]] + 12, at, velocity: 0.16 * energy });
      }
    }
  }

  private playFilm(chord: Chord, step: number, at: number, drive: number): void {
    if (drive < 0.4) {
      if (step % 2) return;
      const string = PICKING[(step / 2) % 8];
      this.electric.play({ midi: chord.strings[string] + 12, at, velocity: 0.34 + drive * 0.3 });
      this.onString?.(string, 0.35, at);
      return;
    }
    const mark = RIFF[step];
    if (mark === 'S' || mark === 'T') {
      let length = 1;
      while (step + length < RIFF.length && RIFF[step + length] === '.') length++;
      const root = chord.root + (mark === 'T' ? chord.turn : 0);
      [0, 7, 12].forEach((above, i) => this.electric.play({ midi: root + above, at: at + i * 0.006, velocity: 0.9 * drive, drive: 1, hold: length * STEP - 0.03 }));
      [0, 1, 2, 3].forEach((string) => this.onString?.(string, 1, at));
    } else if (mark === 'm') {
      this.electric.play({ midi: chord.root, at, velocity: 0.8 * drive, drive: 1, muted: true });
      this.onString?.(0, 0.5, at);
    }
    if (mark === 'S' || step === 14 || step === 22) this.kick(at, 0.3 * drive);
    if (step % STEPS_PER_BAR === 4 || step % STEPS_PER_BAR === 12) this.hit(at, 0.13 * drive);
    if (step === 0 && drive > 0.6) this.lead(chord, at, drive);
  }

  /** Long, slowly opening chords far behind the guitar. */
  private pad(chord: Chord, at: number, level: number): void {
    const { context } = this;
    const long = STEP * STEPS_PER_CHORD;
    const veil = new BiquadFilterNode(context, { type: 'lowpass', frequency: 320, Q: 0.4 });
    veil.frequency.setValueAtTime(320, at).linearRampToValueAtTime(980, at + long * 0.55).linearRampToValueAtTime(360, at + long + 3);
    const swell = new GainNode(context, { gain: 0 });
    swell.gain.setValueAtTime(0, at).linearRampToValueAtTime(0.03 * level, at + 2.4).setValueAtTime(0.03 * level, at + long - 0.6).setTargetAtTime(0, at + long - 0.6, 1.1);
    veil.connect(swell).connect(this.bed);
    for (const midi of chord.pad) {
      for (const side of [-1, 1]) {
        const voice = new OscillatorNode(context, { type: 'sawtooth', frequency: frequency(midi), detune: side * 6 });
        voice.connect(new StereoPannerNode(context, { pan: side * 0.6 })).connect(veil);
        voice.start(at);
        voice.stop(at + long + 5);
      }
    }
  }

  private bass(midi: number, at: number, length: number, level: number): void {
    const { context } = this;
    const low = midi > 45 ? midi - 12 : midi;
    const swell = new GainNode(context, { gain: 0 });
    swell.gain.setValueAtTime(0, at).linearRampToValueAtTime(level, at + 0.18).setTargetAtTime(level * 0.6, at + 0.3, 1.2).setTargetAtTime(0, at + length, 0.25);
    swell.connect(this.bed);
    // The octave above keeps the bass audible on small loudspeakers.
    for (const [above, part] of [[0, 1], [12, 0.3]]) {
      const voice = new OscillatorNode(context, { type: above ? 'triangle' : 'sine', frequency: frequency(low + above) });
      voice.connect(new GainNode(context, { gain: part })).connect(swell);
      voice.start(at);
      voice.stop(at + length + 1.5);
    }
  }

  private kick(at: number, level: number): void {
    const { context } = this;
    const skin = new OscillatorNode(context, { frequency: 120 });
    skin.frequency.setValueAtTime(120, at).exponentialRampToValueAtTime(46, at + 0.09);
    const beat = new GainNode(context, { gain: level });
    beat.gain.setValueAtTime(level, at).setTargetAtTime(0, at + 0.03, 0.11);
    skin.connect(beat).connect(this.drums);
    skin.start(at);
    skin.stop(at + 0.7);
  }

  private hit(at: number, level: number): void {
    const { context } = this;
    const wires = new AudioBufferSourceNode(context, { buffer: this.snare });
    wires.connect(new BiquadFilterNode(context, { type: 'bandpass', frequency: 1700, Q: 0.5 })).connect(new GainNode(context, { gain: level })).connect(this.drums);
    wires.start(at);
    const skin = new OscillatorNode(context, { type: 'triangle', frequency: 190 });
    skin.frequency.setValueAtTime(210, at).exponentialRampToValueAtTime(150, at + 0.08);
    const beat = new GainNode(context, { gain: level });
    beat.gain.setValueAtTime(level, at).setTargetAtTime(0, at + 0.01, 0.06);
    skin.connect(beat).connect(this.drums);
    skin.start(at);
    skin.stop(at + 0.5);
  }

  /** One long singing note over the riff, with a slow vibrato. */
  private lead(chord: Chord, at: number, drive: number): void {
    const { context } = this;
    const long = STEP * (STEPS_PER_CHORD - 3);
    const voice = new OscillatorNode(context, { type: 'sawtooth', frequency: frequency(chord.pad[3] + 12) });
    const vibrato = new OscillatorNode(context, { frequency: 5.1 });
    const depth = new GainNode(context, { gain: 0 });
    depth.gain.setValueAtTime(0, at + 0.8).linearRampToValueAtTime(11, at + 2.2);
    vibrato.connect(depth).connect(voice.detune);
    const swell = new GainNode(context, { gain: 0 });
    const level = 0.03 * drive;
    swell.gain.setValueAtTime(0, at).linearRampToValueAtTime(level, at + 0.25).setTargetAtTime(0, at + long - 0.8, 0.4);
    voice.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 2300, Q: 0.8 })).connect(swell);
    swell.connect(this.bed);
    swell.connect(this.space.echo);
    for (const source of [voice, vibrato]) { source.start(at); source.stop(at + long + 2); }
  }
}

/** The note of a chord closest to another one, in any octave. */
function nearest(midi: number, { strings }: Chord): number {
  let best = midi;
  let far = Infinity;
  for (const note of strings) {
    const same = note + 12 * Math.round((midi - note) / 12);
    if (Math.abs(same - midi) < far) [best, far] = [same, Math.abs(same - midi)];
  }
  return best;
}
