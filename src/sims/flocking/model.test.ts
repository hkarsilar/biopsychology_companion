import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { Flock, defaultFlock, type FlockParams } from './model';

const fly = (p: Partial<FlockParams>, seconds = 25) => {
  const f = new Flock(160, 100, 60, { ...defaultFlock, ...p }, rng(4));
  for (let t = 0; t < seconds; t += 0.033) f.step(0.033);
  return f;
};

describe('flocking', () => {
  it('brings random birds into one direction when all habits are on', () => {
    expect(new Flock(160, 100, 60, defaultFlock, rng(4)).order()).toBeLessThan(0.25);
    expect(fly({}).order()).toBeGreaterThan(0.8);
  });

  it('stays disordered without the copying habit', () => {
    expect(fly({ align: 0 }).order()).toBeLessThan(0.6);
    expect(fly({ align: 0, separate: 0, cohere: 0 }).order()).toBeLessThan(0.35);
  });

  it('keeps birds apart when they avoid each other', () => {
    const closest = (f: Flock) => {
      let sum = 0;
      for (let i = 0; i < f.n; i++) {
        let best = Infinity;
        for (let j = 0; j < f.n; j++) if (i !== j) best = Math.min(best, Math.hypot(f.x[i] - f.x[j], f.y[i] - f.y[j]));
        sum += best;
      }
      return sum / f.n;
    };
    expect(closest(fly({ separate: 1.5 }))).toBeGreaterThan(1.5 * closest(fly({ separate: 0 })));
  });

  it('counts neighbours the same way as a direct search', () => {
    const f = fly({}, 3);
    f.step(1e-6);
    for (const i of [0, 50, 159]) expect(Math.abs(f.seen[i] - f.neighbours(i).length)).toBeLessThanOrEqual(1);
  });
});
