import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { goesIn, match, reach, slots, TRIALS, typical, wrap, type Who } from './model';

const many = <T,>(f: (r: () => number) => T) => {
  const r = rng(11);
  return Array.from({ length: 400 }, () => f(r));
};
const hits = (w: Who) => many((r) => reach(w, r)).filter(goesIn).length / 400;

describe('posting and matching', () => {
  it('knows that a card can be turned around', () => {
    expect(wrap(170)).toBe(-10);
    expect(wrap(-100)).toBe(80);
  });
  it('takes the two abilities apart, in both directions', () => {
    expect(hits('you')).toBeGreaterThan(0.97);
    expect(hits('df')).toBeGreaterThan(0.9);
    expect(hits('oa')).toBeLessThan(0.1);
    expect(typical(many((r) => match('df', r)))).toBeGreaterThan(38);
    expect(typical(many((r) => match('oa', r)))).toBeLessThan(6);
  });
  it('shows different slots', () => {
    const s = slots(4).sort((a, b) => a - b);
    expect(s).toHaveLength(TRIALS);
    for (let i = 1; i < s.length; i++) expect(s[i] - s[i - 1]).toBeGreaterThan(5);
  });
});
