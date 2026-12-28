/**
 * Light falling on a screen, one ray at a time. Rays are low-discrepancy samples that shift every frame, and
 * frames blend, so a pattern held still sharpens. Bright lines are where many rays land: the caustic.
 */
export class LightField {
  private sum: Float32Array;
  private image: ImageData;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private seed = 0;
  /** 1 - e^-x for x up to 8. */
  private static tone = Float32Array.from({ length: 2049 }, (_, i) => 1 - Math.exp(-i / 256));

  private rays: number;

  /** Covers x0..x1, y0..y1 in scene units with w × h pixels. */
  constructor(readonly w: number, readonly h: number, private most: number, private box: [x0: number, y0: number, x1: number, y1: number]) {
    this.rays = most;
    this.sum = new Float32Array(w * h * 3);
    this.canvas = document.createElement('canvas');
    this.canvas.width = w; this.canvas.height = h;
    this.g = this.canvas.getContext('2d')!;
    this.image = this.g.createImageData(w, h);
    this.image.data.fill(255);
  }

  /** Fades what is there and shines again. `ray` gets a point of the unit square and calls `add`. */
  shine(ray: (u: number, v: number) => void, keep: number): void {
    const { sum, rays, most } = this, start = performance.now();
    for (let i = 0; i < sum.length; i++) sum[i]! *= keep;
    this.seed = (this.seed + 0.61803398875) % 1;
    // The jitter keeps the samples' own lattice from showing up as moiré.
    const su = this.seed, sv = (this.seed * 7.13) % 1, jitter = 1.5 / Math.sqrt(rays);
    for (let i = 0; i < rays; i++) ray((su + i * 0.7548776662466927 + Math.random() * jitter) % 1, (sv + i * 0.5698402909980532 + Math.random() * jitter) % 1);
    // Fewer rays on a slow machine: grainier, but still smooth to the hand.
    const took = performance.now() - start;
    if (took > 7) this.rays = Math.max(most * 0.35, rays * 0.95) | 0; else if (took < 4) this.rays = Math.min(most, rays * 1.02 + 1) | 0;
  }

  add(channel: 0 | 1 | 2, x: number, y: number, energy: number): void {
    const [x0, y0, x1, y1] = this.box, { w, h, sum } = this;
    const px = ((x - x0) / (x1 - x0)) * w - 0.5, py = ((y - y0) / (y1 - y0)) * h - 0.5;
    if (!(px >= 0 && py >= 0 && px < w - 1 && py < h - 1)) return;
    const ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy, at = (iy * w + ix) * 3 + channel;
    sum[at]! += energy * (1 - fx) * (1 - fy);
    sum[at + 3]! += energy * fx * (1 - fy);
    sum[at + w * 3]! += energy * (1 - fx) * fy;
    sum[at + w * 3 + 3]! += energy * fx * fy;
  }

  /** Adds the light to what is drawn already. `gain` is per ray at the average density of one per pixel. */
  paint(g: CanvasRenderingContext2D, gain: number, tint: readonly [number, number, number]): void {
    const { sum, image: { data }, w, h } = this, k = (256 * gain * w * h) / this.rays, tone = LightField.tone;
    for (let i = 0, j = 0; i < sum.length; i += 3, j += 4) {
      data[j] = tint[0] * tone[Math.min(2048, k * sum[i]!) | 0]!;
      data[j + 1] = tint[1] * tone[Math.min(2048, k * sum[i + 1]!) | 0]!;
      data[j + 2] = tint[2] * tone[Math.min(2048, k * sum[i + 2]!) | 0]!;
    }
    this.g.putImageData(this.image, 0, 0);
    const [x0, y0, x1, y1] = this.box;
    g.save();
    g.globalCompositeOperation = 'screen'; g.imageSmoothingQuality = 'high';
    g.drawImage(this.canvas, x0, y0, x1 - x0, y1 - y0);
    g.restore();
  }
}
