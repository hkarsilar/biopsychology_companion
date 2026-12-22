import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { bright, coneLimit, faintest, limit, rested, rodLimit, sky, until, wait } from './model';

describe('dark adaptation', () => {
  it('cones lead at first, rods take over after about eight minutes', () => {
    let e = bright();
    let t = 0;
    while (coneLimit(e) < rodLimit(e)) {
      e = wait(e, 0.1);
      t += 0.1;
    }
    expect(t).toBeGreaterThan(6);
    expect(t).toBeLessThan(10);
  });
  it('is nearly complete after half an hour, and steps do not matter', () => {
    expect(limit(wait(bright(), 30))).toBeLessThan(0.25);
    let e = bright();
    for (let i = 0; i < 300; i++) e = wait(e, 0.1);
    expect(limit(e)).toBeCloseTo(limit(wait(bright(), 30)), 6);
  });
  it('ten seconds of white light cost many minutes, red light costs nearly none', () => {
    const w = wait(rested(), 10 / 60, 'white');
    const r = wait(rested(), 10 / 60, 'red');
    expect(until(0.7, w)).toBeGreaterThan(12);
    expect(until(0.7, r)).toBeLessThan(1);
  });
  it('most stars are faint ones', () => {
    const s = sky(3000, rng(1));
    const n = (m: number) => s.filter((x) => x.m < m).length;
    expect(n(6.4)).toBe(3000);
    expect(n(5) / n(4)).toBeGreaterThan(2.4);
    expect(n(faintest(bright()))).toBeLessThan(20);
  });
});
