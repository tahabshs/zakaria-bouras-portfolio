import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import './styles/base.css';
import './styles/chapters.css';
import { setUpSound } from './audio/sound';
import { setUpAbout } from './chapters/about';
import { setUpCurtain, setUpReel } from './chapters/gap';
import { setUpScrolling } from './chapters/scroll';
import { setUpSmear } from './chapters/street';
import { setUpTitles } from './chapters/titles';
import { startClock, stillness } from './ticker';

setUpScrolling();
if (!stillness.matches) {
  setUpAbout();
  setUpSmear();
  setUpCurtain();
  setUpReel();
  void document.fonts.ready.then(setUpTitles);
}
setUpSound(document.querySelector<HTMLButtonElement>('.sound')!);
startClock();
