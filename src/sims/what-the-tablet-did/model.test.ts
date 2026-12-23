import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { better, type Design, REAL, runTrial, verdict } from './model';

const many = (d: Partial<Design>, times = 40, seed = 3) => {
  const r = rng(seed);
  return Array.from({ length: times }, () => runTrial(r, { n: 100, control: 'dummy', blind: true, power: REAL, ...d }));
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const share = (v: boolean[]) => mean(v.map(Number));

describe('a trial', () => {
  it('finds the strength of the tablet when nobody knows who gets it', () => {
    expect(mean(many({ n: 300 }).map((t) => t.says))).toBeCloseTo(REAL, 0);
    expect(Math.abs(mean(many({ n: 300, power: 0 }).map((t) => t.says)))).toBeLessThan(0.3);
  });
  it('says far too much without a group to compare with', () => {
    const empty = many({ control: 'none', power: 0 });
    expect(mean(empty.map((t) => t.says))).toBeGreaterThan(6);
    expect(share(empty.map((t) => verdict(t) === 'works'))).toBe(1);
  });
  it('also says too much with a waiting list, or when people know what they get', () => {
    expect(mean(many({ control: 'wait', power: 0 }).map((t) => t.says))).toBeGreaterThan(3.5);
    const open = mean(many({ blind: false, power: 0 }).map((t) => t.says));
    expect(open).toBeGreaterThan(2);
    expect(open).toBeLessThan(4);
  });
  it('is much like the real trials: placebo helps a lot, the drug a little more', () => {
    const v = many({ n: 300 });
    const [drug, dummy] = [0, 1].map((k) => mean(v.map((t) => better(t.groups[k]))));
    expect(dummy / drug).toBeGreaterThan(0.7);
    expect(dummy / drug).toBeLessThan(0.88);
    const [a, b] = [0, 1].map((k) => mean(v.map((t) => t.groups[k].half / 3)));
    expect(a - b).toBeGreaterThan(8);
    expect(a - b).toBeLessThan(17);
    expect(b).toBeGreaterThan(28);
    expect(a).toBeLessThan(58);
  });
  it('overlooks a small effect when the groups are small', () => {
    const seen = (n: number) => share(many({ n }, 100).map((t) => verdict(t) === 'works'));
    expect(seen(20)).toBeLessThan(0.35);
    expect(seen(300)).toBeGreaterThan(0.85);
  });
  it('adds up: the four causes are the whole improvement', () => {
    for (const t of many({ n: 50 }, 5)) for (const g of t.groups) expect(mean([g.causes.reduce((a, b) => a + b, 0)])).toBeCloseTo(better(g), 6);
  });
});
