import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { rng } from '../shared/canvas';
import { balance, crowd, Dealer, DECKS, HEALTHY, PATIENT, type Deck } from './model';

describe('four decks', () => {
  it('has two decks that win and two that lose', () => {
    expect(([0, 1, 2, 3] as Deck[]).map(balance)).toEqual([-25, -25, 25, 25]);
    const d = new Dealer(rng(2));
    for (const k of [0, 1, 2, 3] as Deck[]) {
      const cards = Array.from({ length: 10 }, () => d.take(k));
      expect(cards.reduce((a, c) => a + c.win - c.loss, 0)).toBe(balance(k));
    }
    expect(DECKS.filter((q) => q.good)).toHaveLength(2);
  });
  it('separates players who feel a loss from players who do not', () => {
    const h = crowd(HEALTHY, rng(5));
    const p = crowd(PATIENT, rng(5));
    if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({ h, p, one: crowd({ hurt: 1, memory: 4 }, rng(5)), two: crowd({ hurt: 1, memory: 15 }, rng(5)), three: crowd({ hurt: 0, memory: 60 }, rng(5)) }, null, 0));
    expect(h.good[0]).toBeGreaterThan(0.4);
    expect(h.good[0]).toBeLessThan(0.62);
    expect(h.good.at(-1)!).toBeGreaterThan(0.68);
    expect(p.good.at(-1)!).toBeLessThan(0.42);
    expect(h.money).toBeGreaterThan(50);
    expect(p.money).toBeLessThan(-20);
    // Somebody who feels the loss and forgets it at once does not learn either
    expect(crowd({ hurt: 1, memory: 3 }, rng(5)).good.at(-1)!).toBeLessThan(0.65);
    expect(h.warning[3]).toBeGreaterThan(3 * p.warning[3]);
  });
});
