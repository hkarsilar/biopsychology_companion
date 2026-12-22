import { describe, expect, it } from 'vitest';
import { CASES, KINDS, look, WEEKS } from './model';

const of = (k: string) => CASES.find((c) => c.kind === k)!;
const all = (k: string) => look(of(k).mood, 0, WEEKS);
const near = (k: string, half: number) => look(of(k).mood, of(k).visit - half, of(k).visit + half);

describe('how long do you look', () => {
  it('has one person for every kind', () => {
    expect(new Set(CASES.map((c) => c.kind)).size).toBe(KINDS.length);
    for (const c of CASES) expect(c.mood).toHaveLength(WEEKS);
  });
  it('gives each kind its own line', () => {
    expect(all('ordinary').run).toBeLessThanOrEqual(1);
    expect(all('grief').run).toBeLessThanOrEqual(3);
    expect(all('one').run).toBeGreaterThan(20);
    expect(all('many').low).toBeGreaterThan(70);
    expect(all('persistent').mean).toBeLessThan(-0.9);
    expect(all('persistent').run).toBeLessThan(12);
    expect(all('bipolar1').high).toBeGreaterThanOrEqual(6);
    expect(all('bipolar2').high).toBeGreaterThanOrEqual(2);
    for (const k of ['ordinary', 'grief', 'one', 'many', 'persistent']) expect(all(k).high).toBe(0);
  });
  it('looks the same at the visit for one episode, several, and both kinds of bipolar disorder', () => {
    for (const k of ['one', 'many', 'bipolar1', 'bipolar2']) {
      const s = near(k, 8);
      expect(s.high).toBe(0);
      expect(s.low / s.weeks).toBeGreaterThan(0.8);
    }
  });
});
