import { view } from '../layout';
import { onTick, stillness } from '../ticker';

export interface Name {
  /** Sets the letters moving, as if they were struck. */
  strike: () => void;
  /** How strongly they swing right now, 0 to 1. */
  energy: () => number;
  /** The letters in white on black, as large as the window. Light is sent through them. */
  picture: (width: number, height: number) => HTMLCanvasElement;
}

/** Splits the hero's name into letters that stretch when a string is played. */
export function setUpName(): Name {
  const words = [...document.querySelectorAll<HTMLElement>('.hero-name > span')];
  const letters = words.flatMap((word) => {
    const parts = [...word.textContent!].map((letter) => Object.assign(document.createElement('b'), { textContent: letter }));
    word.replaceChildren(...parts);
    return parts.map((part, i) => ({ part, word, i }));
  });
  let base = new Map<HTMLElement, number>();
  const measure = () => { base = new Map(words.map((word) => [word, parseFloat(getComputedStyle(word).fontStretch)])); };
  measure();
  addEventListener('resize', measure);

  let energy = 0;
  onTick(({ time, delta, scroll }) => {
    if (energy === 0) return;
    energy *= Math.exp(-delta * 2.2);
    if (energy < 0.01) energy = 0;
    if (scroll > view.height) return;
    for (const { part, word, i } of letters) part.style.fontStretch = energy ? `${(base.get(word)! + Math.sin(time * 27 - i * 1.1) * 20 * energy).toFixed(1)}%` : '';
  });

  return {
    strike: () => { if (!stillness.matches) energy = Math.min(1, energy + 0.45); },
    energy: () => energy,
    picture: (width, height) => {
      const canvas = document.createElement('canvas');
      const scale = 0.5;
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      for (const { part } of letters) {
        const { left, top, width: wide, height: high } = part.getBoundingClientRect();
        const { fontSize, fontWeight, textTransform } = getComputedStyle(part);
        ctx.font = `${fontWeight} ${fontSize} "Anybody Variable"`;
        const letter = textTransform === 'uppercase' ? part.textContent!.toUpperCase() : part.textContent!;
        const { width: own, fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText(letter);
        // The canvas does not know this font's widths, so each letter is stretched to the one in the page.
        ctx.setTransform((wide / own) * scale, 0, 0, scale, left * scale, (top + Math.max(0, scrollY) + (high - up - down) / 2 + up) * scale);
        ctx.fillText(letter, 0, 0);
      }
      return canvas;
    },
  };
}
