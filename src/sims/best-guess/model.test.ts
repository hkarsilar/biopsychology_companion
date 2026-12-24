import { describe, expect, it } from 'vitest';
import { bell, curves, guess, matchSpeed, noise, race, say, SPEED } from './model';

describe('how noisy the measurement is', () => {
  it('grows as the contrast falls', () => {
    expect(noise(100)).toBeLessThan(noise(50));
    expect(noise(50)).toBeLessThan(noise(10));
  });

  it('roughly doubles when the contrast is halved', () => {
    expect(noise(25) / noise(50)).toBeCloseTo(2, 6);
  });
});

describe('the guess', () => {
  it('sits between standing still and what was measured', () => {
    const g = guess(6, 40, 3);
    expect(g.seen).toBeGreaterThan(0);
    expect(g.seen).toBeLessThan(6);
  });

  it('is pulled further towards stillness as the contrast falls', () => {
    const bright = guess(6, 100, 3);
    const dim = guess(6, 10, 3);
    expect(dim.seen).toBeLessThan(bright.seen);
    expect(dim.pull).toBeGreaterThan(bright.pull);
  });

  it('follows the measurement when the expectation is wide', () => {
    expect(guess(6, 100, 100).seen).toBeCloseTo(6, 1);
  });

  it('ignores the measurement when the expectation is very narrow', () => {
    expect(guess(6, 20, 0.2).seen).toBeLessThan(0.5);
  });

  it('leaves something standing still exactly where it is', () => {
    expect(guess(0, 20, 3).seen).toBeCloseTo(0, 6);
    expect(guess(0, 20, 3).pull).toBe(0);
  });

  it('pulls every speed by the same share, so the whole scale shrinks', () => {
    const a = guess(2, 30, 3);
    const b = guess(8, 30, 3);
    expect(a.pull).toBeCloseTo(b.pull, 6);
  });
});

describe('the three curves', () => {
  it('peaks where each one should', () => {
    const c = curves(6, 30, 3);
    const peak = (ys: number[]) => c.xs[ys.indexOf(Math.max(...ys))]!;
    expect(peak(c.prior)).toBeCloseTo(0, 1);
    expect(peak(c.likelihood)).toBeCloseTo(6, 0);
    const seen = guess(6, 30, 3).seen;
    expect(peak(c.posterior)).toBeCloseTo(seen, 0);
    expect(peak(c.posterior)).toBeLessThan(peak(c.likelihood));
  });

  it('gives a posterior narrower than either of the two it came from', () => {
    const c = curves(6, 30, 3);
    const width = (ys: number[]) => ys.filter((y) => y > 0.606).length;
    expect(width(c.posterior)).toBeLessThanOrEqual(width(c.likelihood));
    expect(width(c.posterior)).toBeLessThanOrEqual(width(c.prior));
  });

  it('covers the whole range of speeds the lab offers', () => {
    const c = curves(6, 30, 3);
    expect(Math.min(...c.xs)).toBeLessThan(0);
    expect(Math.max(...c.xs)).toBeGreaterThan(SPEED.hi);
  });

  it('is one at its own mean', () => {
    expect(bell(3, 3, 2)).toBe(1);
  });
});

describe('two patches at the same speed', () => {
  it('makes the dim one look slower', () => {
    const r = race(6, 10, 3);
    expect(r.dim).toBeLessThan(r.bright);
    expect(r.ratio).toBeGreaterThan(1);
  });

  it('says how fast the dim one would have to go to match', () => {
    const m = matchSpeed(6, 10, 3);
    expect(m).toBeGreaterThan(6);
    expect(guess(m, 10, 3).seen).toBeCloseTo(guess(6, 100, 3).seen, 6);
  });
});

describe('the sentence', () => {
  it('gives the measurement, the pull and what the expectation is like', () => {
    const text = say(6, 10, 3);
    expect(text).toContain('per cent of the way towards standing still');
    expect(text).toContain('degrees a second');
    expect(say(6, 100, 12)).toContain('barely pulls');
    expect(say(6, 100, 1)).toContain('leans on it heavily');
  });
});
