import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { METHOD_IDS, ask, carries, clock, hide, trace, work } from './model';

describe('black boxes', () => {
  it('counts carries', () => {
    expect([carries(38, 17), carries(85, 47), carries(21, 34), carries(95, 5), carries(0, 0), carries(60, 70)]).toEqual([1, 2, 0, 2, 0, 1]);
  });
  it('gives the right answer without hurry, whatever the method', () => {
    const r = rng(3);
    for (const m of METHOD_IDS) for (let i = 0; i < 200; i++) expect(ask(m, Math.floor(r() * 100), Math.floor(r() * 100), 'neurons', false, r).right).toBe(true);
  });
  it('has a different signature for every method', () => {
    expect(work('count', 60, 40)).toBeGreaterThan(work('count', 95, 4) * 2);
    expect(work('columns', 38, 17)).toBeGreaterThan(work('columns', 31, 17));
    expect(work('memory', 99, 99)).toBe(work('memory', 1, 1));
  });
  it('makes typical mistakes in a hurry', () => {
    const r = rng(9);
    const off = (m: (typeof METHOD_IDS)[number]) => {
      const s = new Set<number>();
      for (let i = 0; i < 600; i++) {
        const t = ask(m, 1 + Math.floor(r() * 98), 1 + Math.floor(r() * 98), 'neurons', true, r);
        if (!t.right) s.add(Math.abs(t.answer - t.a - t.b));
      }
      return [...s].sort((a, b) => a - b);
    };
    expect(off('count')).toEqual([1]);
    expect(off('columns')).toEqual([10, 100]);
    expect(off('memory')).toEqual([2, 3, 10, 20]);
  });
  it('hides all six orders', () => {
    expect(new Set(Array.from({ length: 80 }, (_, i) => hide(i + 1).join())).size).toBe(6);
  });
  it('explains itself', () => {
    expect(trace('columns', 38, 17)).toBe('Ones: 8 + 7 = 15, write 5, carry 1. Tens: 3 + 1 + 1 = 5. Together: 55.');
    expect(trace('count', 4, 9)).toBe('Start at 9. 10, 11, 12, 13. That was 4 steps.');
    expect(trace('memory', 4, 9)).toContain('it says 13');
    expect([clock(1500), clock(320), clock(0.0003)]).toEqual(['1.50 s', '320 ms', '300 ns']);
  });
});
