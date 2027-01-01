/**
 * Where things are in the page. Asking the browser in every frame is slow, so each place is measured once
 * and again only when the page changes its size.
 */
const places = new Map<Element, { top: number; height: number }>();
export const view = { width: innerWidth, height: innerHeight, scroll: scrollY };

const forget = () => {
  places.clear();
  view.width = innerWidth;
  view.height = innerHeight;
};
addEventListener('resize', forget);
new ResizeObserver(forget).observe(document.body);

/** The top and bottom of an element that does not stick or move, in pixels of the window. */
export function rectOf(element: Element): { top: number; bottom: number; height: number } {
  let place = places.get(element);
  if (!place) {
    const { top, height } = element.getBoundingClientRect();
    places.set(element, place = { top: top + scrollY, height });
  }
  const top = place.top - view.scroll;
  return { top, bottom: top + place.height, height: place.height };
}

/** Whether an element is in the window or just outside it. */
export function near(element: Element): boolean {
  const { top, bottom } = rectOf(element);
  return bottom > -100 && top < view.height + 100;
}

/** How far an element has travelled through the window: 0 when its top enters at `enter`, 1 when its bottom leaves at `leave` (parts of the window). */
export function travelled(element: Element, enter = 1, leave = 0): number {
  const { top, height } = rectOf(element);
  return Math.min(1, Math.max(0, (view.height * enter - top) / (height + view.height * (enter - leave))));
}
