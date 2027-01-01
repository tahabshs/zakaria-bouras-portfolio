import { view } from '../layout';
import { onTick, stillness } from '../ticker';

/** Splits the hero's name into letters that stretch when a string is played. Returns the push that sets them moving. */
export function setUpName(): () => void {
  const words = [...document.querySelectorAll<HTMLElement>('.hero-name > span')];
  const letters = words.flatMap((word) => {
    const base = parseFloat(getComputedStyle(word).fontStretch);
    const parts = [...word.textContent!].map((letter) => Object.assign(document.createElement('b'), { textContent: letter }));
    word.replaceChildren(...parts);
    return parts.map((part, i) => ({ part, base, i }));
  });
  let energy = 0;
  onTick(({ time, delta, scroll }) => {
    if (energy === 0 || scroll > view.height) return;
    energy *= Math.exp(-delta * 2.2);
    if (energy < 0.01) energy = 0;
    for (const { part, base, i } of letters) part.style.fontStretch = energy ? `${(base + Math.sin(time * 27 - i * 1.1) * 20 * energy).toFixed(1)}%` : '';
  });
  return () => { if (!stillness.matches) energy = Math.min(1, energy + 0.45); };
}
