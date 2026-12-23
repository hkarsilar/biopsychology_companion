import { describe, expect, it } from 'vitest';
import { cost, count, empty, rate, TRIALS, trials, TYPICAL } from './model';

describe('faces upside down', () => {
  it('half of the pictures are turned, and nothing else differs', () => {
    for (const seed of [1, 2, 3]) {
      const t = trials('face', seed);
      expect(t).toHaveLength(TRIALS);
      expect(t.filter((x) => x.down)).toHaveLength(TRIALS / 2);
      const size = (x: (typeof t)[0]) => Math.abs(x.change.apart) + Math.abs(x.change.mouth);
      expect(new Set(t.map(size)).size).toBe(1);
    }
  });
  it('houses get the same changes as faces', () => {
    const [f, h] = [trials('face', 9), trials('house', 9)];
    expect(h.map((t) => t.change)).toEqual(f.map((t) => t.change));
  });
  it('counts', () => {
    const b = empty();
    expect(cost(b, 'face')).toBeNull();
    for (const t of trials('face', 4)) count(b, t, !t.down);
    expect(rate(b.face.up)).toBe(1);
    expect(cost(b, 'face')).toBe(1);
    expect(b.house.up.n).toBe(0);
  });
  it('turning costs more for faces than for houses', () => {
    expect(TYPICAL.face.up - TYPICAL.face.down).toBeGreaterThan(2 * (TYPICAL.house.up - TYPICAL.house.down));
  });
});
