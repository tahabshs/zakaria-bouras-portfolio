import { view } from '../layout';
import { Sky } from '../sky/sky';
import { onTick, stillness } from '../ticker';
import { ease, pick } from './dom';
import type { Name } from './name';

/** Where the eclipse stands, in pixels of the window. On an upright screen it stays below the text, which ends at `below`. */
function placeOf(width: number, height: number, below: number): { x: number; y: number; radius: number } {
  if (width >= height) return { x: width * 0.5, y: height * 0.5, radius: Math.min(height * 0.4, width * 0.27) };
  const radius = Math.min(width * 0.41, height * 0.27);
  return { x: width * 0.5, y: Math.max(height * 0.62, below + radius + 14), radius };
}

/** The opening: an eclipse catches fire behind the name. Scrolling on, the sun comes out and becomes daylight. Returns what a strum does to it. */
export function setUpSky(name: Name): () => void {
  const canvas = pick('#sky') as HTMLCanvasElement;
  const hero = pick('#hero');
  const [title, text] = [pick('.hero-name'), pick('.hero-text')];
  const touch = matchMedia('(pointer: coarse)').matches;
  let sky: Sky | null = null;
  const look = { x: 0, y: 0 };
  const goal = { x: 0, y: 0 };
  let size = '';
  let began = 0;
  let frame = 0;
  let drawn = -1;
  let now = 0;
  let shown = '';

  const fit = () => {
    const next = `${canvas.clientWidth} ${canvas.clientHeight} ${view.width}`;
    if (next === size) return;
    size = next;
    sky!.resize(placeOf(view.width, view.height, text.offsetTop + text.offsetHeight), name.picture(canvas.clientWidth, canvas.clientHeight));
    drawn = -1;
  };
  addEventListener('pointermove', ({ clientX, clientY, pointerType }) => {
    if (pointerType !== 'mouse') return;
    goal.x = (clientX / innerWidth) * 2 - 1;
    goal.y = 1 - (clientY / innerHeight) * 2;
  }, { passive: true });

  const open = async () => {
    try {
      await document.fonts.load('800 100px "Anybody Variable"');
      // The words are painted first.
      await new Promise((resolve) => { requestAnimationFrame(() => setTimeout(resolve, 0)); });
      sky = await Sky.create(canvas, touch);
      document.documentElement.classList.add('lit');
    } catch (error) {
      console.info('The sky is not available here.', error);
    }
  };
  void open();

  onTick(({ time, delta, scroll }) => {
    now = time;
    if (!sky) return;
    const length = hero.offsetHeight;
    const gone = scroll > length;
    if (canvas.hidden !== gone) canvas.hidden = gone;
    if (gone) return;
    fit();
    began ||= time;
    const pinned = Math.max(1, length - view.height);
    const still = stillness.matches;
    const dawn = still ? 0 : ease(scroll / pinned, 0.12, 1);
    const lit = still ? 1 : ease(time - began, 0.1, 2.6);
    const strum = name.energy();
    // The light takes the words with it.
    const words = (1 - ease(dawn, 0.03, 0.22)).toFixed(3);
    if (words !== shown) {
      shown = words;
      text.style.opacity = words;
      text.style.visibility = words === '0.000' ? 'hidden' : '';
    }
    title.style.opacity = dawn > 0.2 ? (1 - ease(dawn, 0.3, 0.72)).toFixed(3) : '';
    for (const axis of ['x', 'y'] as const) look[axis] += (goal[axis] - look[axis]) * (1 - Math.exp(-delta * 3));
    // Phones draw every second picture, and none at all once the sky is quite still on the screen.
    frame++;
    const state = scroll;
    if (still && state === drawn) return;
    if (touch && frame % 2) return;
    drawn = state;
    sky.render({ time: still ? 20 : time, lit, strum, dawn, look: still ? { x: 0, y: 0 } : look, rise: Math.max(0, scroll - pinned) / view.height });
  });

  return () => { if (!stillness.matches) sky?.ring(now, 0.9); };
}
