import { describe, expect, it } from 'vitest';
import { bits, code, count, EMPTY, meets, same, shared, SYMPTOMS, turn, WAYS } from './model';

describe('one diagnosis', () => {
  it('knows 227 ways to the same diagnosis', () => {
    expect(SYMPTOMS).toHaveLength(9);
    expect(WAYS).toHaveLength(227);
    expect(bits(WAYS[0])).toBe(5);
    expect(bits(WAYS[226])).toBe(9);
  });
  it('needs five symptoms, and one of the first two', () => {
    expect(meets([1, 1, 1, 1, 0, 0, 0, 0, 0])).toBe(false);
    expect(meets([1, 0, 1, 1, 1, 1, 0, 0, 0])).toBe(true);
    expect(meets([0, 0, 1, 1, 1, 1, 1, 1, 1])).toBe(false);
  });
  it('lets two people share one symptom, but never none', () => {
    let least = 9;
    for (const a of WAYS) for (const b of WAYS) least = Math.min(least, bits(a & b));
    expect(least).toBe(1);
    const a = [1, 0, 1, 1, 1, 1, 0, 0, 0];
    const b = [0, 1, 2, 0, 0, 0, 1, 1, 1];
    expect(meets(a) && meets(b)).toBe(true);
    expect(shared(a, b)).toBe(1);
    // The one that they share can even be the opposite
    expect(same(a, b)).toBe(0);
  });
  it('turns a symptom through its forms and back', () => {
    let p = turn(EMPTY, 3);
    expect(p[3]).toBe(1);
    p = turn(p, 3);
    expect(p[3]).toBe(2);
    expect(turn(p, 3)[3]).toBe(0);
    expect(turn(turn(EMPTY, 0), 0)).toEqual(EMPTY);
    expect(count(p)).toBe(1);
    expect(code(p)).toBe(8);
  });
});
