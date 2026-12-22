import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { unpack } from '../shared/brain/load';
import { BrainVolume } from '../shared/brain/volume';
import { N } from '../shared/tomo';
import { mapOf, Ring } from './model';

const raw = gunzipSync(readFileSync(new URL('../shared/brain/data/volume.bin', import.meta.url)));
const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(new Uint8Array(raw));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));
const total = (m: Float32Array) => m.reduce((a, b) => a + b, 0);
const alike = (a: Float32Array, b: Float32Array) => {
  const [ma, mb] = [total(a) / a.length, total(b) / b.length];
  let [ab, aa, bb] = [0, 0, 0];
  for (let q = 0; q < a.length; q++) {
    ab += (a[q] - ma) * (b[q] - mb);
    aa += (a[q] - ma) ** 2;
    bb += (b[q] - mb) ** 2;
  }
  return ab / Math.sqrt(aa * bb);
};

describe('PET', () => {
  it('each illness shows with the right tracer', () => {
    expect(total(mapOf(vol, 'sugar', 'alzheimer'))).toBeLessThan(total(mapOf(vol, 'sugar', 'healthy')) * 0.95);
    expect(total(mapOf(vol, 'amyloid', 'alzheimer'))).toBeGreaterThan(total(mapOf(vol, 'amyloid', 'healthy')) * 1.5);
    expect([...mapOf(vol, 'sugar', 'parkinson')]).toEqual([...mapOf(vol, 'sugar', 'healthy')]);
    expect(Math.max(...mapOf(vol, 'dopamine', 'healthy'))).toBe(1);
  });
  it('the picture grows out of lines, and more lines are better', () => {
    const map = mapOf(vol, 'sugar', 'healthy');
    const ring = new Ring(map, rng(4));
    const pic = new Float32Array(N * N);
    const fit = [300, 5000, 100000].map((k) => {
      ring.add(k - ring.count);
      ring.picture(pic);
      return alike(map, pic);
    });
    expect(fit[1]).toBeGreaterThan(fit[0]);
    expect(fit[2]).toBeGreaterThan(fit[1]);
    expect(fit[2]).toBeGreaterThan(0.8);
    // The scale is right: the mean of the picture is about 1
    expect(total(pic) / pic.length).toBeGreaterThan(0.7);
    expect(total(pic) / pic.length).toBeLessThan(1.4);
  });
});
