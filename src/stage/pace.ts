/** How many pictures are timed before deciding anything. */
const SAMPLE = 50;
/** The slowest of them are left out: a single hiccup says nothing about the device. */
const KEPT = 42;
/** Pictures ignored at first, while the page is still busy and the guitar flies in. */
const WARM_UP = 110;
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
  let times: number[] = [];
  let shown = 0;
  let settled = false;
  let last = '';
  return (delta, scene) => {
    if (settled || ++shown < WARM_UP) return;
    // Only pictures of the same scene can be compared.
    if (scene !== last) { last = scene; before = 0; times = []; }
    if (times.push(delta) < SAMPLE) return;
    const pace = times.sort((a, b) => a - b).slice(0, KEPT).reduce((sum, time) => sum + time, 0) / KEPT;
    times = [];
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
