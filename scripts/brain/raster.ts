/** Draws a mesh from a fixed side into a depth picture, without a graphics card. */
import type { Mesh } from './mesh.ts';

import { AXES, BOX, type View } from '../../src/sims/shared/brain/views.ts';

export type { View };

export interface Raster {
  w: number;
  h: number;
  /** Depth towards the viewer in mm; -Infinity where nothing is */
  depth: Float32Array;
  /** Nearest vertex of the visible triangle, or -1 */
  vert: Int32Array;
  /** Triangle and barycentric weights, to interpolate anything */
  tri: Int32Array;
  bary: Float32Array;
  /** Interpolated normals in brain coordinates */
  nor: Float32Array;
  /** Picture position (pixels) of a point */
  project: (x: number, y: number, z: number) => [number, number, number];
  /** The point in the brain that a pixel shows */
  point: (q: number) => [number, number, number];
}

export function raster(m: Mesh, view: View, scale: number, skip?: (vertex: number) => boolean): Raster {
  const [R, U, T] = AXES[view];
  const dot = (a: number[], x: number, y: number, z: number) => a[0] * x + a[1] * y + a[2] * z;
  const range = (a: number[]) => {
    const e = [dot(a, BOX.lo[0], BOX.lo[1], BOX.lo[2]), dot(a, BOX.hi[0], BOX.hi[1], BOX.hi[2])];
    return [Math.min(...e), Math.max(...e)];
  };
  const [r0, r1] = range(R);
  const [u0, u1] = range(U);
  const w = Math.round((r1 - r0) * scale);
  const h = Math.round((u1 - u0) * scale);
  const project = (x: number, y: number, z: number): [number, number, number] => [(dot(R, x, y, z) - r0) * scale, (u1 - dot(U, x, y, z)) * scale, dot(T, x, y, z)];
  const depth = new Float32Array(w * h).fill(-Infinity);
  const vert = new Int32Array(w * h).fill(-1);
  const triId = new Int32Array(w * h).fill(-1);
  const bary = new Float32Array(w * h * 3);
  const nor = new Float32Array(w * h * 3);
  const P = new Float32Array(m.n * 3);
  for (let i = 0; i < m.n; i++) P.set(project(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]), i * 3);
  for (let t = 0; t < m.tri.length; t += 3) {
    const ia = m.tri[t], ib = m.tri[t + 1], ic = m.tri[t + 2];
    if (skip && (skip(ia) || skip(ib) || skip(ic))) continue;
    const ax = P[ia * 3], ay = P[ia * 3 + 1], bx = P[ib * 3], by = P[ib * 3 + 1], cx = P[ic * 3], cy = P[ic * 3 + 1];
    const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(det) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const wb = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / det;
        const wc = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / det;
        const wa = 1 - wb - wc;
        if (wa < -1e-4 || wb < -1e-4 || wc < -1e-4) continue;
        const d = wa * P[ia * 3 + 2] + wb * P[ib * 3 + 2] + wc * P[ic * 3 + 2];
        const q = y * w + x;
        if (d <= depth[q]) continue;
        depth[q] = d;
        triId[q] = t;
        bary[q * 3] = wa;
        bary[q * 3 + 1] = wb;
        bary[q * 3 + 2] = wc;
        vert[q] = wa >= wb && wa >= wc ? ia : wb >= wc ? ib : ic;
        for (let k = 0; k < 3; k++) nor[q * 3 + k] = wa * m.nor[ia * 3 + k] + wb * m.nor[ib * 3 + k] + wc * m.nor[ic * 3 + k];
      }
  }
  const point = (q: number): [number, number, number] => {
    const a = r0 + ((q % w) + 0.5) / scale;
    const b = u1 - (Math.floor(q / w) + 0.5) / scale;
    const d = depth[q];
    return [0, 1, 2].map((k) => a * R[k] + b * U[k] + d * T[k]) as [number, number, number];
  };
  return { w, h, depth, vert, tri: triId, bary, nor, project, point };
}

/** Interpolate one number per vertex across the picture. */
export function interpolate(r: Raster, m: Mesh, values: ArrayLike<number>, empty = 0): Float32Array {
  const out = new Float32Array(r.w * r.h).fill(empty);
  for (let q = 0; q < out.length; q++) {
    const t = r.tri[q];
    if (t >= 0) out[q] = r.bary[q * 3] * values[m.tri[t]] + r.bary[q * 3 + 1] * values[m.tri[t + 1]] + r.bary[q * 3 + 2] * values[m.tri[t + 2]];
  }
  return out;
}
