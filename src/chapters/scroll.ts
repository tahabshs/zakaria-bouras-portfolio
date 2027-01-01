import Lenis from 'lenis';
import { rectOf, view } from '../layout';
import { onTick, stillness } from '../ticker';

/** Soft scrolling for mouse wheels, and a header that knows where it is. */
export function setUpScrolling(): void {
  if (!stillness.matches && matchMedia('(pointer: fine)').matches) {
    const lenis = new Lenis({ lerp: 0.11, anchors: { offset: 0 }, autoRaf: false });
    onTick(({ time }) => lenis.raf(time * 1000));
  }
  const top = document.querySelector('.top')!;
  const links = [...top.querySelectorAll<HTMLAnchorElement>('nav a')].map((link) => ({ link, target: document.querySelector<HTMLElement>(link.hash)! }));
  const coloured = [...document.querySelectorAll('.film-roof, .now')];
  let current: HTMLAnchorElement | null = null;
  onTick(({ scroll, speed }) => {
    top.classList.toggle('past', scroll > view.height * 0.95);
    // On phones the header steps aside while reading on, and returns on the way back.
    if (speed > 0.25 && scroll > view.height * 0.3) top.classList.add('away');
    else if (speed < -0.25 || scroll < view.height * 0.3) top.classList.remove('away');
    // Before the sun comes out, the sky is coloured too.
    top.classList.toggle('plain', scroll < view.height * 0.45 || coloured.some((ground) => rectOf(ground).top < 30 && rectOf(ground).bottom > 30));
    const now = links.findLast(({ target }) => rectOf(target).top < view.height * 0.5 && rectOf(target).bottom > view.height * 0.5)?.link ?? null;
    if (now === current) return;
    current?.removeAttribute('aria-current');
    now?.setAttribute('aria-current', 'true');
    current = now;
  });
}
