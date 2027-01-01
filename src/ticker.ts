import { view } from './layout';

/** One clock for the whole page. */
export interface Tick {
  /** Seconds since the page opened. */
  time: number;
  /** Seconds since the last frame, never more than a twentieth. */
  delta: number;
  scroll: number;
  /** Smoothed scrolling speed in screens per second. */
  speed: number;
}

type Listener = (tick: Tick) => void;
const listeners = new Set<Listener>();
let last = 0;
let lastScroll = 0;
let speed = 0;

export function onTick(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function frame(now: number): void {
  const delta = Math.min((now - last) / 1000, 0.05) || 0.016;
  last = now;
  const scroll = view.scroll = window.scrollY;
  speed += ((scroll - lastScroll) / view.height / delta - speed) * (1 - Math.exp(-delta * 10));
  lastScroll = scroll;
  for (const listener of listeners) listener({ time: now / 1000, delta, scroll, speed });
  requestAnimationFrame(frame);
}

export function startClock(): void {
  lastScroll = window.scrollY;
  requestAnimationFrame(frame);
}

export const stillness = matchMedia('(prefers-reduced-motion: reduce)');
