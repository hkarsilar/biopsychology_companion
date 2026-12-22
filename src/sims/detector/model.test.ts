import { describe, expect, it } from 'vitest';
import { GOALS, PATTERNS, decode, encode, fires, judge, sum, weightsFor } from './model';

const goal = (id: string) => GOALS.find((g) => g.id === id)!;
const light = (id: string) => PATTERNS.find((p) => p.id === id)!.light;

describe('detector neuron', () => {
  it('adds excitation and subtracts inhibition', () => {
    const w = weightsFor('upright');
    expect(sum(w, light('upright'))).toEqual({ excitation: 5, inhibition: 0, total: 5 });
    expect(sum(w, light('plus'))).toEqual({ excitation: 5, inhibition: 4, total: 1 });
    expect(sum(w, light('full')).total).toBe(5 - 20);
  });

  it('every goal can be reached', () => {
    expect(judge(weightsFor('upright'), 5, goal('upright')).solved).toBe(true);
    expect(judge(weightsFor('upright'), 4, goal('sloppy')).solved).toBe(true);
    expect(judge(weightsFor('rising'), 5, goal('rising')).solved).toBe(true);
    expect(judge(weightsFor('plus'), 9, goal('plus')).solved).toBe(true);
    expect(judge(weightsFor('all'), 1, goal('light')).solved).toBe(true);
  });

  it('without inhibition an upright-bar cell also likes a plus and light everywhere', () => {
    const w = weightsFor('upright-plain');
    const loud = PATTERNS.filter((p) => fires(w, 5, p.light)).map((p) => p.id);
    expect(loud).toEqual(['upright', 'plus', 'full']);
  });

  it('a threshold that is too high silences the cell, one that is too low makes it careless', () => {
    const w = weightsFor('upright');
    const count = (t: number) => PATTERNS.filter((p) => fires(w, t, p.light)).length;
    expect(count(6)).toBe(0);
    expect(count(1)).toBeGreaterThan(count(5));
  });

  it('weights survive a round trip through a link', () => {
    const w = weightsFor('plus');
    expect(decode(encode(w))).toEqual(w);
    expect(decode('nonsense')).toBeNull();
  });
});
