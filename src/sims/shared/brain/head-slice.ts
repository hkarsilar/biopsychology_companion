/**
 * One horizontal slice through a head: the model brain with fluid, skull and scalp around it, and whatever a disease adds.
 * It knows which tissue is where. How bright each tissue looks is up to the scanner (see scanLook and the labs).
 */
import type { BrainVolume } from './volume';

/** Tissues, in the order of the mix below */
export const TISSUES = ['fluid', 'grey', 'white', 'skull', 'scalp', 'blood', 'swelling', 'fresh', 'scar', 'tumour', 'patch'] as const;
export type Tissue = (typeof TISSUES)[number];

export interface Spot {
  tissue: Tissue;
  /** Middle in mm (x: the right side of the brain is positive), and its size along the three axes */
  at: [number, number, number];
  size: [number, number, number];
  /** How ragged the edge is, 0 to 1 */
  rough?: number;
  /** How far it pushes the brain away, in mm */
  push?: number;
  /** It fills only grey and white matter (a stroke, a patch), not the fluid */
  inside?: boolean;
}

/** Window in mm: left, right, back, front. In a scan you look from below, so the right side of the brain is on the left. */
export const FRAME = { x0: 92, x1: -92, y0: 96, y1: -126 };
export const SLICE_W = 184;
export const SLICE_H = 222;
/** Thickness in mm */
const GAP = 2.5;
const SKULL = 7;
const SCALP = 5;
const CLOSE = 17;

export class HeadSlice {
  readonly w = SLICE_W;
  readonly h = SLICE_H;
  /** First tissue, second tissue, and the share of the second (0 to 1); 255 means air */
  readonly a = new Uint8Array(SLICE_W * SLICE_H);
  readonly b = new Uint8Array(SLICE_W * SLICE_H);
  readonly t = new Float32Array(SLICE_W * SLICE_H);

  constructor(vol: BrainVolume, readonly z: number, spots: Spot[] = [], crack?: { at: [number, number]; wide: number }) {
    const { w, h } = this;
    const n = w * h;
    const mask = new Uint8Array(n);
    for (let j = 0, q = 0; j < h; j++)
      for (let i = 0; i < w; i++, q++) {
        const x = this.x(i);
        const y = this.y(j);
        mask[q] = vol.toneAt(x, y, z) > 40 || vol.codeAt(x, y, z) > 0 ? 1 : 0;
      }
    // Close the folds: grow by CLOSE mm, then shrink again. What remains is the inside of the skull.
    const grown = distance(mask, w, h);
    const far = new Uint8Array(n);
    let any = false;
    for (let q = 0; q < n; q++) {
      far[q] = grown[q] > CLOSE ? 1 : 0;
      any ||= mask[q] === 1;
    }
    const back = distance(far, w, h);
    for (let j = 0, q = 0; j < h; j++)
      for (let i = 0; i < w; i++, q++) {
        const out = any ? CLOSE - back[q] : 99;
        this.t[q] = 0;
        if (out > GAP + SKULL + SCALP) this.a[q] = 255;
        else if (out > GAP + SKULL) this.a[q] = 4;
        else if (out > GAP) {
          this.a[q] = 3;
          this.b[q] = 0;
          const open = crack && Math.hypot(this.x(i) - crack.at[0], this.y(j) - crack.at[1] - 0.25 * (out - 5)) < crack.wide;
          if (open) this.a[q] = 0;
        } else {
          let x = this.x(i);
          let y = this.y(j);
          let zz = z;
          // Things that need space push the brain aside
          for (const s of spots) {
            if (!s.push) continue;
            const [dx, dy, dz] = [x - s.at[0], y - s.at[1], zz - s.at[2]];
            const r = Math.hypot(dx / s.size[0], dy / s.size[1], dz / s.size[2]);
            const d = Math.hypot(dx, dy, dz) || 1;
            const k = (-s.push * Math.exp((-Math.max(0, r - 1) * Math.min(...s.size)) / 24)) / d;
            x += dx * k;
            y += dy * k;
            zz += dz * k * 0.3;
          }
          const tone = vol.toneAt(x, y, zz);
          if (tone < 130) {
            this.a[q] = 0;
            this.b[q] = 1;
            this.t[q] = tone / 130;
          } else {
            this.a[q] = 1;
            this.b[q] = 2;
            this.t[q] = Math.min(1, (tone - 130) / 108);
          }
          for (const s of spots) {
            if (s.inside && tone < 80) continue;
            const m = cover(s, this.x(i), this.y(j), z);
            if (m <= 0) continue;
            if (m < 0.5 && this.a[q] < 3) {
              // The rim: a mix of what was there and the new tissue
              if (this.t[q] > 0.5) this.a[q] = this.b[q];
              this.b[q] = TISSUES.indexOf(s.tissue);
              this.t[q] = m;
            } else if (m >= 0.5) {
              if (this.a[q] < 5 && this.t[q] > 0.5) this.a[q] = this.b[q];
              this.b[q] = TISSUES.indexOf(s.tissue);
              this.t[q] = m;
            }
          }
        }
      }
  }
  x(i: number): number {
    return FRAME.x0 + ((i + 0.5) / this.w) * (FRAME.x1 - FRAME.x0);
  }
  y(j: number): number {
    return FRAME.y0 + ((j + 0.5) / this.h) * (FRAME.y1 - FRAME.y0);
  }
  /** Share of one tissue at a pixel */
  share(q: number, tissue: Tissue): number {
    const c = TISSUES.indexOf(tissue);
    return (this.a[q] === c ? 1 - this.t[q] : 0) + (this.b[q] === c ? this.t[q] : 0);
  }
  /** One brightness per pixel, from one brightness per tissue; air is 0. */
  look(value: Record<Tissue, number>, out = new Float32Array(this.w * this.h)): Float32Array<ArrayBuffer> {
    const v = TISSUES.map((k) => value[k]);
    for (let q = 0; q < out.length; q++) out[q] = this.a[q] === 255 ? 0 : v[this.a[q]] * (1 - this.t[q]) + v[this.b[q]] * this.t[q];
    return out;
  }
}

/** 0 outside a spot, 1 well inside */
export function cover(s: Spot, x: number, y: number, z: number): number {
  const [u, v, w] = [(x - s.at[0]) / s.size[0], (y - s.at[1]) / s.size[1], (z - s.at[2]) / s.size[2]];
  let r = Math.hypot(u, v, w);
  if (r > 1.6) return 0;
  if (s.rough) {
    const a = Math.atan2(v, u);
    r += s.rough * Math.min(1, 1.6 * Math.hypot(u, v)) * (0.16 * Math.sin(3 * a + s.at[0]) + 0.1 * Math.sin(7 * a + w * 3 + s.at[1]) + 0.07 * Math.sin(13 * a + w * 5));
  }
  const soft = 1.4 / Math.min(...s.size);
  return Math.min(1, Math.max(0, (1 + soft / 2 - r) / soft));
}

/** Distance (pixels) from every pixel to the nearest one that is set. Felzenszwalb and Huttenlocher's method. */
export function distance(on: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e8;
  const f = new Float32Array(w * h);
  for (let q = 0; q < f.length; q++) f[q] = on[q] ? 0 : INF;
  const line = (at: (i: number) => number, n: number) => {
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    const g = new Float64Array(n);
    for (let i = 0; i < n; i++) g[i] = f[at(i)];
    let k = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let i = 1; i < n; i++) {
      let s = 0;
      do s = (g[i] + i * i - g[v[k]] - v[k] * v[k]) / (2 * i - 2 * v[k]);
      while (s <= z[k] && --k > -1);
      v[++k] = i;
      z[k] = s;
      z[k + 1] = INF;
    }
    for (let i = 0, m = 0; i < n; i++) {
      while (z[m + 1] < i) m++;
      f[at(i)] = (i - v[m]) ** 2 + g[v[m]];
    }
  };
  for (let x = 0; x < w; x++) line((i) => i * w + x, h);
  for (let y = 0; y < h; y++) line((i) => y * w + i, w);
  for (let q = 0; q < f.length; q++) f[q] = Math.sqrt(f[q]);
  return f;
}

export type Scan = 'ct' | 't1' | 't2' | 'diffusion';
/** How bright a radiologist sees each tissue, 0 to 255. Rounded from textbook pictures. */
export const LOOK: Record<Scan, Record<Tissue, number>> = {
  ct: { fluid: 26, grey: 122, white: 98, skull: 255, scalp: 70, blood: 218, swelling: 66, fresh: 104, scar: 34, tumour: 134, patch: 96 },
  t1: { fluid: 18, grey: 108, white: 172, skull: 12, scalp: 236, blood: 138, swelling: 88, fresh: 118, scar: 30, tumour: 92, patch: 112 },
  t2: { fluid: 246, grey: 138, white: 82, skull: 10, scalp: 150, blood: 40, swelling: 206, fresh: 128, scar: 236, tumour: 186, patch: 222 },
  diffusion: { fluid: 10, grey: 96, white: 88, skull: 6, scalp: 30, blood: 60, swelling: 74, fresh: 246, scar: 14, tumour: 122, patch: 112 },
};
/** Random grain of each scan, in the same units */
export const GRAIN: Record<Scan, number> = { ct: 9, t1: 4, t2: 5, diffusion: 9 };
