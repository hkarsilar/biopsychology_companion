import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../shared/brain/load';
import { BrainVolume } from '../shared/brain/volume';
import { GRAIN, HeadSlice, LOOK, type Scan } from '../shared/brain/head-slice';
import { CASES, judge, minutes, spent } from './model';

const raw = gunzipSync(readFileSync(new URL('../shared/brain/data/volume.bin', import.meta.url)));
const { head: h, body } = unpack<{ nx: number; ny: number; nz: number; step: number; lo: [number, number, number] }>(new Uint8Array(raw));
const n = h.nx * h.ny * h.nz;
const vol = new BrainVolume(h.nx, h.ny, h.nz, h.step, h.lo, body.subarray(0, n), body.subarray(n, 2 * n));

/** How much the pixels of the disease differ from the same place in a healthy head */
function contrast(i: number, scan: Scan): number {
  const c = CASES[i];
  const s = c.spots[c.spots.length - 1];
  const sick = new HeadSlice(vol, s.at[2], c.spots);
  const well = new HeadSlice(vol, s.at[2]).look(LOOK[scan]);
  const v = sick.look(LOOK[scan]);
  let [sum, k] = [0, 0];
  for (let q = 0; q < v.length; q++)
    if (sick.share(q, s.tissue) > 0.8 && well[q] > 0) {
      sum += v[q] - well[q];
      k++;
    }
  return Math.abs(sum / k);
}

describe('a head with a skull', () => {
  it('has bone around the brain, and air outside', () => {
    const s = new HeadSlice(vol, 20);
    const v = s.look(LOOK.ct);
    expect(v[0]).toBe(0);
    const row = Math.round(s.h / 2) * s.w;
    const bright = [...v.slice(row, row + s.w)].map((x) => x > 240);
    expect(bright.indexOf(true)).toBeLessThan(40);
    expect(bright.lastIndexOf(true)).toBeGreaterThan(s.w - 40);
    expect(s.x(0)).toBeGreaterThan(0);
    expect(v[Math.round(s.h * 0.4) * s.w + Math.round(s.w * 0.3)]).toBeGreaterThan(80);
  });
});
describe('the night shift', () => {
  it('blood shows on CT', () => {
    expect(contrast(0, 'ct')).toBeGreaterThan(60);
    expect(contrast(2, 'ct')).toBeGreaterThan(60);
  });
  it('a fresh stroke shows only on the diffusion picture', () => {
    expect(contrast(1, 'ct')).toBeLessThan(GRAIN.ct * 1.5);
    expect(contrast(1, 'diffusion')).toBeGreaterThan(100);
  });
  it('patches show on T2 and not on CT', () => {
    expect(contrast(3, 't2')).toBeGreaterThan(90);
    expect(contrast(3, 'ct')).toBeLessThan(GRAIN.ct * 1.5);
  });
  it('CT is quick, the first MRI is slow', () => {
    expect(minutes('ct', [])).toBe(5);
    expect(spent(['ct', 'diffusion'])).toBe(38);
    expect(spent(['t1', 't2'])).toBe(46);
  });
  it('judges the diagnosis and the way there', () => {
    expect(judge(CASES[0], 'bleeding', ['ct']).ok).toBe(true);
    expect(judge(CASES[0], 'bleeding', ['t2']).text).toContain('You needed 38 minutes');
    expect(judge(CASES[3], 'patches', []).text).toContain('guess');
    expect(judge(CASES[5], 'nothing', []).text).toContain('Well done');
    expect(judge(CASES[5], 'tumour', ['t2']).ok).toBe(false);
  });
});
