import { describe, expect, it } from 'vitest';
import { match, RIDDLES, scalpOf, tuned, type Source } from './model';

/** Search the head for the best single source */
function best(goal: number[]): { q: Source; fit: number } {
  let out = { q: { x: 0, y: 0, a: 0, s: 1 }, fit: 0 };
  for (let x = -0.8; x <= 0.8; x += 0.08)
    for (let y = -0.8; y <= 0.8; y += 0.08) {
      if (Math.hypot(x, y) > 0.8) continue;
      for (let a = 0; a < 6.28; a += 0.13) {
        const q = tuned(goal, { x, y, a, s: 1 });
        const fit = match(goal, scalpOf([q]));
        if (fit > out.fit) out = { q, fit };
      }
    }
  return out;
}
describe('inverse problem', () => {
  it('has one source that can be found', () => {
    const { q, fit } = best(scalpOf(RIDDLES[0].sources));
    expect(fit).toBeGreaterThan(0.97);
    expect(Math.hypot(q.x - RIDDLES[0].sources[0].x, q.y - RIDDLES[0].sources[0].y)).toBeLessThan(0.1);
  });
  it('explains a strip and a pair with one source in a wrong place', () => {
    for (const r of RIDDLES.slice(1)) {
      const { q, fit } = best(scalpOf(r.sources));
      expect(fit).toBeGreaterThan(0.9);
      for (const s of r.sources) expect(Math.hypot(q.x - s.x, q.y - s.y)).toBeGreaterThan(0.12);
    }
  });
  it('is silent on the scalp when two sources point against each other', () => {
    const v = scalpOf([{ x: 0.4, y: 0.3, a: 1, s: 1 }, { x: 0.4, y: 0.3, a: 1 + Math.PI, s: 1 }]);
    expect(Math.max(...v.map(Math.abs))).toBeLessThan(1e-9);
  });
});
