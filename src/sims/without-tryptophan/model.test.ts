import { describe, expect, it } from 'vitest';
import { blood, counted, GROUPS, mood, people } from './model';

describe('a day without tryptophan', () => {
  it('empties the blood within hours and lets it fill again', () => {
    expect(blood(0, true)).toBeGreaterThan(98);
    expect(blood(6, true)).toBeLessThan(30);
    expect(blood(24, true)).toBeGreaterThan(98);
    expect(blood(6, false)).toBeGreaterThan(98);
  });
  it('gives each group its number, and none after the control drink', () => {
    GROUPS.forEach((g, i) => {
      for (const s of [1, 2, 3]) {
        expect(counted(people(g.id, true, 100 * i + s))).toBe(g.worse);
        expect(counted(people(g.id, false, 100 * i + s))).toBe(0);
      }
    });
  });
  it('is over on the next morning', () => {
    for (const p of people('ssri', true, 5)) {
      expect(Math.abs(mood(p, 24) - p.start)).toBeLessThan(3);
      expect(mood(p, 8)).toBeGreaterThan(10);
    }
  });
});
