import { describe, expect, it } from 'vitest';
import { nextRow } from '../cellular-automaton/model';
import { above, answer, CARDS, make, mistakes, next, picture, reason, RULES, sum, used, where, WIDTH } from './model';

const single = Array.from({ length: WIDTH }, (_, i) => (i === 6 ? 1 : 0));

describe('row by row', () => {
  it('has no rule that draws the triangle of triangles', () => {
    // One black cell, 7 rows: rule 90 and its relatives leave exactly these numbers of black cells
    const wide = Array.from({ length: 41 }, (_, i) => (i === 20 ? 1 : 0));
    for (const rule of RULES) {
      const counts = picture(wide, rule, 7).map((r) => r.reduce((a, b) => a + b, 0));
      expect(counts.join(), `rule ${rule}`).not.toBe('1,2,2,4,2,4,4,8');
      expect(counts.join(), `rule ${rule}`).not.toBe('1,3,3,9,3,9,9,27');
    }
    for (const no of [18, 22, 26, 60, 82, 90, 102, 126, 129, 146, 150, 153, 154, 161, 165, 167, 181, 182, 195, 210, 218]) expect(RULES).not.toContain(no);
  });
  it('gives the same rows as the lab, away from the edge', () => {
    const wide = Array.from({ length: 41 }, (_, i) => (i === 20 ? 1 : 0));
    for (const rule of RULES.filter((r) => r % 2 === 0)) expect(next(wide, rule)).toEqual([...nextRow(Uint8Array.from(wide), rule)]);
  });
  it('knows rule 30', () => {
    expect(picture(single, 30, 2)[2].join('')).toBe('0000110010000');
    expect(sum(30)).toBe('16 + 8 + 4 + 2 = 30');
    expect(CARDS.map((c) => answer(30, c)).join('')).toBe('00011110');
  });
  it('makes pictures that are worth drawing', () => {
    for (const rule of RULES) {
      const { rows } = make('rows', 1, rule);
      expect(new Set(rows.map((r) => r.join(''))).size, `rule ${rule}`).toBeGreaterThan(3);
    }
  });
  it('shows every card in the picture from which the rule must be found', () => {
    for (let seed = 1; seed < 80; seed++) {
      const e = make('back', seed);
      expect(used(e.rows).size).toBe(8);
      for (const c of CARDS) {
        const w = where(e.rows, c)!;
        expect(e.rows[w.row][w.cell]).toBe(answer(e.rule, c));
      }
    }
  });
  it('is the same exercise for the same number', () => {
    expect(make('back', 77)).toEqual(make('back', 77));
    expect(new Set(Array.from({ length: 40 }, (_, s) => make('rows', s + 1).rule)).size).toBeGreaterThan(12);
  });
  it('finds mistakes and explains them', () => {
    const right = next(single, 30);
    const mine = [...right];
    mine[5] = 0;
    expect(mistakes(mine, right)).toEqual([5]);
    expect(reason(single, 5, 30)).toBe('Above it stand white, white, black. The card for this says black.');
    expect(above([1, 0, 0], 0)).toBe(2);
    expect(reason([1, 0, 0], 0, 30)).toContain('beside the paper');
  });
});
