import { describe, expect, it } from 'vitest';
import { conesOf, granted, name, rate, REST, WISHES } from './model';

describe('opponent cells', () => {
  it('four mixtures exist, two do not', () => {
    const found = new Set<string>();
    for (let a = -1; a <= 1; a += 0.1) for (let b = -1; b <= 1; b += 0.1) for (const [w] of WISHES) if (granted({ a, b }, w)) found.add(w);
    expect([...found].sort()).toEqual(['lime', 'orange', 'purple', 'turquoise']);
  });
  it('one cell, two directions', () => {
    expect(rate(0)).toBe(REST);
    expect(rate(1)).toBeGreaterThan(REST);
    expect(rate(-1)).toBe(0);
  });
  it('red light excites L cones more than M cones, green the other way round', () => {
    const r = conesOf({ a: 1, b: 0 });
    const g = conesOf({ a: -1, b: 0 });
    expect(r[0]).toBeGreaterThan(r[1]);
    expect(g[1]).toBeGreaterThan(g[0]);
    expect(conesOf({ a: 0, b: -1 })[2]).toBeGreaterThan(conesOf({ a: 0, b: 1 })[2]);
    expect(name({ a: 0, b: 0 })).toBe('grey');
    expect(name({ a: 0.8, b: 0.4 })).toBe('clearly red and yellow');
  });
});
