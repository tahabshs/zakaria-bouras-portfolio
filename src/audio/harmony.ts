/** The music everything on this page is played in: slow, in E minor, two bars to a chord. */
export const BPM = 72;
/** A sixteenth note, in seconds. */
export const STEP = 60 / BPM / 4;
export const STEPS_PER_BAR = 16;
export const STEPS_PER_CHORD = STEPS_PER_BAR * 2;

export interface Chord {
  /** Root of the bass and of the heavy riff. */
  root: number;
  /** Where the riff steps to at the end of its phrase, in semitones above the root. */
  turn: number;
  /** What the six strings of the guitar sound while this chord lasts, low string first. */
  strings: number[];
  pad: number[];
}

const em9: Chord = { root: 40, turn: 3, strings: [40, 47, 52, 55, 59, 66], pad: [52, 55, 59, 66] };
const cmaj9: Chord = { root: 48, turn: 2, strings: [43, 48, 52, 55, 59, 62], pad: [52, 55, 59, 62] };
const am9: Chord = { root: 45, turn: 3, strings: [45, 52, 57, 60, 64, 71], pad: [52, 57, 60, 67] };
const dadd9: Chord = { root: 50, turn: 2, strings: [45, 50, 54, 57, 62, 64], pad: [50, 57, 62, 66] };
const bm11: Chord = { root: 47, turn: 3, strings: [47, 50, 54, 57, 62, 64], pad: [50, 54, 59, 66] };

const progression = [em9, cmaj9, am9, dadd9, em9, bm11, cmaj9, dadd9];

export const chordAt = (step: number): Chord => progression[Math.floor(step / STEPS_PER_CHORD) % progression.length];

/** Distorted, only roots and fifths stay clear, so a heavy guitar plays nothing else. */
export const heavy = ({ root }: Chord, string: number): number => root + [0, 7, 12, 19, 24, 31][string];

export const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
