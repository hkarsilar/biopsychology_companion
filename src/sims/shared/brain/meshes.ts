/** The model brain in three dimensions: reads meshes.bin, mirrors the cortex and cuts paired parts in two. */
import { load, type Packed } from './load';
import { codeOf } from './regions';
import { leftBend } from './warp';
import meshesBin from './data/meshes.bin?url';

export interface Mesh3 {
  id: string;
  code: number;
  /** 'both' when the part crosses the midline in one piece */
  side: 'right' | 'left' | 'both';
  pos: Float32Array;
  nor: Float32Array;
  /** 0 deep in a groove, 1 in the open */
  open: Float32Array;
  tri: Uint16Array;
  /** Middle of the part in mm */
  at: [number, number, number];
  /** Cortex only: region and artery of every corner */
  codes?: Uint8Array;
  arteries?: Uint8Array;
}
export interface MeshHead {
  parts: { id: string; n: number; t: number }[];
}

/** Numbers were saved as differences, low bytes first (see scripts/brain/build.ts). */
function unroll(b: Uint8Array, at: number, n: number, stride: number): Uint16Array {
  const out = new Uint16Array(n);
  for (let i = 0; i < n; i++) out[i] = (b[at + i] + (b[at + n + i] << 8) - 32768 + (i >= stride ? out[i - stride] : 0)) & 0xffff;
  return out;
}

export function readMeshes({ head, body }: Packed<MeshHead>): Mesh3[] {
  const out: Mesh3[] = [];
  let at = 0;
  for (const { id, n, t } of head.parts) {
    const raw = new Int16Array(unroll(body, at, n * 3, 3).buffer);
    at += n * 6;
    const tri = unroll(body, at, t, 3);
    at += t * 2;
    const pos = Float32Array.from(raw, (v) => v / 50);
    let extra: Pick<Mesh3, 'codes' | 'arteries'> = {};
    if (id === 'cortex') {
      extra = { codes: body.slice(at, at + n), arteries: body.slice(at + n, at + 2 * n) };
      at += 2 * n;
    }
    if (id === 'cortex') {
      out.push(finish({ id, code: 0, side: 'right', pos, tri, ...extra }));
      const lt = new Uint16Array(tri.length);
      for (let i = 0; i < tri.length; i += 3) lt.set([tri[i], tri[i + 2], tri[i + 1]], i);
      out.push(finish({ id, code: 0, side: 'left', pos: bent(pos.map((v, i) => (i % 3 ? v : -v))), tri: lt, ...extra }));
      continue;
    }
    const code = codeOf(id);
    const whole = bent(pos);
    if (crosses(pos, tri)) out.push(finish({ id, code, side: 'both', pos: whole, tri }));
    else for (const side of ['right', 'left'] as const) out.push(finish({ id, code, side, ...half(whole, tri, side) }));
  }
  return out;
}

/** Gives the left side its own shape (see warp.ts). */
function bent(pos: Float32Array): Float32Array {
  const out = Float32Array.from(pos);
  for (let i = 0; i < pos.length; i += 3) if (pos[i] < 0) [out[i + 1], out[i + 2]] = leftBend(-pos[i], pos[i + 1], pos[i + 2]);
  return out;
}
function crosses(pos: Float32Array, tri: Uint16Array): boolean {
  for (let i = 0; i < tri.length; i += 3) {
    const x = [pos[tri[i] * 3], pos[tri[i + 1] * 3], pos[tri[i + 2] * 3]];
    if (Math.min(...x) < -0.01 && Math.max(...x) > 0.01) return true;
  }
  return false;
}
function half(pos: Float32Array, tri: Uint16Array, side: 'left' | 'right') {
  const s = side === 'right' ? 1 : -1;
  const map = new Map<number, number>();
  const p: number[] = [];
  const t: number[] = [];
  for (let i = 0; i < tri.length; i += 3) {
    if (pos[tri[i] * 3] * s < 0) continue;
    for (let k = 0; k < 3; k++) {
      const v = tri[i + k];
      if (!map.has(v)) {
        map.set(v, p.length / 3);
        p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      }
      t.push(map.get(v)!);
    }
  }
  return { pos: Float32Array.from(p), tri: Uint16Array.from(t) };
}

function finish(m: Omit<Mesh3, 'nor' | 'open' | 'at'>): Mesh3 {
  const { pos, tri } = m;
  const n = pos.length / 3;
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [tri[i] * 3, tri[i + 1] * 3, tri[i + 2] * 3];
    const [ux, uy, uz] = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]];
    const [vx, vy, vz] = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) nor[q + k] += f[k];
  }
  const at: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) {
      nor[i * 3 + k] /= l;
      at[k] += pos[i * 3 + k] / n;
    }
  }
  // How hollow the place is: do the neighbours lie above the surface?
  let hollow = new Float32Array(n);
  const count = new Uint8Array(n);
  const each = (f: (a: number, b: number) => void) => {
    for (let i = 0; i < tri.length; i += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) f(tri[i + p], tri[i + q]);
  };
  each((a, b) => {
    let d = 0;
    let l = 0;
    for (let k = 0; k < 3; k++) {
      const v = pos[b * 3 + k] - pos[a * 3 + k];
      d += v * nor[a * 3 + k];
      l += v * v;
    }
    hollow[a] += d / (Math.sqrt(l) || 1);
    count[a]++;
  });
  for (let i = 0; i < n; i++) hollow[i] /= count[i] || 1;
  for (let round = 0; round < 3; round++) {
    const next = Float32Array.from(hollow);
    each((a, b) => (next[a] += hollow[b]));
    for (let i = 0; i < n; i++) next[i] /= 1 + count[i];
    hollow = next;
  }
  const open = Float32Array.from(hollow, (h) => Math.min(1, Math.max(0, 0.66 - h * 3.6)));
  return { ...m, nor, open, at };
}

let ready: Promise<Mesh3[]> | null = null;
export function loadMeshes(): Promise<Mesh3[]> {
  ready ??= load<MeshHead>(meshesBin).then(readMeshes);
  ready.catch(() => (ready = null));
  return ready;
}
