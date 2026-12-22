import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { block, chance, proofs, type Point } from './model';

describe('the right moment', () => {
  it('V1 is needed around 100 ms, and not before or after', () => {
    expect(chance('v1', 'letters', 100)).toBeLessThan(20);
    expect(chance('v1', 'letters', 10)).toBeGreaterThan(90);
    expect(chance('v1', 'letters', 220)).toBeGreaterThan(90);
  });
  it('MT is needed for motion but not for letters, and later than V1', () => {
    expect(chance('mt', 'letters', 135)).toBeGreaterThan(90);
    const low = (s: 'v1' | 'mt') => Array.from({ length: 27 }, (_, i) => i * 10).reduce((a, t) => (chance(s, 'motion', t) < chance(s, 'motion', a) ? t : a), 0);
    expect(low('mt')).toBeGreaterThan(low('v1') + 30);
  });
  it('gives proofs from points, with a control', () => {
    const luck = rng(3);
    const p = (site: Point['site'], job: Point['job'], t: number): Point => ({ site, job, t, right: block(site, job, t, luck) });
    const all = [p('v1', 'letters', 100), p('v1', 'letters', 220)];
    expect(proofs(all)).toEqual([true, false, false]);
    all.push(p('top', 'letters', 100), p('mt', 'motion', 135), p('mt', 'letters', 135));
    expect(proofs(all)).toEqual([true, true, true]);
  });
});
