import { describe, expect, it } from 'vitest';
import { HIT, Hunger, LENSES, PASS, Population, STRIKE, activity, flyAt, outcome, stageAt, tongueAt, type World } from './model';

const world: World = { lens: null, calcium: true, moving: true, hungry: true, age: 20, tendency: 0.9 };

describe('the catch', () => {
  it('succeeds when nothing is changed, whatever lens is open', () => {
    for (const lens of [null, ...LENSES.map((l) => l.id)]) expect(outcome({ ...world, lens }).tongue).toBe(true);
  });

  it('can be broken in five different ways', () => {
    const broken: Partial<World>[] = [
      { lens: 'molecules', calcium: false },
      { lens: 'cells', moving: false },
      { lens: 'purpose', hungry: false },
      { lens: 'growth', age: 5 },
      { lens: 'evolution', tendency: 0.1 },
    ];
    for (const b of broken) expect(outcome({ ...world, ...b }).tongue).toBe(false);
  });

  it('breaks at a different place in each case', () => {
    const noCalcium = outcome({ ...world, lens: 'molecules', calcium: false });
    expect([noCalcium.eye, noCalcium.brain, noCalcium.motor]).toEqual([true, true, true]);
    const full = outcome({ ...world, lens: 'purpose', hungry: false });
    expect([full.eye, full.brain]).toEqual([true, false]);
    expect(outcome({ ...world, lens: 'cells', moving: false }).eye).toBe(false);
  });

  it('runs from eye to brain to motor neurons to muscle', () => {
    const o = outcome(world);
    const start = (k: 'eye' | 'brain' | 'motor' | 'muscle') => {
      for (let t = 0; t < PASS; t += 0.01) if (activity(t, o)[k] > 0) return t;
      return Infinity;
    };
    const order = [start('eye'), start('brain'), start('motor'), start('muscle')];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(order[3]).toBeLessThanOrEqual(STRIKE);
  });

  it('brings tongue and fly together at the same place', () => {
    const o = outcome(world);
    expect(tongueAt(HIT - 0.001, o)).toBeGreaterThan(0.99);
    const fly = flyAt(HIT - 0.001, true, true, [0, 0], [9, 3]);
    expect(Math.hypot(fly.x - 9, fly.y - 3)).toBeLessThan(0.1);
  });
});

describe('the longer stories', () => {
  it('development passes through its stages in order', () => {
    expect([0, 4, 9, 12, 20].map(stageAt)).toEqual(['egg', 'tadpole', 'hind-legs', 'froglet', 'frog']);
  });

  it('hunger comes back after a meal wears off', () => {
    const h = new Hunger();
    h.eat();
    h.eat();
    expect(h.hungry).toBe(false);
    for (let i = 0; i < 400; i++) h.live(0.1);
    expect(h.hungry).toBe(true);
  });

  it('selection makes snapping common where flies are food and rare where they sting', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const a = new Population(seed);
      const b = new Population(seed);
      for (let i = 0; i < 60; i++) {
        a.next('food');
        b.next('sting');
      }
      expect(a.mean).toBeGreaterThan(0.75);
      expect(b.mean).toBeLessThan(0.25);
    }
  });
});
