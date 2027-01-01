import { isSounding } from '../audio/sound';
import { rectOf, travelled, view } from '../layout';
import { signal } from '../signal';
import { onTick } from '../ticker';
import { ease, pick } from './dom';

/** Short film: from a soft beginning to a hard riff. With sound on, the band plays it and moves the strings; without, scrolling does. */
export function setUpFilm(strum: (index: number, power: number) => void): void {
  const riff = pick('.film-riff');
  const stick = pick('.film-stick');
  const hard = pick('.riff-hard');
  let step = -1;
  let grown = -1;
  onTick(() => {
    const { top, bottom } = rectOf(riff);
    if (bottom < 0 || top > view.height) { signal.drive = 0; signal.film = false; step = -1; return; }
    const progress = travelled(riff, 0, 1);
    // The distortion dies away as the chapter leaves.
    const drive = ease(progress, 0.38, 0.72) * ease(bottom / view.height, 0.15, 0.9);
    signal.drive = drive;
    signal.film = top < view.height * 0.5 && bottom > view.height * 0.2;
    stick.style.setProperty('--soft', String(1 - ease(progress, 0.3, 0.46)));
    stick.style.setProperty('--hard', String(ease(progress, 0.4, 0.52)));
    // In small jumps, because each new width makes the browser draw all letters again.
    const growth = Math.round(ease(progress, 0.4, 0.75) * 16) / 16;
    if (growth !== grown) {
      grown = growth;
      hard.style.fontStretch = `${60 + (view.width < view.height ? 22 : 70) * growth}%`;
      hard.style.fontWeight = String(200 + 700 * growth);
    }
    const next = Math.floor(progress * 22);
    if (!isSounding() && next !== step && step >= 0 && progress > 0.02 && progress < 0.98) {
      if (drive < 0.5) strum([0, 3, 4, 5, 4, 3][next % 6], 0.35);
      else [0, 1, 2].forEach((index) => strum(index, 1));
    }
    step = next;
  });
}
