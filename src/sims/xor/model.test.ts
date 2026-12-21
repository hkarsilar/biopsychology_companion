import { describe, expect, it } from 'vitest';
import { BLANK, RECIPES, XOR, hiddenVerdict, run, scoreNetwork } from './model';

describe('a network with a hidden layer', () => {
  it('every recipe solves XOR', () => {
    for (const r of Object.values(RECIPES)) {
      expect(scoreNetwork(r.network, XOR).solved).toBe(true);
      expect(hiddenVerdict(r.network, XOR)).toBe('separable');
    }
  });

  it('two identical hidden units are no better than one neuron', () => {
    expect(scoreNetwork(BLANK, XOR).right).toBe(3);
    expect(hiddenVerdict(BLANK, XOR)).toBe('mixed');
  });

  it('in the hidden layer, two different inputs can look the same', () => {
    const n = RECIPES.veto.network;
    expect(run(n, [0, 1]).hidden).toEqual(run(n, [1, 0]).hidden);
    expect(run(n, [1, 1]).hidden).toEqual([1, 1]);
  });

  it('hidden units that only copy the inputs leave the problem crossed', () => {
    const copy = { h1: { weights: [1, 0], threshold: 0.5 }, h2: { weights: [0, 1], threshold: 0.5 }, out: BLANK.out };
    expect(hiddenVerdict(copy, XOR)).toBe('crossed');
  });
});
