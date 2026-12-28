import { Cam, dot, HAND, hand, line, shape, STATE } from '../draw';
import { LightField } from '../light';
import { clamp, type Toy, type ToyOptions, type V2, type View } from '../toy';

/**
 * Hyperbolic umbilic. Sunlight through a drop of glass, onto a floor. Raise the drop and the light folds up;
 * move it sideways and it gets squeezed one way or the other. Perfectly round and at the right height, the light
 * is a point. Any squeeze opens that into a star, and at a certain height two of the star's corners touch the
 * outer curve and swap over: a hyperbolic umbilic on each side.
 *
 * The lens bends light by the slope of ax²/2 + by²/2 + K(x² + y²)²/4: a real lens, with its aberration.
 */
const FOCUS = 0.65, K = 1.2, SQUEEZE = 0.45;
export const lens = (squeeze: number): V2 => [FOCUS - squeeze * SQUEEZE, FOCUS + squeeze * SQUEEZE];

/** Where light entering at x, y lands when the floor is `far` below. */
export const land = (x: number, y: number, [a, b]: V2, far: number): V2 => {
  const k = K * (x * x + y * y);
  return [x - far * (a + k) * x, y - far * (b + k) * y];
};

/** The bright curves on the floor: up to two, each a list of points. */
export function caustic(ab: V2, far: number, n = 72): V2[][] {
  const A = 1 - far * ab[0], B = 1 - far * ab[1], k = -far * K, out: V2[][] = [[], []];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
    const p = k * (A * (1 + 2 * s * s) + B * (1 + 2 * c * c)), q = 3 * k * k, d = Math.sqrt(Math.max(0, p * p - 4 * q * A * B));
    [(-p - d) / (2 * q), (-p + d) / (2 * q)].forEach((r2, j) => { const r = Math.sqrt(r2); out[j]!.push(r2 >= 0 && r2 <= 1 ? land(r * c, r * s, ab, far) : [NaN, NaN]); });
  }
  return out;
}
/** The height at which the umbilics happen, for a given squeeze. */
export const umbilic = ([a, b]: V2): number => 2 / (3 * Math.max(a, b) - Math.min(a, b));

const RX = 0.36, FLOOR = 0.48, FLAT = 0.6, MAXFAR = 1.65, SHOW = 2;
const RED = 1, GREEN = 1.012, BLUE = 1.026;

export class DropToy implements Toy {
  private at: V2 = [0, 0];
  private far = 0.6; private squeeze = 0;
  private light: LightField;
  private last: V2 = [9, 9];
  private above = false;

  constructor(private o: ToyOptions) {
    const k = o.small ? 0.4 : 1;
    this.light = new LightField(Math.round(640 * k), Math.round(336 * k), o.small ? 14000 : 80000, [-1.8, -0.95 + FLOOR, 1.8, 0.95 + FLOOR]);
  }

  step(_dt: number, h: V2): void {
    this.at = [clamp(h[0], -1.1, 1.1), clamp(h[1], -0.92, FLOOR - 0.24)];
    this.squeeze = clamp(h[0], -1.1, 1.1);
    this.far = ((FLOOR - this.at[1]) / (FLOOR + 0.92)) * MAXFAR;
    const above = this.far > umbilic(lens(this.squeeze));
    if (above !== this.above) { this.above = above; if (Math.abs(this.squeeze) > 0.12) this.o.fx.chime(); }
  }

  /** The rim of the drop, squeezed the way the lens is. */
  private rim(): V2 { const q = 1 + this.squeeze * 0.28; return [q, 1 / q]; }

  draw(g: CanvasRenderingContext2D, view: View): void {
    const [cx, cy] = this.at, [rx, ry] = this.rim(), ab = lens(this.squeeze), { far, light } = this;
    // Floor in daylight, with the drop's shadow.
    g.fillStyle = '#242c63'; g.beginPath(); g.ellipse(0, FLOOR, 1.32, 0.5, 0, 0, 7); g.fill();
    g.save(); g.clip();
    g.fillStyle = '#161b44'; g.beginPath(); g.ellipse(cx, FLOOR, RX * rx, RX * ry * FLAT, 0, 0, 7); g.fill();
    g.restore();

    const moved = Math.hypot(cx - this.last[0], cy - this.last[1]); this.last = [cx, cy];
    light.shine((u, v) => {
      const x = 2 * u - 1, y = 2 * v - 1, r2 = x * x + y * y;
      if (r2 > 1) return;
      const X = x * rx, Y = y * ry, k = K * (X * X + Y * Y), dx = far * (ab[0] + k) * X, dy = far * (ab[1] + k) * Y;
      light.add(0, cx + RX * SHOW * (X - dx * RED), FLOOR + RX * SHOW * FLAT * (Y - dy * RED), 1);
      light.add(1, cx + RX * SHOW * (X - dx * GREEN), FLOOR + RX * SHOW * FLAT * (Y - dy * GREEN), 1);
      light.add(2, cx + RX * SHOW * (X - dx * BLUE), FLOOR + RX * SHOW * FLAT * (Y - dy * BLUE), 1);
    }, moved > 0.004 ? 0.35 : 0.88);
    light.paint(g, moved > 0.004 ? 0.012 : 0.0022, [255, 236, 200]);

    // Beams down to the drop, and rays from it to the floor.
    g.save(); g.globalCompositeOperation = 'screen'; g.lineCap = 'butt';
    const beam = g.createLinearGradient(0, view.y0, 0, cy); beam.addColorStop(0, 'rgba(255,236,200,.05)'); beam.addColorStop(1, 'rgba(255,236,200,.2)');
    g.fillStyle = beam; g.beginPath(); g.moveTo(cx + RX * rx, view.y0); g.ellipse(cx, cy, RX * rx, RX * ry * FLAT, 0, 0, Math.PI); g.lineTo(cx - RX * rx, view.y0); g.fill();
    g.lineWidth = 0.004; g.strokeStyle = 'rgba(255,226,170,.17)'; g.beginPath();
    for (let ring = 1; ring <= 4; ring++) for (let i = 0; i < 26; i++) {
      const t = ((i + ring / 2) / 26) * 2 * Math.PI, r = ring / 4.1, x = r * Math.cos(t) * rx, y = r * Math.sin(t) * ry, [X, Y] = land(x, y, ab, far);
      g.moveTo(cx + RX * x, cy + RX * y * FLAT);
      g.lineTo(cx + RX * SHOW * X, FLOOR + RX * SHOW * FLAT * Y);
    }
    g.stroke(); g.restore();

    // The drop.
    const glass = g.createRadialGradient(cx - RX * 0.3, cy - RX * 0.2, 0.01, cx, cy, RX * Math.max(rx, 0.8));
    glass.addColorStop(0, 'rgba(235,246,255,.75)'); glass.addColorStop(0.45, 'rgba(150,185,235,.32)'); glass.addColorStop(1, 'rgba(210,230,255,.6)');
    g.fillStyle = glass; g.beginPath(); g.ellipse(cx, cy, RX * rx, RX * ry * FLAT, 0, 0, 7); g.fill();
    g.lineWidth = 0.012; g.strokeStyle = HAND; g.stroke();
    hand(g, cx, cy, 0.04);
  }

  /** The bright curves at every height, stacked: the cusps and folds of the whole beam. The floor is one slice. */
  graph(g: CanvasRenderingContext2D): void {
    const ab = lens(this.squeeze), cam = new Cam(0.45 + this.squeeze * 0.35, 0.34), zs = 40;
    const see = ([x, y]: V2, far: number): V2 => { const q = cam.at(x * 1.7, y * 1.7, 1 - (far / MAXFAR) * 2); return [q[0] * 0.8, q[1] * 0.8]; };
    const curve = (far: number, width: number, stroke: string) => {
      for (const c of caustic(ab, far)) {
        g.beginPath(); let pen = false;
        for (const p of c) { if (!Number.isFinite(p[0]) || Math.hypot(p[0], p[1]) > 0.62) { pen = false; continue; } const s = see(p, far); if (pen) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); pen = true; }
        g.lineWidth = width; g.strokeStyle = stroke; g.stroke();
      }
    };
    for (let i = 1; i <= zs; i++) curve((i / zs) * MAXFAR, 0.007, 'rgba(160,180,255,.5)');
    const square = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as V2[]).map(([x, y]) => see([x * 0.52, y * 0.52], this.far));
    shape(g, square, 'rgba(120,140,230,.22)');
    curve(this.far, 0.024, HAND);
    if (Math.abs(this.squeeze) > 0.03) {
      const far = umbilic(ab), wide = ab[0] < ab[1], big = Math.max(...ab), r = Math.sqrt(Math.max(0, (1 - far * big) / (far * K)));
      for (const s of [-1, 1]) { const p = see(land(wide ? s * r : 0, wide ? 0 : s * r, ab, far), far); dot(g, p[0], p[1], 0.024, STATE); }
    }
    const h = see([0, 0], this.far); line(g, [see([0, 0], 0), h], 0.006, 'rgba(255,244,220,.5)');
    hand(g, ...see([0, 0], 0), 0.035);
  }

  wander(t: number): V2 { return [0.55 * Math.sin(t * 0.37 + 0.9), -0.3 - 0.4 * Math.sin(t * 0.7)]; }
}
