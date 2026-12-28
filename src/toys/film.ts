import { Cam, dot, HAND, hand, INK, line, scars, STATE, Trail } from '../draw';
import { clamp, Scars, type Toy, type ToyOptions, type V2, type View } from '../toy';

/**
 * Fold. A soap film between two rings. Pull them apart and its neck narrows, until at a separation of
 * 1.3255 radii the film has nowhere to rest and collapses.
 *
 * The film is simulated as a surface of revolution r(z) under surface tension; the fold is not coded anywhere.
 */
const N = 40;
const SPEED = 9; // of waves in the film, ring radii per second
const DRAG = 2.2;
const REJOIN = 0.12;

export class Film {
  r = new Float64Array(N + 1).fill(1);
  v = new Float64Array(N + 1);
  gap: number;
  whole = true;
  constructor(gap: number) { this.gap = gap; }

  get neck(): number { return this.whole ? this.r[N / 2]! : 0; }

  /** Returns 'burst' or 'joined' when that happens. */
  step(dt: number, gap: number): 'burst' | 'joined' | null {
    this.gap = gap;
    if (!this.whole) {
      if (gap > REJOIN) return null;
      this.whole = true; this.r.fill(1); this.v.fill(0);
      return 'joined';
    }
    const { r, v } = this, dz = gap / N, n = Math.ceil(dt / (0.5 * dz / SPEED)), h = dt / n, c = SPEED * SPEED;
    for (let k = 0; k < n; k++) {
      for (let i = 1; i < N; i++) {
        const slope = (r[i + 1]! - r[i - 1]!) / (2 * dz), bend = (r[i + 1]! - 2 * r[i]! + r[i - 1]!) / (dz * dz), m = 1 + slope * slope;
        v[i]! += h * (c * (bend / (m * m) - 1 / (r[i]! * m)) - DRAG * v[i]!);
      }
      for (let i = 1; i < N; i++) {
        r[i]! += h * v[i]!;
        if (r[i]! < 0.05) { this.whole = false; return 'burst'; }
      }
    }
    return null;
  }
}

/** Separation at which a film with neck radius a would be in balance: stable for a > 0.5525. */
export const balance = (a: number): number => 2 * a * Math.acosh(1 / a);

const RADIUS = 0.56, BASE = 0.56, PITCH = 0.3;
const TILT = Math.sin(PITCH), RISE = Math.cos(PITCH);
interface Drop { x: number; y: number; vx: number; vy: number; r: number; age: number }

export class FilmToy implements Toy {
  private film = new Film(0.6);
  private scars = new Scars();
  private trail = new Trail();
  private drops: Drop[] = [];
  private bubble: Drop | null = null;
  private time = 0;
  private sinceBurst = 9;
  private bulge = 0;
  private at: V2 = [0, 0];
  private layer = document.createElement('canvas');
  private ticks = 0;

  constructor(private o: ToyOptions) {}

  step(dt: number, [hx, hy]: V2): void {
    this.at = [hx, hy];
    this.time += dt; this.sinceBurst += dt;
    const gap = clamp((BASE - hy) / RISE / RADIUS, 0.09, 2.5);
    const neck = this.film.neck, event = this.film.step(dt, gap);
    if (event === 'burst') {
      this.o.fx.pop();
      this.scars.add(Math.min(gap, 2.3), 0);
      this.sinceBurst = 0; this.bulge = gap * 0.28;
      const y = this.ringY(0.5);
      this.bubble = { x: 0, y, vx: 0.02, vy: -0.1, r: 0.055, age: 0 };
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4, s = 0.3 + (i % 5) * 0.14;
        this.drops.push({ x: 0, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, r: 0.006 + (i % 3) * 0.004, age: 0 });
      }
    }
    if (event === 'joined') this.o.fx.clack(0.8);
    for (const d of this.drops) { d.vy += 1.6 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.age += dt; }
    this.drops = this.drops.filter((d) => d.age < 1.2);
    if (this.bubble) {
      const b = this.bubble; b.age += dt; b.vy += (-0.16 - b.vy) * dt; b.y += b.vy * dt; b.x += Math.sin(b.age * 2) * 0.04 * dt;
      if (b.age > 5) this.bubble = null;
    }
    if (++this.ticks % 8 === 0) this.trail.push(neck > 0 || !this.film.whole ? [gap, this.film.neck] : null);
  }

  private ringY(t: number): number { return BASE - t * this.film.gap * RADIUS * RISE; }

  draw(g: CanvasRenderingContext2D, view: View): void {
    const top = this.ringY(1);
    // The bath the film comes from.
    g.fillStyle = 'rgba(10,20,28,.35)'; g.beginPath(); g.ellipse(0, BASE + 0.07, 0.86, 0.86 * TILT, 0, 0, 7); g.fill();
    g.fillStyle = '#2f8088'; g.beginPath(); g.ellipse(0, BASE + 0.035, 0.76, 0.76 * TILT, 0, 0, 7); g.fill();
    this.ring(g, BASE, true); this.ring(g, top, true);

    const cam = new Cam(0, PITCH);
    if (this.film.whole) {
      this.sheet(g, view, false, cam);
      const mid = this.ringY(0.5), a = this.film.neck * RADIUS;
      g.lineWidth = 0.016; g.strokeStyle = STATE;
      g.globalAlpha = 0.45; g.beginPath(); g.ellipse(0, mid, a, a * TILT, 0, Math.PI, 2 * Math.PI); g.stroke();
      g.globalAlpha = 1;
      this.sheet(g, view, true, cam);
      g.beginPath(); g.ellipse(0, mid, a, a * TILT, 0, 0, Math.PI); g.stroke();
    } else {
      const wobble = this.bulge * Math.cos(this.sinceBurst * 26) * Math.exp(-this.sinceBurst * 4);
      this.disc(g, view, 0, wobble, cam); this.disc(g, view, this.film.gap, -wobble, cam);
    }
    this.ring(g, BASE, false); this.ring(g, top, false);
    const hx = this.at[0];
    if (Math.abs(hx) > RADIUS) line(g, [[Math.sign(hx) * RADIUS, top], [hx, top]], 0.026, HAND);
    for (const d of this.drops) { g.globalAlpha = 1 - d.age / 1.2; dot(g, d.x, d.y, d.r, '#cfeef0'); }
    g.globalAlpha = 1;
    if (this.bubble) {
      const b = this.bubble, w = 1 + 0.25 * Math.cos(b.age * 30) * Math.exp(-b.age * 3);
      g.globalAlpha = Math.min(1, (5 - b.age) * 2);
      const shade = g.createRadialGradient(b.x, b.y, b.r * 0.5, b.x, b.y, b.r * 1.1);
      shade.addColorStop(0, 'rgba(255,255,255,.04)'); shade.addColorStop(0.7, 'rgba(255,190,220,.3)'); shade.addColorStop(1, 'rgba(190,250,240,.85)');
      g.fillStyle = shade; g.beginPath(); g.ellipse(b.x, b.y, b.r * w, b.r / w, 0, 0, 7); g.fill();
      dot(g, b.x - b.r * 0.4, b.y - b.r * 0.4, b.r * 0.14, '#fff');
      g.globalAlpha = 1;
    }
    hand(g, hx, top);
  }

  private ring(g: CanvasRenderingContext2D, y: number, back: boolean): void {
    for (const [w, c] of [[0.04, INK], [0.024, HAND]] as const) {
      g.beginPath(); g.ellipse(0, y, RADIUS, RADIUS * TILT, 0, back ? Math.PI : 0, back ? 2 * Math.PI : Math.PI);
      g.lineWidth = w; g.strokeStyle = c; g.lineCap = 'round'; g.stroke();
    }
  }

  private sheet(g: CanvasRenderingContext2D, view: View, front: boolean, cam: Cam): void {
    const { r } = this.film, dz = this.film.gap / N;
    this.film3d(g, view, cam, 27, 40, front, (i, j) => {
      const k = i * 1.5 > N ? N : i * 1.5, a = Math.floor(k), f = k - a, R = r[a]! + (f ? (r[a + 1]! - r[a]!) * f : 0);
      const t = (j / 40) * 2 * Math.PI, slope = (r[Math.min(N, a + 1)]! - r[Math.max(0, a - 1)]!) / (2 * dz);
      return { p: [R * Math.cos(t), R * Math.sin(t), k * dz], n: [Math.cos(t), Math.sin(t), -slope] };
    });
  }

  private disc(g: CanvasRenderingContext2D, view: View, z: number, bulge: number, cam: Cam): void {
    this.film3d(g, view, cam, 10, 40, null, (i, j) => {
      const q = i / 10, t = (j / 40) * 2 * Math.PI;
      return { p: [q * Math.cos(t), q * Math.sin(t), z + bulge * (1 - q * q)], n: [2 * bulge * q * Math.cos(t), 2 * bulge * q * Math.sin(t), 1] };
    });
  }

  /**
   * Paints a patch of film with thin-film colours. It goes through an opaque layer that is then added to the
   * scene, because translucent facets would show their seams.
   */
  private film3d(g: CanvasRenderingContext2D, view: View, cam: Cam, rows: number, cols: number, front: boolean | null, at: (i: number, j: number) => { p: number[]; n: number[] }): void {
    const px = Math.min(view.px, 420), L = this.layer, size = Math.ceil(px * 2.2);
    if (L.width !== size) L.width = L.height = size;
    const c = L.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, size, size);
    c.setTransform(px, 0, 0, px, size / 2, size / 2); c.lineWidth = 1.2 / px;
    const grid = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (_, j) => {
      const { p, n } = at(i, j), s = cam.at(p[0]! * RADIUS, p[1]! * RADIUS, p[2]! * RADIUS);
      return { x: s[0], y: s[1] + BASE, face: (n[2]! * TILT - n[1]! * RISE) / Math.hypot(n[0]!, n[1]!, n[2]!), h: p[2]! / this.film.gap, u: p[0]!, v: p[1]! };
    }));
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = grid[i]![j]!, b = grid[i]![j + 1]!, d = grid[i + 1]![j]!, e = grid[i + 1]![j + 1]!;
      const face = (a.face + b.face + d.face + e.face) / 4;
      if (front !== null && face >= 0 !== front) continue;
      const cos = Math.abs(face), shine = 60 + 195 * (1 - cos) ** 2;
      const T = this.time, thick = 330 + 420 * (1 - a.h) + 70 * Math.sin(a.u * 2.4 + a.v + T * 0.7 + a.h * 5) + 50 * Math.sin(a.v * 3.4 - a.u * 1.3 - T * 0.5 + a.h * 9);
      const phase = 4 * Math.PI * 0.33 * thick * (0.35 + 0.65 * cos) * 2;
      const rgb = [640, 540, 450].map((w) => (shine * (0.25 + 0.75 * Math.sin(phase / w) ** 2)) | 0);
      c.fillStyle = c.strokeStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(e.x, e.y); c.lineTo(d.x, d.y); c.closePath(); c.fill(); c.stroke();
    }
    g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = front === false ? 0.55 : 0.9;
    const half = size / 2 / px; g.drawImage(L, -half, -half, half * 2, half * 2); g.restore();
  }

  wander(t: number): V2 { return [0.75, 0.18 - 0.42 * Math.sin(t * 0.8 - 0.6)]; }

  graph(g: CanvasRenderingContext2D): void {
    const at = (gap: number, neck: number): V2 => [-0.85 + (gap / 2.3) * 1.7, 0.7 - neck * 1.3];
    line(g, [at(0, 1.1), at(0, 0), at(2.3, 0)], 0.012, INK);
    const stable: V2[] = [], unstable: V2[] = [];
    for (let i = 0; i <= 60; i++) { stable.push(at(balance(0.5525 + (0.4475 * i) / 60), 0.5525 + (0.4475 * i) / 60)); if (i) { const a = (0.5525 * i) / 60; unstable.push(at(balance(a), a)); } }
    line(g, stable, 0.034, HAND);
    line(g, [at(0, 0), at(2.3, 0)], 0.034, HAND);
    g.setLineDash([0.012, 0.045]); line(g, unstable, 0.022, INK); g.setLineDash([]);
    scars(g, this.scars.points.map(([gap]) => at(gap, 0)), 0.014);
    this.trail.draw(g, (p) => at(p[0]!, p[1]!), 0.02);
    const gap = Math.min(this.film.gap, 2.3), p = at(gap, this.film.neck), foot = at(gap, -0.13);
    line(g, [foot, p], 0.008, INK); dot(g, p[0], p[1], 0.05, STATE); hand(g, foot[0], foot[1], 0.035);
  }
}
