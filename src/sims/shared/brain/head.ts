/**
 * A simple human head around the model brain, made from a few soft lumps (no scan of a real person).
 * The surface is found on a grid: one corner per cell that the surface crosses, joined with its neighbours.
 */
import type { Mesh3 } from './meshes';

type V = [number, number, number];

/** Below 0 inside, above 0 outside, about in mm */
const lump = (p: V, at: V, r: V): number => {
  const k = Math.hypot((p[0] - at[0]) / r[0], (p[1] - at[1]) / r[1], (p[2] - at[2]) / r[2]);
  return (k - 1) * Math.min(...r);
};
const stick = (p: V, a: V, b: V, ra: number, rb: number): number => {
  const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)));
  return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]) - (ra + (rb - ra) * t);
};
/** Joins two lumps with a soft edge of k mm */
const join = (a: number, b: number, k: number): number => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const dig = (a: number, b: number, k: number): number => -join(-a, b, k);

export function headAt(x: number, y: number, z: number): number {
  const p: V = [Math.abs(x), y, z];
  // The skull is rounder at the corners than an egg, so that the brain fits in
  const e = ((p[0] / 82) ** 2.5 + (Math.abs(y + 16) / 101) ** 2.5 + (Math.abs(z - 7) / 85) ** 2.5) ** 0.4;
  let d = (e - 1) * 82;
  d = join(d, lump(p, [0, 34, -52], [57, 50, 62]), 26);
  d = join(d, lump(p, [0, 48, -104], [36, 32, 22]), 22);
  d = join(d, stick(p, [16, 74, -8], [44, 60, -10], 9, 8), 12);
  d = join(d, lump(p, [36, 60, -56], [18, 17, 15]), 16);
  d = dig(d, lump(p, [31, 92, -30], [16, 14, 11]), 12);
  d = join(d, lump(p, [31, 70, -30], [12, 12, 11]), 3);
  d = join(d, stick(p, [0, 82, -14], [0, 97, -50], 6, 9), 9);
  d = join(d, lump(p, [9, 88, -53], [7, 9, 6]), 5);
  d = join(d, stick(p, [0, 83, -76], [17, 76, -78], 5, 3), 6);
  d = join(d, stick(p, [0, 82, -85], [15, 75, -83], 6, 3), 5);
  d = join(d, lump(p, [81, -20, -30], [6, 17, 29]), 6);
  d = join(d, stick(p, [0, -34, -80], [0, -46, -190], 50, 54), 24);
  return Math.max(d, -150 - z);
}

/** The head as a mesh with cells of `s` mm. `id` must not be the name of a brain part. */
export function headMesh(s = 5, id = 'head'): Mesh3 {
  const lo: V = [-100, -130, -156];
  const [nx, ny, nz] = [Math.ceil(200 / s) + 1, Math.ceil(250 / s) + 1, Math.ceil(262 / s) + 1];
  const f = new Float32Array(nx * ny * nz);
  const q = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) f[q(i, j, k)] = headAt(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);
  const which = new Int32Array(f.length).fill(-1);
  const pos: number[] = [];
  const nor: number[] = [];
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const v = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => f[q(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
        if (v.every((w) => w < 0) || v.every((w) => w >= 0)) continue;
        const m: V = [0, 0, 0];
        let n = 0;
        for (const [a, b] of EDGES) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          for (let d = 0; d < 3; d++) {
            const [pa, pb] = [(a >> d) & 1, (b >> d) & 1];
            m[d] += pa + (pb - pa) * t;
          }
          n++;
        }
        const p: V = [lo[0] + (i + m[0] / n) * s, lo[1] + (j + m[1] / n) * s, lo[2] + (k + m[2] / n) * s];
        const e = 1.5;
        const g: V = [headAt(p[0] + e, p[1], p[2]) - headAt(p[0] - e, p[1], p[2]), headAt(p[0], p[1] + e, p[2]) - headAt(p[0], p[1] - e, p[2]), headAt(p[0], p[1], p[2] + e) - headAt(p[0], p[1], p[2] - e)];
        const l = Math.hypot(...g) || 1;
        which[q(i, j, k)] = pos.length / 3;
        pos.push(...p);
        nor.push(g[0] / l, g[1] / l, g[2] / l);
      }
  const tri: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (Math.min(a, b, c, d) < 0) return;
    if (flip) tri.push(a, c, b, a, d, c);
    else tri.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const here = f[q(i, j, k)] < 0;
        if (here !== f[q(i + 1, j, k)] < 0) quad(which[q(i, j - 1, k - 1)], which[q(i, j, k - 1)], which[q(i, j, k)], which[q(i, j - 1, k)], !here);
        if (here !== f[q(i, j + 1, k)] < 0) quad(which[q(i - 1, j, k - 1)], which[q(i - 1, j, k)], which[q(i, j, k)], which[q(i, j, k - 1)], !here);
        if (here !== f[q(i, j, k + 1)] < 0) quad(which[q(i - 1, j - 1, k)], which[q(i, j - 1, k)], which[q(i, j, k)], which[q(i - 1, j, k)], !here);
      }
  return { id, code: 0, side: 'both', pos: Float32Array.from(pos), nor: Float32Array.from(nor), open: new Float32Array(pos.length / 3).fill(1), tri: Uint16Array.from(tri), at: [0, 0, 0] };
}
