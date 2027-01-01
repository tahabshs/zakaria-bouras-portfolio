import { view } from '../layout';
import type { Tick } from '../ticker';
import { readPieces, type Piece, type Point } from './path';

interface Pluck { piece: number; at: number; time: number; power: number }

/** The guitar's cable: it follows the marks in the page, grows with scrolling, and swings when something crosses it. */
export class Cable {
  /** Where the real plug is, in pixels of the window, while the guitar is on stage. */
  jack: (() => Point | null) | null = null;
  /** 0 is smooth, 1 is as ragged as an overdriven signal. */
  noise = 0;
  onPluck: ((height: number, power: number) => void) | null = null;
  private readonly ctx: CanvasRenderingContext2D;
  private pieces: Piece[] = [];
  private plucks: Pluck[] = [];
  private grown = 0;
  private drawn = '';
  private time = 0;
  private scale = 1;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly marks: HTMLElement[], private readonly still: () => boolean) {
    this.ctx = canvas.getContext('2d')!;
  }

  measure(): void {
    this.scale = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * this.scale);
    this.canvas.height = Math.round(this.canvas.clientHeight * this.scale);
    this.pieces = readPieces(this.marks);
    this.drawn = '';
  }

  update({ time, delta, scroll }: Tick): void {
    this.time = time;
    const goal = scroll + view.height * 0.92;
    this.grown = this.still() ? Infinity : Math.abs(goal - this.grown) > view.height * 3 || this.grown === Infinity ? goal : this.grown + (goal - this.grown) * (1 - Math.exp(-delta * 7));
    this.plucks = this.plucks.filter((pluck) => time - pluck.time < 2.4);
    const plug = this.jack?.() ?? null;
    const state = `${scroll.toFixed(1)} ${this.grown.toFixed(0)} ${plug ? `${plug.x.toFixed(1)} ${plug.y.toFixed(1)}` : ''}`;
    if (state === this.drawn && !this.plucks.length && this.noise < 0.02) return;
    this.drawn = state;
    this.draw(scroll, plug);
  }

  private draw(scroll: number, plug: Point | null): void {
    const { ctx, scale } = this;
    const height = this.canvas.height / scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.beginPath();
    this.pieces.forEach((piece, number) => {
      const count = piece.x.length;
      // Once the page has climbed above the plug, the cable simply comes from behind its edge.
      let open = piece.fromJack && plug !== null && piece.y[0] - scroll > plug.y + 20;
      if (open) this.hang(plug!, { x: piece.x[0], y: piece.y[0] - scroll }, false);
      for (let i = 0; i < count; i++) {
        if (piece.reach[i] > this.grown) break;
        const y = piece.y[i] - scroll;
        if (y < -120 || y > height + 120) { open = false; continue; }
        const [dx, dy] = this.swing(piece, number, i);
        if (open) ctx.lineTo(piece.x[i] + dx, y + dy);
        else ctx.moveTo(piece.x[i] + dx, y + dy);
        open = true;
        if (i === count - 1 && piece.toJack && plug) this.hang({ x: piece.x[i], y }, plug, true);
      }
    });
    const thick = Math.max(3.4, Math.min(view.width / 300, 5.5));
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = '#0c0a09';
    ctx.lineWidth = thick;
    ctx.stroke();
    ctx.translate(-thick * 0.16, -thick * 0.16);
    ctx.strokeStyle = '#d9b892';
    ctx.lineWidth = thick * 0.3;
    ctx.stroke();
  }

  /** The loose end between the plug and the page. */
  private hang(a: Point, b: Point, upwards: boolean): void {
    const sag = Math.max(60, Math.abs(b.y - a.y) * 0.5);
    if (!upwards) this.ctx.moveTo(a.x, a.y);
    const away = Math.sign(a.x - view.width / 2) * 30 || 30;
    if (upwards) this.ctx.bezierCurveTo(a.x, a.y - 40, b.x - 30, b.y + sag, b.x, b.y);
    else this.ctx.bezierCurveTo(a.x + away, a.y + sag, b.x, b.y - sag, b.x, b.y);
  }

  private swing(piece: Piece, number: number, i: number): [number, number] {
    let shift = 0;
    for (const pluck of this.plucks) {
      if (pluck.piece !== number) continue;
      const age = this.time - pluck.time;
      const far = Math.abs(i - pluck.at) * 9;
      shift += pluck.power * 26 * Math.exp(-age * 2.6) * Math.exp(-((far / (150 + age * 260)) ** 2)) * Math.cos(age * 46 - far * 0.03);
    }
    if (this.noise > 0.02) shift += this.noise * 13 * (Math.abs(((i * 0.37 + this.time * 9) % 2) - 1) * 2 - 1) * Math.sin(i * 1.7 + this.time * 31);
    if (!shift) return [0, 0];
    const [a, b] = [Math.max(0, i - 1), Math.min(piece.x.length - 1, i + 1)];
    const [tx, ty] = [piece.x[b] - piece.x[a], piece.y[b] - piece.y[a]];
    const length = Math.hypot(tx, ty) || 1;
    return [(-ty / length) * shift, (tx / length) * shift];
  }

  /** Call with each movement of the pointer, in pixels of the page. */
  cross(from: Point, to: Point): void {
    if (this.still()) return;
    for (const [number, piece] of this.pieces.entries()) {
      for (let i = 0; i < piece.x.length - 4; i += 4) {
        if (piece.reach[i] > this.grown) return;
        if (Math.abs(piece.y[i] - to.y) > 500) continue;
        if (!meets(from, to, piece.x[i], piece.y[i], piece.x[i + 4], piece.y[i + 4])) continue;
        if (this.plucks.some((pluck) => pluck.piece === number && Math.abs(pluck.at - i) < 14 && this.time - pluck.time < 0.12)) continue;
        const power = Math.min(1, 0.35 + Math.hypot(to.x - from.x, to.y - from.y) / 120);
        this.plucks.push({ piece: number, at: i, time: this.time, power });
        if (this.plucks.length > 6) this.plucks.shift();
        this.onPluck?.(1 - (piece.y[i] - view.scroll) / view.height, power);
        return;
      }
    }
  }
}

function meets(a: Point, b: Point, cx: number, cy: number, dx: number, dy: number): boolean {
  const side = (px: number, py: number, qx: number, qy: number, x: number, y: number) => (qx - px) * (y - py) - (qy - py) * (x - px);
  return side(a.x, a.y, b.x, b.y, cx, cy) * side(a.x, a.y, b.x, b.y, dx, dy) < 0 && side(cx, cy, dx, dy, a.x, a.y) * side(cx, cy, dx, dy, b.x, b.y) < 0;
}
