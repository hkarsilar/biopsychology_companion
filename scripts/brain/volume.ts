/** Fills a block of space with tissue: which structure is where, and is it grey, white or fluid? */
import type { Folds } from './folds.ts';
import { inHole, leaf, STRUCTURES } from './structures.ts';
import { hull } from './hull.ts';
import type { Mesh } from './mesh.ts';
import type { V3 } from './math.ts';

export interface Volume {
  lo: V3;
  step: number;
  nx: number;
  ny: number;
  nz: number;
  /** 0 fluid, 0.55 grey, 1 white; -1 outside the brain */
  tone: Float32Array;
  /** 0 nothing, 1 cortex and white matter of the cerebrum, 2 + k = STRUCTURES[k] */
  label: Uint8Array;
  /** For the cerebrum: the nearest vertex of the surface mesh, or -1 */
  vertex: Int32Array;
}

export const TONE = { csf: 0, grey: 0.55, white: 1 };
const CORTEX = 3;

export function fill(m: Mesh, f: Folds, step: number): Volume {
  const lo: V3 = [0, -108, -78];
  const nx = Math.round(72 / step) + 1;
  const ny = Math.round(182 / step) + 1;
  const nz = Math.round(160 / step) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const vertex = nearest(m, lo, step, nx, ny, nz);
  const tone = new Float32Array(nx * ny * nz).fill(-1);
  const label = new Uint8Array(nx * ny * nz);
  const boxes = STRUCTURES.map((s) => bounds(s.sdf));

  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const p: V3 = [lo[0] + i * step, lo[1] + j * step, lo[2] + k * step];
        const q = at(i, j, k);
        let done = false;
        for (let s = 0; s < STRUCTURES.length; s++) {
          const b = boxes[s];
          if (p[0] < b[0] || p[0] > b[1] || p[1] < b[2] || p[1] > b[3] || p[2] < b[4] || p[2] > b[5]) continue;
          const d = STRUCTURES[s].sdf(p);
          if (d >= 0) continue;
          const id = STRUCTURES[s].id;
          if (id === 'cerebellum' || id === 'dentate') {
            // Keep a slit of fluid between the cerebellum and the cerebrum above it.
            if (hull(...p) < 1.6) continue;
            tone[q] = id === 'dentate' ? 0.62 : cerebellum(p, d);
          } else tone[q] = tone0(id, STRUCTURES[s].tissue, d);
          label[q] = 2 + s;
          done = true;
          break;
        }
        if (done) continue;
        const v = vertex[q];
        if (v < 0) continue;
        const away: V3 = [p[0] - m.pos[v * 3], p[1] - m.pos[v * 3 + 1], p[2] - m.pos[v * 3 + 2]];
        const direct = Math.hypot(...away);
        // Close to the surface, measure straight down: the nearest vertex may lie a little to the side.
        const depth = direct < 3 ? Math.abs(away[0] * m.nor[v * 3] + away[1] * m.nor[v * 3 + 1] + away[2] * m.nor[v * 3 + 2]) : direct;
        if (inHole(p[1], p[2]) && p[0] < 14) {
          // The middle, below the corpus callosum: fluid around the structures.
          tone[q] = (p[0] < 7 && p[1] < 1) || p[2] < -10 ? TONE.csf : TONE.white;
          label[q] = tone[q] ? 1 : 0;
          continue;
        }
        label[q] = 1;
        const hole = m.nor[v * 3] < -0.6 && inHole(m.pos[v * 3 + 1], m.pos[v * 3 + 2]);
        tone[q] = hole ? TONE.white : cortex(depth, f.aside[v], f.depth[v]);
      }
  return { lo, step, nx, ny, nz, tone, label, vertex };
}

const DEEP: Record<string, number> = { thalamus: 0.66, pallidum: 0.76, 'substantia-nigra': 0.62, 'red-nucleus': 0.7, 'pontine-nuclei': 0.74, 'periaqueductal-grey': 0.52, colliculi: 0.66, olive: 0.66 };
function tone0(id: string, tissue: 'csf' | 'grey' | 'white', d: number): number {
  if (id === 'spinal-cord') return d < -3.2 ? TONE.grey : TONE.white;
  if (['midbrain', 'pons', 'medulla'].includes(id)) return 0.86;
  return DEEP[id] ?? TONE[tissue];
}

/** Grey ribbon and fluid-filled furrows, from the depth below the smooth hull and the distance to the middle of a furrow. */
export function cortex(d: number, aside: number, depth: number): number {
  const slit = 0.55 + 0.5 * Math.max(0, 1 - d / 6);
  if (d < 0.5 || (aside < slit && d < depth)) return TONE.csf;
  const toWall = d < depth ? aside - slit : Math.hypot(aside, d - depth);
  return Math.min(d - 0.5, toWall) < CORTEX ? TONE.grey : TONE.white;
}

/** The "tree of life": every lobule has a white branch, and thin leaves on both sides of it. */
const LOBULES = 10;
function cerebellum(p: V3, d: number): number {
  const r = Math.hypot(p[1] + 40, p[2] + 35);
  const a = ((leaf(p[1], p[2]) + 0.09 * Math.sin(p[0] / 9) + 0.05 * Math.sin(r / 5)) * LOBULES) / (2 * Math.PI) + 20;
  const width = (2 * Math.PI * r) / LOBULES;
  const off = Math.abs(a - Math.floor(a) - 0.5) * width;
  const edge = width / 2 - off;
  const depth = -d;
  if (edge < 0.45 && depth < 15) return TONE.csf;
  if (depth > 16 || r < 9) return TONE.white;
  const leafAt = (((r * 0.8 - off * 1.1) / 3.1) % 1 + 1) % 1;
  if (depth < 1.6 || edge < 1.5) return leafAt < 0.13 && depth < 2.6 ? TONE.csf : TONE.grey;
  return off < 0.7 + depth * 0.09 || (leafAt > 0.42 && leafAt < 0.72) ? TONE.white : TONE.grey;
}

export const cerebellumTone = cerebellum;

function bounds(sdf: (p: V3) => number): [number, number, number, number, number, number] {
  const b: [number, number, number, number, number, number] = [99, -99, 99, -99, 99, -99];
  const s = 4;
  for (let z = -84; z < 86; z += s)
    for (let y = -108; y < 78; y += s)
      for (let x = 0; x < 72; x += s)
        if (sdf([x, y, z]) < 4) {
          b[0] = Math.min(b[0], x - s);
          b[1] = Math.max(b[1], x + s);
          b[2] = Math.min(b[2], y - s);
          b[3] = Math.max(b[3], y + s);
          b[4] = Math.min(b[4], z - s);
          b[5] = Math.max(b[5], z + s);
        }
  return b;
}

/** The nearest surface vertex for every point inside the hull, spread from the surface inwards. */
function nearest(m: Mesh, lo: V3, step: number, nx: number, ny: number, nz: number): Int32Array {
  const out = new Int32Array(nx * ny * nz).fill(-1);
  const best = new Float32Array(nx * ny * nz).fill(Infinity);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const isIn = new Uint8Array(nx * ny * nz);
  const B = 4;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const c = hull(lo[0] + (i0 + 1.5) * step, lo[1] + (j0 + 1.5) * step, lo[2] + (k0 + 1.5) * step);
        const far = Math.abs(c) > 9 * step;
        for (let k = k0; k < Math.min(nz, k0 + B); k++)
          for (let j = j0; j < Math.min(ny, j0 + B); j++)
            for (let i = i0; i < Math.min(nx, i0 + B); i++) isIn[at(i, j, k)] = (far ? c : hull(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step)) < 0 ? 1 : 0;
      }
  const d2 = (v: number, i: number, j: number, k: number) => (lo[0] + i * step - m.pos[v * 3]) ** 2 + (lo[1] + j * step - m.pos[v * 3 + 1]) ** 2 + (lo[2] + k * step - m.pos[v * 3 + 2]) ** 2;
  for (let v = 0; v < m.n; v++) {
    const c = [0, 1, 2].map((d) => Math.floor((m.pos[v * 3 + d] - lo[d]) / step));
    for (let a = 0; a < 8; a++) {
      const [i, j, k] = [c[0] + (a & 1), c[1] + ((a >> 1) & 1), c[2] + ((a >> 2) & 1)];
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
      const q = at(i, j, k);
      const d = d2(v, i, j, k);
      if (d < best[q]) {
        best[q] = d;
        out[q] = v;
      }
    }
  }
  // Sweep back and forth: each point may take over the vertex of a neighbour.
  const near: [number, number, number][] = [[-1, 0, 0], [0, -1, 0], [0, 0, -1], [-1, -1, 0], [0, -1, -1], [-1, 0, -1], [1, -1, 0], [0, 1, -1], [1, 0, -1]];
  for (let round = 0; round < 2; round++)
    for (const dir of [1, -1])
      for (let k = dir > 0 ? 0 : nz - 1; k >= 0 && k < nz; k += dir)
        for (let j = dir > 0 ? 0 : ny - 1; j >= 0 && j < ny; j += dir)
          for (let i = dir > 0 ? 0 : nx - 1; i >= 0 && i < nx; i += dir) {
            const q = at(i, j, k);
            if (!isIn[q]) continue;
            for (const [a, b, c] of near) {
              const [i2, j2, k2] = [i + a * dir, j + b * dir, k + c * dir];
              if (i2 < 0 || j2 < 0 || k2 < 0 || i2 >= nx || j2 >= ny || k2 >= nz) continue;
              const v = out[at(i2, j2, k2)];
              if (v < 0) continue;
              const d = d2(v, i, j, k);
              if (d < best[q]) {
                best[q] = d;
                out[q] = v;
              }
            }
          }
  for (let q = 0; q < out.length; q++) if (!isIn[q]) out[q] = -1;
  return out;
}
