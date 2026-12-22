import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { unpack } from '../shared/brain/load';
import { BrainVolume } from '../shared/brain/volume';
import { buildField, colorOf, Drop, GX, shapeOf, TIME, track, VOX, X0, Y, Z1, type Box, type P2 } from './model';

const raw = gunzipSync(readFileSync(new URL('../shared/brain/data/volume.bin', import.meta.url)));
const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(new Uint8Array(raw));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));
const field = buildField((x, z) => vol.toneAt(x, Y, z));
const at = (p: P2): Box => field[Math.floor((Z1 - p[1]) / VOX) * GX + Math.floor((p[0] - X0) / VOX)];

describe('diffusion', () => {
  it('water in the callosum moves sideways, in the internal capsule up and down', () => {
    const c = shapeOf(at([1, 27]));
    expect(Math.abs(Math.cos(c.angle))).toBeGreaterThan(0.9);
    expect(c.fa).toBeGreaterThan(0.5);
    const i = shapeOf(at([25, 4]));
    expect(Math.abs(Math.sin(i.angle))).toBeGreaterThan(0.9);
    expect(colorOf(i)[2]).toBeGreaterThan(colorOf(i)[0]);
  });
  it('where bundles cross, no direction wins although there are two', () => {
    const b = at([22, 32]);
    expect(b.peaks.filter((p) => p.d).length).toBe(2);
    expect(shapeOf(b).win).toBeLessThan(0.2);
    expect(shapeOf(at([25, 4])).win).toBeGreaterThan(0.7);
  });
  it('free water makes a round cloud, water between axons a long one', () => {
    const run = (b: Box) => {
      const d = new Drop(b, 600, rng(3));
      for (let q = 0; q < 60; q++) d.step(TIME / 60);
      return d.cloud();
    };
    const free = run({ ...at([1, 27]), tissue: 'fluid', peaks: [] });
    expect(free.b / free.a).toBeGreaterThan(0.85);
    expect(free.a).toBeCloseTo(Math.sqrt(2 * 3 * TIME), -1);
    const bridge = run(at([1, 27]));
    expect(bridge.b / bridge.a).toBeLessThan(0.55);
  });
  it('from the top you reach the brainstem, from the hand area only with two directions', () => {
    const end = (p: P2, two: boolean) => track(field, p, two).end;
    expect(end([24, 55], false)).toBe('brainstem');
    expect(end([-24, 55], false)).toBe('brainstem');
    expect(end([36, 47], false)).not.toBe('brainstem');
    expect(end([36, 47], true)).toBe('brainstem');
    expect(end([1, 27], false)).toBe('other side');
    expect(end([-14, 8], false)).toBe('lost');
  });
});
