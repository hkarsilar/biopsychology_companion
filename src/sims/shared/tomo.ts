/** Computed tomography in two dimensions: many shadows of one slice, and how to get the slice back. Used by the CT and the PET lab. */

/** Pixels along each side of the picture; also the number of detectors */
export const N = 128;
/** All directions, one per degree */
export const ALL = 180;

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
