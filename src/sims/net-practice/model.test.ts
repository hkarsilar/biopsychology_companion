import { describe, expect, it } from 'vitest';
import { makeProblem, parse, solve, type Level } from './model';

describe('practice problems', () => {
  it('are always solvable by hand and never hang on a rounding error', () => {
    for (const level of ['one', 'three', 'hidden'] as Level[]) {
      for (let seed = 1; seed <= 400; seed++) {
        const steps = solve(makeProblem(level, seed));
        for (const s of steps) {
          expect(Math.abs(s.sum - s.threshold)).toBeGreaterThan(0.09);
          expect(s.threshold).toBeGreaterThan(0);
          const byHand = s.weights.reduce((a, w, i) => a + w * s.from[i], 0);
          expect(s.sum).toBeCloseTo(byHand, 6);
          expect(s.fires).toBe(byHand >= s.threshold ? 1 : 0);
        }
        if (level === 'hidden') expect(steps[0].fires + steps[1].fires).toBeGreaterThan(0);
      }
    }
  });

  it('have both outcomes about equally often', () => {
    let on = 0;
    for (let seed = 1; seed <= 400; seed++) on += solve(makeProblem('hidden', seed))[2].fires;
    expect(on).toBeGreaterThan(120);
    expect(on).toBeLessThan(280);
  });

  it('the same seed gives the same problem', () => {
    expect(makeProblem('three', 42)).toEqual(makeProblem('three', 42));
  });

  it('reads numbers with a comma or a real minus sign', () => {
    expect(parse('0,5')).toBe(0.5);
    expect(parse('−.3')).toBe(-0.3);
    expect(parse('abc')).toBeNull();
    expect(parse('')).toBeNull();
  });
});
