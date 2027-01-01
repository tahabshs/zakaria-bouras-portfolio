import { strikeAt } from '../audio/sound';
import { Cable } from '../cable/cable';
import type { Point } from '../cable/path';
import { signal } from '../signal';
import { onTick, stillness } from '../ticker';

export function setUpCable(jack: () => Point | null): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#cable')!;
  const marks = [...document.querySelectorAll<HTMLElement>('[data-cable]')];
  const cable = new Cable(canvas, marks, () => stillness.matches);
  cable.jack = jack;
  cable.onPluck = strikeAt;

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
