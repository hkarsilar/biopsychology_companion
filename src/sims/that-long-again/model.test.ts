import { describe, expect, it } from 'vitest';
import { byTarget, crossing, dice, fit, make, read, REPEATS, TARGETS, type Answer } from './model';

/** Answers from a person whose produced durations follow `f`, three times each. */
const run = (f: (ms: number, i: number) => number): Answer[] => TARGETS.flatMap((ms) => Array.from({ length: REPEATS }, (_, i) => ({ ms, made: f(ms, i) })));

describe('the running order', () => {
  it('shows every duration three times', () => {
    const trials = make(5);
    expect(trials).toHaveLength(TARGETS.length * REPEATS);
    for (const ms of TARGETS) expect(trials.filter((t) => t.ms === ms), `${ms} ms`).toHaveLength(REPEATS);
  });

  it('spaces the five durations evenly on a log scale', () => {
    const steps = TARGETS.slice(1).map((ms, i) => ms / TARGETS[i]!);
    for (const s of steps) expect(s).toBeCloseTo(steps[0]!, 1);
  });

  it('never shows the same duration three times in a row, and waits a different time before each flash', () => {
    for (const seed of [1, 2, 7, 42, 9999]) {
      const trials = make(seed);
      for (let i = 2; i < trials.length; i++) expect(new Set(trials.slice(i - 2, i + 1).map((t) => t.ms)).size, `seed ${seed} at ${i}`).toBeGreaterThan(1);
      for (const t of trials) expect(t.wait).toBeGreaterThanOrEqual(600);
      expect(new Set(trials.map((t) => t.wait)).size).toBeGreaterThan(4);
    }
  });

  it('gives the same order for the same seed, and different orders for different seeds', () => {
    expect(make(3).map((t) => t.ms)).toEqual(make(3).map((t) => t.ms));
    expect(make(3).map((t) => t.ms)).not.toEqual(make(4).map((t) => t.ms));
  });
});

describe('what the answers say', () => {
  it('gathers the three answers for each duration', () => {
    const per = byTarget(run((ms) => ms));
    expect(per).toHaveLength(TARGETS.length);
    expect(per[0]!.made).toHaveLength(REPEATS);
    expect(per[0]!.mean).toBeCloseTo(TARGETS[0], 5);
    expect(per[0]!.sd).toBeCloseTo(0, 5);
  });

  it('leaves out a duration nobody has reached yet', () => {
    expect(byTarget([{ ms: 800, made: 900 }])).toHaveLength(1);
  });

  it('finds the line through faithful answers', () => {
    const line = fit(run((ms) => ms))!;
    expect(line.slope).toBeCloseTo(1, 2);
    expect(line.intercept).toBeCloseTo(0, 2);
  });

  it('needs three answers before it draws a line', () => {
    expect(fit([{ ms: 500, made: 600 }])).toBeNull();
    expect(fit([{ ms: 500, made: 600 }, { ms: 500, made: 700 }, { ms: 500, made: 650 }])).toBeNull();
  });

  it('finds a flat line when short ones are stretched and long ones cut', () => {
    const line = fit(run((ms) => 900 + 0.5 * ms))!;
    expect(line.slope).toBeCloseTo(0.5, 2);
    expect(crossing(line)).toBeCloseTo(1800, 0);
  });

  it('reports no crossing when the line is as steep as the truth', () => {
    expect(crossing(fit(run((ms) => ms + 120)))).toBeNull();
    expect(crossing(null)).toBeNull();
  });

  it('reports no crossing when it falls outside the durations shown', () => {
    expect(crossing({ slope: 0.5, intercept: 60 })).toBeNull();
  });
});

describe('the verdict', () => {
  it('names Vierordt when the line is flat, and gives the crossing', () => {
    const v = read(run((ms) => 900 + 0.5 * ms));
    expect(v.text).toContain('Vierordt');
    expect(v.at).toBeCloseTo(1800, 0);
    expect(v.text).toContain('1.8 seconds');
  });

  it('will not name the crossing when it falls outside the durations shown', () => {
    // Flatter than the truth, but every duration from 500 ms up came back short
    const v = read(run((ms) => 200 + 0.5 * ms));
    expect(v.at).toBeNull();
    expect(v.text).toContain('do not cross');
    expect(v.text).toContain('too short');
    expect(v.text).not.toContain('reproduced faithfully');
  });

  it('says so when the durations came back as they were shown', () => {
    const v = read(run((ms, i) => ms + (i - 1) * 20));
    expect(v.text).toContain('almost along the truth');
    expect(v.at).toBeNull();
  });

  it('notices a steeper line', () => {
    expect(read(run((ms) => 1.3 * ms - 200)).text).toContain('steeper');
  });

  it('separates spread in milliseconds from spread as a share', () => {
    const random = dice(13);
    const scalar = read(run((ms) => ms * (1 + 0.12 * (random() - 0.5) * 2)));
    expect(scalar.spreadGrows).toBe(true);
    const flat = read(run((ms, i) => ms + (i - 1) * 100));
    expect(flat.spreadGrows).toBe(false);
    expect(flat.scalar).toBe(false);
  });

  it('says plainly when there is not enough to go on', () => {
    expect(read([{ ms: 500, made: 540 }]).text).toContain('not enough');
  });
});

describe('a run that went nowhere', () => {
  it('says so instead of calling it Vierordt', () => {
    const v = read(TARGETS.flatMap((ms) => [{ ms, made: 700 }, { ms, made: 740 }]));
    expect(v.text).toContain('nearly flat');
    expect(v.text).not.toContain('Vierordt');
  });

  it('writes a negative slope with a true minus sign', () => {
    const v = read(TARGETS.flatMap((ms) => [{ ms, made: 2000 - 0.3 * ms }]));
    expect(v.text).toContain('\u2212');
    expect(v.text).not.toMatch(/slope of -/);
  });
});
