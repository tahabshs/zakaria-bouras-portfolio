import { near, travelled, view } from '../layout';
import { onTick } from '../ticker';
import { pick } from './dom';

/** Gap: the pointer carries a light over the curtain. Without one, the light wanders on its own. */
export function setUpCurtain(): void {
  const curtain = pick('.gap-curtain');
  // The dark around the light is one small picture, which the graphics card only has to move.
  const night = curtain.querySelector<HTMLCanvasElement>('.curtain-night')!;
  const ctx = night.getContext('2d')!;
  const shade = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, dark] of [[0, 0], [0.08, 0], [0.135, 0.42], [0.195, 0.87], [1, 0.87]]) shade.addColorStop(at, `rgb(3 5 12 / ${dark})`);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 256, 256);
  const light = { x: 0.62, y: 0.4 };
  const goal = { ...light };
  let touched = -10;
  curtain.addEventListener('pointermove', (event) => {
    const { left, top, width, height } = curtain.getBoundingClientRect();
    goal.x = (event.clientX - left) / width;
    goal.y = (event.clientY - top) / height;
    touched = performance.now() / 1000;
  });
  onTick(({ time, delta }) => {
    if (!near(curtain)) return;
    if (time - touched > 4) {
      goal.x = 0.58 + Math.sin(time * 0.42) * 0.3;
      goal.y = 0.42 + Math.sin(time * 0.63) * 0.14;
    }
    const follow = 1 - Math.exp(-delta * (time - touched > 4 ? 1.2 : 6));
    light.x += (goal.x - light.x) * follow;
    light.y += (goal.y - light.y) * follow;
    night.style.transform = `translate(${(light.x * view.width).toFixed(1)}px, ${(light.y * view.height).toFixed(1)}px)`;
  });
}

/** Gap: with a mouse, scrolling down moves the photos sideways. On touch screens they are swiped. */
export function setUpReel(): void {
  const reel = pick('.gap-reel');
  const strip = pick('.reel-strip');
  const frame = pick('.reel-window');
  const wide = matchMedia('(min-width: 900px) and (orientation: landscape) and (pointer: fine)');
  let distance = 0;
  const measure = () => {
    const travels = wide.matches;
    reel.classList.toggle('travels', travels);
    distance = travels ? Math.max(0, strip.scrollWidth - innerWidth) : 0;
    reel.style.setProperty('--travel', `${distance + innerHeight}px`);
    if (!travels) strip.style.transform = '';
  };
  measure();
  addEventListener('resize', measure);
  onTick(() => {
    if (distance && near(reel)) strip.style.transform = `translateX(${(-travelled(reel, 0, 1) * distance).toFixed(1)}px)`;
  });
  // The photos can also be reached with the arrow keys.
  frame.addEventListener('keydown', ({ key }) => {
    const way = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    if (!way) return;
    if (distance) scrollBy({ top: way * innerWidth * 0.5, behavior: 'smooth' });
  });
}
