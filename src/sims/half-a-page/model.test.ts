import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { cross, halve, hours, HOUSES, LINES, missed, named, off, pull, SHEET, STARS } from './model';

const mean = (who: Parameters<typeof halve>[0], cue = false) => {
  const r = rng(3);
  return LINES.reduce((s, l) => s + off(l, halve(who, l, cue, r)), 0) / LINES.length;
};
describe('half a page', () => {
  it('attention rises from left to right', () => {
    expect(pull('neglect', -0.8)).toBeLessThan(0.1);
    expect(pull('neglect', 0.6)).toBeGreaterThan(0.9);
    expect(pull('half', -0.8)).toBe(1);
  });
  it('people with neglect put the middle too far to the right, and a red line helps', () => {
    expect(mean('neglect')).toBeGreaterThan(20);
    expect(mean('neglect', true)).toBeLessThan(mean('neglect') / 2);
    expect(Math.abs(mean('you'))).toBeLessThan(3);
  });
  it('people who are blind on one side err a little to the blind side', () => {
    expect(mean('half')).toBeLessThan(-3);
    expect(mean('half')).toBeGreaterThan(-15);
  });
  it('longer lines give bigger errors, in millimetres', () => {
    const e = (l: [number, number, number]) => halve('neglect', l, false, () => 0.5) - (l[0] + l[1]) / 2;
    expect(e([100, 660, 0])).toBeGreaterThan(e([330, 430, 0]) * 2);
  });
  it('stars: neglect misses the left ones, half a field misses hardly any', () => {
    const n = missed(cross('neglect', false, rng(4)));
    expect(n.left).toBeGreaterThan(12);
    expect(n.right).toBeLessThan(6);
    const h = missed(cross('half', false, rng(4)));
    expect(h.left + h.right).toBeLessThan(4);
    expect(missed(STARS)).toEqual({ left: 0, right: 0 });
    // starts on the right
    expect(SHEET[cross('neglect', false, rng(4))[0]].x).toBeGreaterThan(560);
  });
  it('all twelve hours stand in one half of the clock', () => {
    expect(Math.max(...hours('neglect', false).map((h) => h.angle))).toBeLessThan(180);
    expect(hours('half', false)[9].angle).toBe(270);
  });
  it('the houses that were missing appear after turning around', () => {
    const [a, b] = [named('neglect', 'church'), named('neglect', 'hall')];
    expect(a).toHaveLength(5);
    expect(a.filter((x) => b.includes(x))).toEqual([]);
    expect(new Set([...a, ...b]).size).toBe(HOUSES.length);
    expect(named('you', 'hall')).toHaveLength(10);
  });
});
