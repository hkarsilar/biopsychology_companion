import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { deal, Game, HOLD, playThrough, RULES, RUN, TRIALS, usedRule } from './model';

describe('the rule has changed', () => {
  it('deals cups that belong to three different trays', () => {
    const r = rng(4);
    for (let i = 0; i < 200; i++) {
      const c = deal(r);
      expect(new Set(RULES.map((q) => c[q])).size).toBe(3);
      for (const q of RULES) expect(usedRule(c, c[q])).toBe(q);
    }
  });
  it('changes the rule after a run of right answers, and calls old-rule answers stuck', () => {
    const g = new Game(rng(1));
    for (let i = 0; i < RUN; i++) expect(g.put(g.cup.colour).right).toBe(true);
    expect(g.changes).toBe(1);
    const t = g.put(g.cup.colour);
    // Nobody can know it the first time
    expect([t.right, t.stuck]).toEqual([false, false]);
    expect(g.put(g.cup.colour).stuck).toBe(true);
    expect(g.put(g.cup.number).right).toBe(true);
  });
  it('separates a healthy player from one who cannot let go', () => {
    const mean = (hold: number, f: (g: Game) => number) => {
      let s = 0;
      for (let i = 0; i < 60; i++) s += f(playThrough(rng(100 + i), hold));
      return s / 60;
    };
    expect(mean(HOLD.healthy, (g) => g.changes)).toBeGreaterThan(4);
    expect(mean(HOLD.frontal, (g) => g.changes)).toBeLessThan(4);
    expect(mean(HOLD.frontal, (g) => g.stuck)).toBeGreaterThan(3 * mean(HOLD.healthy, (g) => g.stuck));
    expect(playThrough(rng(1), 0).turns.length).toBe(TRIALS);
  });
});
