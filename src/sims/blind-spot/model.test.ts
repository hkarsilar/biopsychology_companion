import { describe, expect, it } from 'vitest';
import { area, edges, middle, outline, size, typical, type P } from './model';

describe('blind spot', () => {
  it('two directions cancel a slow finger', () => {
    // True edges 200 and 280, every press 12 units late
    const e = edges(212, 292, 268, 188);
    expect(e.near).toBe(200);
    expect(e.far).toBe(280);
    expect(e.late).toBe(12);
  });
  it('outline corrects the delay too', () => {
    const p = outline([240, 0], Array(8).fill(52), 12);
    expect(Math.hypot(p[1][0] - 240, p[1][1])).toBeCloseTo(40, 6);
    expect(middle(p)[0]).toBeCloseTo(240, 6);
  });
  it('measures a typical spot without knowing the distance to the screen', () => {
    for (const scale of [10, 25]) {
      const s = size(typical(scale, 1));
      expect(s.w).toBeCloseTo(5.5, 1);
      expect(s.h).toBeCloseTo(7.5, 1);
      expect(s.moons).toBeGreaterThan(90);
      expect(s.ratio).toBeCloseTo(3.6, 1);
    }
    expect(size(typical(12, -1)).w).toBeCloseTo(5.5, 1);
  });
  it('area of a square', () => expect(area([[0, 0], [2, 0], [2, 2], [0, 2]] as P[])).toBe(4));
});
