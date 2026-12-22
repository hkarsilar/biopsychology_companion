import { describe, expect, it } from 'vitest';
import { ARROWS, PARTS } from '../spiral/model';
import { AT, fade, type Plan, run, TREATMENTS } from './model';

const seeds = [11, 12, 13, 14, 15, 16];
function well(plan: Plan, weeks: number[]): number[] {
  const all = seeds.map((s) => run(s, plan, Math.max(...weeks)));
  return weeks.map((w) => all.reduce((q, t) => q + t.well[w * 7], 0) / seeds.length);
}
describe('a hundred people', () => {
  it('without treatment, about one in five is well after three months and about half after a year', () => {
    const [quarter, half, year] = well([], [12, 26, 52]);
    expect(quarter).toBeGreaterThan(11);
    expect(quarter).toBeLessThan(25);
    expect(half).toBeGreaterThan(25);
    expect(half).toBeLessThan(42);
    expect(year).toBeGreaterThan(38);
    expect(year).toBeLessThan(58);
  });
  it('tablets and therapy help about twice as many in three months, and need weeks for it', () => {
    for (const id of ['tablets', 'thoughts']) {
      const [early, later] = well([[0, id, true]], [2, 12]);
      expect(early).toBeLessThan(9);
      expect(later).toBeGreaterThan(29);
      expect(later).toBeLessThan(46);
    }
  });
  it('two together help more than one, and less than the sum', () => {
    const one = well([[0, 'tablets', true]], [12])[0];
    const two = well([[0, 'tablets', true], [0, 'thoughts', true]], [12])[0];
    expect(two).toBeGreaterThan(one + 9);
    expect(two).toBeLessThan(2 * one);
  });
  it('after an early stop, tablets are lost, and what was learned is not', () => {
    const [on] = well([[0, 'tablets', true]], [39]);
    const [off] = well([[0, 'tablets', true], [12, 'tablets', false]], [39]);
    expect(on - off).toBeGreaterThan(12);
    const [on2] = well([[0, 'thoughts', true]], [39]);
    const [off2] = well([[0, 'thoughts', true], [16, 'thoughts', false]], [39]);
    expect(on2 - off2).toBeLessThan(7);
  });
  it('ketamine works within days and is gone within two weeks', () => {
    const v = well([[0, 'ketamine', true], [1, 'ketamine', false]], [1, 5]);
    expect(v[0]).toBeGreaterThan(28);
    expect(v[1]).toBeLessThan(v[0]);
  });
  it('ECT is the strongest one after a month', () => {
    const v = TREATMENTS.map((t) => (t.id === 'ketamine' ? 0 : well([[0, t.id, true]], [4])[0]));
    expect(v.indexOf(Math.max(...v))).toBe(AT.ect);
  });
  it('gives a treatment only to people who are ill, and lets them go on', () => {
    const t = run(11, [[0, 'ect', true], [8, 'tablets', true]], 9);
    const k = AT.tablets;
    const got = t.people.filter((p) => p.gets[k]).length;
    expect(got).toBeGreaterThan(5);
    expect(got).toBeLessThan(65);
  });
});
describe('a treatment', () => {
  it('points at arrows and parts that exist', () => {
    for (const t of TREATMENTS) {
      for (const [a, v] of Object.entries(t.arrows)) {
        expect(ARROWS[+a]).toBeDefined();
        expect(v).toBeLessThan(1);
      }
      for (const q of Object.keys(t.ease)) expect(PARTS.some((p) => p.id === q)).toBe(true);
    }
  });
  it('fades after the stop, but not below what was learned', () => {
    const go = (k: number, days: number) => {
      let v = 1;
      for (let d = 0; d < days; d++) v = fade(v, false, TREATMENTS[k]);
      return v;
    };
    expect(go(AT.tablets, 120)).toBeLessThan(0.02);
    expect(go(AT.thoughts, 3000)).toBeCloseTo(TREATMENTS[AT.thoughts].keep, 2);
  });
});
