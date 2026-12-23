import { describe, expect, it } from 'vitest';
import { answers, BAG, field, THINGS, TIPS, under } from './model';

const [C, R] = [200, 132];
describe('things in a bag', () => {
  it('every thing fits into the bag at any angle', () => {
    for (const t of THINGS)
      for (const a of [0, 0.25, -0.25]) {
        const f = field(t, a, C, R);
        let rim = 0;
        for (let i = 0; i < C; i++) rim += f[i] + f[(R - 1) * C + i];
        for (let j = 0; j < R; j++) rim += f[j * C] + f[j * C + C - 1];
        expect(rim, t.name).toBe(0);
        expect(f.reduce((s, v) => s + v, 0)).toBeGreaterThan(150);
      }
  });
  it('the fingers find the coin in the middle and nothing in the corner', () => {
    const f = field(THINGS.find((t) => t.id === 'coin')!, 0, C, R);
    expect(under(f, C, R, TIPS.one, 0, 0)).toEqual({ share: 1, edge: false });
    expect(under(f, C, R, TIPS.one, 12, 0).edge).toBe(true);
    expect(under(f, C, R, TIPS.one, -BAG.w / 2 + 8, -20).share).toBe(0);
  });
  it('each damage takes something else', () => {
    const key = THINGS[0];
    expect(answers(key, 'rub', 'a1')).toContain('cannot say');
    expect(answers(key, 'rub', 'a2')).toBe(key.feels.rub);
    expect(answers(key, 'squeeze', 'a3b')).toContain('Nothing');
    expect(answers(key, 'hold', 'a3b')).toBe(key.feels.hold);
    expect(answers(key, 'rub', 's2')).toBe(key.feels.rub);
  });
});
