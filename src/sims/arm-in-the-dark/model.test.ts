import { describe, expect, it } from 'vitest';
import { arm, elbow, FORE, gap, known, lights, move, perfectOrders, TARGETS, UPPER, wait } from './model';

const mean = (feel: boolean, light: boolean) => {
  let [s, n] = [0, 0];
  for (let seed = 1; seed < 30; seed++) for (const e of perfectOrders(seed, { feel, light })) ((s += e), n++);
  return s / n;
};
describe('an arm in the dark', () => {
  it('the bones keep their length', () => {
    for (const h of [{ x: 6, y: 26 }, { x: -25, y: 50 }, { x: 30, y: 20 }]) {
      const e = elbow(h);
      expect(Math.hypot(e.x, e.y)).toBeCloseTo(UPPER);
      expect(gap(e, h)).toBeCloseTo(FORE);
    }
  });
  it('with feeling, darkness hardly matters', () => {
    expect(mean(true, true)).toBeLessThan(0.5);
    expect(mean(true, false)).toBeLessThan(3);
  });
  it('without feeling, light is enough, and darkness is a disaster', () => {
    expect(mean(false, true)).toBeLessThan(1.5);
    expect(mean(false, false)).toBeGreaterThan(8);
  });
  it('an arm without feeling wanders although nobody moves it', () => {
    let [a, b] = [arm(3), arm(3)];
    for (let i = 0; i < 100; i++) {
      a = wait(a, 0.05, { feel: false, light: false });
      b = wait(b, 0.05, { feel: true, light: false });
    }
    expect(gap(a.hand, arm(3).hand)).toBeGreaterThan(4);
    expect(gap(b.hand, arm(3).hand)).toBe(0);
    expect(known(a, { feel: false, light: false })).toBeNull();
  });
  it('orders are remembered, not results', () => {
    const a = move(arm(3), 10, 0, { feel: false, light: false });
    expect(a.order.x).toBeCloseTo(16);
    expect(gap(a.hand, a.order)).toBeGreaterThan(1);
    expect(lights(5)).toHaveLength(TARGETS);
  });
});
