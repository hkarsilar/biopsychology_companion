import { describe, expect, it } from 'vitest';
import { bodyLevel, breathing, injure, levelName, levelOf, LEVELS, lossOf, lostAt, TRACTS } from './model';

const at = (injury: string, level: string) => {
  const l = lossOf(injure(injury));
  return (place: string, side: 'left' | 'right') => {
    const r = lostAt(levelOf(place), side, levelOf(level), l);
    return Object.entries(r).filter(([, v]) => v > 0.6).map(([k]) => k).join();
  };
};
describe('cut the cord', () => {
  it('names the levels', () => {
    expect([1, 8, 9, 20, 21, 25, 26, 30].map(levelName)).toEqual(['C1', 'C8', 'T1', 'T12', 'L1', 'L5', 'S1', 'S5']);
    for (let n = 1; n <= LEVELS; n++) expect(levelOf(levelName(n))).toBe(n);
  });
  it('a healthy cord loses nothing, and a full cut everything below', () => {
    expect(at('none', 'T10')('L4', 'left')).toBe('');
    const f = at('all', 'T10');
    expect(f('L4', 'left')).toBe('move,touch,pain');
    expect(f('T8', 'left')).toBe('');
    expect(f('C6', 'right')).toBe('');
  });
  it('half a cut splits the senses between the two sides (Brown-Séquard)', () => {
    const f = at('half', 'T8');
    expect(f('L4', 'left')).toBe('move,touch');
    expect(f('L4', 'right')).toBe('pain');
    expect(f('C7', 'left')).toBe('');
  });
  it('a hole in the centre takes pain on both sides, only at its own level', () => {
    const f = at('centre', 'C6');
    expect(f('C6', 'left')).toBe('pain');
    expect(f('C6', 'right')).toBe('pain');
    expect(f('L4', 'left')).toBe('');
  });
  it('back and front', () => {
    expect(at('back', 'T4')('L4', 'left')).toBe('touch');
    expect(at('front', 'T4')('L4', 'left')).toContain('pain');
    expect(at('front', 'T4')('L4', 'left')).not.toContain('touch');
  });
  it('needs C3 to C5 to breathe', () => {
    const all = lossOf(injure('all'));
    expect([2, 4, 8].map((l) => breathing(l, all))).toEqual(['gone', 'weak', 'fine']);
  });
  it('every tract has cells on both sides, and the body has the right levels in the right places', () => {
    const all = lossOf(injure('all'));
    for (const t of TRACTS) expect([all[t.id].left, all[t.id].right]).toEqual([1, 1]);
    expect(bodyLevel(0, 0.06)).toBe(0);
    expect(levelName(bodyLevel(0.02, 0.27)!)).toBe('T4');
    expect(levelName(bodyLevel(0.01, 0.42)!)).toBe('T10');
    expect(bodyLevel(0.06, 0.6)).toBeGreaterThan(20);
    expect(bodyLevel(0.4, 0.1)).toBeNull();
  });
});
