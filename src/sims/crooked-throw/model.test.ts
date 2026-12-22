import { describe, expect, it } from 'vitest';
import { phaseOf, series, SHIFT, summary, TARGETS, THROWS } from './model';

describe('throwing with crooked glasses', () => {
  it('has three phases', () => {
    expect(Array.from({ length: THROWS }, (_, n) => phaseOf(n)).filter((p) => p === 'glasses')).toHaveLength(16);
    expect(phaseOf(THROWS - 1)).toBe('after');
    expect(TARGETS).toHaveLength(THROWS);
  });
  it('a healthy thrower learns, and misses to the other side afterwards', () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = summary(series('healthy', seed));
      expect(s.first).toBeGreaterThan(SHIFT * 0.5);
      expect(Math.abs(s.last)).toBeLessThan(4);
      expect(s.after).toBeLessThan(-7);
    }
  });
  it('without a working cerebellum there is little learning and no after-effect', () => {
    for (const seed of [1, 2, 3, 4]) {
      const s = summary(series('cerebellum', seed));
      expect(s.last).toBeGreaterThan(9);
      expect(Math.abs(s.after)).toBeLessThan(8);
    }
  });
});
