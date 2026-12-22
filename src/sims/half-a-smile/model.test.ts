import { describe, expect, it } from 'vitest';
import { atLeast, chance, series, TRIALS } from './model';

describe('half a smile', () => {
  it('puts the left smile on top in half of the trials', () => {
    for (const seed of [1, 2, 99]) expect(series(seed).filter((t) => t.upperLeft)).toHaveLength(TRIALS / 2);
    expect(series(1).map((t) => t.upperLeft)).not.toEqual(series(2).map((t) => t.upperLeft));
  });
  it('knows what guessing would give', () => {
    let sum = 0;
    for (let k = 0; k <= 12; k++) sum += chance(k, 12);
    expect(sum).toBeCloseTo(1);
    expect(atLeast(6, 12)).toBeCloseTo(1);
    expect(atLeast(10, 12)).toBeCloseTo(0.0386, 3);
    expect(atLeast(2, 12)).toBeCloseTo(atLeast(10, 12));
  });
});
