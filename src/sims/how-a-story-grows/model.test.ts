import { describe, expect, it } from 'vitest';
import { CLAIMS, gap, placeOf } from './model';

describe('how a story grows', () => {
  it('has short gaps for records of the time, long gaps for later ones, and none without a source', () => {
    for (const c of CLAIMS) {
      if (c.bin === 'seen') expect(gap(c)).toBeLessThanOrEqual(2);
      if (c.bin === 'later') expect(gap(c)).toBeGreaterThanOrEqual(7);
      if (c.bin === 'none') expect(gap(c)).toBeNull();
    }
    expect(new Set(CLAIMS.map((c) => c.bin)).size).toBe(3);
  });
  it('keeps the years in order on the line', () => {
    const y = [1848, 1860, 1868, 1870, 1900, 2009, 2025].map(placeOf);
    expect([...y].sort((a, b) => a - b)).toEqual(y);
    expect(y[0]).toBeGreaterThan(0);
    expect(y.at(-1)).toBeLessThan(1);
  });
});
