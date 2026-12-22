import { describe, expect, it } from 'vitest';
import { finding, gaze, judge, NERVES, TESTS, type Patient, type Test } from './model';

const all = TESTS.map((t) => t.id);
describe('the nerve clinic', () => {
  it('has twelve nerves in order', () => {
    expect(NERVES.map((n) => n.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it('finds nothing in a healthy patient', () => {
    for (const t of all) expect(finding(t, { nerve: 0, side: 'left' }).bad).toBe(false);
  });

  it('gives every nerve its own pattern of results', () => {
    const sets = NERVES.map((n) => all.map((t) => finding(t, { nerve: n.n, side: 'left' }).text).join('|'));
    expect(new Set(sets).size).toBe(12);
    for (const n of NERVES) expect(all.some((t) => finding(t, { nerve: n.n, side: 'right' }).bad)).toBe(true);
  });

  it('explains why a wrong diagnosis is wrong', () => {
    const p: Patient = { nerve: 6, side: 'left' };
    expect(judge(6, p, ['follow']).right).toBe(true);
    expect(judge(6, p, ['smile']).text).toContain('guessed');
    expect(judge(3, p, ['follow']).text).toContain('Close');
    expect(judge(7, p, ['follow']).text).toContain('does not explain');
    expect(judge(7, p, ['smile']).text).toContain('would have gone wrong');
    expect(judge(1, p, ['smile']).text).toContain('cannot tell');
    for (const n of NERVES) for (const g of NERVES) if (g !== n) expect(judge(g.n, { nerve: n.n, side: 'left' }, all as Test[]).text).not.toContain('cannot tell');
  });

  it('moves a weak eye only where its muscles still pull', () => {
    expect(gaze(1, 0, 1, 6)[0]).toBeLessThan(0);
    expect(gaze(-1, 0, 1, 6)[0]).toBe(-1);
    expect(gaze(-1, -1, 1, 3)).toEqual([0.55, 0.45]);
    expect(gaze(-0.8, 1, 1, 4)[1]).toBeLessThan(0);
    expect(gaze(0.8, 1, 1, 4)[1]).toBe(1);
  });
});
