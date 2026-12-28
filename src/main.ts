import '@fontsource/caprasimo/latin-400.css';
import './style.css';
import { INK, HAND } from './draw';
import { Sfx } from './sfx';
import { clamp, silent, STEP, type Toy, type V2, type View } from './toy';
import { exhibits, type Exhibit } from './toys';

const $ = <T extends Element>(q: string): T => document.querySelector<T>(q)!;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const sfx = new Sfx();

interface Box { x: number; y: number; w: number; h: number }

/** One running toy on one canvas: takes the pointer, keeps time, draws. */
class Show {
  private toy: Toy;
  private g: CanvasRenderingContext2D;
  private scene: Box = { x: 0, y: 0, w: 1, h: 1 };
  private side: Box | null = null;
  private px = 1;
  private ratio = 1;
  private target: V2;
  private hand: V2;
  private owed = 0;
  private clock = 0;
  /** Whether a person holds it. If not, it drifts by itself. */
  held = false;

  constructor(private exhibit: Exhibit, private canvas: HTMLCanvasElement, private small: boolean) {
    this.toy = exhibit.make({ fx: small ? silent : sfx, small });
    this.g = canvas.getContext('2d', { alpha: false })!;
    this.hand = this.target = this.toy.wander(0);
    this.layout();
    // Let it come to rest before anyone sees it.
    for (let i = 0; i < 1.5 / STEP; i++) this.toy.step(STEP, this.hand);
  }

  layout(): void {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.ratio); this.canvas.height = Math.round(h * this.ratio);
    if (this.small) { this.scene = { x: 0, y: h * 0.06, w, h: h * 0.94 }; this.side = null; }
    else if (w > h * 1.15) {
      const s = Math.min(w * 0.33, h * 0.8);
      this.scene = { x: 0, y: 0, w: w - s, h }; this.side = { x: w - s, y: 0, w: s * 0.96, h };
    } else {
      const s = Math.min(h * 0.36, w);
      this.scene = { x: 0, y: 44, w, h: h - s - 44 }; this.side = { x: 0, y: h - s, w, h: s };
    }
    this.px = Math.min(this.scene.w / 2.7, this.scene.h / 2);
  }

  /** Pointer position relative to the canvas, in CSS pixels. */
  point(x: number, y: number): void {
    const { scene: s, px } = this;
    this.held = true;
    this.target = [clamp((x - s.x - s.w / 2) / px, -1.35, 1.35), clamp((y - s.y - s.h / 2) / px, -1, 1)];
  }

  step(seconds: number): void {
    if (!this.held && !calm.matches) { this.clock += seconds; this.target = this.toy.wander(this.clock); }
    this.owed = Math.min(this.owed + seconds, 0.05);
    for (; this.owed >= STEP; this.owed -= STEP) {
      // A little give, so that a jerky pointer still moves things smoothly.
      const k = 1 - Math.exp(-STEP * (this.held ? 28 : 6));
      this.hand = [this.hand[0] + (this.target[0] - this.hand[0]) * k, this.hand[1] + (this.target[1] - this.hand[1]) * k];
      this.toy.step(STEP, this.hand);
    }
  }

  draw(): void {
    const { g, scene: s, side, px, ratio } = this, w = this.canvas.width / ratio, h = this.canvas.height / ratio;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = this.exhibit.ground; g.fillRect(0, 0, w, h);
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    const view: View = { x0: -cx / px, x1: (w - cx) / px, y0: -cy / px, y1: (h - cy) / px, px: px * ratio };
    g.save(); g.translate(cx, cy); g.scale(px, px); this.toy.draw(g, view); g.restore();
    if (!side) return;
    const r = Math.min(side.w, side.h) / 2;
    g.save(); g.translate(side.x + side.w / 2, side.y + side.h / 2); g.scale(r, r);
    this.toy.graph(g);
    g.restore();
  }
}

// ---- Menu: every tile is a small working toy. ----

const menu = $<HTMLElement>('#menu'), stage = $<HTMLElement>('#stage'), view = $<HTMLCanvasElement>('#view');
const tiles = exhibits.map((exhibit) => {
  const button = document.createElement('button'), canvas = document.createElement('canvas'), label = document.createElement('span');
  button.className = exhibit.dark ? 'tile dark' : 'tile';
  button.style.background = exhibit.ground;
  label.textContent = exhibit.name;
  button.append(canvas, label);
  menu.append(button);
  const tile = { exhibit, button, canvas, show: null as Show | null, over: false };
  button.addEventListener('pointermove', (e) => { tile.over = true; const r = canvas.getBoundingClientRect(); tile.show?.point(e.clientX - r.left, e.clientY - r.top); });
  button.addEventListener('pointerleave', () => { tile.over = false; if (tile.show) tile.show.held = false; });
  button.addEventListener('click', () => { location.hash = exhibit.id; });
  return tile;
});

let current: Show | null = null, index = -1, spotlight = 0, spotlit = 0;

function route(): void {
  index = exhibits.findIndex((e) => e.id === location.hash.slice(1));
  const exhibit = exhibits[index];
  menu.hidden = !!exhibit; stage.hidden = !exhibit; current = null;
  if (exhibit) {
    document.title = `${exhibit.name} · Catastrophe Zoo`;
    stage.style.color = exhibit.dark ? HAND : INK;
    current = new Show(exhibit, view, false);
  } else {
    document.title = 'Catastrophe Zoo';
    for (const t of tiles) { t.over = false; if (t.show) t.show.held = false; }
    resize();
  }
}

function resize(): void {
  if (current) { current.layout(); return; }
  for (const t of tiles) {
    if (t.show) t.show.layout(); else t.show = new Show(t.exhibit, t.canvas, true);
    t.show.draw();
  }
}

const go = (by: number): void => { location.hash = exhibits[(index + by + exhibits.length) % exhibits.length]!.id; };
$('#home').addEventListener('click', () => { location.hash = ''; });
$('#prev').addEventListener('click', () => go(-1));
$('#next').addEventListener('click', () => go(1));
const mute = $<HTMLButtonElement>('#mute');
mute.setAttribute('aria-pressed', String(sfx.on));
mute.addEventListener('click', () => mute.setAttribute('aria-pressed', String(sfx.toggle())));

const follow = (e: PointerEvent): void => current?.point(e.clientX, e.clientY);
view.addEventListener('pointermove', follow);
view.addEventListener('pointerdown', follow);
addEventListener('pointerdown', () => sfx.wake());
addEventListener('keydown', (e) => {
  sfx.wake();
  if (!current) return;
  if (e.key === 'Escape') location.hash = '';
  if (e.key === 'ArrowLeft') go(-1);
  if (e.key === 'ArrowRight') go(1);
});
addEventListener('resize', resize);
addEventListener('hashchange', route);

let before = performance.now();
function frame(now: number): void {
  const seconds = Math.min(0.05, (now - before) / 1000);
  before = now;
  if (current) { current.step(seconds); current.draw(); }
  else {
    // The tile under the pointer runs. With no pointer about, they take turns.
    const over = tiles.findIndex((t) => t.over);
    if (over < 0 && !calm.matches && (spotlit += seconds) > 6) { spotlit = 0; spotlight = (spotlight + 1) % tiles.length; }
    const t = tiles[over < 0 ? spotlight : over];
    if (t?.show && (over >= 0 || !calm.matches)) { t.show.step(seconds); t.show.draw(); }
  }
  requestAnimationFrame(frame);
}
route();
requestAnimationFrame(frame);
