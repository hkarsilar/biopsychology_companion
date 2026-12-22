import { describe, expect, it } from 'vitest';
import { oklab, type V3 } from '../shared/colour';
import { adapt, grey, opposite, seen, STRENGTH } from './model';

describe('afterimages', () => {
  it('a channel gets used to red, and grey then looks green', () => {
    const a = adapt(0, 1, 20);
    expect(a).toBeGreaterThan(0.4);
    expect(a).toBeLessThan(STRENGTH);
    expect(0 - a).toBeLessThan(0);
    expect(adapt(a, 0, 20)).toBeLessThan(0.05);
  });
  it('the opposite of orange is blue, and grey is grey', () => {
    const c: V3 = [0.6, 0.3, 0.05];
    expect(oklab(opposite(c))[2]).toBeLessThan(0);
    expect(oklab(seen(c, 1))[2]).toBeGreaterThan(0);
    expect(Math.abs(oklab(grey(c))[1])).toBeLessThan(0.002);
  });
});
