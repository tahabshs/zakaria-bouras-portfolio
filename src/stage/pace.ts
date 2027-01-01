/** How many pictures are timed before deciding anything. */
const SAMPLE = 50;
/** Slower than this, in seconds per picture, counts as struggling. */
const SLOW = 1 / 48;
/** Share of the full sharpness at each step. */
const STEPS = [1, 0.84, 0.7, 0.58];

/**
 * Lowers the sharpness step by step on a device that cannot keep up.
 * A browser that saves battery also shows fewer pictures; fewer pixels do not help there, so the last step is taken back for good.
 */
export function pacekeeper(apply: (sharpness: number) => void): (delta: number, scene: string) => void {
  let step = 0;
  let before = 0;
  let count = 0;
  let total = 0;
  let settled = false;
  let last = '';
  return (delta, scene) => {
    if (settled) return;
    // Only pictures of the same scene can be compared.
    if (scene !== last) { last = scene; before = count = total = 0; }
    total += delta;
    if (++count < SAMPLE) return;
    const pace = total / count;
    count = total = 0;
    if (before && pace > before * 0.94) {
      settled = true;
      apply(STEPS[--step]);
      return;
    }
    before = 0;
    if (pace < SLOW) return;
    if (step === STEPS.length - 1) { settled = true; return; }
    before = pace;
    apply(STEPS[++step]);
  };
}
