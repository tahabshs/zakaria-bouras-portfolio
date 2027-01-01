import { near } from '../layout';
import { onTick } from '../ticker';
import { pick } from './dom';

/** Street: words smear sideways with the speed of scrolling, like the crowd in the photo. */
export function setUpSmear(): void {
  const phrases = [...document.querySelectorAll<HTMLElement>('.smear')];
  const blur = pick('#smear feGaussianBlur');
  let shown = 0;
  onTick(({ speed, delta }) => {
    const goal = Math.min(Math.abs(speed) * 11, 26);
    shown += (goal - shown) * (1 - Math.exp(-delta * (goal > shown ? 14 : 5)));
    const strength = shown < 0.4 ? 0 : shown;
    if (strength) blur.setAttribute('stdDeviation', `${strength.toFixed(1)} 0`);
    for (const phrase of phrases) {
      const active = strength > 0 && near(phrase);
      phrase.style.filter = active ? 'url(#smear)' : '';
      phrase.style.transform = active ? `translateX(${(Math.sign(speed) * strength * 1.6).toFixed(1)}px)` : '';
    }
  });
}
