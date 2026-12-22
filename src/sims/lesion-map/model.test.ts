import { describe, expect, it } from 'vitest';
import { area, LIMIT, mapOf, mmBetween, peak, Ward, type Grid } from './model';

/** An oval brain, 190 mm wide, with three arterial lands */
const g: Grid = (() => {
  const [w, h] = [95, 62];
  const land = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [u, v] = [(x - w / 2) / (w / 2), (y - h / 2) / (h / 2)];
      if (u * u + v * v < 0.95) land[y * w + x] = v < -0.62 ? 1 : u > 0.68 ? 3 : 2;
    }
  return { w, h, land, mm: 2 };
})();
const cell = (x: number, y: number) => y * g.w + x;
const trunk = cell(36, 36);

describe('lesion map', () => {
  it('finds the hidden place when patients with and without a lesion are compared', () => {
    for (const target of [cell(62, 22), cell(30, 28), cell(20, 32), cell(52, 14)]) {
      const ward = new Ward(g, target, trunk, target);
      const list = Array.from({ length: 400 }, () => ward.next());
      expect(mmBetween(g, peak(g, mapOf(g, list, 'compare')), target)).toBeLessThan(20);
    }
  });
  it('is fooled by common strokes when only patients with the problem are counted', () => {
    let [bad, good] = [0, 0];
    for (const target of [cell(62, 22), cell(52, 14)]) {
      const ward = new Ward(g, target, trunk, target + 1, 2);
      const list = Array.from({ length: 300 }, () => ward.next());
      bad += mmBetween(g, peak(g, mapOf(g, list, 'overlap')), target);
      good += mmBetween(g, peak(g, mapOf(g, list, 'compare')), target);
    }
    expect(bad).toBeGreaterThan(good * 2);
  });
  it('gives scores that fit the lesions', () => {
    const target = cell(40, 30);
    const ward = new Ward(g, target, trunk, 8);
    const list = Array.from({ length: 300 }, () => ward.next());
    const core = new Set(area(g, target));
    const hit = list.filter((p) => p.cells.filter((q) => core.has(q)).length > core.size * 0.5);
    const miss = list.filter((p) => !p.cells.some((q) => core.has(q)));
    const mean = (l: typeof list) => l.reduce((s, p) => s + p.score, 0) / l.length;
    expect(mean(hit)).toBeLessThan(LIMIT - 20);
    expect(mean(miss)).toBeGreaterThan(LIMIT + 10);
  });
});
