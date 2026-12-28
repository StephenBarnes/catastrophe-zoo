import { ball, HAND, hand, INK, line, shape } from '../draw';
import { range, Sheet } from '../sheet';
import { clamp, Scars, Watcher, type Toy, type ToyOptions, type V2, type View } from '../toy';
import { clampBox } from './wheel';

/**
 * Swallowtail. A marble on a bendable chute. It can rest in an upper pocket, a lower pocket, or nowhere.
 * Where you cross the edge decides whether losing the upper pocket drops it one step or all the way.
 *
 * The chute is exactly the swallowtail potential x⁵/5 + Ax³/3 + bx²/2 + cx; the hand sets b and c.
 */
export const A = -3;
export const slope = (x: number, b: number, c: number): number => x ** 4 + A * x * x + b * x + c;
const height = (x: number, b: number, c: number): number => x ** 5 / 5 + (A * x ** 3) / 3 + (b * x * x) / 2 + c * x;

const B1 = 3.6, C0 = -1.8, C1 = 3.2;
const norm = (b: number, c: number): V2 => [b / B1, ((c - C0) / (C1 - C0)) * 2 - 1];
const SX = 0.44, SY = 0.17, Y0 = 0.05, LEFT = -2.2, RIGHT = 2.35, R = 0.06;

export class MarbleToy implements Toy {
  private x = 1.7; private v = 0; private turn = 0;
  /** Set while the marble is in the air: position and velocity in scene units. */
  private air: { x: number; y: number; vx: number; vy: number } | null = null;
  private wait = 0;
  private b = 0; private c = 1;
  private watch = new Watcher(1.7, -4, 4, 0.35);
  private scars = new Scars();
  private sheet?: Sheet;
  private ticks = 0;
  private at: V2 = [0, 0];

  constructor(private o: ToyOptions) {
    if (!o.small) this.sheet = new Sheet(range(-2.2, 2.2, 64), range(-B1, B1, 30), (x, b) => {
      const c = -(x ** 4 + A * x * x + b * x);
      return [...norm(b, c), x / 2.2, 4 * x ** 3 + 2 * A * x + b];
    });
  }

  private ground(x: number): number { return Y0 - SY * height(x, this.b, this.c); }

  step(dt: number, hand: V2): void {
    this.at = hand;
    this.b = clamp((hand[0] / 1.2) * B1, -B1, B1);
    this.c = clamp(C0 + ((0.85 - hand[1]) / 1.7) * (C1 - C0), C0, C1);
    const { b, c, air } = this;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait <= 0) this.air = { x: 2 * SX, y: Math.min(-1.2, this.ground(2) - 0.5), vx: 0, vy: 0.6 };
    } else if (air) {
      air.vy += 5 * dt; air.x += air.vx * dt; air.y += air.vy * dt;
      const x = air.x / SX;
      if (air.vx === 0 && air.y > this.ground(x) - R) {
        this.x = x; this.v = 0; this.air = null; this.watch.rest = Infinity;
        this.o.fx.clack(0.8);
      } else if (air.y > 1.6) { this.air = null; this.wait = 0.35; }
    } else {
      this.v += dt * (-11 * slope(this.x, b, c) - 2.4 * this.v);
      this.v = clamp(this.v, -9, 9);
      this.x += dt * this.v; this.turn += (dt * this.v * SX) / R;
      if (this.watch.update((x) => slope(x, b, c), this.x, this.v)) { this.scars.add(...norm(b, c), 0.02); this.o.fx.snap(0.7, 1.5); }
      if (this.x < LEFT) this.air = { x: this.x * SX, y: this.ground(this.x) - R, vx: Math.min(-0.2, this.v * SX * 0.6), vy: 0 };
    }
    if (++this.ticks % 6 === 0) this.sheet?.push(...norm(b, c), this.riding() ? clamp(this.x / 2.2, -1, 1) : null);
  }
  private riding(): boolean { return !this.air && this.wait <= 0; }

  draw(g: CanvasRenderingContext2D, view: View): void {
    // Pistons hold the chute in shape.
    for (let i = 0; i < 9; i++) {
      const x = LEFT + 0.2 + (i * (RIGHT - LEFT - 0.4)) / 8, X = x * SX, y = this.ground(x) + 0.03;
      line(g, [[X, y], [X, Math.max(y, view.y1)]], 0.018, INK);
      line(g, [[X, Math.max(0.78, y + 0.12)], [X, view.y1 + 0.1]], 0.055, INK);
    }
    shape(g, [[view.x0, 0.93], [view.x1, 0.93], [view.x1, view.y1], [view.x0, view.y1]], INK);
    const track: V2[] = range(LEFT, RIGHT, 80).map((x) => [x * SX, this.ground(x) + 0.018]);
    line(g, track, 0.05, INK); line(g, track, 0.026, HAND);
    if (this.air) ball(g, this.air.x, this.air.y, R, this.turn);
    else if (this.wait <= 0) {
      const tilt = Math.atan2(-SY * slope(this.x, this.b, this.c), SX);
      ball(g, this.x * SX + Math.sin(tilt) * R, this.ground(this.x) - Math.cos(tilt) * R, R, this.turn);
    }
    hand(g, this.at[0], this.at[1]);
  }

  graph(g: CanvasRenderingContext2D): void { this.sheet?.draw(g, clampBox(norm(this.b, this.c)), this.riding() ? clamp(this.x / 2.2, -1, 1) : null, this.scars.points); }
  wander(t: number): V2 { return [0.12 + 0.3 * Math.sin(t * 0.31), -0.42 - 0.38 * Math.sin(t * 0.75 - 1)]; }
}
