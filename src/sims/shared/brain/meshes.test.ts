import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from './load';
import { readMeshes, type MeshHead } from './meshes';

const raw = gunzipSync(readFileSync(new URL('./data/meshes.bin', import.meta.url)));
const parts = readMeshes(unpack<MeshHead>(new Uint8Array(raw)));
const get = (id: string, side = 'right') => parts.find((p) => p.id === id && (p.side === side || p.side === 'both'))!;

describe('three-dimensional model', () => {
  it('cuts paired parts in two and keeps parts on the midline in one piece', () => {
    const sides = (id: string) => parts.filter((q) => q.id === id).map((q) => q.side).sort().join();
    for (const id of ['cortex', 'hippocampus', 'amygdala', 'caudate', 'putamen', 'substantia-nigra']) expect(sides(id)).toBe('left,right');
    for (const id of ['corpus-callosum', 'cerebellum', 'pons', 'medulla', 'pituitary', 'third-ventricle']) expect(sides(id)).toBe('both');
    expect(get('hippocampus').at[0]).toBeCloseTo(-get('hippocampus', 'left').at[0], 1);
  });
  it('has triangles that point at existing corners, and normals of length one', () => {
    for (const p of parts) {
      expect(p.tri.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(p.pos.length / 3);
      for (let i = 0; i < p.nor.length; i += 999 * 3) expect(Math.hypot(p.nor[i], p.nor[i + 1], p.nor[i + 2])).toBeCloseTo(1, 3);
    }
  });
  it('puts the parts where they belong', () => {
    expect(get('cortex').at[0]).toBeGreaterThan(15);
    expect(get('cortex', 'left').at[0]).toBeLessThan(-15);
    expect(get('cerebellum').at[1]).toBeLessThan(get('pons').at[1]);
    expect(get('medulla').at[2]).toBeLessThan(get('pons').at[2]);
    expect(get('pons').at[2]).toBeLessThan(get('midbrain').at[2]);
    expect(get('hippocampus').at[0]).toBeGreaterThan(get('thalamus').at[0]);
  });
  it('knows grooves from open surface', () => {
    const o = get('cortex').open;
    expect(o.filter((v) => v < 0.4).length / o.length).toBeGreaterThan(0.05);
    expect(o.filter((v) => v > 0.8).length / o.length).toBeGreaterThan(0.2);
  });
});
