import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { curve, LIGHT, look, poisson, POOLS, report, SIDE } from './model';

// A bright blob with a thin tail
const scene = new Float32Array(SIDE * SIDE).map((_, i) => {
  const x = i % SIDE;
  const y = Math.floor(i / SIDE);
  return Math.hypot((x - 40) / 22, (y - 50) / 16) < 1 || (x > 60 && x < 86 && Math.abs(y - 44) < 3) ? 1 : 0.12;
});
const best = (l: number) => {
  const c = curve(scene, l, rng(3));
  return POOLS[c.indexOf(Math.max(...c))];
};

describe('share a wire', () => {
  it('photons follow a Poisson law', () => {
    const r = rng(1);
    for (const m of [0.5, 6, 80]) {
      const x = Array.from({ length: 4000 }, () => poisson(m, r));
      const mean = x.reduce((a, b) => a + b) / x.length;
      const v = x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length;
      expect(Math.abs(mean - m) / m).toBeLessThan(0.08);
      expect(Math.abs(v - m) / m).toBeLessThan(0.12);
    }
  });
  it('the darker it is, the more sharing helps', () => {
    expect(best(LIGHT.day)).toBe(1);
    expect(best(LIGHT.lamp)).toBeLessThanOrEqual(2);
    expect(best(LIGHT.moon)).toBe(4);
    expect(best(LIGHT.star)).toBe(8);
  });
  it('a cell of its own is silent in starlight', () => {
    const rep = report(look(scene, LIGHT.star, rng(2)), 1, LIGHT.star);
    expect(rep.filter((v) => v > 0).length).toBeLessThan(5);
  });
});
