import { giveBack, takeOver } from '../audio/sound';

/** Plays videos in their place. YouTube is only contacted after a click; without JavaScript the link simply opens. The lights go out meanwhile. */
export function setUpVideos(): void {
  for (const place of document.querySelectorAll<HTMLElement>('[data-video]')) {
    const link = place.querySelector('a')!;
    const room = place.closest('section')!;
    let screen: HTMLIFrameElement | null = null;
    const stop = () => {
      screen?.remove();
      screen = null;
      link.hidden = false;
      room.classList.remove('lights-off');
      giveBack(stop);
    };
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      screen = Object.assign(document.createElement('iframe'), {
        src: `https://www.youtube-nocookie.com/embed/${place.dataset.video}?autoplay=1&rel=0`,
        title: `Video: ${place.dataset.title}`,
        allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
        allowFullscreen: true,
        referrerPolicy: 'strict-origin-when-cross-origin',
      });
      place.append(screen);
      link.hidden = true;
      screen.focus();
      room.classList.add('lights-off');
      takeOver(stop);
    });
  }
}
