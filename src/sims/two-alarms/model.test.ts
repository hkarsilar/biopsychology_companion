import { describe, expect, it } from 'vitest';
import { LANES, level, LOG_MAX, PEAK, say, seconds, verdict } from './model';

describe('two alarms', () => {
  it('puts the five peaks in the order of real bodies', () => {
    expect(PEAK.heart).toBeGreaterThan(2);
    expect(PEAK.heart).toBeLessThan(10);
    expect(PEAK.adrenaline).toBeGreaterThan(20);
    expect(PEAK.adrenaline).toBeLessThan(90);
    expect(PEAK.acth / 60).toBeGreaterThan(5);
    expect(PEAK.acth / 60).toBeLessThan(16);
    expect(PEAK.cortisol / 60).toBeGreaterThan(18);
    expect(PEAK.cortisol / 60).toBeLessThan(40);
    expect(PEAK.genes / 3600).toBeGreaterThan(1.8);
    expect(PEAK.genes / 3600).toBeLessThan(5);
  });
  it('keeps every lane between 0 and 1', () => {
    for (const [l] of LANES) for (let q = 0; q <= LOG_MAX; q += 0.05) {
      const v = level(l, seconds(q));
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1.001);
    }
  });
  it('separates the two routes', () => {
    expect(level('adrenaline', 30, 'nerve')).toBe(0);
    expect(level('cortisol', 1500, 'nerve')).toBeGreaterThan(0.9);
    expect(level('heart', 5, 'pituitary')).toBeGreaterThan(0.9);
    expect(level('cortisol', 1500, 'pituitary')).toBe(0);
    expect(level('heart', 5, 'blocker')).toBeLessThan(0.2);
    expect(level('adrenaline', 30, 'blocker')).toBeGreaterThan(0.9);
  });
  it('talks like a person', () => {
    expect(say(4)).toBe('4 seconds');
    expect(say(1500)).toBe('25 minutes');
    expect(say(10800)).toBe('3 hours');
    expect(verdict(30, 32).good).toBe(true);
    expect(verdict(30, 1800).text).toBe('60 times too early');
  });
});
