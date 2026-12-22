import { describe, expect, it } from 'vitest';
import { along, Attempt, corners, DAYS, learner, nearest, PER_DAY, track, wobble } from './model';

const t = track(corners());
const go = (a: Attempt, to: [number, number]) => a.move(to[0] - a.pen[0], to[1] - a.pen[1]);
describe('mirror drawing', () => {
  it('finds the way round the star', () => {
    expect(along(t, 0)[1]).toBeLessThan(0.15);
    for (const s of [0.1, 0.37, 0.8]) {
      const n = nearest(t, along(t, s));
      expect(n.d).toBeLessThan(1e-6);
      expect(n.s).toBeCloseTo(s, 5);
    }
  });
  it('a perfect hand makes no errors and finishes', () => {
    const a = new Attempt(t);
    for (let s = 0; s <= 1; s += 0.01) go(a, along(t, s));
    expect(a.errors).toBe(0);
    expect(a.finished).toBe(true);
  });
  it('counts one error each time the pen leaves the track', () => {
    const a = new Attempt(t);
    for (let s = 0; s <= 0.1; s += 0.01) go(a, along(t, s));
    const [x, y] = a.pen;
    a.move(0.15, -0.1);
    a.move(0.02, 0);
    expect(a.errors).toBe(1);
    go(a, [x, y]);
    a.move(0.15, -0.1);
    expect(a.errors).toBe(2);
  });
  it('does not accept a shortcut across the star', () => {
    const a = new Attempt(t);
    for (let s = 0; s <= 0.1; s += 0.01) go(a, along(t, s));
    go(a, along(t, 0.6));
    expect(a.done).toBeLessThan(0.3);
    expect(a.finished).toBe(false);
  });
  it('the learner gets better, also from day to day', () => {
    const e = Array.from({ length: DAYS * PER_DAY }, (_, n) => learner(n));
    expect(e[0]).toBeGreaterThan(20);
    expect(e.at(-1)).toBeLessThan(3);
    for (let d = 1; d < DAYS; d++) expect(e[d * PER_DAY]).toBeLessThan(e[(d - 1) * PER_DAY]);
  });
  it('the simulated pen makes about as many errors as it should', () => {
    for (const n of [0, 2, 5]) {
      const a = new Attempt(t);
      for (let s = 0; s <= 1.0001; s += 0.002) go(a, wobble(t, s, learner(n)));
      expect(a.finished).toBe(true);
      expect(Math.abs(a.errors - learner(n))).toBeLessThan(learner(n) * 0.5 + 2);
    }
  });
});
