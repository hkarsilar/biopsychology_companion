import { describe, expect, it } from 'vitest';
import { all, CLOCKS, GOALS, quietTime, signal, start } from './model';

const goals = (tr: number, te: number, quiet = false) => GOALS.filter((g) => g.done(all(tr, te, quiet))).map((g) => g.id);

describe('two waiting times', () => {
  it('waiting longer before the push gives more signal, waiting after it gives less', () => {
    for (const p of ['fluid', 'grey', 'white'] as const) {
      expect(signal(p, 3000, 20)).toBeGreaterThan(signal(p, 600, 20));
      expect(signal(p, 3000, 100)).toBeLessThan(signal(p, 3000, 20));
    }
  });
  it('a short wait and early listening make a T1 picture, a long wait and late listening a T2 picture', () => {
    expect(goals(500, 10)).toEqual(['t1']);
    expect(goals(4500, 100)).toEqual(['t2']);
    expect(goals(9000, 10)).toEqual([]);
    expect(goals(500, 150)).toEqual([]);
  });
  it('the extra push silences the fluid but not the patches', () => {
    expect(start('fluid', 9000, true)).toBeCloseTo(0, 5);
    expect(goals(9000, 120, true)).toEqual(['flair']);
    expect(quietTime(9000)).toBeGreaterThan(CLOCKS.white.t1);
  });
});
