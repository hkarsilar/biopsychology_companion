import { describe, expect, it } from 'vitest';
import { curve, dice, LEVELS, left, LONG, make, PROBES, pse, read, REPEATS, SHORT, type Answer } from './model';

const run = (f: (ms: number, level: 'dim' | 'bright') => boolean): Answer[] =>
  LEVELS.flatMap((level) => PROBES.flatMap((ms) => Array.from({ length: REPEATS }, () => ({ ms, level, long: f(ms, level) }))));

describe('the run', () => {
  it('shows every duration at both brightnesses, the same number of times', () => {
    const trials = make(7);
    expect(trials).toHaveLength(PROBES.length * LEVELS.length * REPEATS);
    for (const level of LEVELS) for (const ms of PROBES) expect(trials.filter((t) => t.level === level && t.ms === ms), `${level} ${ms}`).toHaveLength(REPEATS);
  });

  it('starts and ends at the two references, spaced on a log scale', () => {
    expect(PROBES[0]).toBe(SHORT);
    expect(PROBES.at(-1)).toBe(LONG);
    const steps = PROBES.slice(1).map((ms, i) => ms / PROBES[i]!);
    for (const s of steps) expect(s).toBeCloseTo(steps[0]!, 1);
  });

  it('never shows four of one brightness in a row, and waits a different time each trial', () => {
    for (const seed of [1, 2, 3, 99, 12345]) {
      const trials = make(seed);
      for (let i = 3; i < trials.length; i++) {
        const four = trials.slice(i - 3, i + 1).map((t) => t.level);
        expect(new Set(four).size, `seed ${seed} at ${i}`).toBeGreaterThan(1);
      }
      for (const t of trials) expect(t.wait).toBeGreaterThanOrEqual(700);
      expect(new Set(trials.map((t) => t.wait)).size).toBeGreaterThan(5);
    }
  });

  it('gives the same run for the same seed, and a different one for another', () => {
    expect(make(42)).toEqual(make(42));
    expect(make(42)).not.toEqual(make(43));
    const d = dice(5);
    expect([d(), d(), d()].every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it('counts what is left to do', () => {
    const trials = make(3);
    expect(left(trials, [])).toBe(trials.length);
    expect(left(trials, [{ ms: 200, level: 'dim', long: false }])).toBe(trials.length - 1);
  });
});

describe('reading the answers', () => {
  it('counts how often each duration was called long', () => {
    const points = curve(run((ms) => ms >= 400), 'dim');
    expect(points.map((p) => p.said)).toEqual([0, 0, 0, REPEATS, REPEATS, REPEATS, REPEATS]);
    expect(points.every((p) => p.of === REPEATS)).toBe(true);
  });

  it('puts the point of equality between the last short and the first long answer', () => {
    const point = pse(curve(run((ms) => ms >= 400), 'dim'));
    expect(point).toBeGreaterThan(317);
    expect(point).toBeLessThan(400);
  });

  it('says nothing when the answers never cross the halfway line', () => {
    expect(pse(curve(run(() => true), 'dim'))).toBe(null);
    expect(read(run(() => false)).text).toContain('never cross');
  });

  it('reads a shift towards the published finding when bright needs less time', () => {
    const v = read(run((ms, level) => (level === 'bright' ? ms >= 317 : ms >= 504)));
    expect(v.bright!).toBeLessThan(v.dim!);
    expect(v.shift!).toBeGreaterThan(0);
    expect(v.text).toContain('the direction the published study found');
  });

  it('says plainly when one person came out the other way round', () => {
    const v = read(run((ms, level) => (level === 'bright' ? ms >= 504 : ms >= 317)));
    expect(v.shift!).toBeLessThan(0);
    expect(v.text).toContain('opposite');
  });

  it('calls a difference of a few milliseconds no difference', () => {
    const same = read(run((ms) => ms >= 400));
    expect(same.shift).toBe(0);
    expect(same.text).toContain('as good as the same');
  });
});
