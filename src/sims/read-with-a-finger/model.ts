/**
 * Raised letters and Braille roll under one touch fibre, again and again, a little higher each time.
 * Every spike leaves a dot at the place that was under the fibre. All dots together show what this kind of fibre tells the brain.
 * Lengths in mm.
 */
export type Script = 'letters' | 'braille';
export type Fibre = 'merkel' | 'meissner' | 'pacini';

/** Letters as strokes in a box that is 0.72 wide and 1 high (y goes down) */
const GLYPHS: Record<string, number[][][]> = {
  A: [[[0, 1], [0.36, 0], [0.72, 1]], [[0.14, 0.64], [0.58, 0.64]]],
  B: [[[0.04, 0], [0.04, 1], [0.44, 1], [0.66, 0.88], [0.66, 0.62], [0.44, 0.5], [0.04, 0.5]], [[0.44, 0.5], [0.6, 0.38], [0.6, 0.12], [0.44, 0], [0.04, 0]]],
  C: [[[0.68, 0.16], [0.48, 0], [0.24, 0], [0.03, 0.25], [0.03, 0.75], [0.24, 1], [0.48, 1], [0.68, 0.84]]],
  E: [[[0.64, 0], [0.04, 0], [0.04, 1], [0.64, 1]], [[0.04, 0.48], [0.54, 0.48]]],
  H: [[[0.04, 0], [0.04, 1]], [[0.68, 0], [0.68, 1]], [[0.04, 0.5], [0.68, 0.5]]],
  I: [[[0.36, 0], [0.36, 1]], [[0.16, 0], [0.56, 0]], [[0.16, 1], [0.56, 1]]],
  L: [[[0.08, 0], [0.08, 1], [0.64, 1]]],
  N: [[[0.04, 1], [0.04, 0], [0.68, 1], [0.68, 0]]],
  O: [[[0.24, 0], [0.48, 0], [0.7, 0.25], [0.7, 0.75], [0.48, 1], [0.24, 1], [0.02, 0.75], [0.02, 0.25], [0.24, 0]]],
  R: [[[0.04, 1], [0.04, 0], [0.44, 0], [0.62, 0.12], [0.62, 0.38], [0.44, 0.5], [0.04, 0.5]], [[0.36, 0.5], [0.68, 1]]],
  S: [[[0.66, 0.14], [0.48, 0], [0.22, 0], [0.05, 0.14], [0.05, 0.34], [0.22, 0.48], [0.5, 0.52], [0.67, 0.66], [0.67, 0.86], [0.5, 1], [0.22, 1], [0.04, 0.86]]],
  T: [[[0, 0], [0.72, 0]], [[0.36, 0], [0.36, 1]]],
};
/** Braille: 1 2 3 go down on the left, 4 5 6 on the right */
export const BRAILLE: Record<string, number[]> = { A: [1], B: [1, 2], C: [1, 4], E: [1, 5], H: [1, 2, 5], I: [2, 4], L: [1, 2, 3], N: [1, 3, 4, 5], O: [1, 3, 5], R: [1, 2, 3, 5], S: [2, 3, 4], T: [2, 3, 4, 5] };
export const WORDS = ['BOAT', 'COAT', 'SALT', 'NEST', 'RAIN', 'BEAR', 'SEAL', 'HAIR', 'TREE', 'ROSE', 'STAR', 'LION'];

export const CELL = 0.15;
export interface Sheet {
  w: number;
  h: number;
  /** Height of the paper in each cell, 0 or up to 1 */
  z: Float32Array;
}
const MARGIN = 3;

/** Draw a word into a relief. `tall` is the height of a letter in mm. */
export function emboss(word: string, script: Script, tall: number): Sheet {
  const step = script === 'letters' ? tall * 0.98 : tall * 1.2;
  const w = Math.ceil((word.length * step + 2 * MARGIN) / CELL);
  const h = Math.ceil((tall * 1.12 + 2 * MARGIN) / CELL);
  const z = new Float32Array(w * h);
  const raise = (x: number, y: number, d: number, r: number) => {
    // A soft edge of 0.15 mm
    const v = Math.max(0, Math.min(1, (r - d) / 0.15 + 0.5));
    const i = Math.round(y) * w + Math.round(x);
    if (v > z[i]) z[i] = v;
  };
  [...word].forEach((ch, k) => {
    const ox = MARGIN + k * step;
    const oy = MARGIN + tall * 0.06;
    if (script === 'braille') {
      const gap = tall / 2;
      const r = Math.min(0.8, gap * 0.31);
      for (const n of BRAILLE[ch]) {
        const [cx, cy] = [ox + (n > 3 ? gap : 0) + r, oy + ((n - 1) % 3) * gap];
        for (let y = Math.max(0, Math.floor((cy - r - 0.3) / CELL)); y < Math.min(h, (cy + r + 0.3) / CELL); y++) for (let x = Math.floor((cx - r - 0.3) / CELL); x < (cx + r + 0.3) / CELL; x++) raise(x, y, Math.hypot(x * CELL - cx, y * CELL - cy), r);
      }
      return;
    }
    const r = Math.min(0.55, tall * 0.075);
    for (const line of GLYPHS[ch])
      for (let i = 1; i < line.length; i++) {
        const [ax, ay, bx, by] = [ox + line[i - 1][0] * tall, oy + line[i - 1][1] * tall, ox + line[i][0] * tall, oy + line[i][1] * tall];
        const l2 = (bx - ax) ** 2 + (by - ay) ** 2;
        for (let y = Math.max(0, Math.floor((Math.min(ay, by) - 1) / CELL)); y < Math.min(h, (Math.max(ay, by) + 1) / CELL); y++)
          for (let x = Math.max(0, Math.floor((Math.min(ax, bx) - 1) / CELL)); x < Math.min(w, (Math.max(ax, bx) + 1) / CELL); x++) {
            const [px, py] = [x * CELL, y * CELL];
            const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l2));
            raise(x, y, Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay)), r);
          }
      }
  });
  return { w, h, z };
}

/** Gaussian blur, first along the rows, then along the columns */
export function smooth(s: Sheet, mm: number): Sheet {
  const sd = mm / CELL;
  const n = Math.ceil(sd * 2.6);
  const k = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-0.5 * ((i - n) / sd) ** 2));
  const sum = k.reduce((a, b) => a + b, 0);
  const { w, h } = s;
  const a = new Float32Array(w * h);
  const b = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let i = -n; i <= n; i++) if (x + i >= 0 && x + i < w) v += s.z[y * w + x + i] * k[i + n];
      a[y * w + x] = v / sum;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let i = -n; i <= n; i++) if (y + i >= 0 && y + i < h) v += a[(y + i) * w + x] * k[i + n];
      b[y * w + x] = v / sum;
    }
  return { w, h, z: b };
}

/** How strongly the fibre fires (0 to 1) when this point of the paper is below it. */
export function answer(s: Sheet, f: Fibre): Sheet {
  const { w, h } = s;
  const z = new Float32Array(w * h);
  if (f === 'merkel') {
    // A small centre and an inhibited surround
    const c = smooth(s, 0.38);
    const o = smooth(s, 1.05);
    for (let i = 0; i < z.length; i++) z[i] = Math.max(0, Math.min(1, 2.1 * (c.z[i] - 0.72 * o.z[i])));
    return { w, h, z };
  }
  // The two quick ones answer to edges that pass by
  const e = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) e[y * w + x] = Math.abs(s.z[y * w + x] - s.z[y * w + x - 1]);
  const b = smooth({ w, h, z: e }, f === 'meissner' ? 0.95 : 5);
  const gain = f === 'meissner' ? 5.2 : 9;
  for (let i = 0; i < z.length; i++) z[i] = Math.min(1, gain * b.z[i]);
  return { w, h, z };
}

/** How similar are two reliefs? 1: the same, 0: nothing in common */
export function likeness(a: Float32Array, b: Float32Array): number {
  const n = a.length;
  let [ma, mb] = [0, 0];
  for (let i = 0; i < n; i++) {
    ma += a[i] / n;
    mb += b[i] / n;
  }
  let [ab, aa, bb] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    ab += (a[i] - ma) * (b[i] - mb);
    aa += (a[i] - ma) ** 2;
    bb += (b[i] - mb) ** 2;
  }
  return ab / Math.sqrt(aa * bb || 1);
}
