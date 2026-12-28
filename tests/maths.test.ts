import { describe, expect, test } from 'vitest';
import { settle, Watcher } from '../src/toy';
import * as boat from '../src/toys/boat';
import * as drop from '../src/toys/drop';
import { balance, Film } from '../src/toys/film';
import * as knead from '../src/toys/knead';
import * as magnets from '../src/toys/magnets';
import * as marble from '../src/toys/marble';
import * as plate from '../src/toys/plate';
import { torque } from '../src/toys/wheel';

/** Resting states between lo and hi: where the slope goes from down to up. */
function rests(slope: (x: number) => number, lo: number, hi: number, n = 4000): number[] {
  const out: number[] = [];
  for (let i = 0, p = NaN; i <= n; i++) { const x = lo + ((hi - lo) * i) / n, v = slope(x); if (p < 0 && v >= 0) out.push(x); p = v; }
  return out;
}
function jacobian(f: (x: number, y: number) => readonly number[], x: number, y: number, e = 1e-5): number[] {
  const a = f(x + e, y), b = f(x - e, y), c = f(x, y + e), d = f(x, y - e);
  return [(a[0]! - b[0]!) / (2 * e), (c[0]! - d[0]!) / (2 * e), (a[1]! - b[1]!) / (2 * e), (c[1]! - d[1]!) / (2 * e)];
}

describe('fold: soap film', () => {
  const pull = (to: number): Film => {
    const f = new Film(0.8);
    for (let gap = 0.8; gap < to && f.whole; gap += 0.0002) f.step(1 / 240, gap);
    for (let i = 0; i < 2400 && f.whole; i++) f.step(1 / 240, to);
    return f;
  };
  test('settles on the catenoid', () => expect(balance(pull(1.1).neck)).toBeCloseTo(1.1, 2));
  test('holds just under the critical separation of 1.3255, and bursts just over it', () => {
    expect(pull(1.31).whole).toBe(true);
    expect(pull(1.34).whole).toBe(false);
  });
  test('comes back only when the rings nearly touch', () => {
    const f = pull(1.4);
    f.step(1 / 240, 0.5); expect(f.whole).toBe(false);
    f.step(1 / 240, 0.1); expect(f.whole).toBe(true);
  });
});

test('cusp: the wheel has two resting angles inside the diamond and one outside', () => {
  const count = (x: number, y: number) => rests((t) => -torque(t, x, y), -Math.PI + 1e-3, Math.PI + 1.1e-3).length;
  // Cusps on the axis, from the second derivative of the energy there.
  expect([1.6, 1.8, 3.8, 4.0].map((x) => count(x, 1e-4))).toEqual([1, 2, 2, 1]);
  expect([count(2.9, 0.6), count(2.9, 1.4)]).toEqual([2, 1]);
});

test('cusp at sea: which way up the boat can rest depends on the crate', () => {
  const up = (cy: number, at: number) => rests((r) => boat.slope(r, 0.03, cy), at - 1.4, at + 1.4).length > 0;
  expect([up(0, 0), up(0, Math.PI)]).toEqual([true, true]);
  expect([up(0.8, 0), up(0.8, Math.PI)]).toEqual([false, true]);
  expect([up(-0.45, 0), up(-0.45, Math.PI)]).toEqual([true, false]);
});

describe('swallowtail: marble', () => {
  const count = (b: number, c: number) => rests((x) => marble.slope(x, b, c), -4, 4).length;
  test('two pockets inside the swallowtail, one or none outside', () => expect([count(0, 1), count(0, -1), count(0, 3)]).toEqual([2, 1, 0]));
  test('the watcher sees the upper pocket vanish exactly at the fold', () => {
    const b = -1, w = new Watcher(1.8, -4, 4, 0.35);
    let c = 0;
    for (; c < 5; c += 0.001) if (w.update((x) => marble.slope(x, b, c), w.rest, 0)) break;
    // At the fold, slope and curvature are both zero.
    const x = settle((q) => 4 * q ** 3 + 2 * marble.A * q + b, 1.3, 0, 3);
    expect(c).toBeCloseTo(-(x ** 4 + marble.A * x * x + b * x), 2);
  });
});

test('butterfly: one, two or three resting places between the magnets', () => {
  const count = (over: number, high: number) => rests((x) => magnets.slope(x, over, high), -2.5, 2.5).length;
  expect([count(0, 0.5), count(0, 1.4), count(0.4, 1.85), count(0.2, 0.95), count(0.6, 1.4)]).toEqual([1, 3, 2, 2, 1]);
});

test('elliptic umbilic: the plate keeps the ball inside the three-cornered edge, and only there', () => {
  for (let i = 0; i < 24; i++) {
    const [ex, ey] = plate.edge((i / 24) * 2 * Math.PI + 0.05);
    for (const [k, kept] of [[0.93, true], [1.07, false]] as const) {
      let x = 0, y = 0;
      for (let n = 0; n < 6000 && Math.hypot(x, y) < 0.9; n++) { const [a, b] = plate.slope(x, y, ex * k, ey * k); x -= a * 0.3; y -= b * 0.3; }
      expect(Math.hypot(x, y) < 0.9, `angle ${i}, ${k}`).toBe(kept);
    }
  }
});

test('hyperbolic umbilic: light folds on the drawn curves, and loses both directions at the umbilic', () => {
  const ab = drop.lens(0.6), far = drop.umbilic(ab), wide = Math.sqrt((1 - far * ab[1]) / (far * 1.2));
  expect(wide).toBeGreaterThan(0.1);
  for (const v of jacobian((x, y) => drop.land(x, y, ab, far), wide, 0)) expect(v).toBeCloseTo(0, 4);
});

describe('parabolic umbilic: kneaded glass', () => {
  /** Cusps on one side of the light: where the image of the folding line doubles back. */
  const cusps = (w: number, t: number): number => {
    let n = 0;
    const points: (readonly number[] | null)[] = [];
    for (let y = -1.6; y < 1.6; y += 0.0007) { const q = ((y + w) * (3 * y * y + 2 * t)) / 2; points.push(q > 1e-5 ? knead.land(Math.sqrt(q), y, w, t) : null); }
    for (let i = 1; i + 1 < points.length; i++) {
      const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
      if (a && b && c && (b[0]! - a[0]!) * (c[0]! - b[0]!) + (b[1]! - a[1]!) * (c[1]! - b[1]!) < 0) n++;
    }
    return n;
  };
  test('the lines in the graph are where the pattern changes', () => {
    expect([cusps(1, -0.3), cusps(1, 0.05), cusps(1, 0.2)]).toEqual([1, 2, 0]);
    expect([cusps(-0.8, 0.3), cusps(-0.8, -0.3)]).toEqual([0, 1]);
  });
  test('the parabola is where the light loses both directions', () => {
    for (const w of [-0.7, 0.5]) for (const v of jacobian((x, y) => knead.land(x, y, w, -1.5 * w * w), 0, -w)) expect(v).toBeCloseTo(0, 4);
  });
});
