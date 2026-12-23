/**
 * What ganglion cells tell the brain about a picture, and what can be rebuilt from it.
 *
 * Receptors work on a logarithmic scale. A ganglion cell reports the receptors in its centre minus
 * the ones around it, and stays quiet if the difference is small. From these differences alone, the
 * picture is rebuilt by letting the values spread between the edges (Land & McCann 1971; Horn 1974).
 */
export const W = 200;
export const H = 143;
/** Smallest difference that a cell reports, in units of the natural logarithm */
export const THRESHOLD = 0.05;
/** Light that a receptor cannot tell from complete darkness */
const NOISE = 0.0012;

/** Three running means in a row: nearly a Gaussian with this standard deviation */
export function smooth(src: Float32Array, sigma: number, w = W, h = H): Float32Array {
  if (sigma < 0.3) return src.slice();
  const k = Math.max(0.05, (Math.sqrt(1 + 4 * sigma * sigma) - 1) / 2);
  let a = src.slice();
  let b = new Float32Array(src.length);
  for (let p = 0; p < 3; p++) {
    pass(a, b, w, h, 1, w, k);
    pass(b, a, h, w, w, 1, k);
  }
  return a;
}
/** Running mean along lines of n points. The picture is mirrored at its borders. */
function pass(src: Float32Array, dst: Float32Array, n: number, lines: number, step: number, line: number, k: number) {
  const whole = Math.floor(k);
  const part = k - whole;
  const norm = 1 / (2 * k + 1);
  const idx = (i: number) => (i < 0 ? -i - 1 : i >= n ? 2 * n - 1 - i : i);
  for (let l = 0; l < lines; l++) {
    const o = l * line;
    let sum = 0;
    for (let i = -whole; i <= whole; i++) sum += src[o + idx(i) * step];
    for (let i = 0; i < n; i++) {
      dst[o + i * step] = (sum + part * (src[o + idx(i - whole - 1) * step] + src[o + idx(i + whole + 1) * step])) * norm;
      sum += src[o + idx(i + whole + 1) * step] - src[o + idx(i - whole) * step];
    }
  }
}

export interface Eye {
  inhibition: boolean;
  /** Standard deviation of the surround in pixels of the picture */
  size: number;
}
/** What every cell says: with inhibition −1 … +1 (OFF … ON), without it 0 … 1 */
export function send(light: Float32Array, eye: Eye, w = W, h = H): Float32Array {
  const out = new Float32Array(light.length);
  if (!eye.inhibition) {
    const c = smooth(light, eye.size * 0.35, w, h);
    for (let i = 0; i < out.length; i++) out[i] = Math.min(1, c[i]);
    return out;
  }
  const v = new Float32Array(light.length);
  for (let i = 0; i < v.length; i++) v[i] = Math.log(light[i] + NOISE);
  const c = smooth(v, eye.size * 0.35, w, h);
  const s = smooth(v, eye.size, w, h);
  for (let i = 0; i < out.length; i++) {
    const d = c[i] - s[i];
    out[i] = Math.abs(d) < THRESHOLD ? 0 : d;
  }
  return out;
}

/** Share of the cells that have something to report */
export function busy(out: Float32Array): number {
  let n = 0;
  for (const v of out) if (Math.abs(v) > 0.02) n++;
  return n / out.length;
}

/** Rebuilding: each point becomes what its cell says plus the mean of its neighbours. `rounds` of this, in place. */
export class Rebuild {
  x: Float32Array;
  rounds = 0;
  /** How much changed in the last round, on average */
  change = 1;
  private d: Float32Array;
  constructor(
    out: Float32Array,
    private size: number,
    private w = W,
    private h = H,
  ) {
    this.x = new Float32Array(out.length);
    let mean = 0;
    for (const v of out) mean += v;
    mean /= out.length;
    this.d = out.map((v) => v - mean);
  }
  run(rounds: number) {
    for (let r = 0; r < rounds; r++) {
      const s = smooth(this.x, this.size, this.w, this.h);
      let ch = 0;
      for (let i = 0; i < s.length; i++) {
        const q = 1.6 * (this.d[i] + s[i] - this.x[i]);
        this.x[i] += q;
        ch += Math.abs(q);
      }
      this.change = ch / s.length;
      this.rounds++;
    }
  }
}
/** Rebuilt values as light, 0 … 1: the brightest parts become white */
export function toLight(x: Float32Array): Float32Array {
  const sorted = Array.from({ length: 1500 }, (_, i) => x[(i * 7919) % x.length]).sort((a, b) => a - b);
  const top = sorted[Math.floor(sorted.length * 0.985)];
  return x.map((v) => Math.min(1, 0.9 * Math.exp(v - top)));
}

const soft = (d: number, wide: number) => {
  const t = Math.min(1, Math.max(0, d / wide + 0.5));
  return t * t * (3 - 2 * t);
};
export type Pt = [number, number];

/** A board with two kinds of squares and a soft shadow. A and B send the same light. */
export const SQ = 32;
export const DARK = 0.24;
export const PALE = 0.55;
export function board(): { light: Float32Array; paint: Float32Array; a: Pt; b: Pt } {
  const paint = new Float32Array(W * H);
  const light = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dark = (Math.floor((x + 28) / SQ) + Math.floor((y + 9) / SQ)) % 2 === 1;
      const p = dark ? DARK : PALE;
      // A shadow falls across the board from top right to bottom left
      const d = (x - 138) * 0.89 + (y - 72) * 0.45;
      const shade = soft(d + 48, 56) * soft(48 - d, 56);
      paint[y * W + x] = p;
      light[y * W + x] = p * (1 - (1 - DARK / PALE) * shade);
    }
  return { light, paint, a: [20, 71], b: [148, 39] };
}
/** Two halves that are the same, with a sharp edge between them that fades away on both sides */
export function greys(): { light: Float32Array; a: Pt; b: Pt } {
  const light = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = x + 0.5 - W / 2;
      light[y * W + x] = 0.3 * Math.exp((d < 0 ? 1 : -1) * 0.42 * Math.exp(-Math.abs(d) / 17));
    }
  return { light, a: [26, 72], b: [174, 72] };
}
/** Light that comes from the left */
export function side(light: Float32Array): Float32Array {
  return light.map((v, i) => v * Math.exp((-2.8 * (i % W)) / W));
}
export const mean = (x: Float32Array, [px, py]: Pt, r = 4): number => {
  let s = 0;
  let n = 0;
  for (let y = py - r; y <= py + r; y++) for (let q = px - r; q <= px + r; q++) (s += x[y * W + q]), n++;
  return s / n;
};
