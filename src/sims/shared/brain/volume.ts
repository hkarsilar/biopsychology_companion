/** The model brain as a block of tissue that can be cut in any direction. */
import { load } from './load';
import { leftBend } from './warp';
import volumeUrl from './data/volume.bin?url';

export type Plane = 'coronal' | 'horizontal' | 'sagittal';

export class BrainVolume {
  constructor(
    readonly nx: number,
    readonly ny: number,
    readonly nz: number,
    readonly step: number,
    readonly lo: [number, number, number],
    readonly tone: Uint8Array,
    readonly code: Uint8Array,
  ) {}

  static async load(): Promise<BrainVolume> {
    const { head: h, body } = await load<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(volumeUrl);
    const n = h.nx * h.ny * h.nz;
    return new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));
  }

  /** Tissue at a point in mm: 0 fluid or outside, about 130 grey matter, 240 white matter. */
  toneAt(x: number, y: number, z: number): number {
    const a = Math.abs(x);
    if (x < 0) [y, z] = leftBend(a, y, z);
    const i = Math.max(0, (a - this.lo[0]) / this.step);
    const j = (y - this.lo[1]) / this.step;
    const k = (z - this.lo[2]) / this.step;
    const [i0, j0, k0] = [Math.floor(i), Math.floor(j), Math.floor(k)];
    if (i0 + 1 >= this.nx || j0 < 0 || j0 + 1 >= this.ny || k0 < 0 || k0 + 1 >= this.nz) return 0;
    const [u, v, w] = [i - i0, j - j0, k - k0];
    const t = this.tone;
    const nx = this.nx;
    const sl = nx * this.ny;
    const q = i0 + nx * j0 + sl * k0;
    const low = (t[q] * (1 - u) + t[q + 1] * u) * (1 - v) + (t[q + nx] * (1 - u) + t[q + nx + 1] * u) * v;
    const p = q + sl;
    const high = (t[p] * (1 - u) + t[p + 1] * u) * (1 - v) + (t[p + nx] * (1 - u) + t[p + nx + 1] * u) * v;
    return low * (1 - w) + high * w;
  }

  /** The part at a point in mm, as a number of regions.ts; 0 outside. */
  codeAt(x: number, y: number, z: number): number {
    const a = Math.abs(x);
    if (x < 0) [y, z] = leftBend(a, y, z);
    const i = Math.max(0, Math.round((a - this.lo[0]) / this.step));
    const j = Math.round((y - this.lo[1]) / this.step);
    const k = Math.round((z - this.lo[2]) / this.step);
    if (i >= this.nx || j < 0 || j >= this.ny || k < 0 || k >= this.nz) return 0;
    return this.code[i + this.nx * (j + this.ny * k)];
  }
}

const near: number[] = new Array(8).fill(0);
const share: number[] = new Array(8).fill(0);
/** Like codeAt, but the eight neighbours vote, so that borders in a picture are smooth. */
export function smoothCode(vol: BrainVolume, x: number, y: number, z: number): number {
  const a = Math.abs(x);
  if (x < 0) [y, z] = leftBend(a, y, z);
  const i = Math.max(0, (a - vol.lo[0]) / vol.step);
  const j = (y - vol.lo[1]) / vol.step;
  const k = (z - vol.lo[2]) / vol.step;
  const [i0, j0, k0] = [Math.floor(i), Math.floor(j), Math.floor(k)];
  if (i0 + 1 >= vol.nx || j0 < 0 || j0 + 1 >= vol.ny || k0 < 0 || k0 + 1 >= vol.nz) return 0;
  const [u, v, w] = [i - i0, j - j0, k - k0];
  let kinds = 0;
  let best = 0;
  for (let c = 0; c < 8; c++) {
    const code = vol.code[i0 + (c & 1) + vol.nx * (j0 + ((c >> 1) & 1) + vol.ny * (k0 + (c >> 2)))];
    const s = (c & 1 ? u : 1 - u) * (c & 2 ? v : 1 - v) * (c & 4 ? w : 1 - w);
    let q = 0;
    while (q < kinds && near[q] !== code) q++;
    if (q === kinds) {
      near[kinds] = code;
      share[kinds++] = 0;
    }
    share[q] += s;
  }
  for (let q = 1; q < kinds; q++) if (share[q] > share[best]) best = q;
  return near[best];
}

/** The window of a slice in mm: [left, right, bottom, top]. Your left is the brain's left; in a sagittal cut the front is on the left. */
export const WINDOW: Record<Plane, [number, number, number, number]> = {
  coronal: [-78, 78, -76, 84],
  horizontal: [-78, 78, -110, 80],
  sagittal: [80, -110, -76, 84],
};
export const RANGE: Record<Plane, [number, number]> = { coronal: [-104, 70], horizontal: [-60, 78], sagittal: [-66, 66] };

/** The point in the brain (mm) at a place in a slice; u and v run from 0 to 1. */
export function pointIn(plane: Plane, at: number, u: number, v: number): [number, number, number] {
  const [l, r, b, t] = WINDOW[plane];
  const h = l + (r - l) * u;
  const s = t + (b - t) * v;
  return plane === 'coronal' ? [h, at, s] : plane === 'horizontal' ? [h, s, at] : [at, h, s];
}

/** Paint a slice into an image. `ink` gets the tone and the part and returns red, green, blue and alpha. */
export function slice(vol: BrainVolume, plane: Plane, at: number, im: ImageData, ink: (tone: number, code: number, out: Uint8ClampedArray, o: number) => void, codes = true): void {
  const { width: w, height: h, data } = im;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = pointIn(plane, at, (x + 0.5) / w, (y + 0.5) / h);
      ink(vol.toneAt(p[0], p[1], p[2]), codes ? smoothCode(vol, p[0], p[1], p[2]) : 0, data, (y * w + x) * 4);
    }
}
export const aspectOf = (plane: Plane): number => {
  const [l, r, b, t] = WINDOW[plane];
  return Math.abs(r - l) / Math.abs(t - b);
};
