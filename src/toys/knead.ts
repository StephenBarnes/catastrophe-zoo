import { hand, HAND, INK, line } from '../draw';
import { LightField } from '../light';
import { clamp, type Toy, type ToyOptions, type V2, type View } from '../toy';

/**
 * Parabolic umbilic. A blob of glass you knead, and the light it throws on the wall. The two controls you hold
 * and the two directions across the wall are the four that this catastrophe needs, so every other kind (folds,
 * cusps, swallowtails, both other umbilics) turns up somewhere as you move.
 *
 * The light comes from the potential x²y + y⁴/4 + wx² + ty² + ux + vy, one ray for every x, y.
 */
export const land = (x: number, y: number, w: number, t: number): V2 => [-2 * x * (y + w), -(x * x + y * y * y + 2 * t * y)];

const W1 = 1.1, T1 = 1.0, SIZE = 0.52, REACH = 1.7;

export class KneadToy implements Toy {
  private at: V2 = [0, 0]; private w = 0; private t = 0;
  private light: LightField;
  private last: V2 = [9, 9];
  private bead = document.createElement('canvas');

  constructor(private o: ToyOptions) {
    const k = o.small ? 0.42 : 1;
    this.light = new LightField(Math.round(680 * k), Math.round(414 * k), o.small ? 20000 : 90000, [-1.84, -1.12, 1.84, 1.12]);
    this.bead.width = this.bead.height = 72;
  }

  step(_dt: number, h: V2): void {
    this.at = h;
    const w = clamp((h[0] / 1.2) * W1, -W1, W1), t = clamp((-h[1] / 0.9) * T1, -T1, T1), side = kind(w, t);
    if (side !== kind(this.w, this.t)) this.o.fx.chime();
    this.w = w; this.t = t;
  }

  draw(g: CanvasRenderingContext2D, _view: View): void {
    const { w, t, light } = this;
    const moved = Math.hypot(w - this.last[0], t - this.last[1]); this.last = [w, t];
    light.shine((a, b) => {
      const x = (2 * a - 1) * REACH, y = (2 * b - 1) * REACH, r = (x * x + y * y) / (REACH * REACH);
      if (r > 1) return;
      // Dimmer towards the rim, so the edge of the glass makes no line of its own.
      const u = -2 * x * (y + w), v = x * x + y * y * y + 2 * t * y;
      const e = (1 - r) * (1 - r) * Math.min(1, Math.max(0, (1.84 - SIZE * Math.abs(u)) * 1.6));
      light.add(0, SIZE * u, SIZE * (v - 0.4), e);
      light.add(1, SIZE * u * 1.014, SIZE * (v * 1.014 - 0.4), e);
      light.add(2, SIZE * u * 1.03, SIZE * (v * 1.03 - 0.4), e);
    }, moved > 0.003 ? 0.35 : 0.9);
    light.paint(g, moved > 0.003 ? 0.2 : 0.031, [255, 214, 160]);
    this.glass(g);
    hand(g, this.at[0], this.at[1], 0.03);
  }

  /** The blob itself, lit by its own slopes. */
  private glass(g: CanvasRenderingContext2D): void {
    const n = this.bead.width, c = this.bead.getContext('2d')!, image = c.createImageData(n, n), d = image.data;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const X = ((i + 0.5) / n) * 2 - 1, Y = ((j + 0.5) / n) * 2 - 1, r = Math.hypot(X, Y), at = (j * n + i) * 4;
      if (r > 1) continue;
      const [u, v] = land(X * 1.3, Y * 1.3, this.w, this.t), rim = 0.5 * r ** 6;
      const nx = u * 0.3 + X * rim * 3, ny = v * 0.3 + Y * rim * 3, lit = (0.5 - nx * 0.6 - ny * 0.7) / Math.hypot(1, nx, ny), gleam = Math.max(0, lit) ** 5 * 1.4;
      d[at] = 120 + 90 * lit + 180 * gleam; d[at + 1] = 74 + 80 * lit + 180 * gleam; d[at + 2] = 92 + 70 * lit + 170 * gleam;
      d[at + 3] = 235 * Math.min(1, (1 - r) * n * 0.4);
    }
    c.putImageData(image, 0, 0);
    g.drawImage(this.bead, this.at[0] - 0.17, this.at[1] - 0.17, 0.34, 0.34);
  }

  /** The plane of the two controls, with the lines where the pattern changes its kind. */
  graph(g: CanvasRenderingContext2D): void {
    const see = (w: number, t: number): V2 => [(w / W1) * 0.85, (-t / T1) * 0.75];
    const curve = (from: number, to: number, f: (w: number) => number) => {
      const p: V2[] = [];
      for (let i = 0; i <= 60; i++) { const w = from + ((to - from) * i) / 60, t = f(w); if (Math.abs(t) <= T1) p.push(see(w, t)); }
      return p;
    };
    const corners = [see(-W1, -T1), see(W1, -T1), see(W1, T1), see(-W1, T1)];
    g.beginPath(); for (const p of corners) g.lineTo(p[0], p[1]); g.closePath(); g.fillStyle = 'rgba(255,214,160,.1)'; g.fill();
    for (const [width, stroke] of [[0.03, INK], [0.016, '#e9ac8a']] as const) {
      line(g, curve(-W1, W1, () => 0), width, stroke);
      line(g, curve(-W1, W1, (w) => -1.5 * w * w), width, stroke);
      line(g, curve(0, W1, (w) => 0.1 * w * w), width, stroke);
    }
    const h = see(this.w, this.t); line(g, [h, h], 0.01, HAND); hand(g, h[0], h[1], 0.04);
  }

  wander(t: number): V2 { return [0.75 * Math.cos(t * 0.43), 0.1 - 0.55 * Math.sin(t * 0.61)]; }
}

/** Which region of the control plane this is. Crossing between them changes the pattern's kind. */
const kind = (w: number, t: number): number => (t > 0 ? 1 : 0) + (t > -1.5 * w * w ? 2 : 0) + (w > 0 && t > 0.1 * w * w ? 4 : 0) + (w > 0 ? 8 : 0);
