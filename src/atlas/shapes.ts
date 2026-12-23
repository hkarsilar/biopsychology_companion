/** Extra shapes for the three-dimensional atlas: every area of the cortex as a piece of its own, and round spots for the places without a shape. */
import type { Mesh3 } from '../sims/shared/brain/meshes';
import { REGIONS } from '../sims/shared/brain/regions';
import type { Vec } from '../sims/shared/gl';
import { partCode, PLACES, placeCode, type Spot } from './places';

type Side = 'left' | 'right';

/** Parts that the model has only in its cuts: round spots with the size and place that they have there. */
export const ROUND: Record<string, Spot[]> = {
  septum: [{ at: [0, 9, 13], size: [0.9, 17, 10] }],
  'periaqueductal-grey': [
    { at: [0, -29, -6], size: [3.6, 4, 5.5] },
    { at: [0, -34, -15], size: [3.6, 3.8, 6.5] },
  ],
  'pontine-nuclei': [{ at: [6.6, -21, -32], size: [6.4, 5, 7.6] }],
  olive: [{ at: [5.8, -31.4, -48.9], size: [2.6, 3, 4.9] }],
  dentate: [{ at: [13.1, -54, -34.9], size: [5.3, 7.1, 4] }],
};

/** Cut one area out of the sheet of the cortex, a little above it, so that it can be seen through glass. */
export function piece(cortex: Mesh3, id: string, lift = 0.35): Mesh3 | null {
  const code = REGIONS.findIndex((r) => r.id === id) + 1;
  const { codes, tri, pos, nor, open } = cortex;
  if (!codes || !code) return null;
  const index = new Map<number, number>();
  const [p, n, o, t]: number[][] = [[], [], [], []];
  for (let i = 0; i < tri.length; i += 3) {
    // A triangle belongs to the area that has two of its corners
    let mine = 0;
    for (let k = 0; k < 3; k++) if (codes[tri[i + k]] === code) mine++;
    if (mine < 2) continue;
    for (let k = 0; k < 3; k++) {
      const v = tri[i + k];
      let q = index.get(v);
      if (q === undefined) {
        q = o.length;
        index.set(v, q);
        for (let a = 0; a < 3; a++) {
          p.push(pos[v * 3 + a] + nor[v * 3 + a] * lift);
          n.push(nor[v * 3 + a]);
        }
        o.push(open[v]);
      }
      t.push(q);
    }
  }
  if (!t.length) return null;
  const at: Vec = [0, 0, 0];
  for (let i = 0; i < p.length; i++) at[i % 3] += p[i] / o.length;
  return { id, code, side: cortex.side, pos: Float32Array.from(p), nor: Float32Array.from(n), open: Float32Array.from(o), tri: Uint16Array.from(t), at };
}

/** A few ellipsoids in one shape */
function spots(id: string, side: Side | 'both', list: { at: Vec; size: Vec }[]): Mesh3 {
  const [M, N] = [18, 12];
  const [pos, nor, tri]: number[][] = [[], [], []];
  for (const { at, size } of list) {
    const base = pos.length / 3;
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= M; i++) {
        const [a, b] = [(i / M) * 2 * Math.PI, (j / N) * Math.PI];
        const u: Vec = [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)];
        const s: Vec = [u[0] / size[0], u[1] / size[1], u[2] / size[2]];
        const l = Math.hypot(...s);
        for (let k = 0; k < 3; k++) {
          pos.push(at[k] + u[k] * size[k]);
          nor.push(s[k] / l);
        }
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < M; i++) {
        const q = base + j * (M + 1) + i;
        tri.push(q, q + M + 1, q + 1, q + 1, q + M + 1, q + M + 2);
      }
  }
  const n = pos.length / 3;
  const mid: Vec = [0, 0, 0];
  for (const s of list) for (let k = 0; k < 3; k++) mid[k] += s.at[k] / list.length;
  return { id, code: partCode(id) || placeCode(id), side, pos: Float32Array.from(pos), nor: Float32Array.from(nor), open: new Float32Array(n).fill(1), tri: Uint16Array.from(tri), at: mid };
}

export function extraShapes(meshes: Mesh3[]): Mesh3[] {
  const out: Mesh3[] = [];
  for (const cortex of meshes.filter((m) => m.id === 'cortex'))
    for (const r of REGIONS) {
      const m = piece(cortex, r.id);
      if (m) out.push(m);
    }
  for (const [id, list] of [...PLACES.map((p) => [p.id, p.spots] as const), ...Object.entries(ROUND)]) {
    if (list.every((s) => s.at[0] === 0)) out.push(spots(id, 'both', list));
    else for (const side of ['right', 'left'] as Side[]) out.push(spots(id, side, list.map((s) => ({ ...s, at: [side === 'left' ? -s.at[0] : s.at[0], s.at[1], s.at[2]] as Vec }))));
  }
  return out;
}
