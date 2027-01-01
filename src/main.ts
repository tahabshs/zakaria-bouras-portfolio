import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/hanken-grotesk/index.css';
import './styles/base.css';
import './styles/chapters.css';
import { setUpSound } from './audio/sound';
import { setUpAbout } from './chapters/about';
import { setUpCable } from './chapters/cable';
import { setUpFilm } from './chapters/film';
import { setUpCurtain, setUpReel } from './chapters/gap';
import { setUpGuitar } from './chapters/guitar';
import { setUpName } from './chapters/name';
import { setUpPlayer } from './chapters/player';
import { setUpScrolling } from './chapters/scroll';
import { setUpSky } from './chapters/sky';
import { setUpSmear } from './chapters/street';
import { setUpTitles } from './chapters/titles';
import { startClock, stillness } from './ticker';

setUpScrolling();
const name = setUpName();
const flare = setUpSky(name);
const guitar = setUpGuitar(() => { name.strike(); flare(); });
setUpFilm(stillness.matches ? () => {} : guitar.play);
if (!stillness.matches) {
  setUpAbout();
  setUpSmear();
  setUpCurtain();
  setUpReel();
  void document.fonts.ready.then(setUpTitles);
}
setUpCable(guitar.jack);
setUpSound(document.querySelector<HTMLButtonElement>('.sound')!, stillness.matches ? () => {} : guitar.show);
setUpPlayer(guitar.ripple);
startClock();
void guitar.load();
