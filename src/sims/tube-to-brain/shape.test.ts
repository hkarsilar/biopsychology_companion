import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../shared/brain/load';
import { BIRTH, closed, DIRECTIONS, outline, shape } from './shape';

const { head, body } = unpack<{ w: number; h: number }>(new Uint8Array(gunzipSync(readFileSync(new URL('../shared/brain/data/lateral.bin', import.meta.url)))));
const [w, h] = [head.w >> 1, head.h >> 1];
const grown = outline({ w, h, codes: body.subarray(0, w * h) });
const area = (p: [number, number][]) => Math.abs(p.reduce((s, [x, y], i) => s + x * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * y, 0) / 2);

describe('from tube to brain', () => {
  it('ends in the outline of the model brain', () => {
    expect(grown).toHaveLength(DIRECTIONS);
    const end = shape(BIRTH, grown);
    end.half.forEach(([x, y], i) => expect(Math.hypot(x, y - 0.6)).toBeCloseTo(grown[i], 5));
    expect(grown[DIRECTIONS / 2]).toBeGreaterThan(4);
  });
  it('has hemispheres that keep growing over the rest', () => {
    const a = [4, 5.5, 8, 12, 20, BIRTH].map((week) => area(shape(week, grown).half));
    for (let i = 1; i < a.length; i++) expect(a[i]).toBeGreaterThan(a[i - 1]);
  });
  it('gets longer in real life all the time', () => {
    for (let week = 3; week < 37.5; week += 0.5) expect(shape(week + 0.5, grown).size).toBeGreaterThanOrEqual(shape(week, grown).size);
    expect(shape(4, grown).size).toBeCloseTo(4);
  });
  it('closes the tube before week four is over', () => {
    expect(closed(3)).toBe(0);
    expect(closed(4)).toBe(1);
  });
});
