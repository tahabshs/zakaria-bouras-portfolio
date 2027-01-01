import { signal } from '../signal';
import { Band } from './band';

let context: AudioContext | null = null;
let band: Band | null = null;
let master: GainNode;
let on = false;
let clock = 0;
let switchTo: (want: boolean) => void = () => {};

/** Whether the visitor hears something right now. */
export const isSounding = (): boolean => on;

/** Plays a string of the guitar, if the visitor has turned sound on. */
export function strike(string: number, power: number, octave = 0): void {
  if (on) band!.strike(string, 0.35 + power * 0.5, context!.currentTime, octave);
}

/** Plays the cable. `height` is 0 at the bottom of the window and 1 at the top. */
export function strikeAt(height: number, power: number): void {
  if (on) band!.strikeAt(Math.min(1, Math.max(0, height)), 0.3 + power * 0.4, context!.currentTime);
}

/** A song or a video that plays instead, and whether the site's own sound was on before it. */
let guest: { stop: () => void; before: boolean } | null = null;

/** Only one thing sounds at a time. `stop` is called as soon as something else begins. */
export function takeOver(stop: () => void): void {
  if (guest?.stop === stop) return;
  const last = guest;
  guest = null;
  last?.stop();
  const before = last?.before ?? on;
  switchTo(false);
  guest = { stop, before };
}

/** The song or video has ended: the site sounds again, if it did before. */
export function giveBack(stop: () => void): void {
  if (guest?.stop !== stop) return;
  const { before } = guest;
  guest = null;
  if (before) switchTo(true);
}

function wake(): void {
  if (!context) {
    context = new AudioContext();
    const even = new DynamicsCompressorNode(context, { threshold: -18, knee: 12, ratio: 3, attack: 0.012, release: 0.3 });
    const limit = new DynamicsCompressorNode(context, { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.12 });
    master = new GainNode(context, { gain: 0 });
    master.connect(even).connect(limit).connect(context.destination);
    band = new Band(context, master);
  }
  void context.resume();
}

const advance = () => {
  band!.film = signal.film ? signal.drive : null;
  band!.advance(context!.currentTime);
};

/** The switch. Off until asked for. `onString` moves the guitar on stage when the band plays it. */
export function setUpSound(button: HTMLButtonElement, onString: (string: number, power: number) => void): void {
  const [label, hint] = button.querySelectorAll('span');
  button.hidden = false;
  let asleep = 0;

  switchTo = (want) => {
    if (want === on) return;
    on = want;
    button.classList.toggle('on', on);
    label.textContent = on ? 'Sound on' : 'Turn sound on';
    hint.textContent = on ? ', turn it off' : '';
    window.clearInterval(clock);
    window.clearTimeout(asleep);
    if (!on) {
      master.gain.setTargetAtTime(0, context!.currentTime, 0.12);
      asleep = window.setTimeout(() => void context!.suspend(), 900);
      return;
    }
    wake();
    const now = context!.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.85, now, 0.08);
    band!.onString = (string, power, at) => window.setTimeout(() => { if (on) onString(string, power); }, Math.max(0, (at - context!.currentTime) * 1000));
    band!.begin(now + 0.1);
    advance();
    clock = window.setInterval(advance, 50);
    // A first chord right away, so that it is clear the sound is on.
    if (!signal.film) for (let i = 0; i < 6; i++) window.setTimeout(() => { if (on) { strike(i, 0.3, 1); onString(i, 0.6); } }, 60 + i * 85);
  };
  button.addEventListener('click', () => {
    const last = guest;
    guest = null;
    last?.stop();
    switchTo(!on);
  });

  // In another tab the music rests.
  document.addEventListener('visibilitychange', () => {
    if (!on) return;
    if (document.hidden) void context!.suspend();
    else void context!.resume();
  });
}
