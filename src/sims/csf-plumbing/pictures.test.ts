import { describe, expect, it } from 'vitest';
import { pushed, SKULL, type Swell } from './pictures';

const both = (k: number): Swell[] => [
  { x: 8.6, z: 20, r: 5, k },
  { x: -8.6, z: 20, r: 5, k },
];
describe('swelling in the picture from the front', () => {
  it('moves nothing at the skull and nothing without swelling', () => {
    expect(pushed(30, 10, both(1), 1)).toEqual([30, 10]);
    const [x] = pushed(SKULL.a, SKULL.z, both(4), 1);
    expect(x).toBeCloseTo(SKULL.a, 0);
  });
  it('keeps the middle in the middle when both sides swell, and pushes it over when only one does', () => {
    expect(pushed(0, 20, both(4), 1)[0]).toBeCloseTo(0, 5);
    expect(pushed(0, 20, [both(4)[0]], 1)[0]).toBeLessThan(-8);
  });
  it('never folds the tissue', () => {
    let last = -Infinity;
    for (let x = -70; x <= 70; x += 0.5) {
      const [to] = pushed(x, 18, both(4), 1);
      expect(to).toBeGreaterThan(last - 0.3);
      last = to;
    }
  });
});
