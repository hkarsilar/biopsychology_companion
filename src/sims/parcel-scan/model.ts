/** Computed tomography in two dimensions: many shadows of one slice, and how to get the slice back. */

/** Pixels along each side of the picture; also the number of detectors */
export const N = 128;
/** All shadows that the scanner can take, one per degree */
export const ALL = 180;

export type Density = (x: number, y: number) => number;

const ellipse = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, a = 0): boolean => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const u = (x - cx) * c + (y - cy) * s;
  const v = -(x - cx) * s + (y - cy) * c;
  return (u / rx) ** 2 + (v / ry) ** 2 < 1;
};
const box = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, r = 0): boolean => {
  const u = Math.max(0, Math.abs(x - cx) - rx + r);
  const v = Math.max(0, Math.abs(y - cy) - ry + r);
  return Math.hypot(u, v) <= r && Math.abs(x - cx) < rx && Math.abs(y - cy) < ry;
};

/** A capybara with an orange on its head */
export const capybara: Density = (x, y) => {
  if (ellipse(x, y, 0.4, 0.6, 0.13, 0.13)) return ellipse(x, y, 0.4, 0.6, 0.09, 0.09) ? 0.55 : 1;
  if (ellipse(x, y, 0.5, 0.31, 0.035, 0.035)) return 0;
  if (ellipse(x, y, 0.26, 0.46, 0.06, 0.09, 0.3)) return 0.8;
  const head = box(x, y, 0.5, 0.26, 0.29, 0.2, 0.12);
  const body = ellipse(x, y, -0.16, -0.08, 0.6, 0.38) || ellipse(x, y, 0.18, 0.06, 0.34, 0.33);
  const legs = [-0.6, -0.36, 0.08, 0.3].some((c) => box(x, y, c, -0.5, 0.075, 0.2, 0.03));
  return head || body || legs ? 0.6 : 0;
};
const doll = (x: number, y: number, k: number): boolean => {
  const [u, v] = [x / k, (y + 0.86) / k - 0.86];
  return ellipse(u, v, 0, 0.45, 0.34, 0.36) || ellipse(u, v, 0, -0.25, 0.52, 0.62);
};
/** Dolls in dolls */
export const dolls: Density = (x, y) => {
  const yy = y - 0.02;
  if (!doll(x, yy, 1)) return 0;
  if (!doll(x, yy - 0.05, 0.89)) return 0.8;
  if (!doll(x, yy - 0.09, 0.6)) return 0;
  if (!doll(x, yy - 0.13, 0.5)) return 0.8;
  if (!doll(x, yy - 0.17, 0.32)) return 0;
  return 0.8;
};
const RAISINS = [[0.5, 0.35], [-0.45, 0.45], [-0.6, -0.2], [0.1, 0.62], [0.55, -0.38], [-0.12, -0.64], [0.68, 0], [-0.35, -0.5]];
/** A cake with a key in it */
export const cake: Density = (x, y) => {
  if (!ellipse(x, y, 0, 0, 0.88, 0.88)) return 0;
  const a = -0.5;
  const [u, v] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const key = (ellipse(u, v, -0.34, 0, 0.19, 0.19) && !ellipse(u, v, -0.34, 0, 0.1, 0.1)) || box(u, v, 0.12, 0, 0.32, 0.045) || box(u, v, 0.4, -0.1, 0.035, 0.1) || box(u, v, 0.27, -0.08, 0.035, 0.08);
  if (key) return 1.3;
  if (!ellipse(x, y, 0, 0, 0.8, 0.8)) return 0.55;
  return RAISINS.some(([cx, cy]) => ellipse(x, y, cx, cy, 0.05, 0.05)) ? 0.7 : 0.4;
};

/** Turn a density into an image, 3 × 3 samples per pixel */
export function paint(f: Density): Float32Array {
  const out = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      let s = 0;
      for (let q = 0; q < 9; q++) s += f(((i + ((q % 3) + 0.5) / 3) / N) * 2 - 1, 1 - ((j + (Math.floor(q / 3) + 0.5) / 3) / N) * 2);
      out[j * N + i] = s / 9;
    }
  return out;
}

/** One shadow: how much stuff every ray has to cross. At 0° the rays come from above. */
export function shadow(img: Float32Array, degrees: number): Float32Array {
  const a = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const out = new Float32Array(N);
  for (let d = 0; d < N; d++) {
    const p = ((d + 0.5) / N) * 2 - 1;
    let sum = 0;
    for (let k = 0; k < N; k++) {
      const t = ((k + 0.5) / N) * 2 - 1;
      // From the middle of the picture to pixels; y goes up
      const i = ((p * c - t * s + 1) / 2) * N - 0.5;
      const j = ((1 - (p * s + t * c)) / 2) * N - 0.5;
      const [i0, j0] = [Math.floor(i), Math.floor(j)];
      if (i0 < 0 || j0 < 0 || i0 + 1 >= N || j0 + 1 >= N) continue;
      const [u, v] = [i - i0, j - j0];
      const q = j0 * N + i0;
      sum += (img[q] * (1 - u) + img[q + 1] * u) * (1 - v) + (img[q + N] * (1 - u) + img[q + N + 1] * u) * v;
    }
    out[d] = sum * (2 / N);
  }
  return out;
}

/** Sharpen a shadow before it is smeared back (the kernel of Shepp and Logan). */
export function sharpen(p: Float32Array): Float32Array {
  const out = new Float32Array(N);
  const d = 2 / N;
  for (let i = 0; i < N; i++) {
    let s = 0;
    for (let j = 0; j < N; j++) s += p[j] * (-2 / (Math.PI * Math.PI * d * d * (4 * (i - j) ** 2 - 1)));
    out[i] = s * d;
  }
  return out;
}

/** Smear one shadow back over the picture, along the way it came. */
export function smear(sum: Float32Array, p: Float32Array, degrees: number): void {
  const a = (degrees * Math.PI) / 180;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  for (let j = 0, q = 0; j < N; j++) {
    const y = 1 - ((j + 0.5) / N) * 2;
    for (let i = 0; i < N; i++, q++) {
      const x = ((i + 0.5) / N) * 2 - 1;
      const f = ((x * c + y * s + 1) / 2) * N - 0.5;
      const k = Math.floor(f);
      if (k < 0 || k + 1 >= N) continue;
      sum[q] += p[k] + (p[k + 1] - p[k]) * (f - k);
    }
  }
}

/** The directions of `n` shadows, spread evenly over half a turn */
export const angles = (n: number): number[] => Array.from({ length: n }, (_, i) => Math.round((i * ALL) / n));

/** How well two pictures agree, 0 to 1 (correlation) */
export function alike(a: Float32Array, b: Float32Array): number {
  let [ma, mb] = [0, 0];
  for (let i = 0; i < a.length; i++) {
    ma += a[i] / a.length;
    mb += b[i] / a.length;
  }
  let [sab, saa, sbb] = [0, 0, 0];
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb || 1);
}

/** One object in the scanner: keeps its shadows, and draws the picture from any number of them. */
export class Scanner {
  private raw: (Float32Array | null)[] = new Array(ALL).fill(null);
  private keen: (Float32Array | null)[] = new Array(ALL).fill(null);
  constructor(readonly img: Float32Array) {}
  shadow(deg: number): Float32Array {
    return (this.raw[deg] ??= shadow(this.img, deg));
  }
  private sharp(deg: number): Float32Array {
    return (this.keen[deg] ??= sharpen(this.shadow(deg)));
  }
  /** The picture from these directions */
  picture(list: number[], filter: boolean, out = new Float32Array(N * N)): Float32Array {
    out.fill(0);
    for (const d of list) smear(out, filter ? this.sharp(d) : this.shadow(d), d);
    const k = filter ? Math.PI / list.length : 1 / (list.length * 2);
    for (let q = 0; q < out.length; q++) out[q] *= k;
    return out;
  }
}
