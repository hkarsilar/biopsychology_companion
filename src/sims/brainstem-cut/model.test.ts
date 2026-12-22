import { describe, expect, it } from 'vitest';
import { breath, eeg, HEIGHT, sleeping, stateOf, ZONES, zoneAt } from './model';

const range = (f: (t: number) => number) => {
  const v = Array.from({ length: 2400 }, (_, i) => f(i / 100));
  return [Math.min(...v), Math.max(...v)];
};
describe('cuts through the brainstem', () => {
  it('a cut above the wake-up cells puts the cortex to sleep, one below does not', () => {
    expect(ZONES.map((z) => stateOf(z, false).mind)).toEqual(['normal', 'asleep', 'awake', 'normal', 'normal']);
    expect(sleeping('asleep', 3)).toBe(true);
    expect(sleeping('normal', 3)).toBe(false);
    expect(sleeping('normal', 14)).toBe(true);
  });
  it('breathing needs the medulla and its way down', () => {
    expect(ZONES.map((z) => stateOf(z, false).air)).toEqual(['normal', 'normal', 'slow', 'gasps', 'none']);
    expect(range((t) => breath(t, 'none'))[1]).toBeLessThan(0.1);
    for (const a of ['normal', 'slow', 'gasps'] as const) {
      const [lo, hi] = range((t) => breath(t, a));
      expect(lo).toBeGreaterThanOrEqual(0);
      expect(hi).toBeGreaterThan(0.6);
      expect(hi).toBeLessThanOrEqual(1);
    }
  });
  it('locked in: awake, breathing, and only the eyes are left', () => {
    const s = stateOf('pons', true);
    expect([s.mind, s.air, s.eyes, s.face, s.limbs]).toEqual(['normal', 'normal', 'part', 'no', 'no']);
  });
  it('sleep waves are larger than waking waves', () => {
    const size = (asleep: boolean) => range((t) => eeg(t, asleep)).map(Math.abs).reduce((a, b) => a + b);
    expect(size(true)).toBeGreaterThan(size(false) * 2.5);
  });
  it('the heights lie in their zones', () => {
    for (const [z, s] of Object.entries(HEIGHT)) expect(zoneAt(s)).toBe(z);
  });
});
