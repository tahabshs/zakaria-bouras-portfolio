import { Synth } from './synth';

const synth = new Synth();
let on = false;
let next = 0;

/** Plays a note, if the visitor has turned sound on. */
export function note(midi: number, velocity?: number, drive?: number): void {
  if (!on) return;
  // Strings hit at the same moment follow each other closely, as under a pick. Wild strokes do not pile up.
  const now = performance.now() / 1000;
  const start = Math.max(now, next);
  if (start - now > 0.16) return;
  next = start + 0.018;
  synth.play(midi, velocity, drive, start - now);
}

/** Off until asked for. */
export function setUpSound(button: HTMLButtonElement): void {
  const label = button.querySelector('span')!;
  button.hidden = false;
  button.addEventListener('click', () => {
    on = !on;
    button.setAttribute('aria-pressed', String(on));
    label.textContent = on ? 'Sound on' : 'Sound off';
    if (on) [40, 47, 52, 55, 59, 66].forEach((midi, i) => synth.play(midi, 0.5, 0, i * 0.07));
  });
}
