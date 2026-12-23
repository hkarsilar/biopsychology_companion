import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { order, report, SCENES, story, TYPICAL, VMPFC, yes, type Dilemma } from './model';

const all = (f: (d: Dilemma) => boolean) => report(order(rng(1)).map((d) => ({ d, yes: f(d) })));

describe('the lever and the push', () => {
  it('shows the pattern that people really show', () => {
    const [ls, hs, lm, hm] = SCENES.map((s) => yes({ ...s, saved: 5 }, TYPICAL));
    // Greene et al. 2009: about 0.8 to 0.9 for a side effect, 0.6 for a trapdoor, 0.3 for the push
    expect(ls).toBeGreaterThan(0.8);
    expect(hs).toBeGreaterThan(0.75);
    expect(lm).toBeCloseTo(0.62, 1);
    expect(hm).toBeCloseTo(0.31, 1);
  });
  it('changes most for the push when the alarm is quiet', () => {
    const gain = SCENES.map((s) => yes({ ...s, saved: 5 }, VMPFC) - yes({ ...s, saved: 5 }, TYPICAL));
    expect(gain[3]).toBeGreaterThan(0.2);
    expect(gain[0]).toBeLessThan(0.05);
    expect(gain[3]).toBe(Math.max(...gain));
  });
  it('deals twelve different dilemmas without the same scene twice in a row', () => {
    for (let s = 1; s < 60; s++) {
      const o = order(rng(s * 977));
      expect(new Set(o.map((d) => story(d))).size).toBe(12);
      o.forEach((d, i) => i && expect(d.how + d.role).not.toBe(o[i - 1].how + o[i - 1].role));
    }
  });
  it('finds out what moved the answers', () => {
    expect(all(() => true).kind).toBe('always');
    expect(all(() => false).kind).toBe('never');
    expect(all((d) => !(d.how === 'hands' && d.role === 'means')).kind).toBe('push');
    expect(all((d) => d.role === 'side').kind).toBe('means');
    expect(all((d) => d.how === 'lever').kind).toBe('hands');
    expect(all((d) => d.saved === 20).kind).toBe('number');
    expect(all((d) => d.saved >= 5).kind).toBe('number');
  });
});
