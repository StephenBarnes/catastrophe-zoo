import type { Fx } from './toy';

/** All sounds are synthesised. Browsers allow audio only after a click, so `wake` is called from one. */
export class Sfx implements Fx {
  on = localStorage.getItem('sound') !== 'off';
  private ctx?: AudioContext;

  wake(): void { this.ctx ??= new AudioContext(); void this.ctx.resume(); }
  toggle(): boolean { this.on = !this.on; localStorage.setItem('sound', this.on ? 'on' : 'off'); return this.on; }

  snap(power = 1, pitch = 1): void {
    this.tone('triangle', 190 * pitch, 70 * pitch, 0.16, 0.32 * power);
    this.noise(1800 * pitch, 0.035, 0.3 * power);
  }
  clack(power = 1): void {
    this.tone('sine', 1500, 1100, 0.05, 0.12 * power);
    this.noise(3200, 0.02, 0.18 * power);
  }
  pop(): void {
    this.tone('sine', 340, 1100, 0.07, 0.35);
    this.noise(2400, 0.05, 0.35);
  }
  chime(): void { [880, 1320, 1980].forEach((f, i) => this.tone('sine', f, f, 0.9, 0.05 / (i + 1))); }

  private ready(): AudioContext | null {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }
  private envelope(c: AudioContext, volume: number, length: number): GainNode {
    const gain = c.createGain(), t = c.currentTime;
    gain.gain.setValueAtTime(Math.min(0.5, volume), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
    gain.connect(c.destination);
    return gain;
  }
  private tone(type: OscillatorType, from: number, to: number, length: number, volume: number): void {
    const c = this.ready(); if (!c) return;
    const o = c.createOscillator(), t = c.currentTime;
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + length);
    o.connect(this.envelope(c, volume, length)); o.start(t); o.stop(t + length);
  }
  private noise(frequency: number, length: number, volume: number): void {
    const c = this.ready(); if (!c) return;
    const b = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = frequency;
    s.connect(f).connect(this.envelope(c, volume, length)); s.start();
  }
}
