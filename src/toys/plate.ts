import { ball, Cam, dot, HAND, hand, INK, line, scars, shape, STATE } from '../draw';
import { Scars, type Toy, type ToyOptions, type V2 } from '../toy';

/**
 * Elliptic umbilic. A ball in a dimple between three hills and three valleys, on a plate you tilt by pressing
 * on it. The tilts that keep the ball are a triangle with sides bent inwards: it takes a firm tilt towards a
 * hill to lose it, and hardly any towards a valley.
 *
 * Height is A(x³ - 3xy²) + W(x² + y²), minus the tilt.
 */
const A = 0.45, W = 0.45, TILT = 0.52, G = 34, DRAG = 1.5;

/** Slope of the plate at x, y when it is pressed at px, py. */
export const slope = (x: number, y: number, px: number, py: number): V2 => [3 * A * (x * x - y * y) + 2 * W * x - px, -6 * A * x * y + 2 * W * y - py];
const height = (x: number, y: number): number => A * (x ** 3 - 3 * x * y * y) + W * (x * x + y * y);

/** The edge of the set of tilts with a resting place, at angle t, for dimple strength w. */
export const edge = (t: number, w = W): V2 => {
  const r = w / (3 * A), x = r * Math.cos(t), y = r * Math.sin(t);
  return [3 * A * (x * x - y * y) + 2 * w * x, -6 * A * x * y + 2 * w * y];
};

const RIM = 1.02, S = 0.84, R = 0.066, PITCH = 1.0, RINGS = 14, SPOKES = 60, FLOOR = 0.12;

export class PlateToy implements Toy {
  private p: V2 = [0, 0]; private v: V2 = [0, 0];
  private z = 1.4; private vz = 0;
  private mode: 'drop' | 'roll' | 'fall' | 'wait' = 'drop';
  private wait = 0;
  private tilt: V2 = [0, 0];
  private at: V2 = [0, 0];
  private rest: V2 | null = null;
  private scars = new Scars();
  private cam = new Cam(0, PITCH);

  constructor(private o: ToyOptions) {}

  step(dt: number, [hx, hy]: V2): void {
    this.at = [hx, hy];
    // Turned a quarter, so one valley points at the viewer and one hill stands at the back.
    let dx = hx / 1.05, dy = -(hy - FLOOR) / 0.8; const far = Math.hypot(dx, dy);
    if (far > 1) { dx /= far; dy /= far; }
    this.tilt = [dy * TILT, -dx * TILT];
    const [px, py] = this.tilt, { p, v } = this;
    if (this.mode === 'wait') { if ((this.wait -= dt) < 0) { this.mode = 'drop'; this.p = [0, 0]; this.v = [0, 0]; this.z = 1.5; this.vz = 0; } return; }
    if (this.mode === 'drop') {
      this.vz -= 6 * dt; this.z += this.vz * dt;
      if (this.z <= 0) { this.mode = 'roll'; this.rest = this.settle([0, 0]); this.o.fx.clack(1); }
      return;
    }
    if (this.mode === 'fall') {
      this.vz -= 9 * dt; this.z += this.vz * dt; p[0] += v[0] * dt; p[1] += v[1] * dt;
      if (this.z < -3) { this.mode = 'wait'; this.wait = 0.25; }
      return;
    }
    const s = slope(p[0], p[1], px, py);
    for (const i of [0, 1] as const) { v[i] += dt * (-G * s[i] - DRAG * v[i]); p[i] += dt * v[i]; }
    if (this.rest) {
      const next = this.settle(this.rest);
      if (!next) { this.scars.add(px, py, 0.008); this.o.fx.snap(0.8, 0.8); }
      this.rest = next;
    }
    if (Math.hypot(p[0], p[1]) > RIM) { this.mode = 'fall'; this.z = this.level(p[0], p[1]); this.vz = 0; }
  }

  /** Where a ball creeping down from p would stop, or null if it runs off. */
  private settle(p: V2): V2 | null {
    let [x, y] = p;
    for (let i = 0; i < 400; i++) {
      const [a, b] = slope(x, y, ...this.tilt);
      if (Math.hypot(a, b) < 1e-4) break;
      x -= a * 0.35; y -= b * 0.35;
      if (Math.hypot(x, y) > 0.7) return null;
    }
    return [x, y];
  }

  private level(x: number, y: number): number { return 0.8 * (height(x, y) - this.tilt[0] * x - this.tilt[1] * y); }
  /** From plate coordinates to the screen. */
  private see(x: number, y: number, z: number): [number, number, number] {
    const q = this.cam.at(-y, x, z);
    return [q[0] * S, q[1] * S + FLOOR, q[2]];
  }

  draw(g: CanvasRenderingContext2D): void {
    const things: { d: number; draw(): void }[] = [];
    const grid = Array.from({ length: RINGS + 1 }, (_, i) => Array.from({ length: SPOKES + 1 }, (_, j) => {
      const r = (i / RINGS) * RIM, t = (j / SPOKES) * 2 * Math.PI, x = r * Math.cos(t), y = r * Math.sin(t);
      return [x, y, this.level(x, y)] as const;
    }));
    g.fillStyle = 'rgba(32,26,30,.2)'; g.beginPath(); g.ellipse(0.03, FLOOR + 0.3, 0.88, 0.68, 0, 0, 7); g.fill();
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SPOKES; j++) {
      const c = [grid[i]![j]!, grid[i + 1]![j]!, grid[i + 1]![j + 1]!, grid[i]![j + 1]!], q = c.map((v) => this.see(...v));
      const mx = (c[0]![0] + c[2]![0]) / 2, my = (c[0]![1] + c[2]![1]) / 2, [sx, sy] = slope(mx, my, ...this.tilt);
      // Light from the upper left of the screen.
      const lit = Math.max(0, (0.66 - 0.4 * sy + 0.3 * sx) / Math.hypot(1, sx * 0.8, sy * 0.8)), k = Math.min(1, 0.5 + 0.62 * lit);
      // Valleys are violet and hills cream, whatever the tilt.
      const up = Math.min(1, Math.max(0, height(mx, my) / 0.42)), band = i % 2 ? 1 : 0.955;
      things.push({ d: (q[0]![2] + q[2]![2]) / 2, draw: () => {
        g.beginPath(); for (const p of q) g.lineTo(p[0], p[1]); g.closePath();
        g.fillStyle = g.strokeStyle = `rgb(${(104 + 151 * up) * k * band | 0},${(66 + 178 * up) * k * band | 0},${(156 + 64 * up) * k * band | 0})`; g.lineWidth = 0.005; g.fill(); g.stroke();
      } });
    }
    for (let j = 0; j < SPOKES; j++) {
      const a = this.see(...grid[RINGS]![j]!), b = this.see(...grid[RINGS]![j + 1]!);
      things.push({ d: (a[2] + b[2]) / 2 - 0.06, draw: () => line(g, [a, b], 0.02, INK) });
    }
    if (this.mode !== 'wait') {
      const [x, y] = this.p, floor = this.level(x, y), z = this.mode === 'fall' ? this.z : floor + (this.mode === 'drop' ? Math.max(0, this.z) : 0);
      const q = this.see(x, y, z + R / S), under = this.see(x, y, floor + 0.01);
      if (this.mode !== 'fall') things.push({ d: under[2] - 0.12, draw: () => { g.fillStyle = 'rgba(32,26,30,.28)'; g.beginPath(); g.ellipse(under[0], under[1], R, R * 0.8, 0, 0, 7); g.fill(); } });
      things.push({ d: q[2] - 0.12, draw: () => ball(g, q[0], q[1], R) });
    }
    things.sort((a, b) => b.d - a.d);
    for (const t of things) t.draw();
    hand(g, this.at[0], this.at[1], 0.036);
  }

  /** Every triangle for every dimple strength: two horns meeting at the umbilic point. This plate is one slice. */
  graph(g: CanvasRenderingContext2D): void {
    const cam = new Cam(0.25 + this.at[0] * 0.3, 0.42), K = 0.92 / (W * W / A), Z = 0.95;
    const see = (p: V2, w: number): V2 => { const q = cam.at(-p[1] * K, p[0] * K, (w / W) * Z); return [q[0] * 0.78, q[1] * 0.78 - 0.32]; };
    const slice = (w: number, n = 60): V2[] => Array.from({ length: n }, (_, i) => see(edge((i / n) * 2 * Math.PI, w), w));
    const top = 1.05;
    for (let i = -10; i <= 10; i++) line(g, slice((i / 10) * W * top), 0.007, 'rgba(32,26,30,.5)', true);
    for (const t of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) line(g, range2(-top, top).map((k) => see(edge(k < 0 ? t + Math.PI : t, k * W).map((v) => v) as V2, k * W)), 0.016, INK);
    const now = slice(W);
    shape(g, now, 'rgba(255,244,220,.85)'); line(g, now, 0.018, INK, true);
    scars(g, this.scars.points.map((p) => see(p, W)), 0.013);
    const h = see(this.tilt, W);
    if (this.rest) dot(g, h[0], h[1], 0.03, STATE);
    line(g, [h, h], 0.012, HAND);
    hand(g, h[0], h[1], 0.035);
  }

  wander(t: number): V2 { const r = 0.12 + 0.5 * (0.5 - 0.5 * Math.cos(t * 0.5)); return [r * Math.sin(t * 0.9), FLOOR + r * Math.cos(t * 0.9)]; }
}
const range2 = (lo: number, hi: number): number[] => Array.from({ length: 41 }, (_, i) => lo + ((hi - lo) * i) / 40);
