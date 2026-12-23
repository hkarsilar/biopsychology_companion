import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { line, pooled, REAL, study } from './model';

const many = (k: number, n: number, real: boolean, looks: number, seed = 3) => {
  const r = rng(seed);
  return Array.from({ length: k }, () => study(n, real, looks, r));
};
const share = (l: { clear: boolean }[]) => l.filter((s) => s.clear).length / l.length;
describe('studies about a gene', () => {
  it('finds something by chance in a few percent, and much more often with many looks', () => {
    expect(share(many(3000, 300, false, 1))).toBeLessThan(0.045);
    const five = share(many(3000, 300, false, 5));
    expect(five).toBeGreaterThan(0.07);
    expect(five).toBeLessThan(0.17);
  });
  it('makes published differences far too large when studies are small', () => {
    const l = many(2000, 300, true, 1).filter((s) => s.clear);
    expect(pooled(l)!).toBeGreaterThan(3 * REAL);
  });
  it('sees the truth with many people', () => {
    expect(share(many(50, 40000, true, 1))).toBeGreaterThan(0.95);
    expect(Math.abs(pooled(many(50, 40000, false, 1))!)).toBeLessThan(0.7);
    expect(pooled(many(50, 40000, true, 1))!).toBeCloseTo(REAL, 0);
  });
  it('always finds that hard events matter in a large study', () => {
    for (const s of many(40, 5000, false, 1)) for (const g of s.rates) expect(line(g)[1]).toBeGreaterThan(line(g)[0] + 0.05);
  });
});
