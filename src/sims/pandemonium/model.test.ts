import { describe, expect, it } from 'vitest';
import { LETTER_SHAPES, NAMES, count, loudest, planOf, shouts, twin } from './model';

describe('pandemonium', () => {
  it('counts features', () => {
    expect(count(LETTER_SHAPES.O)).toEqual({ upright: 2, lying: 2, sloping: 0, ends: 0, corners: 4, junctions: 0, holes: 1 });
    expect(count(LETTER_SHAPES.T)).toEqual({ upright: 1, lying: 1, sloping: 0, ends: 3, corners: 0, junctions: 1, holes: 0 });
    expect(count('')).toEqual({ upright: 0, lying: 0, sloping: 0, ends: 0, corners: 0, junctions: 0, holes: 0 });
  });
  it('gives every letter its own list of features', () => {
    expect(new Set(NAMES.map((l) => JSON.stringify(planOf(l)))).size).toBe(NAMES.length);
    for (const l of NAMES) expect(loudest(shouts(planOf(l)))).toEqual([l]);
  });
  it('cannot tell a T from a T that stands on its head', () => {
    expect(count('efij')).toEqual(planOf('T'));
  });
  it('lets the word decide between E and F', () => {
    const between = count('abcegh');
    const alone = shouts(between);
    expect(loudest(alone).sort()).toEqual(['E', 'F']);
    expect(loudest(shouts(between, '-gg'))).toEqual(['E']);
    expect(loudest(shouts(between, '-ox'))).toEqual(['F']);
    // A clear letter is not overruled by the word
    expect(loudest(shouts(planOf('F'), '-gg'))).toEqual(['F']);
  });
  it('finds a different drawing with the same features', () => {
    for (const l of ['T', 'V', 'K']) {
      const t = twin(new Set(LETTER_SHAPES[l]), 3)!;
      expect(t.join('')).not.toBe(LETTER_SHAPES[l]);
      expect(count(t)).toEqual(planOf(l));
    }
    expect(twin(new Set(LETTER_SHAPES.H), 1)).toBeNull();
    expect(twin(new Set(), 1)).toBeNull();
  });
});
