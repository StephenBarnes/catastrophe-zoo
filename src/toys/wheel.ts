import { ball, dot, HAND, hand, INK, scars } from '../draw';
import { range, Sheet } from '../sheet';
import { Scars, Watcher, type Toy, type ToyOptions, type V2 } from '../toy';

/**
 * Cusp. Zeeman's catastrophe machine: a wheel with a pin on its rim, held by two rubber bands. One is fixed,
 * the other is in your hand. There is a diamond, invisible until its edges get marked, where the wheel has two
 * places to rest; leave it by the wrong side and the wheel snaps over.
 *
 * Lengths are in wheel radii with y up; the wheel is at the origin and `turn` is the angle of the pin.
 */
export const ANCHOR = -3, SLACK = 1.5;
const STIFF = 240, DRAG = 5;

/** Torque on the wheel from both bands, for a hand at x, y. */
export function torque(turn: number, x: number, y: number): number {
  const c = Math.cos(turn), s = Math.sin(turn);
  const pull = (ax: number, ay: number): number => {
    const dx = ax - c, dy = ay - s, L = Math.hypot(dx, dy);
    return L <= SLACK ? 0 : ((L - SLACK) / L) * (c * dy - s * dx);
  };
  return pull(ANCHOR, 0) + pull(x, y);
}

const A0 = 1.2, A1 = 4.4, B1 = 1.6;
const norm = (x: number, y: number): V2 => [((x - A0) / (A1 - A0)) * 2 - 1, y / B1];

/** Resting states, drawn as the height of the pin. Built from the angle and the pull along the spoke. */
export function wheelSheet(fine = 1): Sheet {
  return new Sheet(range(-Math.PI, Math.PI, 72 * fine), range(-2.6, 2.6, 40 * fine), (turn, along) => {
    const across = -torque(turn, Math.cos(turn), Math.sin(turn)), T = Math.hypot(across, along) || 1e-9, L = SLACK + T;
    const dir = turn + Math.atan2(across, along), x = Math.cos(turn) + L * Math.cos(dir), y = Math.sin(turn) + L * Math.sin(dir);
    const e = 1e-4;
    return [...norm(x, y), Math.sin(turn) * 0.9, torque(turn - e, x, y) - torque(turn + e, x, y)];
  });
}

const R = 0.335, X0 = -0.24;

export class WheelToy implements Toy {
  private turn = 0.3; private speed = 0;
  private watch = new Watcher(0.3, -40, 40, 0.5, 2 * Math.PI);
  private scars = new Scars();
  private sheet?: Sheet;
  private at: V2 = [3, 0];
  private ticks = 0;

  constructor(private o: ToyOptions) { if (!o.small) this.sheet = wheelSheet(); }

  step(dt: number, [hx, hy]: V2): void {
    const x = (hx - X0) / R, y = -hy / R;
    this.at = [x, y];
    this.speed += dt * (STIFF * torque(this.turn, x, y) - DRAG * this.speed);
    this.turn += dt * this.speed;
    if (Math.abs(this.turn) > 20) { const k = 2 * Math.PI * Math.round(this.turn / (2 * Math.PI)); this.turn -= k; this.watch.rest -= k; }
    if (this.watch.update((t) => -torque(t, x, y), this.turn, this.speed)) { this.scars.add(hx, hy); this.o.fx.snap(1, 1.1); }
    if (++this.ticks % 6 === 0) this.sheet?.push(...norm(x, y), Math.sin(this.turn) * 0.9);
  }

  draw(g: CanvasRenderingContext2D): void {
    const hx = X0 + this.at[0] * R, hy = -this.at[1] * R, px = X0 + R * Math.cos(this.turn), py = -R * Math.sin(this.turn), ax = X0 + ANCHOR * R;
    scars(g, this.scars.points);
    dot(g, X0 + 0.02, 0.03, R * 1.1, 'rgba(32,26,30,.18)');
    dot(g, X0, 0, R * 1.1, INK); dot(g, X0, 0, R * 1.05, HAND);
    g.save(); g.translate(X0, 0); g.rotate(-this.turn);
    g.fillStyle = INK;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.84, (i * Math.PI) / 3 - 0.26, (i * Math.PI) / 3 + 0.26); g.fill(); }
    g.restore();
    dot(g, X0, 0, R * 0.2, HAND); dot(g, X0, 0, R * 0.08, INK);
    this.band(g, ax, 0, px, py); this.band(g, hx, hy, px, py);
    dot(g, ax, 0, 0.03, INK);
    ball(g, px, py, 0.052);
    hand(g, hx, hy);
  }

  /** Thinner as it stretches; sagging when slack. */
  private band(g: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number): void {
    const L = Math.hypot(ax - bx, ay - by) / R, loose = Math.max(0, SLACK - L) * R * 0.7;
    g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + loose, bx, by);
    g.lineCap = 'round'; g.lineWidth = 0.032 * Math.min(1, Math.sqrt(SLACK / L)); g.strokeStyle = '#7a2a1c'; g.stroke();
  }

  graph(g: CanvasRenderingContext2D): void { this.sheet?.draw(g, clampBox(norm(...this.at)), Math.sin(this.turn) * 0.9, inBox(this.scars.points.map(([x, y]) => norm((x - X0) / R, -y / R)))); }
  wander(t: number): V2 { return [X0 + R * 2.9, 0.42 * Math.sin(t * 0.9)]; }
}

export const clampBox = ([a, b]: V2): V2 => [Math.max(-1, Math.min(1, a)), Math.max(-1, Math.min(1, b))];
export const inBox = (points: V2[]): V2[] => points.filter(([a, b]) => Math.abs(a) <= 1 && Math.abs(b) <= 1);
