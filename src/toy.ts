/** What every exhibit has in common. */

export type V2 = [number, number];

/** Sounds a toy can ask for. Tiles and tests pass `silent`. */
export interface Fx {
  snap(power?: number, pitch?: number): void;
  clack(power?: number): void;
  pop(): void;
  chime(): void;
}
export const silent: Fx = { snap() {}, clack() {}, pop() {}, chime() {} };

/** The visible part of the scene, in scene units, and how many pixels one unit covers. */
export interface View { x0: number; x1: number; y0: number; y1: number; px: number }

export interface ToyOptions { fx: Fx; small: boolean }

/**
 * Scene units: the middle of the scene is (0, 0), y points down, and the area that is always visible is
 * |x| <= 1.35, |y| <= 1. The hand (mouse) is given in the same units and is the only input.
 */
export interface Toy {
  step(dt: number, hand: V2): void;
  draw(g: CanvasRenderingContext2D, view: View): void;
  /** The side graph, drawn in the box |x|, |y| <= 1. */
  graph(g: CanvasRenderingContext2D): void;
  /** Where the hand drifts when nobody is holding it. */
  wander(t: number): V2;
}

export const STEP = 1 / 240;

/** A mark in control space where a resting state disappeared. Enough of them draw the catastrophe set. */
export class Scars {
  readonly points: V2[] = [];
  add(x: number, y: number, apart = 0.012): void {
    if (this.points.some(([a, b]) => Math.hypot(a - x, b - y) < apart)) return;
    this.points.push([x, y]);
    if (this.points.length > 500) this.points.shift();
  }
}

/** From x, slide downhill until the slope changes sign: where it comes to rest, or ±Infinity past the ends. */
export function settle(slope: (x: number) => number, x: number, lo: number, hi: number, dx = 0.01): number {
  const dir = slope(x) > 0 ? -1 : 1;
  let a = x;
  for (;;) {
    const b = a + dir * dx;
    if (b < lo || b > hi) return dir * Infinity;
    if (slope(b) * dir >= 0) {
      let near = a, far = b;
      for (let i = 0; i < 20; i++) {
        const mid = (near + far) / 2;
        if (slope(mid) * dir >= 0) far = mid; else near = mid;
      }
      return (near + far) / 2;
    }
    a = b;
  }
}

/**
 * Follows the resting place under a moving state, and says when that place vanishes: the exact moment of the
 * catastrophe, before inertia blurs it.
 */
export class Watcher {
  rest: number;
  constructor(start: number, private lo: number, private hi: number, private jump: number, private wrap = 0) { this.rest = start; }

  update(slope: (x: number) => number, x: number, v: number): boolean {
    if (!Number.isFinite(this.rest)) { this.rest = settle(slope, x, this.lo, this.hi); return false; }
    const next = settle(slope, this.rest, this.lo, this.hi);
    const jumped = Math.abs(next - this.rest) > this.jump;
    this.rest = next;
    if (!jumped && Math.abs(this.apart(x)) > this.jump && Math.abs(v) < 0.2) this.rest = settle(slope, x, this.lo, this.hi);
    return jumped;
  }
  private apart(x: number): number {
    const d = x - this.rest;
    return this.wrap ? d - this.wrap * Math.round(d / this.wrap) : d;
  }
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
