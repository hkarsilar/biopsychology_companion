import { describe, expect, it } from 'vitest';
import { activity, dip, found, PLACES, says2, sigma } from './model';

describe('two-point touch', () => {
  it('the answer changes from one to two near the published threshold, everywhere', () => {
    for (const p of PLACES) {
      expect(says2(p, p.mm * 0.7), p.name).toBeLessThan(0.15);
      expect(says2(p, p.mm * 1.35), p.name).toBeGreaterThan(0.9);
    }
  });
  it('one needle is nearly never felt as two', () => {
    expect(says2(PLACES[0], 5, 1)).toBeLessThan(0.1);
  });
  it('two humps need a distance of about two fields', () => {
    const p = PLACES.find((q) => q.id === 'back' || q.id === 'forearm')!;
    expect(dip(p, 1.8 * sigma(p))).toBe(0);
    expect(dip(p, 3 * sigma(p))).toBeGreaterThan(0.2);
  });
  it('inhibition between neighbours makes the dip deeper', () => {
    const p = PLACES[0];
    expect(dip(p, p.mm, 1)).toBeGreaterThan(2 * dip(p, p.mm, 0));
    expect(activity(p, 0, [0], 1)).toBeGreaterThan(0);
  });
  it('the fingertip is more than ten times finer than the leg', () => {
    const mm = (id: string) => PLACES.find((p) => p.id === id)!.mm;
    expect(mm('calf') / mm('finger')).toBeGreaterThan(10);
  });
  it('finds a threshold only when it is bracketed closely', () => {
    expect(found([{ d: 5, two: false }])).toBeNull();
    expect(found([{ d: 5, two: false }, { d: 20, two: true }])).toBeNull();
    expect(found([{ d: 10, two: false }, { d: 12, two: true }])).toBeCloseTo(10.95, 1);
  });
});
