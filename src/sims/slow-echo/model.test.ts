import { describe, expect, it } from 'vitest';
import { bold, clear, DESIGNS, echo, slots } from './model';

describe('the slow echo', () => {
  it('peaks about five seconds after the cells, and then dips', () => {
    const t = Array.from({ length: 300 }, (_, i) => i / 10);
    const y = t.map(echo);
    expect(t[y.indexOf(Math.max(...y))]).toBeCloseTo(5, 0);
    expect(echo(0.5)).toBeLessThan(0.01 * Math.max(...y));
    expect(echo(15)).toBeLessThan(0);
  });
  it('two pictures four seconds apart make one hill', () => {
    const on = slots(DESIGNS.pair);
    const y = Array.from({ length: 200 }, (_, i) => bold(on, 6 + i / 10));
    const hills = y.filter((v, i) => i && i < y.length - 1 && v > y[i - 1] && v >= y[i + 1]).length;
    expect(hills).toBe(1);
  });
  it('twenty pictures: blocks are clear, an even rhythm is nearly invisible', () => {
    const c = Object.fromEntries(Object.entries(DESIGNS).map(([k, v]) => [k, clear(slots(v))]));
    expect(c.blocks).toBeGreaterThan(c.random);
    expect(c.random).toBeGreaterThan(c.even * 2);
    expect(c.even).toBeLessThan(5);
    expect(c.blocks).toBeGreaterThan(8);
  });
  it('a faster vessel can overtake the cells', () => {
    const on = slots([3]);
    const peak = (late: number, early: number) => {
      let best = 0;
      for (let t = 0; t < 30; t += 0.05) if (bold(on, t, late, early) > bold(on, best, late, early)) best = t;
      return best;
    };
    expect(peak(0.5, 1.4)).toBeLessThan(peak(0, 0));
  });
});
