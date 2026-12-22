/**
 * Builds the model brain of chapters 4 and 5 and writes it to src/sims/shared/brain/data/.
 *
 *   node scripts/brain/build.ts pictures   six fixed views, with an area number for every pixel
 *   node scripts/brain/build.ts meshes     triangles for the 3D atlas
 *   node scripts/brain/build.ts volume     a block of tissue that can be cut in any direction
 *
 * Set BRAIN_CACHE to a folder to keep the grown cortex between runs. Everything comes from the
 * shapes in this folder; no scan, atlas or textbook figure is involved.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { PARTS, WHITE, codeOf } from '../../src/sims/shared/brain/regions.ts';
import { leftBend } from '../../src/sims/shared/brain/warp.ts';
import { cortex as grown, leaves, part, SEED_LEFT, stem as stemOf } from './model.ts';
import { normals, type Mesh } from './mesh.ts';
import { dip, paint, type Layer, type Picture } from './shade.ts';
import { HOLE, STRUCTURES } from './structures.ts';
import { polygon } from './math.ts';
import { cerebellumTone, fill, TONE } from './volume.ts';
import type { View } from './raster.ts';

const OUT = new URL('../../src/sims/shared/brain/data/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const what = process.argv[2] ?? 'pictures';
let t0 = Date.now();
const lap = (s: string) => {
  console.log(s, ((Date.now() - t0) / 1000).toFixed(1), 's');
  t0 = Date.now();
};

function save(name: string, header: object, parts: ArrayBufferView[]) {
  const json = Buffer.from(JSON.stringify(header));
  const pad = Buffer.alloc((4 - ((json.length + 4) % 4)) % 4, 32);
  const len = Buffer.alloc(4);
  len.writeUInt32LE(json.length + pad.length);
  const raw = Buffer.concat([len, json, pad, ...parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength))]);
  const gz = gzipSync(raw, { level: 9 });
  writeFileSync(`${OUT}${name}`, gz);
  console.log(name, (raw.length / 1024).toFixed(0), 'KB, packed', (gz.length / 1024).toFixed(0), 'KB');
}

/** The mirror image of a mesh, bent a little (see warp.ts). */
function left(m: Mesh): Mesh {
  const pos = Float32Array.from(m.pos);
  for (let i = 0; i < m.n; i++) {
    const [y, z] = leftBend(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]);
    pos[i * 3] = -m.pos[i * 3];
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
  }
  const tri = Uint32Array.from(m.tri);
  for (let t = 0; t < tri.length; t += 3) [tri[t], tri[t + 1]] = [tri[t + 1], tri[t]];
  const out = { pos, tri, nor: new Float32Array(pos.length), n: m.n };
  normals(out);
  return out;
}

if (what === 'pictures') {
  const { m, f, a } = grown();
  lap('cortex');
  const code = (v: number) => (a.region[v] < 0 ? WHITE : a.region[v] + 1);
  const cortexLayer: Layer = { mesh: m, code, folds: f };
  const plain = (id: string, step: number): Layer => ({ mesh: part(id, step), code: () => codeOf(id) });
  const cerebellum: Layer = {
    mesh: part('cerebellum', 1),
    code: () => codeOf('cerebellum'),
    relief: (x, y, z) => {
      const [d, deep] = leaves(x, y, z);
      // The leaves fade out near their root.
      const g = Math.exp(-((d / (0.45 + 0.12 * deep)) ** 2)) * smoothstep(9, 24, Math.hypot(y + 40, z + 35));
      return [g * (0.5 + 0.55 * deep), 1 - g * (0.3 + 0.11 * deep)];
    },
  };
  const s = stemOf(1);
  const stem: Layer[] = [{ mesh: s.mesh, code: (v) => codeOf(s.id(v)) }];
  const under = [plain('olfactory-bulb', 0.7), plain('optic', 0.7), plain('pituitary', 0.7)];
  lap('parts');
  const l = grown(1, SEED_LEFT);
  lap('left cortex');
  const both: Layer[] = [cortexLayer, { mesh: left(l.m), code: (v) => (l.a.region[v] < 0 ? WHITE : l.a.region[v] + 1), folds: l.f }];
  const views: Record<View, { layers: Layer[]; scale: number }> = {
    lateral: { layers: [cortexLayer, cerebellum, ...stem], scale: 6 },
    medial: {
      layers: [
        { ...cortexLayer, skip: (v) => a.region[v] < 0 && polygon(m.pos[v * 3 + 1], m.pos[v * 3 + 2], HOLE) < -2.5 },
        plain('thalamus', 0.8), plain('hypothalamus', 0.7), plain('fornix', 0.7), plain('caudate', 1),
        under[0],
      ],
      scale: 6,
    },
    top: { layers: [...both, cerebellum], scale: 5 },
    bottom: { layers: [...both, cerebellum, ...stem, ...under], scale: 5 },
    front: { layers: [...both, cerebellum, ...stem, ...under], scale: 5 },
    back: { layers: [...both, cerebellum, ...stem], scale: 5 },
  };
  const only = process.argv[3]?.split(',');
  for (const [name, { layers, scale }] of Object.entries(views) as [View, { layers: Layer[]; scale: number }][]) {
    if (only && !only.includes(name)) continue;
    const p = paint(layers, name, scale);
    if (name === 'medial') cutFace(p, scale);
    const rgba = Buffer.alloc(p.w * p.h * 4);
    const artery = new Uint8Array(p.w * p.h);
    for (let q = 0; q < p.w * p.h; q++) {
      rgba.fill(p.shade[q], q * 4, q * 4 + 3);
      rgba[q * 4 + 3] = p.code[q] ? 255 : 0;
      artery[q] = p.code[q] === 0 || p.code[q] >= WHITE ? 0 : p.vert[q] >= 0 ? a.artery[p.vert[q]] + 1 : p.vert2[q] >= 0 ? l.a.artery[p.vert2[q]] + 1 : 0;
    }
    const soft = await sharp(rgba, { raw: { width: p.w, height: p.h, channels: 4 } }).webp({ quality: 78, alphaQuality: 90 }).toBuffer();
    writeFileSync(`${OUT}${name}.webp`, soft);
    console.log(`${name}.webp`, (soft.length / 1024).toFixed(0), 'KB');
    save(`${name}.bin`, { w: p.w, h: p.h, scale }, [half(p.code, p.w, p.h), half(artery, p.w, p.h)]);
    lap(name);
  }
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Area numbers are kept at half the size of the picture. */
function half(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array((w >> 1) * (h >> 1));
  for (let y = 0; y < h >> 1; y++) for (let x = 0; x < w >> 1; x++) out[y * (w >> 1) + x] = src[(y * 2) * w + x * 2] || src[(y * 2 + 1) * w + x * 2 + 1] || src[y * 2 * w + x * 2 + 1] || src[(y * 2 + 1) * w + x * 2];
  return out;
}

/** In the view from the midline, the parts that join the two halves are cut through and show their inside. */
function cutFace(p: Picture, scale: number) {
  // Everything that shows through a gap in the middle is the wall of a fluid-filled space.
  const open = new Set(['third-ventricle', 'lateral-ventricle', 'aqueduct', 'fourth-ventricle']);
  for (let py = 0; py < p.h; py++)
    for (let px = 0; px < p.w; px++) {
      const y = 80 - (px + 0.5) / scale;
      const z = 84 - (py + 0.5) / scale;
      const q = py * p.w + px;
      if (y > 42 || y < -96 || z > 38) continue;
      if (!p.code[q] && polygon(y, z, HOLE) < 0.5) {
        p.code[q] = codeOf('lateral-ventricle');
        p.shade[q] = 40;
      }
      for (const s of STRUCTURES) {
        if (s.id === 'optic' && y < 2) continue;
        const d = s.sdf([0, y, z]);
        if (d >= 0) continue;
        if (open.has(s.id)) {
          if (s.id === 'aqueduct' || s.id === 'fourth-ventricle') {
            p.code[q] = codeOf(s.id);
            p.shade[q] = 90;
          }
          break;
        }
        const tone = s.id === 'cerebellum' ? cerebellumTone([0, y, z], d) : ['midbrain', 'pons', 'medulla'].includes(s.id) ? 0.86 : s.id === 'spinal-cord' ? (d < -3 ? 0.6 : 1) : TONE[s.tissue];
        // A thin dark rim makes the cut parts stand apart.
        const rim = 1 - 0.45 * Math.exp(-((d / 0.55) ** 2));
        p.code[q] = codeOf(s.id);
        p.shade[q] = Math.round((95 + 150 * tone) * rim);
        break;
      }
    }
}

if (what === 'meshes') {
  const list: { id: string; n: number; t: number }[] = [];
  const buffers: ArrayBufferView[] = [];
  /** Neighbouring numbers are alike, so store differences, low bytes first and high bytes after: that packs well. */
  const pack = (v: ArrayLike<number>, stride: number) => {
    const out = new Uint8Array(v.length * 2);
    for (let i = 0; i < v.length; i++) {
      const d = ((v[i] - (i >= stride ? v[i - stride] : 0) + 32768) & 0xffff) as number;
      out[i] = d & 255;
      out[v.length + i] = d >> 8;
    }
    buffers.push(out);
  };
  const add = (id: string, m: Mesh, codes?: Uint8Array, arteries?: Uint8Array) => {
    if (m.n > 65535) throw new Error(`${id} has too many vertices`);
    list.push({ id, n: m.n, t: m.tri.length });
    pack(Int16Array.from(m.pos, (x) => Math.round(x * 50)), 3);
    pack(m.tri, 3);
    if (codes && arteries) buffers.push(codes, arteries);
  };
  const { m, f, a } = grown(1.7);
  lap('cortex');
  const pos = Float32Array.from(m.pos);
  for (let i = 0; i < m.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] -= m.nor[i * 3 + k] * dip(f.aside[i], f.depth[i]);
  add('cortex', { ...m, pos }, Uint8Array.from(a.region, (r) => (r < 0 ? WHITE : r + 1)), a.artery);
  const c = part('cerebellum', 1.7);
  for (let i = 0; i < c.n; i++) {
    const [d, deep] = leaves(c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]);
    const s = Math.exp(-((d / (0.6 + 0.12 * deep)) ** 2)) * (0.6 + 0.6 * deep);
    for (let k = 0; k < 3; k++) c.pos[i * 3 + k] -= c.nor[i * 3 + k] * s;
  }
  add('cerebellum', c);
  const skip = new Set(['cerebellum', 'septum', 'dentate', 'pontine-nuclei', 'olive', 'periaqueductal-grey']);
  const big = new Set(['pons', 'midbrain', 'medulla', 'corpus-callosum', 'putamen', 'caudate', 'thalamus', 'lateral-ventricle']);
  for (const id of PARTS) if (!skip.has(id)) add(id, part(id, big.has(id) ? 1.8 : 1.1));
  lap('parts');
  save('meshes.bin', { parts: list }, buffers);
}

if (what === 'volume') {
  const { m, f, a } = grown();
  lap('cortex');
  const fine = Number(process.argv[3] ?? 0.625);
  const v = fill(m, f, fine);
  lap('tissue');
  const [nx, ny, nz] = [Math.ceil(v.nx / 2), Math.ceil(v.ny / 2), Math.ceil(v.nz / 2)];
  const tone = new Uint8Array(nx * ny * nz);
  const code = new Uint8Array(nx * ny * nz);
  const codes = STRUCTURES.map((s) => codeOf(s.id));
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        let sum = 0;
        let count = 0;
        const votes = new Map<number, number>();
        for (let c = 0; c < 8; c++) {
          const [x, y, z] = [i * 2 + (c & 1), j * 2 + ((c >> 1) & 1), k * 2 + ((c >> 2) & 1)];
          if (x >= v.nx || y >= v.ny || z >= v.nz) continue;
          const q = x + v.nx * (y + v.ny * z);
          count++;
          const t = v.tone[q];
          sum += Math.max(0, t);
          let id = 0;
          if (v.label[q] >= 2) id = codes[v.label[q] - 2];
          else if (v.label[q] === 1 && t > 0.05) {
            const r = v.vertex[q] >= 0 ? a.region[v.vertex[q]] : -1;
            id = t < 0.9 && r >= 0 ? r + 1 : WHITE;
          }
          votes.set(id, (votes.get(id) ?? 0) + 1);
        }
        const q = i + nx * (j + ny * k);
        // 48 steps of grey are plenty, and they pack better.
        tone[q] = Math.round((sum / count) * 48) * 5;
        // Where half of the block is tissue, that half decides what it is.
        if (sum / count >= 0.25) votes.delete(0);
        code[q] = [...votes].sort((p, r) => r[1] - p[1])[0]?.[0] ?? 0;
      }
  save('volume.bin', { nx, ny, nz, step: fine * 2, lo: [fine / 2, v.lo[1] + fine / 2, v.lo[2] + fine / 2] }, [tone, code]);
  lap('packed');
}
