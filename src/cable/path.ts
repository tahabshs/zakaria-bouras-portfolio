export interface Point { x: number; y: number }

/** A piece of cable without a break, as points a few pixels apart. */
export interface Piece {
  x: Float32Array;
  y: Float32Array;
  /** The lowest place the cable has reached up to each point: what scrolling must pass to reveal it. */
  reach: Float32Array;
  /** Its first mark hangs from the guitar, or its last one goes to it. */
  fromJack: boolean;
  toJack: boolean;
}

const STEP = 9;

/** A smooth line through all points. Uneven distances do not make it overshoot (centripetal Catmull-Rom). */
export function smoothLine(points: Point[]): Point[] {
  if (points.length < 2) return points;
  const first = { x: 2 * points[0].x - points[1].x, y: 2 * points[0].y - points[1].y };
  const end = points.length - 1;
  const last = { x: 2 * points[end].x - points[end - 1].x, y: 2 * points[end].y - points[end - 1].y };
  const all = [first, ...points, last];
  const line: Point[] = [];
  const gap = (a: Point, b: Point) => Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)) || 1e-3;
  for (let i = 1; i < all.length - 2; i++) {
    const [p0, p1, p2, p3] = [all[i - 1], all[i], all[i + 1], all[i + 2]];
    const [d1, d2, d3] = [gap(p0, p1), gap(p1, p2), gap(p2, p3)];
    const slope = (axis: 'x' | 'y'): [number, number] => [
      (p2[axis] - p1[axis]) + d2 * ((p1[axis] - p0[axis]) / d1 - (p2[axis] - p0[axis]) / (d1 + d2)),
      (p2[axis] - p1[axis]) + d2 * ((p3[axis] - p2[axis]) / d3 - (p3[axis] - p1[axis]) / (d2 + d3)),
    ];
    const [mx, my] = [slope('x'), slope('y')];
    const steps = Math.max(2, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / STEP));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const [a, b, c, d] = [2 * t ** 3 - 3 * t * t + 1, t ** 3 - 2 * t * t + t, -2 * t ** 3 + 3 * t * t, t ** 3 - t * t];
      line.push({ x: a * p1.x + b * mx[0] + c * p2.x + d * mx[1], y: a * p1.y + b * my[0] + c * p2.y + d * my[1] });
    }
  }
  line.push(points[end]);
  return line;
}

/** Reads the marks in the page. `data-lift` starts a new piece, where the cable disappears behind someone. */
export function readPieces(marks: HTMLElement[]): Piece[] {
  const pieces: { points: Point[]; fromJack: boolean; toJack: boolean }[] = [];
  for (const mark of marks) {
    const { left, top } = mark.getBoundingClientRect();
    const point = { x: left + window.scrollX, y: top + window.scrollY };
    if (!pieces.length || 'lift' in mark.dataset) pieces.push({ points: [], fromJack: false, toJack: false });
    const piece = pieces[pieces.length - 1];
    piece.points.push(point);
    if ('fromJack' in mark.dataset) piece.fromJack = true;
    if ('toJack' in mark.dataset) piece.toJack = true;
  }
  let lowest = -Infinity;
  return pieces.map(({ points, ...ends }) => {
    const line = smoothLine(points);
    return {
      ...ends,
      x: Float32Array.from(line, (p) => p.x),
      y: Float32Array.from(line, (p) => p.y),
      reach: Float32Array.from(line, (p) => (lowest = Math.max(lowest, p.y))),
    };
  });
}
