import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../shared/brain/load';
import { BrainVolume } from '../shared/brain/volume';
import { headAt, headMesh } from '../shared/brain/head';
import { away, ENTRY, LENGTH, notes, RADIUS, rod, Target } from './model';

const raw = gunzipSync(readFileSync(new URL('../shared/brain/data/volume.bin', import.meta.url)));
const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(new Uint8Array(raw));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));
const target = new Target(vol);
const fits = (x: number, y: number) => notes({ x, y }, target.shoot({ x, y })).map((q) => q.fits);

describe('the way of the rod', () => {
  it('hits the left frontal lobe and about four percent of the brain', () => {
    const r = target.shoot({ x: -12, y: 36 });
    expect(r.left).toBeGreaterThan(0.15);
    expect(r.right).toBeLessThan(0.02);
    expect(r.brain).toBeGreaterThan(0.03);
    expect(r.brain).toBeLessThan(0.05);
  });
  it('reaches the right frontal lobe when the way out is a little further to the right, and both ways fit with the notes', () => {
    expect(target.shoot({ x: 14, y: 38 }).right).toBeGreaterThan(0.08);
    expect(fits(-12, 36)).toEqual([true, true, true]);
    expect(fits(14, 38)).toEqual([true, true, true]);
    expect(fits(-8, 36)).toEqual([true, true, true]);
  });
  it('contradicts the notes when it hits motor areas or Broca’s area', () => {
    expect(fits(-6, -10)[0]).toBe(false);
    expect(fits(-44, 16)[1]).toBe(false);
  });
  it('builds a rod of the right length and thickness', () => {
    const { pos, tri } = rod({ x: -8, y: 36 }, 400);
    const far = Math.hypot(pos[0] - pos.at(-3)!, pos[1] - pos.at(-2)!, pos[2] - pos.at(-1)!);
    expect(far).toBeCloseTo(LENGTH, 0);
    for (let i = 0; i < pos.length; i += 3) expect(away([pos[i], pos[i + 1], pos[i + 2]], ENTRY, [-8, 36, 58])).toBeLessThan(RADIUS + 0.01);
    expect(Math.max(...tri)).toBe(pos.length / 3 - 1);
  });
});

describe('the head', () => {
  it('has room for the whole brain', () => {
    const bad: number[][] = [];
    for (let x = -70; x <= 70; x += 4) for (let y = -104; y <= 70; y += 4) for (let z = -40; z <= 78; z += 4) if (vol.codeAt(x, y, z) && headAt(x, y, z) > -4) bad.push([x, y, z]);
    expect(bad).toEqual([]);
  });
  it('is a closed surface with few enough corners', () => {
    const m = headMesh();
    expect(m.pos.length / 3).toBeLessThan(20000);
    const edges = new Map<string, number>();
    for (let i = 0; i < m.tri.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      const [p, q] = [m.tri[i + a], m.tri[i + b]];
      const k = p < q ? `${p} ${q}` : `${q} ${p}`;
      edges.set(k, (edges.get(k) ?? 0) + (p < q ? 1 : -1));
    }
    expect([...edges.values()].filter((v) => v !== 0).length).toBe(0);
  });
});
