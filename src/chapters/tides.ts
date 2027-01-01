/** Gentle Tides: the letters of the title rise and sink one after the other, like water. */
export function setUpTide(): void {
  const title = document.querySelector<HTMLElement>('.tide')!;
  title.setAttribute('aria-label', title.textContent!);
  let place = 0;
  for (const word of title.querySelectorAll('span')) {
    word.ariaHidden = 'true';
    word.replaceChildren(...[...word.textContent!].map((letter) => {
      const part = Object.assign(document.createElement('b'), { textContent: letter });
      part.style.setProperty('--i', String(place++));
      return part;
    }));
  }
  // It only moves while it can be seen.
  new IntersectionObserver(([{ isIntersecting }]) => title.classList.toggle('moves', isIntersecting)).observe(title);
}

/** Totem & Friends: the letters are stacked one by one, from the ground up. */
export function setUpPole(): void {
  const pole = document.querySelector('.totem-pole')!;
  pole.classList.add('apart');
  const seen = new IntersectionObserver(([{ isIntersecting }]) => {
    if (!isIntersecting) return;
    pole.classList.remove('apart');
    seen.disconnect();
  }, { rootMargin: '0px 0px -30% 0px' });
  seen.observe(pole);
}
