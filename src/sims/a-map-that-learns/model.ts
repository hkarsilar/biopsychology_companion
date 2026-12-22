import { rng } from '../shared/canvas';

/**
 * A sheet of cortex that learns a map of the hand from touches alone.
 * Every cell has weights to all patches of skin. The cell that answers best to a touch, and its neighbours,
 * become a little better at this touch (a self-organising map with a fixed, small neighbourhood).
 */
export const N = 26;
export const FINGERS = ['Thumb', 'Index finger', 'Middle finger', 'Ring finger', 'Little finger'];
export const PALM = 5;
export interface Patch {
  /** 0 to 4: finger, 5: palm */
  f: number;
  x: number;
  y: number;
  /** Position along the finger: 0 at the base, 1 at the tip */
  along: number;
}
/** Direction and place of each finger on a drawing of 100 by 120 */
export const RAYS: { base: [number, number]; a: number; len: number; wide: number }[] = [
  { base: [25, 82], a: -2.35, len: 34, wide: 13 },
  { base: [31, 55], a: -1.72, len: 40, wide: 12 },
  { base: [46, 51], a: -1.58, len: 45, wide: 12 },
  { base: [61, 53], a: -1.45, len: 41, wide: 12 },
  { base: [75, 60], a: -1.25, len: 32, wide: 11 },
];
export const PATCHES: Patch[] = [];
for (let f = 0; f < 5; f++)
  for (let k = 0; k < 4; k++)
    for (const s of [-1, 1]) {
      const r = RAYS[f];
      const d = ((k + 0.62) / 4) * r.len;
      PATCHES.push({ f, along: k / 3, x: r.base[0] + Math.cos(r.a) * d - Math.sin(r.a) * s * r.wide * 0.24, y: r.base[1] + Math.sin(r.a) * d + Math.cos(r.a) * s * r.wide * 0.24 });
    }
for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) PATCHES.push({ f: PALM, along: 0, x: 32 + i * 13, y: 68 + j * 13 });
export const P = PATCHES.length;

/** How fast do idle cells become more sensitive? */
const HUNGER = 0.002;
export type Change = 'none' | 'lost' | 'fused' | 'trained';
/** Which finger does each change concern? */
export const LOST = 2;
export const FUSED: [number, number] = [2, 3];
export const TRAINED = 1;

const touches: Record<string, Float32Array> = {};
/** The skin around one patch. Fingers are apart, unless they are sewn together. */
export function touch(p: number, change: Change): Float32Array {
  const key = `${p} ${change === 'fused'}`;
  if (touches[key]) return touches[key];
  const v = new Float32Array(P);
  const a = PATCHES[p];
  let n = 0;
  for (let i = 0; i < P; i++) {
    const b = PATCHES[i];
    const joined = change === 'fused' && FUSED.includes(a.f) && FUSED.includes(b.f);
    if (a.f !== b.f && !joined && !((a.f === PALM && b.along === 0) || (b.f === PALM && a.along === 0))) continue;
    // Two sewn fingers are always touched together, at the same height
    const d = joined && a.f !== b.f ? Math.abs(a.along - b.along) * 40 : Math.hypot(a.x - b.x, a.y - b.y);
    v[i] = Math.exp(-(d * d) / 110);
    n += v[i] * v[i];
  }
  n = Math.sqrt(n);
  for (let i = 0; i < P; i++) v[i] /= n;
  return (touches[key] = v);
}

export class HandMap {
  w = new Float32Array(N * N * P);
  /** Cells that have had nothing to do for a long time become more sensitive */
  bias = new Float32Array(N * N);
  change: Change = 'none';
  count = 0;
  /** Last winner, for the picture */
  won = 0;
  patch = 0;
  private r: () => number;
  constructor(seed = 7, warm = 1500) {
    this.r = rng(seed);
    // A rough order from before birth: thumb below, little finger above, tips to the left
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const f = 4 - (j / (N - 1)) * 4;
        const along = 1.25 - (i / (N - 1)) * 1.6;
        let n = 0;
        const c = (j * N + i) * P;
        for (let k = 0; k < P; k++) {
          const p = PATCHES[k];
          const pf = p.f === PALM ? 1 + ((p.x - 32) / 39) * 3 : p.f;
          const pa = p.f === PALM ? -0.3 : p.along;
          const d2 = (pf - f) ** 2 * 1.6 + (pa - along) ** 2 * 7;
          const v = Math.exp(-d2) + 0.12 * this.r();
          this.w[c + k] = v;
          n += v * v;
        }
        n = Math.sqrt(n);
        for (let k = 0; k < P; k++) this.w[c + k] /= n;
      }
    for (let i = 0; i < warm; i++) this.step(i < 500 ? 0.3 : i < 1000 ? 0.18 : 0.1);
    this.count = 0;
  }
  /** Where does the next touch land? */
  pick(): number {
    const tries = this.change === 'trained' && this.r() < 0.55;
    for (;;) {
      const p = Math.floor(this.r() * P);
      const q = PATCHES[p];
      if (this.change === 'lost' && q.f === LOST) continue;
      if (q.f === PALM && this.r() < 0.45) continue;
      if (tries && !(q.f === TRAINED && q.along > 0.6)) continue;
      return p;
    }
  }
  best(v: Float32Array): number {
    let win = 0;
    let top = -1;
    for (let c = 0; c < N * N; c++) {
      let s = this.bias[c];
      for (let k = 0, o = c * P; k < P; k++) if (v[k] > 0.02) s += this.w[o + k] * v[k];
      if (s > top) {
        top = s;
        win = c;
      }
    }
    return win;
  }
  step(eta = 0.1): void {
    this.patch = this.pick();
    const v = touch(this.patch, this.change);
    const win = this.best(v);
    this.won = win;
    for (let c = 0; c < N * N; c++) this.bias[c] += HUNGER * (1 / (N * N) - (c === win ? 1 : 0)) - this.bias[c] * 0.0004;
    const [wi, wj] = [win % N, Math.floor(win / N)];
    for (let dj = -3; dj <= 3; dj++)
      for (let di = -3; di <= 3; di++) {
        const [i, j] = [wi + di, wj + dj];
        if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const h = eta * Math.exp(-(di * di + dj * dj) / 3.4);
        const o = (j * N + i) * P;
        let n = 0;
        for (let k = 0; k < P; k++) {
          this.w[o + k] += h * (v[k] - this.w[o + k]);
          n += this.w[o + k] ** 2;
        }
        n = 1 / Math.sqrt(n);
        for (let k = 0; k < P; k++) this.w[o + k] *= n;
      }
    this.count++;
  }
  /** What does one cell answer to? Response to each patch of skin, 0 to 1 */
  field(c: number): Float32Array {
    return this.w.slice(c * P, c * P + P);
  }
  /** Main finger of a cell, the second one, and how high on the finger */
  owner(c: number): { f: number; f2: number; mix: number; along: number } {
    const s = [0, 0, 0, 0, 0, 0];
    const a = [0, 0, 0, 0, 0, 0];
    for (let k = 0, o = c * P; k < P; k++) {
      const v = this.w[o + k] ** 2;
      s[PATCHES[k].f] += v;
      a[PATCHES[k].f] += v * PATCHES[k].along;
    }
    let f = 0;
    for (let i = 1; i < 6; i++) if (s[i] > s[f]) f = i;
    let f2 = f === 0 ? 1 : 0;
    for (let i = 0; i < 6; i++) if (i !== f && s[i] > s[f2]) f2 = i;
    return { f, f2, mix: s[f2] / (s[f] + 1e-9), along: a[f] / (s[f] + 1e-9) };
  }
  /** Percent of the cells for each finger and the palm; and of cells that belong to two fingers at once */
  shares(): { by: number[]; both: number; tip: number } {
    const by = [0, 0, 0, 0, 0, 0];
    let both = 0;
    let tip = 0;
    for (let c = 0; c < N * N; c++) {
      const o = this.owner(c);
      by[o.f]++;
      if (o.f < PALM && o.f2 < PALM && o.mix > 0.45) both++;
      if (o.f === TRAINED && o.along > 0.6) tip++;
    }
    const pc = 100 / (N * N);
    return { by: by.map((n) => n * pc), both: both * pc, tip: tip * pc };
  }
}
/** About this many touches stand for one week of life */
export const WEEK = 500;
