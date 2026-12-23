import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { chart, density, detail, share } from './model';

describe('fovea', () => {
  it('detail doubles at two degrees and is ten times worse at the edge of a page', () => {
    expect(detail(0)).toBe(1);
    expect(detail(2)).toBe(2);
    expect(detail(18)).toBe(10);
  });
  it('cones peak in the centre, rods around it', () => {
    expect(density(0).rods).toBe(0);
    expect(density(0).cones).toBeGreaterThan(density(10).cones * 15);
    expect(density(18).rods).toBeGreaterThan(density(1).rods);
    expect(density(18).rods).toBeGreaterThan(density(60).rods);
    expect(density(-18)).toEqual(density(18));
  });
  it('letters that grow stay equally far above the limit', () => {
    const c = chart(true, 12, 6, rng(1));
    expect(c.length).toBeGreaterThan(20);
    for (const l of c) expect(l.size / detail(Math.hypot(l.x, l.y))).toBeCloseTo(0.5, 6);
    const same = chart(false, 12, 6, rng(1));
    expect(new Set(same.map((l) => l.size)).size).toBe(1);
  });
  it('the sharp part is tiny', () => expect(share(1)).toBeLessThan(0.0002));
});
