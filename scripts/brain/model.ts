/** Puts the pieces together: the surface of the cortex, once per session, and the meshes of all other parts. */
import { deserialize, serialize } from 'node:v8';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { areas, type Areas } from './areas.ts';
import { grow, refine, type Folds } from './folds.ts';
import { hull } from './hull.ts';
import { surfaceNets, type Mesh } from './mesh.ts';
import { cerebellumHull, structure } from './structures.ts';
import { smin, type V3 } from './math.ts';

export const SEED = 3;
/** The left hemisphere of the pictures has folds of its own. */
export const SEED_LEFT = 12;

export interface Cortex {
  m: Mesh;
  f: Folds;
  a: Areas;
}

/** Growing the folds takes about 20 seconds, so the result can be kept in the folder named by BRAIN_CACHE. */
export function cortex(step = 1, seed = SEED): Cortex {
  const file = process.env.BRAIN_CACHE ? `${process.env.BRAIN_CACHE}/cortex-${seed}-${step}.bin` : '';
  if (file && existsSync(file)) return deserialize(readFileSync(file));
  const box: [number[], number[]] = [[-3, -110, -52], [75, 76, 84]];
  const coarse = surfaceNets(hull, ...box, 1.6);
  const m = surfaceNets(hull, ...box, step);
  const f = refine(coarse, grow(coarse, seed), m);
  const all = { m, f, a: areas(m, f) };
  if (file) writeFileSync(file, serialize(all));
  return all;
}

const BOXES: Record<string, [number[], number[]]> = {
  cerebellum: [[-60, -96, -66], [60, -26, -6]],
  pons: [[-34, -62, -50], [34, -8, -14]],
  midbrain: [[-24, -46, -32], [24, -2, 10]],
  medulla: [[-14, -56, -70], [14, -16, -32]],
  'spinal-cord': [[-10, -60, -90], [10, -34, -54]],
  'corpus-callosum': [[-22, -48, -12], [22, 40, 36]],
  'lateral-ventricle': [[-42, -76, -26], [42, 40, 30]],
  caudate: [[-42, -48, -16], [42, 34, 28]],
  hippocampus: [[-38, -48, -32], [38, 0, 12]],
  optic: [[-28, -30, -32], [28, 38, 0]],
  fornix: [[-24, -46, -18], [24, 8, 28]],
};

const STEM = ['midbrain', 'pons', 'medulla', 'spinal-cord'];
/** Midbrain, pons, medulla and spinal cord as one smooth shape. */
export function stem(step: number): { mesh: Mesh; id: (v: number) => string } {
  const parts = STEM.map((id) => structure(id).sdf);
  const mesh = surfaceNets((x, y, z) => parts.reduce((d, f) => smin(d, f([Math.abs(x), y, z]), 5), 1e3), [-34, -62, -92], [34, 0, 10], step);
  return {
    mesh,
    id: (v) => {
      const p: V3 = [Math.abs(mesh.pos[v * 3]), mesh.pos[v * 3 + 1], mesh.pos[v * 3 + 2]];
      const d = parts.map((f) => f(p));
      return STEM[d.indexOf(Math.min(...d))];
    },
  };
}

/** The mesh of one part, both sides together. */
export function part(id: string, step: number): Mesh {
  const s = structure(id);
  const f = id === 'cerebellum' ? (p: V3) => Math.max(cerebellumHull(p), 1.8 - hull(...p)) : s.sdf;
  const [lo, hi] = BOXES[id] ?? [[-36, -48, -38], [36, 60, 20]];
  return surfaceNets((x, y, z) => f([Math.abs(x), y, z]), lo, hi, step);
}

/** Furrows of the cerebellum: distance in mm to the nearest one, and how deep it is. */
export function leaves(x: number, y: number, z: number): [number, number] {
  const r = Math.hypot(y + 40, z + 35);
  const a = Math.atan2(z + 35, -(y + 40)) + 0.09 * Math.sin(Math.abs(x) / 9) + 0.05 * Math.sin(r / 5);
  const at = (n: number) => {
    const t = (a * n) / (2 * Math.PI) + 100;
    return (Math.abs(t - Math.round(t)) * 2 * Math.PI * r) / n;
  };
  const deep = at(10);
  const fine = at(80);
  return deep < 1.4 ? [deep, 2.6] : [fine, 1];
}
