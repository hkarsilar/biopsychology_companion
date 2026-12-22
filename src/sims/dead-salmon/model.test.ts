import { describe, expect, it } from 'vitest';
import { above, bar, count, luck, scan, top, type Body } from './model';

const fish: Body = { cols: 60, rows: 30, inside: Array.from({ length: 1800 }, () => true) };

describe('dead salmon', () => {
  it('knows the bell curve', () => {
    expect(luck(1.645)).toBeCloseTo(0.05, 3);
    expect(luck(-1)).toBeCloseTo(0.841, 3);
    for (const p of [0.05, 1e-3, 1e-6, 1e-9]) expect(luck(bar(p)) / p).toBeCloseTo(1, 3);
  });
  it('lights up one voxel in twenty at .05, in an animal that is dead', () => {
    let n = 0;
    for (let s = 1; s <= 40; s++) n += above(scan(fish, s), bar(0.05));
    expect(n / 40 / count(fish)).toBeGreaterThan(0.04);
    expect(n / 40 / count(fish)).toBeLessThan(0.06);
  });
  it('finds something in most fish at .001, and in at most one of twenty after correction', () => {
    const tops = Array.from({ length: 300 }, (_, s) => top(scan(fish, s + 1)));
    const share = (p: number) => tops.filter((t) => t > bar(p)).length / 300;
    expect(share(0.001)).toBeGreaterThan(0.6);
    expect(share(0.05 / count(fish))).toBeLessThan(0.08);
  });
});
