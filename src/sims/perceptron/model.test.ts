import { describe, expect, it } from 'vitest';
import { learn } from '../shared/learn';
import { School, makeSet, newborn, separable, type SetId } from './model';

describe('perceptron rule', () => {
  const u = { weights: [0.4, -0.1], threshold: 0.2 };
  it('changes nothing after a right answer', () => {
    const l = learn(u, [1, 0.5], 1, 0.2);
    expect(l.fired).toBe(1);
    expect(l.after).toBe(u);
  });
  it('lowers the weights and raises the threshold after a false alarm', () => {
    const l = learn(u, [1, 0.5], 0, 0.2);
    expect(l.error).toBe(-1);
    expect(l.after).toEqual({ weights: [0.2, -0.2], threshold: 0.4 });
  });
  it('raises the weights and lowers the threshold after a miss', () => {
    const l = learn(u, [0.1, 1], 1, 0.2);
    expect(l.error).toBe(1);
    expect(l.after).toEqual({ weights: [0.42, 0.1], threshold: 0 });
  });
});

describe('berry school', () => {
  it('learns the separable sets without a mistake, from any start', () => {
    for (const id of ['easy', 'close'] as SetId[])
      for (let seed = 1; seed <= 12; seed++) {
        const s = new School(makeSet(id, seed), newborn(seed), 0.2);
        expect(separable(s.berries)).toBe(true);
        for (let i = 0; i < 200 && s.rounds.at(-1) !== 0; i++) s.round();
        expect(s.rounds.at(-1)).toBe(0);
        expect(s.wrong).toBe(0);
      }
  });
  it('never settles on the odd berry or the crossed set', () => {
    for (const id of ['misfit', 'crossed'] as SetId[])
      for (let seed = 1; seed <= 6; seed++) {
        const s = new School(makeSet(id, seed), newborn(seed), 0.2);
        expect(separable(s.berries)).toBe(false);
        for (let i = 0; i < 100; i++) s.round();
        expect(Math.min(...s.rounds)).toBeGreaterThan(0);
      }
  });
  it('keeps berries on the grid and apart from each other', () => {
    for (const id of ['easy', 'close', 'misfit', 'crossed'] as SetId[]) {
      const b = makeSet(id, 1);
      expect(new Set(b.map((x) => x.inputs.join())).size).toBe(b.length);
      for (const x of b) for (const v of x.inputs) expect(Math.abs(v * 20 - Math.round(v * 20))).toBeLessThan(1e-9);
    }
  });
});
