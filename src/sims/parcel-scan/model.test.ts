import { describe, expect, it } from 'vitest';
import { angles, N, shadow } from '../shared/tomo';
import { alike, cake, capybara, dolls, paint, Scanner } from './model';

describe('shadows and slices', () => {
  const disc = paint((x, y) => (Math.hypot(x, y) < 0.5 ? 1 : 0));
  it('a shadow measures the thickness of what is in the way', () => {
    const p = shadow(disc, 37);
    expect(p[N / 2]).toBeCloseTo(1, 1);
    expect(p[4]).toBe(0);
  });
  it('every shadow of a thing holds the same amount of stuff', () => {
    const img = paint(capybara);
    const sum = (d: number) => shadow(img, d).reduce((a, b) => a + b, 0);
    for (const d of [20, 45, 90, 133]) expect(sum(d) / sum(0)).toBeCloseTo(1, 1);
  });
  it('from above the shadow is as wide as the thing, from the side as high', () => {
    const wide = paint((x, y) => (Math.abs(x) < 0.8 && Math.abs(y) < 0.2 ? 1 : 0));
    const count = (d: number) => shadow(wide, d).filter((v) => v > 0.05).length / N;
    expect(count(0)).toBeCloseTo(0.8, 1);
    expect(count(90)).toBeCloseTo(0.2, 1);
  });
  it('many sharpened shadows give the right density back', () => {
    const pic = new Scanner(disc).picture(angles(180), true);
    expect(pic[(N / 2) * N + N / 2]).toBeCloseTo(1, 1);
    expect(Math.abs(pic[(N / 2) * N + 8])).toBeLessThan(0.05);
  });
  it('more shadows are better, and sharpening helps', () => {
    for (const f of [capybara, dolls, cake]) {
      const img = paint(f);
      const s = new Scanner(img);
      const r = [1, 4, 12, 60, 180].map((n) => alike(img, s.picture(angles(n), true)));
      for (let i = 1; i < r.length; i++) expect(r[i]).toBeGreaterThan(r[i - 1]);
      expect(r[4]).toBeGreaterThan(0.95);
      expect(r[1]).toBeLessThan(0.8);
      expect(alike(img, s.picture(angles(180), false))).toBeLessThan(r[4]);
    }
  });
});
