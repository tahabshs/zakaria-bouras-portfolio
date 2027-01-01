import { near, rectOf, view } from '../layout';
import { onTick } from '../ticker';
import { ease, pick } from './dom';

/** About: the house lights go up. Sunlit plaster rises over the dark stage. */
export function setUpAbout(): void {
  const about = pick('.about');
  const sheets = [pick('.about .bg'), pick('.about-profile')];
  let shown = '';
  onTick(() => {
    if (!near(about)) return;
    const lit = ease(1 - rectOf(about).top / view.height, 0.1, 0.75).toFixed(3);
    if (lit === shown) return;
    shown = lit;
    for (const sheet of sheets) sheet.style.setProperty('--lit', lit);
  });
}
