import { describe, expect, it } from 'vitest';
import { batch, count, dice, hist, LATENCY, remember, say, START, stats, TARGETS, trial, waitFor, type Dials } from './model';

const d = (p: Partial<Dials> = {}): Dials => ({ ...START, ...p });

describe('the accumulator', () => {
  it('counts about as many pulses as the pacemaker sent, minus the ones lost while the gate opened', () => {
    const random = dice(11);
    const got = Array.from({ length: 40 }, () => count(2000, d({ rate: 10 }), random));
    const mean = got.reduce((a, b) => a + b, 0) / got.length;
    // 2000 ms, 10 per second, and the first 120 ms are gone: about 18 pulses
    expect(mean).toBeGreaterThan(16);
    expect(mean).toBeLessThan(20);
  });

  it('counts more pulses when the pacemaker runs faster', () => {
    const slow = stats(Array.from({ length: 30 }, () => count(2000, d({ rate: 6 }), dice(3))));
    const fast = stats(Array.from({ length: 30 }, () => count(2000, d({ rate: 24 }), dice(3))));
    expect(fast.mean).toBeGreaterThan(slow.mean * 3);
  });

  it('loses pulses when the gate is half shut', () => {
    const open = stats(Array.from({ length: 40 }, () => count(2000, d({ gate: 1 }), dice(5))));
    const half = stats(Array.from({ length: 40 }, () => count(2000, d({ gate: 0.5 }), dice(5))));
    expect(half.mean).toBeLessThan(open.mean * 0.65);
    expect(half.mean).toBeGreaterThan(open.mean * 0.35);
  });

  it('needs at least as long as the gate takes to open', () => {
    expect(waitFor(1, d(), dice(7))).toBeGreaterThan(LATENCY);
    expect(waitFor(0, d(), dice(7))).toBe(LATENCY);
  });
});

describe('the memory of the count', () => {
  it('gives back the count itself when it is noiseless', () => {
    expect(remember(18, d({ memory: 0 }), dice(2))).toBe(18);
  });

  it('spreads around the count in proportion to it', () => {
    const random = dice(4);
    const small = stats(Array.from({ length: 300 }, () => remember(20, d({ memory: 0.2 }), random)));
    const large = stats(Array.from({ length: 300 }, () => remember(80, d({ memory: 0.2 }), random)));
    expect(large.sd).toBeGreaterThan(small.sd * 2.5);
    expect(large.cv).toBeCloseTo(small.cv, 1);
  });

  it('never asks for fewer than one pulse', () => {
    const random = dice(8);
    for (let i = 0; i < 200; i++) expect(remember(2, d({ memory: 0.25 }), random)).toBeGreaterThanOrEqual(1);
  });
});

describe('making the interval again', () => {
  it('lands near the target when nothing about the clock has changed', () => {
    const made = stats(batch(2000, 60, d({ memory: 0.08 }), dice(21)));
    expect(made.mean).toBeGreaterThan(1800);
    expect(made.mean).toBeLessThan(2200);
  });

  it('comes out short when the clock runs fast, and long when it runs slow', () => {
    const fast = stats(batch(2000, 60, d({ speed: 1.4 }), dice(31)));
    const normal = stats(batch(2000, 60, d({ speed: 1 }), dice(31)));
    const slow = stats(batch(2000, 60, d({ speed: 0.7 }), dice(31)));
    expect(fast.mean).toBeLessThan(normal.mean * 0.85);
    expect(slow.mean).toBeGreaterThan(normal.mean * 1.2);
  });

  it('comes out long when the gate is half shut, because fewer pulses get through', () => {
    const open = stats(batch(2000, 60, d({ gate: 1 }), dice(41)));
    const half = stats(batch(2000, 60, d({ gate: 0.6 }), dice(41)));
    expect(half.mean).toBeGreaterThan(open.mean * 1.3);
  });

  it('spreads in proportion to the interval: the scalar property', () => {
    const cvs = TARGETS.map((t) => stats(batch(t, 120, d({ memory: 0.12 }), dice(51))).cv);
    for (const cv of cvs) expect(cv).toBeGreaterThan(0.08);
    expect(Math.max(...cvs) - Math.min(...cvs)).toBeLessThan(0.05);
  });

  it('spreads less and less, as a share, when only the counting is noisy', () => {
    const cvs = TARGETS.map((t) => stats(batch(t, 150, d({ memory: 0 }), dice(61))).cv);
    expect(cvs[0]!).toBeGreaterThan(cvs[2]! * 1.4);
  });
});

describe('the histogram and the sentence', () => {
  it('puts every trial in exactly one box', () => {
    const list = batch(2000, 40, d(), dice(71));
    const boxes = hist(list, 0, 6000, 30);
    expect(boxes.reduce((a, b) => a + b, 0)).toBe(list.length);
    expect(hist(list, 0, 0, 10).every((n) => n === 0)).toBe(true);
  });

  it('names the direction and the reason', () => {
    const fast = say(2000, stats(batch(2000, 40, d({ speed: 1.4 }), dice(81))), d({ speed: 1.4 }));
    expect(fast).toContain('shorter than');
    expect(fast).toContain('faster clock');
    const shut = say(2000, stats(batch(2000, 40, d({ gate: 0.6 }), dice(81))), d({ gate: 0.6 }));
    expect(shut).toContain('longer than');
    expect(shut).toContain('half shut');
  });

  it('reports one trial with all three of its numbers', () => {
    const t = trial(2000, d(), dice(91));
    expect(t.learned).toBeGreaterThan(10);
    expect(t.wanted).toBeGreaterThan(0);
    expect(t.made).toBeGreaterThan(500);
  });
});
