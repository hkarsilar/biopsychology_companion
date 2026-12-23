import { describe, expect, it } from 'vitest';
import { film, FOUND, TESTS, THEORIES, WIRES } from './model';

describe('three theories', () => {
  it('put body and feeling in different orders', () => {
    const [j, c, s] = THEORIES.map(([t]) => film(t, 'snake').start);
    expect(j.feeling!).toBeGreaterThan(j.body!);
    expect(c.feeling!).toBeLessThan(c.body!);
    expect(s.feeling!).toBeGreaterThan(s.body!);
    expect(s.feeling!).toBeGreaterThan(s.thought!);
  });
  it('agree about the snake, and disagree in every test', () => {
    expect(THEORIES.map(([t]) => film(t, 'snake').word)).toEqual(['fear', 'fear', 'fear']);
    expect(film('james', 'cut').strength).toBe(0);
    expect(film('cannon', 'cut').strength).toBe(1);
    expect(film('schachter', 'cut').strength).toBeLessThan(0.3);
    expect(film('james', 'needle').strength).toBe(1);
    expect(film('cannon', 'needle').strength).toBe(0);
    expect(film('schachter', 'bridge').word).toContain('love');
    for (const [t] of TESTS) if (t !== 'snake') expect(new Set(Object.values(FOUND[t].marks)).size).toBeGreaterThan(1);
  });
  it('send messages only along their own wires, one after the other', () => {
    for (const [t] of THEORIES)
      for (const [q] of TESTS)
        for (const p of film(t, q).pulses) {
          expect(p.t1).toBeGreaterThan(p.t0);
          if (p.from !== 'event') expect(WIRES[t].some(([a, b]) => a === p.from && b === p.to)).toBe(true);
        }
  });
});
