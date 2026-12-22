import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../shared/brain/load';
import { BrainVolume } from '../shared/brain/volume';
import { coilAt, COUNTS, fieldAt, isDoctorsSpot, push, scalpAt, targetsOf, twitch, type Target } from './model';

const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(new Uint8Array(gunzipSync(readFileSync(new URL('../shared/brain/data/volume.bin', import.meta.url)))));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));
const cells = targetsOf(vol);
const hand = coilAt(-22, 50);

describe('magnet coil', () => {
  it('is strongest under the middle of two rings, and fades with depth', () => {
    const [m, o] = [scalpAt(-22, 50), hand.out];
    const deep = (d: number) => fieldAt(hand, [m[0] - o[0] * d, m[1] - o[1] * d, m[2] - o[2] * d]);
    expect(deep(20)).toBeLessThan(deep(10) * 0.85);
    expect(deep(40)).toBeLessThan(deep(20) * 0.65);
    expect(deep(60)).toBeLessThan(deep(20) * 0.4);
  });
  it('moves the hand at about half of the power, and there nothing else', () => {
    expect(push(hand, cells.hand, 50)).toBeGreaterThan(0.95);
    expect(push(hand, cells.hand, 50)).toBeLessThan(1.15);
    for (const k of ['face', 'leg', 'speech', 'v1', 'prefrontal', 'hippocampus'] as Target[]) expect(push(hand, cells[k], 55)).toBeLessThan(0.75);
  });
  it('never reaches the hippocampus, wherever you put it', () => {
    for (const shape of ['eight', 'round'] as const)
      for (let y = -110; y < 84; y += 12) for (let z = -48; z < 90; z += 12) expect(push(coilAt(y, z, shape), cells.hippocampus, 100)).toBeLessThan(0.8);
  });
  it('hits many areas at once with one large ring', () => {
    const big = coilAt(2, 46, 'round');
    expect(['hand', 'face', 'speech', 'prefrontal'].filter((k) => push(big, cells[k as Target], 95) > 1).length).toBeGreaterThan(2);
  });
  it('answers in about half of the pulses at the threshold', () => {
    expect(twitch(1, 0)).toBeCloseTo(COUNTS, 1);
    expect(twitch(0.85, 1)).toBeLessThan(COUNTS);
    expect(twitch(1.2, -1)).toBeGreaterThan(COUNTS);
  });
  it('knows the spot of the doctors', () => {
    expect(isDoctorsSpot(hand, coilAt(34, 42))).toBe(true);
    expect(isDoctorsSpot(hand, coilAt(5, 50))).toBe(false);
    expect(isDoctorsSpot(hand, coilAt(-80, 40))).toBe(false);
  });
});
