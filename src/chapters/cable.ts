import { note } from '../audio/sound';
import { Cable } from '../cable/cable';
import type { Point } from '../cable/path';
import { signal } from '../signal';
import { onTick, stillness } from '../ticker';

/** Notes that sound good together in any order, low to high. */
const SCALE = [40, 47, 50, 52, 55, 57, 59, 62, 64, 66, 69, 71];

export function setUpCable(jack: () => Point | null): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#cable')!;
  const marks = [...document.querySelectorAll<HTMLElement>('[data-cable]')];
  const cable = new Cable(canvas, marks, () => stillness.matches);
  cable.jack = jack;
  cable.onPluck = (height, power) => note(SCALE[Math.round(Math.min(1, Math.max(0, height)) * (SCALE.length - 1))], 0.25 + power * 0.45, signal.drive);

  new ResizeObserver(() => cable.measure()).observe(document.body);
  addEventListener('resize', () => cable.measure());
  onTick((tick) => {
    cable.noise = stillness.matches ? 0 : signal.drive;
    cable.update(tick);
  });

  let previous: Point | null = null;
  addEventListener('pointermove', ({ pageX: x, pageY: y }) => {
    if (previous) cable.cross(previous, { x, y });
    previous = { x, y };
  }, { passive: true });
  addEventListener('pointerdown', ({ pageX: x, pageY: y }) => { previous = { x, y }; }, { passive: true });
}
