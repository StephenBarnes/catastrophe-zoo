import { HAND, hand, INK, line, shape, STATE } from '../draw';
import { range, Sheet } from '../sheet';
import { clamp, Scars, Watcher, type Toy, type ToyOptions, type V2, type View } from '../toy';
import { clampBox } from './wheel';

/**
 * Cusp again, at sea. Lift the crate up the pole and the boat gets harder to keep upright, until it rolls over.
 * Upside down is a resting place too: only by taking the crate down past the keel does the boat right itself.
 *
 * Plain hydrostatics on a polygon. Body coordinates have y up and the origin at the waterline amidships.
 */
type Poly = V2[];
const BEAM = 0.33, DECK = 0.2, KEEL = -0.2;
export const HULL: Poly = [[-BEAM, DECK], ...range(-1, 1, 16).map((t): V2 => [BEAM * Math.sign(t) * Math.abs(t) ** 0.7, KEEL * (1 - Math.abs(t) ** 3)]), [BEAM, DECK]];

function areaCentre(p: Poly): [area: number, x: number, y: number] {
  let a = 0, x = 0, y = 0;
  p.forEach(([x0, y0], i) => { const [x1, y1] = p[(i + 1) % p.length]!, c = x0 * y1 - x1 * y0; a += c; x += (x0 + x1) * c; y += (y0 + y1) * c; });
  return a ? [Math.abs(a / 2), x / (3 * a), y / (3 * a)] : [0, 0, 0];
}

/** Area and centre (relative to the boat's origin, world axes) of the hull below water, heeled and heaved. */
function submerged(roll: number, heave: number): [number, number, number] {
  const c = Math.cos(roll), s = Math.sin(roll), out: Poly = [];
  const world = HULL.map(([x, y]): V2 => [x * c - y * s, x * s + y * c + heave]);
  world.forEach((p, i) => {
    const q = world[(i + 1) % world.length]!;
    if (p[1] <= 0) out.push(p);
    if (p[1] <= 0 !== q[1] <= 0) { const t = p[1] / (p[1] - q[1]); out.push([p[0] + (q[0] - p[0]) * t, 0]); }
  });
  return areaCentre(out);
}

const FULL = areaCentre(HULL)[0], MASS = 0.5 * FULL, CARGO = 0.3, BALLAST: V2 = [0, -0.02];
const centre = (cx: number, cy: number): V2 => [CARGO * cx + (1 - CARGO) * BALLAST[0], CARGO * cy + (1 - CARGO) * BALLAST[1]];

/** Sideways position of the buoyancy at rest in the water, for every angle of roll. */
const TABLE_N = 720;
const float = range(-Math.PI, Math.PI, TABLE_N).map((roll) => {
  let lo = -1, hi = 1;
  for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (submerged(roll, mid)[0] > MASS) lo = mid; else hi = mid; }
  return submerged(roll, lo)[1];
});
function buoy(roll: number): number {
  const t = ((((roll + Math.PI) / (2 * Math.PI)) % 1) + 1) % 1 * TABLE_N, i = Math.floor(t) % TABLE_N;
  return float[i]! + (float[i + 1]! - float[i]!) * (t - Math.floor(t));
}
/** Slope of the potential energy against roll, for a crate at cx, cy on the boat. */
export function slope(roll: number, cx: number, cy: number): number {
  const [gx, gy] = centre(cx, cy);
  return gx * Math.cos(roll) - gy * Math.sin(roll) - buoy(roll);
}

const X1 = 0.36, Y0 = -0.5, Y1 = 0.85, SEA = 0.26;
const norm = (cx: number, cy: number): V2 => [cx / X1, ((cy - Y0) / (Y1 - Y0)) * 2 - 1];

/** The state shown in the graph: up when the boat is upright, down when it is capsized. */
const upright = (roll: number): number => 0.9 * Math.cos(roll);

export class BoatToy implements Toy {
  private roll = 0.05; private spin = 0; private heave = 0; private lift = 0;
  private cx = 0; private cy = 0.3;
  private time = 0;
  private watch = new Watcher(0, -40, 40, 0.3, 2 * Math.PI);
  private scars = new Scars();
  private sheet?: Sheet;
  private at: V2 = [0, 0];
  private ticks = 0;

  constructor(private o: ToyOptions) {
    if (!o.small) this.sheet = new Sheet(range(-Math.PI, Math.PI, 120), range(Y0, Y1, 24), (roll, cy) => {
      const gy = centre(0, cy)[1], c = Math.cos(roll), gx = (buoy(roll) + gy * Math.sin(roll)) / (Math.abs(c) < 1e-6 ? 1e-6 : c), cx = gx / CARGO;
      return [...norm(cx, cy), upright(roll), slope(roll + 0.012, cx, cy) - slope(roll - 0.012, cx, cy)];
    });
  }

  step(dt: number, [hx, hy]: V2): void {
    this.at = [hx, hy]; this.time += dt;
    const cx = this.cx = clamp(hx, -X1, X1), cy = this.cy = clamp(SEA - hy, Y0, Y1);
    const [area, bx] = submerged(this.roll, this.heave), [gx, gy] = centre(cx, cy);
    const c = Math.cos(this.roll), s = Math.sin(this.roll), wave = 0.0015 * Math.sin(this.time * 1.7);
    this.lift += dt * (9 * (area / MASS - 1) - 3.5 * this.lift);
    this.heave += dt * this.lift;
    this.spin += dt * (190 * ((area / MASS) * (bx - (gx * c - gy * s)) + wave) - 2.6 * this.spin);
    this.roll += dt * this.spin;
    if (this.watch.update((r) => slope(r, cx, cy), this.roll, this.spin)) { this.scars.add(...norm(cx, cy), 0.02); this.o.fx.snap(1, 0.55); }
    if (Math.abs(this.roll) > Math.PI + 0.3) { const k = 2 * Math.PI * Math.sign(this.roll); this.roll -= k; this.watch.rest -= k; }
    if (++this.ticks % 6 === 0) this.sheet?.push(...norm(cx, cy), upright(this.roll));
  }

  draw(g: CanvasRenderingContext2D, view: View): void {
    const sea = (depth: number, amp: number, speed: number, fill: string) => {
      const p: V2[] = [];
      for (let x = view.x0; x <= view.x1 + 0.05; x += 0.05) p.push([x, SEA + depth + amp * Math.sin(x * 7 + this.time * speed) + amp * 0.6 * Math.sin(x * 12.3 - this.time * speed * 0.7)]);
      shape(g, [...p, [view.x1, view.y1], [view.x0, view.y1]], fill);
    };
    sea(-0.035, 0.012, 1.1, '#6fa9a8'); sea(0.02, 0.012, 1.1, '#3f8790');
    g.save(); g.translate(0, SEA - this.heave); g.rotate(-this.roll); g.scale(1, -1);
    line(g, [[0, Y0 - 0.06], [0, Y1 + 0.06]], 0.034, INK);
    const y = this.cy;
    line(g, [[-X1, y], [X1, y]], 0.026, INK);
    shape(g, HULL, STATE);
    line(g, HULL, 0.022, INK, true);
    shape(g, [[-BEAM + 0.01, DECK - 0.07], [BEAM - 0.01, DECK - 0.07], [BEAM - 0.01, DECK - 0.04], [-BEAM + 0.01, DECK - 0.04]], HAND);
    const b = 0.085, x = this.cx;
    shape(g, [[x - b, y - b], [x + b, y - b], [x + b, y + b], [x - b, y + b]], INK);
    shape(g, [[x - b + 0.02, y - b + 0.02], [x + b - 0.02, y - b + 0.02], [x + b - 0.02, y + b - 0.02], [x - b + 0.02, y + b - 0.02]], HAND);
    line(g, [[x - b + 0.02, y - b + 0.02], [x + b - 0.02, y + b - 0.02]], 0.014, INK);
    g.restore();
    g.globalAlpha = 0.55; sea(0, 0.012, 1.4, '#2f7480'); sea(0.3, 0.02, 0.9, '#205864'); g.globalAlpha = 1;
    hand(g, this.at[0], this.at[1]);
  }

  graph(g: CanvasRenderingContext2D): void { this.sheet?.draw(g, clampBox(norm(this.cx, this.cy)), upright(this.roll), this.scars.points); }
  wander(t: number): V2 { return [0.2 * Math.sin(t * 0.9), -0.05 - 0.42 * Math.sin(t * 0.45 - 0.8)]; }
}
