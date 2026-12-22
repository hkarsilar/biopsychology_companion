import { describe, expect, it } from 'vitest';
import { count, excuse, fits, morning, rates, story, town } from './model';

describe('Gall’s notebook', () => {
  it('starts with a morning without any relation', () => {
    const t = count(morning(5));
    expect(t).toEqual([3, 3, 3, 3]);
    expect(rates(t)).toEqual([0.5, 0.5]);
  });
  it('makes a perfect relation out of a town without one', () => {
    const all = town(2000, 3);
    const [a, b] = rates(count(all));
    expect(Math.abs(a! - b!)).toBeLessThan(0.06);
    expect(rates(count(all.filter(fits)))).toEqual([1, 0]);
    expect(rates(count([]))).toEqual([null, null]);
  });
  it('has a story and an excuse for everybody', () => {
    for (const v of town(50, 1)) {
      expect(story(v).length).toBeGreaterThan(10);
      expect(excuse(v).length).toBeGreaterThan(10);
    }
  });
});
