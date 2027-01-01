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
  const sound = document.querySelector('.sound')!;
  const played = [...document.querySelectorAll('[data-stage]')];
  const coloured = [...document.querySelectorAll('.film-roof, .totem, .now')];
  let current: HTMLAnchorElement | null = null;
  onTick(({ scroll, speed }) => {
    top.classList.toggle('past', scroll > view.height * 0.95);
    // On phones the header steps aside while reading on, and returns on the way back.
    if (speed > 0.25 && scroll > view.height * 0.3) top.classList.add('away');
    else if (speed < -0.25 || scroll < view.height * 0.3) top.classList.remove('away');
    // Before the sun comes out, the sky is coloured too.
    const ground = coloured.find((each) => rectOf(each).top < 30 && rectOf(each).bottom > 30);
    top.classList.toggle('plain', scroll < view.height * 0.45 || ground !== undefined);
    top.classList.toggle('dark', ground?.id === 'totem' && !ground.classList.contains('lights-off'));
    sound.classList.toggle('small', !played.some((stage) => rectOf(stage).top < view.height * 0.4 && rectOf(stage).bottom > view.height * 0.6));
    const now = links.findLast(({ target }) => rectOf(target).top < view.height * 0.5 && rectOf(target).bottom > view.height * 0.5)?.link ?? null;
    if (now === current) return;
    current?.removeAttribute('aria-current');
    now?.setAttribute('aria-current', 'true');
    current = now;
  });
}
