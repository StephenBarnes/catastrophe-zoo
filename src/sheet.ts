import { Cam, dot, hand, INK, line, scars, STATE, Trail } from './draw';
import type { V2 } from './toy';

/**
 * A point on a surface of resting states. a and b are the two controls (right, away), s the state (up), all
 * within ±1 of the box; k is positive where the state is stable.
 */
type Vertex = readonly [a: number, b: number, s: number, k: number];
interface Face { p: Vertex[]; light: number }

const mix = (p: Vertex, q: Vertex, t: number): Vertex => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t];

/** The part of a polygon where `side` is positive. `cut` gets the new corners. */
function clip(poly: Vertex[], side: (v: Vertex) => number, cut?: Vertex[]): Vertex[] {
  const out: Vertex[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length]!, dp = side(p), dq = side(q);
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) { const m = mix(p, q, dp / (dp - dq)); out.push(m); cut?.push(m); }
  });
  return out;
}

/**
 * The classic picture of a catastrophe: the folded sheet of resting states above the plane of controls, with
 * the folds' shadow on the plane below.
 */
export class Sheet {
  private faces: Face[] = [];
  /** Unstable states are places too, but nothing stays there: they are drawn as dots, not as a sheet. */
  private ghosts: Vertex[] = [];
  readonly folds: [Vertex, Vertex][] = [];
  private cam = new Cam(-0.5, 0.5);
  private trail = new Trail();

  constructor(us: number[], vs: number[], at: (u: number, v: number) => Vertex) {
    const grid = us.map((u) => vs.map((v) => at(u, v)));
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++) {
      let poly = [grid[i]![j]!, grid[i + 1]![j]!, grid[i + 1]![j + 1]!, grid[i]![j + 1]!];
      if (!poly.every((v) => v.every(Number.isFinite))) continue;
      for (const axis of [0, 1, 2] as const) for (const sign of [1, -1]) if (poly.length) poly = clip(poly, (v) => 1 - sign * v[axis]);
      if (poly.length < 3) continue;
      const cut: Vertex[] = [];
      const stable = clip(poly, (v) => v[3], cut), unstable = clip(poly, (v) => -v[3]);
      if (cut.length === 2) this.folds.push([cut[0]!, cut[1]!]);
      if (stable.length > 2) this.faces.push({ p: stable, light: light(stable) });
      if (i % 2 === 0 && unstable.length > 2) this.ghosts.push(mix(unstable[0]!, unstable[2]!, 0.5));
    }
  }

  push(a: number, b: number, s: number | null): void { this.trail.push(s === null ? null : [a, b, s]); }

  draw(g: CanvasRenderingContext2D, at: V2, state: number | null, marks: readonly V2[]): void {
    const S = 0.6;
    this.cam.aim(-0.45 - at[0] * 0.3, 0.46);
    const pt = (v: readonly number[]): [number, number, number] => {
      const [x, y, d] = this.cam.at(v[0]!, v[1]!, v[2]! * 0.85);
      return [x * S, y * S - 0.12, d];
    };
    const floor = (a: number, b: number) => pt([a, b, -1.45]);
    // The plane of controls.
    g.beginPath();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const p = floor(a, b); g.lineTo(p[0], p[1]); }
    g.closePath(); g.fillStyle = 'rgba(32,26,30,.16)'; g.fill();
    g.beginPath();
    for (const [p, q] of this.folds) { const a = floor(p[0], p[1]), b = floor(q[0], q[1]); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); }
    g.lineWidth = 0.016; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke();
    scars(g, marks.map(([a, b]) => { const p = floor(a, b); return [p[0], p[1]] as V2; }), 0.014);

    const things: { d: number; draw(): void }[] = [];
    for (const f of this.faces) {
      const q = f.p.map(pt);
      things.push({
        d: q.reduce((sum, p) => sum + p[2], 0) / q.length,
        draw: () => {
          g.beginPath();
          for (const p of q) g.lineTo(p[0], p[1]);
          g.closePath();
          g.fillStyle = g.strokeStyle = `rgb(${255 * f.light | 0},${244 * f.light | 0},${220 * f.light | 0})`;
          g.lineWidth = 0.006; g.fill(); g.stroke();
        },
      });
    }
    for (const v of this.ghosts) { const p = pt(v); things.push({ d: p[2], draw: () => { g.fillStyle = INK; g.fillRect(p[0] - 0.005, p[1] - 0.005, 0.01, 0.01); } }); }
    for (const [p, q] of this.folds) {
      const a = pt(p), b = pt(q);
      things.push({ d: (a[2] + b[2]) / 2 - 0.03, draw: () => line(g, [a, b], 0.014, INK) });
    }
    const foot = floor(at[0], at[1]);
    if (state !== null) {
      const top = pt([at[0], at[1], state]);
      things.push({ d: top[2] - 0.12, draw: () => dot(g, top[0], top[1], 0.05, STATE) });
    }
    things.sort((x, y) => y.d - x.d);
    for (const t of things) t.draw();
    if (state !== null) {
      // Drawn again faintly, so it is never quite lost behind the sheet.
      const top = pt([at[0], at[1], state]);
      g.globalAlpha = 0.35; dot(g, top[0], top[1], 0.05, STATE);
      line(g, [foot, top], 0.008, INK);
      g.globalAlpha = 1;
      this.trail.draw(g, pt, 0.02);
    }
    hand(g, foot[0], foot[1], 0.035);
  }
}

/** How bright a face is, lit from the upper left. */
function light(p: Vertex[]): number {
  const [o, q, r] = [p[0]!, p[1]!, p[2]!];
  const u = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], v = [r[0] - o[0], r[1] - o[1], r[2] - o[2]];
  const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
  const l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
  return 0.72 + 0.28 * Math.abs((-0.55 * n[0]! - 0.35 * n[1]! + 0.76 * n[2]!) / l);
}

export const range = (lo: number, hi: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
