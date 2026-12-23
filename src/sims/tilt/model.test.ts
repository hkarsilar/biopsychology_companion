import { describe, expect, it } from 'vitest';
import { apart, CHANNELS, seen } from './model';

describe('the tilt aftereffect', () => {
  it('knows that orientations repeat', () => {
    expect(apart(85, -85)).toBe(-10);
    expect(apart(-90, 90)).toBe(0);
    expect(CHANNELS).toHaveLength(18);
  });
  it('sees a line as it is when nothing is tired', () => {
    for (const l of [-30, 0, 12, 45]) expect(seen(l, 0, 0)).toBeCloseTo(l, 1);
  });
  it('pushes the vertical away from what one has looked at', () => {
    const s = seen(0, 15, 40);
    expect(s).toBeLessThan(-1);
    expect(s).toBeGreaterThan(-6);
    expect(seen(0, -15, 40)).toBeCloseTo(-s, 5);
  });
  it('is largest for small tilts and does nothing for a line right on the adapter', () => {
    expect(Math.abs(seen(0, 15, 40))).toBeGreaterThan(Math.abs(seen(0, 60, 40)));
    expect(seen(15, 15, 40)).toBeCloseTo(15, 1);
    expect(Math.abs(seen(0, 15, 5))).toBeLessThan(Math.abs(seen(0, 15, 40)));
  });
});
