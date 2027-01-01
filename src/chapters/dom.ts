export const pick = (selector: string) => document.querySelector<HTMLElement>(selector)!;

/** 0 before `from`, 1 after `to`, with a soft start and end. */
export const ease = (value: number, from: number, to: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
