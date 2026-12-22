import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import type { Eyes } from '../shared/colour';
import { BERRIES, bush, picks, plate, RIPE } from './model';

const score = (eyes: Eyes) => {
  let s = 0;
  for (let k = 1; k <= 20; k++) {
    const r = rng(k);
    r();
    const { berries } = bush(r);
    s += picks(berries, eyes, r).filter((i) => berries[i].ripe).length;
  }
  return s / 20 / RIPE;
};
describe('ripe berries', () => {
  it('makes a full bush', () => {
    const { berries } = bush(rng(4));
    expect(berries.length).toBe(BERRIES);
    expect(berries.filter((b) => b.ripe).length).toBe(RIPE);
  });
  it('three cones find them, two of the three kinds of dichromats do not', () => {
    expect(score('all')).toBeGreaterThan(0.97);
    expect(score('noS')).toBeGreaterThan(0.95);
    expect(score('noL')).toBeLessThan(0.65);
    expect(score('noM')).toBeLessThan(0.65);
  });
  it('fills a plate', () => {
    expect(plate((x) => x > 0, rng(2)).length).toBeGreaterThan(350);
  });
});
