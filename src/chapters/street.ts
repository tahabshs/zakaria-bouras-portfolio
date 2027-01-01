import { near } from '../layout';
import { onTick } from '../ticker';

/** How strong each faint copy of the words is, from the middle outwards. */
const COPIES = [0.3, 0.26, 0.2, 0.14, 0.09, 0.05];

/** Street: words smear sideways with the speed of scrolling, like the crowd in the photo. Copies of the letters are far cheaper than a blur. */
export function setUpSmear(): void {
  const phrases = [...document.querySelectorAll<HTMLElement>('.smear')];
  let shown = 0;
  let clean = true;
  onTick(({ speed, delta }) => {
    const goal = Math.min(Math.abs(speed) * 11, 26);
    shown += (goal - shown) * (1 - Math.exp(-delta * (goal > shown ? 14 : 5)));
    const strength = shown < 0.4 ? 0 : shown;
    if (!strength && clean) return;
    clean = !strength;
    const ink = (part: number) => `rgb(228 226 223 / ${(part * Math.min(1, strength / 5)).toFixed(3)})`;
    const copies = COPIES.flatMap((part, i) => [1, -1].map((side) => `${(side * (i + 0.6) * strength * 0.36).toFixed(1)}px 0 ${ink(part)}`)).join();
    for (const phrase of phrases) {
      const active = strength > 0 && near(phrase);
      phrase.style.color = active ? `rgb(228 226 223 / ${(1 - 0.72 * Math.min(1, strength / 9)).toFixed(3)})` : '';
      phrase.style.textShadow = active ? copies : '';
      phrase.style.transform = active ? `translateX(${(Math.sign(speed) * strength * 1.6).toFixed(1)}px)` : '';
    }
  });
}
