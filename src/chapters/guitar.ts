import { strike } from '../audio/sound';
import { rectOf, travelled, view } from '../layout';
import { signal } from '../signal';
import { pacekeeper } from '../stage/pace';
import type { Chapter } from '../stage/poses';
import type { Stage } from '../stage/stage';
import { onTick, stillness, type Tick } from '../ticker';
import type { Point } from '../cable/path';

/** When each chapter starts and ends its camera move, as parts of the window. */
const spans: Record<Chapter, [number, number]> = { hero: [0, 0], film: [0, 1], workshop: [0.3, 0.7], album: [0.6, 0.9], contact: [1, 1] };

/** The page comes first: the guitar waits until it has loaded and the browser has a free moment. */
const settled = async () => {
  if (document.readyState !== 'complete') await new Promise((resolve) => addEventListener('load', resolve, { once: true }));
  await new Promise<void>((resolve) => { if ('requestIdleCallback' in window) requestIdleCallback(() => resolve(), { timeout: 1200 }); else setTimeout(resolve, 200); });
};

interface Scene { chapter: Chapter; element: HTMLElement }

/** Puts the guitar on stage and lets the visitor play it. The 3D code is loaded after the page itself. */
export function setUpGuitar(onPlay: (index: number) => void) {
  const host = document.querySelector<HTMLElement>('#stage')!;
  const scenes: Scene[] = [...document.querySelectorAll<HTMLElement>('[data-stage]')].map((element) => ({ element, chapter: element.dataset.stage as Chapter }));
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-string]')];
  const pointer = { x: 0, y: 0 };
  let stage: Stage | null = null;
  let active: Scene | null = null;
  let previous: Point | null = null;

  /** Moves a string without a sound of its own. */
  const show = (index: number, power = 0.7) => {
    stage?.pluck(index, power);
    const button = buttons[index];
    button.classList.add('played');
    window.setTimeout(() => button.classList.remove('played'), 180);
    onPlay(index);
  };
  const play = (index: number, power = 0.7) => {
    show(index, power);
    strike(index, power, active?.chapter === 'hero' || active?.chapter === 'contact' ? 1 : 0);
  };

  /** The guitar chapter that fills most of the window. All others cover the stage. */
  const findActive = (): Scene | null => {
    let [best, most] = [null as Scene | null, 0];
    for (const scene of scenes) {
      const { top, bottom } = rectOf(scene.element);
      const seen = Math.min(bottom, view.height) - Math.max(top, 0);
      if (seen > most) [best, most] = [scene, seen];
    }
    return best;
  };

  buttons.forEach((button, i) => button.addEventListener('click', () => play(i)));
  addEventListener('keydown', (event) => {
    const index = Number(event.key) - 1;
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || !(index >= 0 && index < 6)) return;
    play(index);
  });
  addEventListener('pointermove', (event) => {
    pointer.x = (event.clientX / innerWidth) * 2 - 1;
    pointer.y = 1 - (event.clientY / innerHeight) * 2;
    const here = { x: event.clientX, y: event.clientY };
    if (previous && stage && active && !(event.target as Element).closest?.('a, button')) {
      const power = Math.min(1, Math.hypot(here.x - previous.x, here.y - previous.y) / 90);
      stage.crossed(previous.x, previous.y, here.x, here.y).forEach((index) => play(index, 0.3 + power * 0.7));
    }
    previous = here;
  }, { passive: true });
  addEventListener('pointerdown', (event) => { previous = { x: event.clientX, y: event.clientY }; }, { passive: true });

  const touch = matchMedia('(pointer: coarse)');
  let shown: Scene | null = null;
  let stirred = 0;
  /** To spare a phone's battery, the guitar is only drawn while something happens to it. The album's reflection never rests. */
  const resting = ({ time, speed }: Tick): boolean => {
    if (Math.abs(speed) > 0.002 || stage!.restless || active !== shown || active?.chapter === 'album') stirred = time;
    shown = active;
    return touch.matches && time - stirred > 1.4;
  };

  const keepPace = pacekeeper((step) => stage!.sharpen(step));

  const update = (tick: Tick) => {
    const { time, delta, scroll } = tick;
    active = findActive();
    if (!stage || !active || resting(tick)) return;
    const [enter, leave] = spans[active.chapter];
    const progress = active.chapter === 'hero' ? scroll / Math.max(1, rectOf(active.element).height - view.height) : travelled(active.element, enter, leave);
    keepPace(delta, active.chapter);
    stage.drive = signal.drive;
    stage.render({ time, delta, chapter: active.chapter, progress, pointer, still: stillness.matches, drift: !touch.matches });
  };

  const load = async () => {
    try {
      await settled();
      await document.fonts.load('800 100px "Anybody Variable"');
      const { Stage } = await import('../stage/stage');
      const ready = await Stage.create(host);
      stage = ready;
      new ResizeObserver(() => ready.resize()).observe(host);
      requestAnimationFrame(() => document.documentElement.classList.add('live'));
    } catch (error) {
      // Without WebGL the still picture of the guitar stays.
      document.documentElement.classList.add('unstaged');
      console.info('The 3D guitar is not available here.', error);
    }
  };
  onTick(update);

  return {
    load,
    play,
    show,
    ripple: () => stage?.ripple(),
    /** The plug, but only in the chapters that show it. */
    jack: (): Point | null => (stage && active && (active.chapter === 'hero' || active.chapter === 'contact') ? stage.jack() : null),
  };
}
