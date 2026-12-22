import { describe, expect, it } from 'vitest';
import { pattern, scores, type Setup } from './model';

const steps = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
describe('two patients', () => {
  it('never gives a double dissociation with one system', () => {
    let single = 0;
    for (const a of steps)
      for (const b of steps)
        for (let gap = -1; gap <= 1; gap += 0.1) {
          const p = pattern({ mind: 'one', damage: [[a, a], [b, b]], gap });
          expect(p).not.toBe('double');
          if (p === 'single') single++;
        }
    expect(single).toBeGreaterThan(20);
  });
  it('gives one with two systems, even when the tests are equally hard', () => {
    const s: Setup = { mind: 'two', damage: [[0.8, 0], [0, 0.8]], gap: 0 };
    expect(pattern(s)).toBe('double');
    expect(scores(s, 0)[0]).toBeLessThan(10);
    expect(scores(s, 0)[1]).toBeGreaterThan(95);
  });
  it('gives a single one with one system when one test is harder', () => {
    expect(pattern({ mind: 'one', damage: [[0.5, 0.5], [0, 0]], gap: 0.8 })).toBe('single');
    expect(pattern({ mind: 'one', damage: [[0.5, 0.5], [0, 0]], gap: 0 })).not.toBe('single');
  });
});
