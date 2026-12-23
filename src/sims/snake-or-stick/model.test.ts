import { describe, expect, it } from 'vitest';
import { above, best, limitOf, outcome, rng, shape, START, thousand } from './model';

describe('snake or stick', () => {
  it('knows the normal curve', () => {
    expect(above(0, 0)).toBeCloseTo(0.5, 3);
    expect(above(1.96, 0)).toBeCloseTo(0.025, 3);
    expect(above(-1, 0)).toBeCloseTo(0.841, 2);
  });
  it('should be nervous when a bite is much worse than a jump, and cool when it is not', () => {
    const nervous = best(START, 'both');
    const cool = best({ snakes: 10, bite: 20 }, 'both');
    expect(nervous).toBeGreaterThan(cool + 25);
    const r = thousand(limitOf(nervous), START, 'both');
    // The best alarm is wrong most of the time
    expect(r.jumps).toBeGreaterThan(200);
    expect(r.bites).toBeLessThan(1);
  });
  it('is better with both roads than with one', () => {
    const c = (r: 'both' | 'fast' | 'slow') => thousand(limitOf(best(START, r)), START, r).cost;
    expect(c('both')).toBeLessThan(c('slow'));
    expect(c('both')).toBeLessThan(c('fast'));
  });
  it('gives the same shares in single walks', () => {
    const r = rng(4);
    let [alarm, snakes] = [0, 0];
    for (let i = 0; i < 6000; i++) {
      const s = shape(r);
      if (!s.snake) continue;
      snakes++;
      if (outcome(s, 1.5, 'both', 0) === 'jumped-snake') alarm++;
    }
    expect(alarm / snakes).toBeCloseTo(0.5, 1);
  });
});
