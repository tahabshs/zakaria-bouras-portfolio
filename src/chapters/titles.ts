/** Titles that take their full width once they are seen. */
export function setUpTitles(): void {
  const titles = [...document.querySelectorAll<HTMLElement>('.about h2, .gap h2, .film h2, .now h3')];
  const seen = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) if (isIntersecting) { target.classList.add('struck'); seen.unobserve(target); window.setTimeout(() => { (target as HTMLElement).style.minHeight = ''; }, 1500); }
  }, { rootMargin: '0px 0px -18% 0px' });
  for (const title of titles) {
    title.style.setProperty('--wide', getComputedStyle(title).fontStretch);
    // The line keeps its height while the letters are still narrow.
    title.style.minHeight = `${title.offsetHeight}px`;
    title.classList.add('strike');
    seen.observe(title);
  }
}
