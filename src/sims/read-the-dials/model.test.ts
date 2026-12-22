import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { someone, STATES, table } from './model';

describe('read the dials', () => {
  it('lets a perfect reader do better than chance, and far from perfect', () => {
    const { grid, right } = table(rng(5), 400);
    expect(right).toBeGreaterThan(0.38);
    expect(right).toBeLessThan(0.6);
    for (const row of grid) expect(row.reduce((a, b) => a + b)).toBeCloseTo(1, 5);
    // No emotion is recognised in nearly everybody
    grid.forEach((row, i) => {
      if (STATES[i][0] !== 'stairs') expect(row[i]).toBeLessThan(0.7);
      expect(row[i]).toBeGreaterThan(1 / 6);
    });
  });
  it('makes bodies that could be alive', () => {
    const r = rng(8);
    for (let i = 0; i < 500; i++) {
      const p = someone(r);
      expect(p.now.heart).toBeGreaterThan(35);
      expect(p.now.heart).toBeLessThan(160);
      expect(p.now.pupil).toBeGreaterThan(1.5);
      expect(p.now.finger).toBeLessThan(37);
    }
  });
});
