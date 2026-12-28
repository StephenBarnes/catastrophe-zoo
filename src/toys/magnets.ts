import { ball, HAND, hand, INK, line, scars, shape } from '../draw';
import { range, Sheet } from '../sheet';
import { clamp, Scars, Watcher, type Toy, type ToyOptions, type V2, type View } from '../toy';
import { clampBox, inBox } from './wheel';

/**
 * Butterfly. An iron ball on a table between two magnets, on a cord of constant tension that runs to your
 * hand. Held low, the cord wins. Held high it loses its sideways grip, and there is a pocket where the ball can
 * rest at the left magnet, at the right one, or balanced under the hand between them.
 *
 * Lengths are in units of half the distance between the magnets.
 */
const M = 0.1, D = 0.25;
const magnet = (u: number): number => (M * u) / (u * u + D * D) ** 1.5;
/** Slope of the potential at x, for a hand at `over`, `high` above the table. */
export const slope = (x: number, over: number, high: number): number => (x - over) / Math.hypot(x - over, high) + magnet(x - 1) + magnet(x + 1);

const A1 = 1.4, H0 = 0.3, H1 = 1.95, REACH = 1.75;
const norm = (over: number, high: number): V2 => [over / A1, ((high - H0) / (H1 - H0)) * 2 - 1];
const S = 0.72, TABLE = 0.62, R = 0.075;

export class MagnetToy implements Toy {
  private x = 0; private v = 0; private turn = 0;
  private over = 0; private high = 1;
  private watch = new Watcher(0, -3, 3, 0.2);
  private scars = new Scars();
  private sheet?: Sheet;
  private ticks = 0;
  private stuck = false;

  constructor(private o: ToyOptions) {
    if (!o.small) this.sheet = new Sheet(range(-REACH, REACH, 110), range(H0, H1, 22), (x, high) => {
      const s = clamp(-(magnet(x - 1) + magnet(x + 1)), -0.9999, 0.9999), over = x - (high * s) / Math.sqrt(1 - s * s);
      return [...norm(over, high), x / REACH, slope(x + 1e-4, over, high) - slope(x - 1e-4, over, high)];
    });
  }

  step(dt: number, [hx, hy]: V2): void {
    const over = this.over = clamp(hx / S, -1.9, 1.9), high = this.high = clamp((TABLE - R - hy) / S, 0.12, 2.1);
    const f = (x: number): number => slope(x, over, high);
    this.v += dt * (-85 * f(this.x) - 7 * this.v);
    this.x += dt * this.v; this.turn += (dt * this.v * S) / R;
    if (this.watch.update(f, this.x, this.v)) { this.scars.add(over, high, 0.02); this.o.fx.snap(0.6, 1.3); }
    const stuck = Math.min(Math.abs(this.x - 1), Math.abs(this.x + 1)) < 0.12;
    if (stuck && !this.stuck && Math.abs(this.v) > 1) this.o.fx.clack(1);
    this.stuck = stuck;
    if (++this.ticks % 6 === 0) this.sheet?.push(...clampBox(norm(over, high)), clamp(this.x / REACH, -1, 1));
  }

  draw(g: CanvasRenderingContext2D, view: View): void {
    const X = this.x * S, y = TABLE - R, hx = this.over * S, hy = y - this.high * S;
    scars(g, this.scars.points.map(([a, h]) => [a * S, y - h * S]));
    for (const side of [-1, 1]) {
      const cx = side * S;
      // Horseshoe, poles up against the underside of the table.
      for (const [w, c] of [[0.13, INK], [0.1, HAND]] as const) {
        g.beginPath(); g.moveTo(cx - 0.1, TABLE + 0.05); g.lineTo(cx - 0.1, TABLE + 0.16); g.arc(cx, TABLE + 0.16, 0.1, Math.PI, 0, true); g.lineTo(cx + 0.1, TABLE + 0.05);
        g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'butt'; g.lineJoin = 'round'; g.stroke();
      }
      for (const p of [-0.1, 0.1]) { g.fillStyle = INK; g.fillRect(cx + p - 0.065, TABLE + 0.04, 0.13, 0.07); }
    }
    shape(g, [[view.x0, TABLE], [view.x1, TABLE], [view.x1, TABLE + 0.045], [view.x0, TABLE + 0.045]], INK);
    line(g, [[hx, hy], [X, y]], 0.014, INK);
    ball(g, X, y, R, this.turn);
    hand(g, hx, hy);
  }

  graph(g: CanvasRenderingContext2D): void { this.sheet?.draw(g, clampBox(norm(this.over, this.high)), clamp(this.x / REACH, -1, 1), inBox(this.scars.points.map(([a, h]) => norm(a, h)))); }
  wander(t: number): V2 { return [0.62 * Math.sin(t * 0.8), -0.25 + 0.15 * Math.sin(t * 0.33)]; }
}
