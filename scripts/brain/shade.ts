/** Light and shadow for the fixed pictures of the brain. */
import type { Mesh } from './mesh.ts';
import { interpolate, raster, type View } from './raster.ts';
import { AXES } from '../../src/sims/shared/brain/views.ts';

/** How far the surface lies below the smooth hull, for a point at `aside` mm from the middle of a furrow. */
export function dip(aside: number, depth: number): number {
  const crown = 2.3 * (1 - Math.min(1, aside / 7.2)) ** 2;
  return crown + Math.min(6.5, 1.8 + depth * 0.2) * Math.exp(-((aside / (1.25 + depth * 0.035)) ** 2));
}

export interface Layer {
  mesh: Mesh;
  code: (v: number) => number;
  skip?: (v: number) => boolean;
  /** Per vertex: distance to a furrow and its depth */
  folds?: { aside: Float32Array; depth: Float32Array };
  /** Or per point: how far to sink in and how dark it is */
  relief?: (x: number, y: number, z: number) => [number, number];
}

export interface Picture {
  w: number;
  h: number;
  shade: Uint8Array;
  code: Uint8Array;
  /** Which vertex of the first and of the second layer is seen, or -1 */
  vert: Int32Array;
  vert2: Int32Array;
  z: Float32Array;
}

export function paint(layers: Layer[], view: View, scale: number): Picture {
  let out: Picture | null = null;
  let cave = new Float32Array(0);
  const toViewer = AXES[view][2];
  layers.forEach((l, n) => {
    const r = raster(l.mesh, view, scale, l.skip);
    const { w, h } = r;
    if (!out) {
      out = { w, h, shade: new Uint8Array(w * h), code: new Uint8Array(w * h), vert: new Int32Array(w * h).fill(-1), vert2: new Int32Array(w * h).fill(-1), z: new Float32Array(w * h).fill(NaN) };
      cave = new Float32Array(w * h).fill(1);
    }
    const aside = l.folds && interpolate(r, l.mesh, l.folds.aside, 6);
    const depth = l.folds && interpolate(r, l.mesh, l.folds.depth, 10);
    for (let q = 0; q < w * h; q++) {
      if (r.vert[q] < 0) continue;
      const facing = Math.max(0.25, r.nor[q * 3] * toViewer[0] + r.nor[q * 3 + 1] * toViewer[1] + r.nor[q * 3 + 2] * toViewer[2]);
      let sink = 0;
      let dark = 1;
      if (aside && depth) {
        sink = dip(aside[q], depth[q]);
        dark = 1 - (0.42 + 0.014 * Math.min(24, depth[q])) * Math.exp(-((aside[q] / (1.3 + depth[q] * 0.03)) ** 2));
      } else if (l.relief) [sink, dark] = l.relief(...r.point(q));
      const z = r.depth[q] - sink * facing;
      if (!(out.z[q] > z)) {
        out.z[q] = z;
        out.code[q] = l.code(r.vert[q]);
        out.vert[q] = n === 0 ? r.vert[q] : -1;
        out.vert2[q] = n === 1 ? r.vert[q] : -1;
        cave[q] = dark;
      }
    }
  });
  const p = out!;
  light(p, cave, scale);
  return p;
}

function light(p: Picture, cave: Float32Array, scale: number): void {
  const { w, h, z } = p;
  const L = [-0.42, 0.6, 0.68];
  const at = (x: number, y: number, c: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return c;
    const v = z[y * w + x];
    // A jump in depth is an edge, not a slope.
    return Number.isNaN(v) || Math.abs(v - c) > 6 ? c - 1.2 / scale : v;
  };
  // Soft shadow where something nearby stands out further.
  const R = Math.round(4.5 * scale);
  const steps: [number, number][] = [];
  for (let k = 0; k < 16; k++) for (const f of [0.35, 0.7, 1]) steps.push([Math.round(Math.cos((k * Math.PI) / 8) * R * f), Math.round(Math.sin((k * Math.PI) / 8) * R * f)]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const q = y * w + x;
      const c = z[q];
      if (Number.isNaN(c)) continue;
      const gx = ((at(x + 1, y, c) - at(x - 1, y, c)) * scale) / 2;
      const gy = ((at(x, y + 1, c) - at(x, y - 1, c)) * scale) / 2;
      const l = Math.hypot(gx, gy, 1);
      const day = Math.max(0, (-gx * L[0] + gy * L[1] + L[2]) / l);
      const gloss = Math.max(0, (-gx * -0.24 + gy * 0.42 + 0.875) / l) ** 24;
      let hidden = 0;
      for (const [a, b] of steps) {
        if (x + a < 0 || x + a >= w || y + b < 0 || y + b >= h) continue;
        const v = z[(y + b) * w + x + a];
        if (v > c + 1) hidden += Math.min(1, (v - c - 1) / 5);
      }
      const open = 1 - 0.55 * (hidden / steps.length);
      p.shade[q] = Math.round(Math.max(8, Math.min(255, 255 * (0.24 + 0.7 * day) * cave[q] * open + 30 * gloss * cave[q])));
    }
}
