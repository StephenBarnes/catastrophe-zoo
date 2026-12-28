import type { V2 } from './toy';

/** One colour code everywhere: what you hold is cream, what responds is vermilion. */
export const INK = '#201a1e';
export const STATE = '#e5432b';
export const HAND = '#fff4dc';

type G = CanvasRenderingContext2D;

export function dot(g: G, x: number, y: number, r: number, fill: string): void {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill();
}

export function line(g: G, points: readonly (readonly number[])[], width: number, stroke: string, closed = false): void {
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(p[0]!, p[1]!) : g.moveTo(p[0]!, p[1]!)));
  if (closed) g.closePath();
  g.lineWidth = width; g.strokeStyle = stroke; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}

export function shape(g: G, points: readonly (readonly number[])[], fill: string): void {
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(p[0]!, p[1]!) : g.moveTo(p[0]!, p[1]!)));
  g.closePath(); g.fillStyle = fill; g.fill();
}

/** The grip that stands in for the cursor. */
export function hand(g: G, x: number, y: number, r = 0.05): void {
  g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = r * 0.95; g.strokeStyle = INK; g.stroke();
  g.lineWidth = r * 0.55; g.strokeStyle = HAND; g.stroke();
}

/** The thing that responds: a ball, with a turning mark if it rolls. */
export function ball(g: G, x: number, y: number, r: number, turn?: number): void {
  dot(g, x, y, r, STATE);
  g.save(); g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  if (turn !== undefined) {
    g.translate(x, y); g.rotate(turn);
    g.fillStyle = HAND; g.fillRect(-r, -r * 0.2, 2 * r, r * 0.4);
    g.rotate(-turn); g.translate(-x, -y);
  }
  g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 1.12, 0, 7); g.rect(x + 2 * r, y - 2 * r, -4 * r, 4 * r);
  g.fillStyle = 'rgba(60,0,20,.28)'; g.fill('evenodd');
  g.restore();
}

export function scars(g: G, points: readonly V2[], r = 0.011): void {
  g.fillStyle = STATE; g.beginPath();
  for (const [x, y] of points) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }
  g.fill();
}

/** Orthographic camera. World: x right, y away, z up. */
export class Cam {
  private cy = 1; private sy = 0; private cp = 1; private sp = 0;
  constructor(yaw: number, pitch: number) { this.aim(yaw, pitch); }
  aim(yaw: number, pitch: number): void {
    this.cy = Math.cos(yaw); this.sy = Math.sin(yaw); this.cp = Math.cos(pitch); this.sp = Math.sin(pitch);
  }
  /** Screen x, screen y (down), depth (bigger is farther). */
  at(x: number, y: number, z: number): [number, number, number] {
    const X = x * this.cy + y * this.sy, Y = y * this.cy - x * this.sy;
    return [X, -(z * this.cp + Y * this.sp), Y * this.cp - z * this.sp];
  }
}

/** The recent path of the state, fading out. */
export class Trail {
  private points: number[][] = [];
  push(p: number[] | null): void {
    if (p) this.points.push(p); else this.points = [];
    if (this.points.length > 40) this.points.shift();
  }
  draw(g: G, project: (p: number[]) => readonly number[], width: number): void {
    const n = this.points.length;
    g.strokeStyle = STATE; g.lineCap = 'round'; g.lineWidth = width;
    for (let i = 1; i < n; i++) {
      const a = project(this.points[i - 1]!), b = project(this.points[i]!);
      g.globalAlpha = (i / n) ** 2 * 0.8;
      g.beginPath(); g.moveTo(a[0]!, a[1]!); g.lineTo(b[0]!, b[1]!); g.stroke();
    }
    g.globalAlpha = 1;
  }
}
