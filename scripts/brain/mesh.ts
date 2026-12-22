/** Turns an implicit shape into a mesh of triangles ("surface nets"). */

export interface Mesh {
  /** x, y, z of every vertex */
  pos: Float32Array;
  /** Outward normals */
  nor: Float32Array;
  tri: Uint32Array;
  n: number;
}

export function surfaceNets(f: (x: number, y: number, z: number) => number, lo: number[], hi: number[], h: number): Mesh {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1;
  const ny = Math.ceil((hi[1] - lo[1]) / h) + 1;
  const nz = Math.ceil((hi[2] - lo[2]) / h) + 1;
  const v = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Look at blocks of 4 x 4 x 4 first, and only fill in those near the surface.
  const B = 4;
  for (let k0 = 0; k0 < nz; k0 += B)
    for (let j0 = 0; j0 < ny; j0 += B)
      for (let i0 = 0; i0 < nx; i0 += B) {
        const mid = f(lo[0] + (i0 + 1.5) * h, lo[1] + (j0 + 1.5) * h, lo[2] + (k0 + 1.5) * h);
        const far = Math.abs(mid) > 9 * h;
        for (let k = k0; k < Math.min(nz, k0 + B); k++)
          for (let j = j0; j < Math.min(ny, j0 + B); j++)
            for (let i = i0; i < Math.min(nx, i0 + B); i++) v[at(i, j, k)] = far ? mid : f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
      }

  const id = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const edges: [number, number][] = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const c = corners.map(([a, b, d]) => v[at(i + a, j + b, k + d)]);
        const neg = c.filter((x) => x < 0).length;
        if (neg === 0 || neg === 8) continue;
        const s = [0, 0, 0];
        let m = 0;
        for (const [a, b] of edges) {
          if (c[a] < 0 === c[b] < 0) continue;
          const t = c[a] / (c[a] - c[b]);
          for (let d = 0; d < 3; d++) s[d] += corners[a][d] + (corners[b][d] - corners[a][d]) * t;
          m++;
        }
        id[at(i, j, k)] = pos.length / 3;
        pos.push(lo[0] + (i + s[0] / m) * h, lo[1] + (j + s[1] / m) * h, lo[2] + (k + s[2] / m) * h);
      }

  const tri: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) tri.push(a, c, b, a, d, c);
    else tri.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const a = v[at(i, j, k)] < 0;
        if (a !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
        if (a !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
        if (a !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
      }
  const mesh = { pos: Float32Array.from(pos), nor: new Float32Array(pos.length), tri: Uint32Array.from(tri), n: pos.length / 3 };
  normals(mesh);
  return mesh;
}

export function normals(m: Mesh): void {
  const { pos, tri, nor } = m;
  nor.fill(0);
  for (let t = 0; t < tri.length; t += 3) {
    const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const i of [a, b, c]) {
      nor[i] += nx;
      nor[i + 1] += ny;
      nor[i + 2] += nz;
    }
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l;
    nor[i + 1] /= l;
    nor[i + 2] /= l;
  }
}

/** The neighbours of every vertex, packed: neighbours of i are list[start[i] .. start[i + 1]]. */
export function neighbours(m: Mesh): { start: Uint32Array; list: Uint32Array } {
  const sets: Set<number>[] = Array.from({ length: m.n }, () => new Set());
  for (let t = 0; t < m.tri.length; t += 3) {
    const [a, b, c] = [m.tri[t], m.tri[t + 1], m.tri[t + 2]];
    sets[a].add(b).add(c);
    sets[b].add(a).add(c);
    sets[c].add(a).add(b);
  }
  const start = new Uint32Array(m.n + 1);
  let total = 0;
  sets.forEach((s, i) => {
    start[i] = total;
    total += s.size;
  });
  start[m.n] = total;
  const list = new Uint32Array(total);
  let q = 0;
  for (const s of sets) for (const j of s) list[q++] = j;
  return { start, list };
}
