import { giveBack, takeOver } from '../audio/sound';

/** Opens songs in a small Spotify player. Spotify is only contacted after a click; without JavaScript the links simply open. */
export function setUpPlayer(onOpen: () => void): void {
  const player = document.querySelector<HTMLElement>('.player')!;
  const frame = player.querySelector('.player-frame')!;
  let source: HTMLAnchorElement | null = null;

  const close = () => {
    const inside = player.contains(document.activeElement);
    player.hidden = true;
    frame.replaceChildren();
    source?.classList.remove('playing');
    // Only when the visitor closes it, not when something else begins to play.
    if (inside) source?.focus();
    source = null;
    giveBack(close);
  };
  player.querySelector('.player-close')!.addEventListener('click', close);
  player.addEventListener('keydown', ({ key }) => { if (key === 'Escape') close(); });

  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-player]')) {
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      source?.classList.remove('playing');
      source = link;
      link.classList.add('playing');
      frame.replaceChildren(Object.assign(document.createElement('iframe'), {
        src: `https://open.spotify.com/embed/${link.dataset.player}?theme=0`,
        title: `Spotify player: ${link.dataset.title}`,
        allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
      }));
      player.hidden = false;
      takeOver(close);
      onOpen();
    });
  }
}
