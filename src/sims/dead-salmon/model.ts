/** Thousands of voxels, one test each: how often does luck alone light one up? */
import { rng } from '../shared/canvas';

/** How often pure luck gives a value above z (one-sided) */
export function luck(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.5 * x);
  const e = t * Math.exp(-x * x - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return z >= 0 ? e / 2 : 1 - e / 2;
}
/** The value that luck passes with chance p */
export function bar(p: number): number {
  let [lo, hi] = [0, 12];
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (luck(m) > p) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** The voxels of one animal: a grid, with the cells inside the body */
export interface Body {
  cols: number;
  rows: number;
  inside: boolean[];
  /** Real activity in each cell, in units of noise; zero nearly everywhere */
  signal?: Float32Array;
}
export const count = (b: Body): number => b.inside.reduce((n, x) => n + (x ? 1 : 0), 0);

/** One scan: noise with a spread of 1, slightly smeared like every fMRI picture, plus the real activity */
export function scan(b: Body, seed: number): Float32Array {
  const r = rng(seed);
  const [w, h] = [b.cols + 2, b.rows + 2];
  const raw = new Float32Array(w * h);
  for (let i = 0; i < raw.length; i += 2) {
    const [u, v] = [Math.sqrt(-2 * Math.log(1 - r())), 2 * Math.PI * r()];
    raw[i] = u * Math.cos(v);
    if (i + 1 < raw.length) raw[i + 1] = u * Math.sin(v);
  }
  const out = new Float32Array(b.cols * b.rows).fill(-Infinity);
  const [side, corner] = [0.45, 0.2];
  const norm = 1 / Math.sqrt(1 + 4 * side * side + 4 * corner * corner);
  for (let y = 0; y < b.rows; y++)
    for (let x = 0; x < b.cols; x++) {
      const i = y * b.cols + x;
      if (!b.inside[i]) continue;
      const k = (y + 1) * w + x + 1;
      const s = raw[k] + side * (raw[k - 1] + raw[k + 1] + raw[k - w] + raw[k + w]) + corner * (raw[k - w - 1] + raw[k - w + 1] + raw[k + w - 1] + raw[k + w + 1]);
      out[i] = s * norm + (b.signal?.[i] ?? 0);
    }
  return out;
}
export const above = (z: Float32Array, limit: number, only?: (i: number) => boolean): number => z.reduce((n, v, i) => n + (v > limit && (!only || only(i)) ? 1 : 0), 0);
export const top = (z: Float32Array): number => z.reduce((m, v) => Math.max(m, v), -Infinity);
