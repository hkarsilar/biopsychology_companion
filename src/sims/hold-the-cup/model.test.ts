import { describe, expect, it } from 'vitest';
import { DAMP, DRY, fresh, HEAVY, least, LIGHT, margin, POUR, rates, step, WET, type Cup, type Fingers, type Hand } from './model';

function run(hand: Hand, fingers: Fingers, want: (c: Cup) => number, seconds = 20): Cup[] {
  const all = [fresh()];
  for (let i = 0; i < seconds / 0.01; i++) all.push(step(all[all.length - 1], 0.01, hand, fingers, want(all[all.length - 1])));
  return all;
}
const end = (a: Cup[]) => a[a.length - 1];

describe('holding a cup', () => {
  it('heavier or slippery cups need more', () => {
    expect(least(HEAVY, DRY)).toBeGreaterThan(least(LIGHT, DRY) * 2);
    expect(least(HEAVY, DAMP)).toBeGreaterThan(least(HEAVY, DRY) * 1.7);
  });
  it('the hand with feeling puts the cup down, with a small margin', () => {
    const c = end(run('auto', 'normal', () => 0));
    expect(c.phase).toBe('down');
    expect(c.slip).toBeLessThan(6);
    expect(margin(c)).toBeGreaterThan(0.12);
    expect(margin(c)).toBeLessThan(0.6);
  });
  it('the numb hand holds two or three times too firmly and still gets into trouble', () => {
    const a = run('auto', 'numb', () => 0);
    const early = a.find((c) => c.phase === 'air' && c.t > 1)!;
    expect(early.grip / least(early.load, DRY)).toBeGreaterThan(3);
    expect(end(a).slip).toBeGreaterThan(8);
  });
  it('you can crush it, and you can drop it', () => {
    expect(end(run('mine', 'normal', () => 12)).phase).toBe('crushed');
    expect(end(run('mine', 'normal', (c) => (c.phase === 'air' ? 1 : 3))).phase).toBe('dropped');
  });
  it('the skin tells about a slip before the cup really slides', () => {
    const a = run('mine', 'normal', () => 2.2);
    const first = a.find((c) => c.phase === 'air' && c.t > POUR[0] && c.tremble > 0.4)!;
    expect(first.sliding).toBe(0);
    expect(rates(first, 'normal').touch).toBeGreaterThan(20);
    expect(rates(first, 'numb').touch).toBe(0);
    expect(rates(first, 'numb').muscle).toBeGreaterThan(5);
    expect(WET).toBeGreaterThan(POUR[1]);
  });
});
