import { describe, expect, it } from 'vitest';
import { eccentricityAt, LETTER, magnification, share, toCortex, toField, WAVE } from './model';

describe('the map of the view on V1', () => {
  it('goes there and back', () => {
    for (const p of [[1, 0.5], [-3, 2], [20, -14], [-0.2, -0.1], [0.5, 30], ...LETTER] as [number, number][]) {
      const q = toField(toCortex(p[0], p[1]))!;
      expect(q[0]).toBeCloseTo(p[0], 3);
      expect(q[1]).toBeCloseTo(p[1], 3);
    }
  });
  it('sends left to right and up to down', () => {
    expect(toCortex(-5, 0).side).toBe('R');
    expect(toCortex(5, 8).v).toBeLessThan(0);
    expect(toCortex(5, -8).v).toBeGreaterThan(0);
  });
  it('gives the centre most of the space', () => {
    expect(magnification(0)).toBeGreaterThan(20);
    expect(magnification(0) / magnification(20)).toBeGreaterThan(25);
    // About half of V1 takes care of the inner 10 degrees
    expect(share(10)).toBeGreaterThan(0.45);
    expect(share(10)).toBeLessThan(0.65);
  });
  it('has about the length of the real thing', () => {
    const end = toCortex(90, 0).u;
    expect(end).toBeGreaterThan(65);
    expect(end).toBeLessThan(85);
  });
  it('lets a wave of constant speed run faster and faster in the view', () => {
    const at = (min: number) => eccentricityAt(min * WAVE);
    expect(at(20)).toBeGreaterThan(25);
    expect(at(18) - at(16)).toBeGreaterThan(5 * (at(4) - at(2)));
  });
});
