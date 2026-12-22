/**
 * Grows the folds of the cortex.
 *
 * The big furrows that every brain has are drawn by hand (SULCI). Between them, the pattern
 * grows by itself with a rule for stripes and spots (the Swift-Hohenberg equation), a cousin
 * of the coat patterns in lesson 1.3. The result has the look and the spacing of real folds,
 * but it is nobody's brain.
 */
import { neighbours, type Mesh } from './mesh.ts';
import { crease } from './hull.ts';
import { random, smooth } from './math.ts';

/** Distance between two neighbouring furrows in mm. */
export const SPACING = 14.5;

interface Sulcus {
  name: string;
  /** 'lat': points are [y, z] on the outer side. 'med': [y, z] on the inner side. 'low': [x, y] on the underside. */
  side: 'lat' | 'med' | 'low';
  pts: [number, number][];
  /** Depth in mm */
  depth: number;
}

export const SULCI: Sulcus[] = [
  { name: 'central', side: 'lat', pts: [[-37, 75], [-32, 66], [-27, 57], [-26, 48], [-20, 39], [-16, 29], [-9, 19]], depth: 21 },
  { name: 'lateral', side: 'lat', pts: [[-20, 5], [-32, 10], [-42, 18], [-49, 27]], depth: 24 },
  // The front part is found as the crease between the lobes, not drawn.
  { name: 'lateral, front', side: 'lat', pts: [], depth: 9 },
  { name: 'precentral', side: 'lat', pts: [[-14, 66], [-10, 56], [-9, 46]], depth: 17 },
  { name: 'precentral, lower', side: 'lat', pts: [[-4, 40], [2, 30], [6, 18]], depth: 17 },
  { name: 'postcentral', side: 'lat', pts: [[-52, 67], [-46, 56], [-42, 46], [-37, 36], [-31, 25]], depth: 17 },
  { name: 'superior frontal', side: 'lat', pts: [[-9, 56], [6, 54], [22, 47], [38, 36], [50, 24]], depth: 16 },
  { name: 'inferior frontal', side: 'lat', pts: [[4, 32], [16, 27], [30, 19], [43, 9]], depth: 16 },
  { name: 'ascending ramus', side: 'lat', pts: [[15, -9], [18, 2], [21, 11]], depth: 13 },
  { name: 'superior temporal', side: 'lat', pts: [[13, -29], [0, -24], [-16, -16], [-32, -8], [-46, 2], [-58, 14], [-64, 27]], depth: 15 },
  { name: 'inferior temporal', side: 'lat', pts: [[6, -39], [-12, -32], [-30, -24], [-48, -14], [-62, -6]], depth: 14 },
  { name: 'intraparietal', side: 'lat', pts: [[-43, 45], [-52, 47], [-62, 45], [-76, 36], [-86, 26]], depth: 17 },
  { name: 'lateral occipital', side: 'lat', pts: [[-74, 8], [-84, 5], [-94, 2]], depth: 12 },
  { name: 'parieto-occipital', side: 'med', pts: [[-56, 7], [-63, 18], [-71, 31], [-80, 45], [-84, 52]], depth: 18 },
  { name: 'calcarine', side: 'med', pts: [[-46, 0], [-56, 6], [-68, 6], [-80, 2], [-92, 1], [-102, -2]], depth: 18 },
  { name: 'cingulate', side: 'med', pts: [[24, -10], [40, 0], [47, 14], [41, 30], [24, 41], [4, 46], [-16, 46], [-32, 50], [-42, 60], [-46, 72]], depth: 16 },
  { name: 'subparietal', side: 'med', pts: [[-40, 38], [-50, 35], [-58, 27]], depth: 13 },
  { name: 'callosal', side: 'med', pts: [[22, -4], [32, 4], [33, 16], [22, 27], [2, 33], [-18, 33], [-36, 26], [-46, 14], [-46, 4]], depth: 8 },
  { name: 'paracentral', side: 'med', pts: [[-12, 47], [-14, 60], [-13, 72]], depth: 8 },
  { name: 'olfactory', side: 'low', pts: [[8, 62], [9, 44], [11, 24]], depth: 9 },
  { name: 'orbital', side: 'low', pts: [[24, 56], [25, 40], [27, 26]], depth: 8 },
  { name: 'collateral', side: 'low', pts: [[34, -2], [35, -20], [33, -38], [28, -56], [24, -74]], depth: 16 },
  { name: 'occipitotemporal', side: 'low', pts: [[46, -14], [47, -32], [44, -52], [39, -70]], depth: 9 },
];

export interface Folds {
  /** -1 at the bottom of a furrow, +1 on the crown of a fold */
  height: Float32Array;
  /** Depth of the nearest furrow in mm */
  depth: Float32Array;
  /** Distance along the surface to the middle of the nearest furrow in mm (estimated) */
  aside: Float32Array;
  /** Index into SULCI of a hand-drawn furrow at this vertex, or -1 */
  major: Int16Array;
}

/** Vertices under a hand-drawn furrow. */
function trace(m: Mesh, s: Sulcus, k: number, seed: number): Set<number> {
  const hit = new Set<number>();
  // Real furrows are never straight: push the drawn line sideways in slow waves.
  if (!s.pts.length) return hit;
  const line = smooth(s.pts, 18);
  let along = 0;
  const wavy = line.map(([a, b], i) => {
    const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    if (i) along += Math.hypot(a - p[0], b - p[1]);
    const push = 1.5 * Math.sin(along / 4.6 + k * 1.7 + seed) + 0.8 * Math.sin(along / 2.6 + k * 3.1 + seed * 2);
    return [a - ((q[1] - p[1]) / l) * push, b + ((q[0] - p[0]) / l) * push];
  });
  for (const [a, b] of wavy) {
    let best = -1;
    let score = Infinity;
    for (let i = 0; i < m.n; i++) {
      const [x, y, z] = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
      const nx = m.nor[i * 3];
      let d: number;
      if (s.side === 'lat') {
        if (x < 12 && nx < 0.05) continue;
        // Among the points at this place, take the outermost.
        d = Math.hypot(y - a, z - b) + (x > 6 ? 0 : 6 - x) * 0.4 - x * 0.02;
      } else if (s.side === 'med') {
        if (nx > 0.25 || x > 12) continue;
        d = Math.hypot(y - a, z - b);
      } else {
        if (m.nor[i * 3 + 2] > -0.15) continue;
        d = Math.hypot(x - a, y - b);
      }
      if (d < score) {
        score = d;
        best = i;
      }
    }
    if (best >= 0 && score < 6) hit.add(best);
  }
  return hit;
}

/** Walk outwards over the surface from the marked vertices. Fills in the nearest mark and returns the distance. */
function spread(m: Mesh, start: Uint32Array, list: Uint32Array, mark: Int16Array, reach: number): Float32Array {
  const dist = Float32Array.from(mark, (k) => (k >= 0 ? 0 : Infinity));
  let front = [...mark.keys()].filter((i) => mark[i] >= 0);
  while (front.length) {
    const next: number[] = [];
    for (const i of front)
      for (let q = start[i]; q < start[i + 1]; q++) {
        const j = list[q];
        const d = dist[i] + Math.hypot(m.pos[i * 3] - m.pos[j * 3], m.pos[i * 3 + 1] - m.pos[j * 3 + 1], m.pos[i * 3 + 2] - m.pos[j * 3 + 2]);
        if (d < dist[j] && d < reach) {
          dist[j] = d;
          mark[j] = mark[i];
          next.push(j);
        }
      }
    front = next;
  }
  return dist;
}

export function grow(m: Mesh, seed = 7, steps = 2400): Folds {
  const { start, list } = neighbours(m);
  const n = m.n;
  const major = new Int16Array(n).fill(-1);
  SULCI.forEach((s, k) => trace(m, s, k, seed).forEach((i) => (major[i] = k)));
  const stem = SULCI.findIndex((s) => s.name === 'lateral, front');
  for (let i = 0; i < n; i++) if (m.pos[i * 3 + 1] > -26 && m.pos[i * 3 + 2] > -34 && crease(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]) < 1.3) major[i] = stem;
  // Mean squared edge length and valence turn the sum over neighbours into a Laplacian.
  let e2 = 0;
  for (let i = 0; i < n; i++)
    for (let q = start[i]; q < start[i + 1]; q++) {
      const j = list[q];
      e2 += (m.pos[i * 3] - m.pos[j * 3]) ** 2 + (m.pos[i * 3 + 1] - m.pos[j * 3 + 1]) ** 2 + (m.pos[i * 3 + 2] - m.pos[j * 3 + 2]) ** 2;
    }
  e2 /= list.length;
  const lap = (src: Float32Array, out: Float32Array) => {
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let q = start[i]; q < start[i + 1]; q++) s += src[list[q]];
      out[i] = (4 / e2) * (s / (start[i + 1] - start[i]) - src[i]);
    }
  };
  const near = Int16Array.from(major);
  const dist = spread(m, start, list, near, SPACING * 0.62);
  const rand = random(seed);
  const u = Float32Array.from({ length: n }, () => (rand() - 0.5) * 0.3);
  const a = new Float32Array(n);
  const b = new Float32Array(n);
  const k2 = (2 * Math.PI / SPACING) ** 2;
  const eps = 0.055;
  const amp = Math.sqrt((4 * eps) / 3);
  const dt = 1.5 / (8 / e2) ** 2;
  for (let t = 0; t < steps; t++) {
    // The drawn furrows and the folds on both sides of them are held in place, more and more loosely.
    const hold = 0.12 * Math.max(0, 1 - t / (steps * 0.9));
    if (t % 4 === 0 && hold > 0) for (let i = 0; i < n; i++) if (dist[i] < Infinity) u[i] += hold * (-1.05 * amp * Math.cos((2 * Math.PI * dist[i]) / SPACING) - u[i]);
    if (t < steps * 0.96) for (let i = 0; i < n; i++) if (major[i] >= 0) u[i] = -1.15 * amp;
    lap(u, a);
    for (let i = 0; i < n; i++) a[i] += k2 * u[i];
    lap(a, b);
    for (let i = 0; i < n; i++) u[i] += dt * (eps * u[i] - b[i] - k2 * a[i] - u[i] ** 3);
  }
  // Take the saw teeth off the drawn furrows.
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let q = start[i]; q < start[i + 1]; q++) s += u[list[q]];
      a[i] = 0.5 * u[i] + (0.5 * s) / (start[i + 1] - start[i]);
    }
    u.set(a);
  }
  const height = new Float32Array(n);
  for (let i = 0; i < n; i++) height[i] = Math.max(-1, Math.min(1, (u[i] / amp) * 1.15));
  const aside = Float32Array.from(height, (h) => (SPACING / (2 * Math.PI)) * Math.acos(-h));

  // Depth: hand-drawn furrows have their own, and the others get 14 mm.
  const depth = Float32Array.from(near, (k) => (k >= 0 ? SULCI[k].depth : 14));
  return { height, depth, aside, major };
}

/** Carry the folds over to a finer mesh of the same shape. */
export function refine(coarse: Mesh, f: Folds, fine: Mesh): Folds {
  const cell = 4;
  const key = (x: number, y: number, z: number) => Math.floor(x / cell) + 50 + 100 * (Math.floor(y / cell) + 50) + 10000 * (Math.floor(z / cell) + 50);
  const grid = new Map<number, number[]>();
  for (let i = 0; i < coarse.n; i++) {
    const k = key(coarse.pos[i * 3], coarse.pos[i * 3 + 1], coarse.pos[i * 3 + 2]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k)!.push(i);
  }
  const height = new Float32Array(fine.n);
  const depth = new Float32Array(fine.n);
  const major = new Int16Array(fine.n).fill(-1);
  for (let i = 0; i < fine.n; i++) {
    const [x, y, z] = [fine.pos[i * 3], fine.pos[i * 3 + 1], fine.pos[i * 3 + 2]];
    let w = 0;
    let best = Infinity;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++)
          for (const j of grid.get(key(x + a * cell, y + b * cell, z + c * cell)) ?? []) {
            // Do not mix the two banks of a deep furrow, such as the temporal and the frontal side.
            const same = fine.nor[i * 3] * coarse.nor[j * 3] + fine.nor[i * 3 + 1] * coarse.nor[j * 3 + 1] + fine.nor[i * 3 + 2] * coarse.nor[j * 3 + 2];
            const d2 = (x - coarse.pos[j * 3]) ** 2 + (y - coarse.pos[j * 3 + 1]) ** 2 + (z - coarse.pos[j * 3 + 2]) ** 2;
            const g = Math.exp(-d2 / 2.6) * (same > 0.2 ? 1 : 1e-4) + 1e-12;
            w += g;
            height[i] += g * f.height[j];
            depth[i] += g * f.depth[j];
            if (d2 < best) {
              best = d2;
              major[i] = f.major[j];
            }
          }
    height[i] = Math.max(-1, Math.min(1, (height[i] / w) * 1.12));
    depth[i] /= w;
  }
  return { height, depth, major, aside: Float32Array.from(height, (h) => (SPACING / (2 * Math.PI)) * Math.acos(-h)) };
}
