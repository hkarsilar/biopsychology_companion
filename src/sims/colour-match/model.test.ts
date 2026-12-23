import { describe, expect, it } from 'vitest';
import { catches, cones, fromLinear, fromOklab, NM, oklab, seenBy, toLinear, type Eyes, type V3 } from '../shared/colour';
import { answer, MATCH, off, say, TARGETS, type Target } from './model';

const near = (a: number[], b: number[], d = 3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], d));
describe('colour', () => {
  it('cones peak in the right order', () => {
    const peak = (k: 0 | 1 | 2) => NM[catches(k).indexOf(1)];
    expect(peak(2)).toBeLessThan(460);
    expect(peak(1)).toBeGreaterThan(525);
    expect(peak(1)).toBeLessThan(555);
    expect(peak(0)).toBeGreaterThan(peak(1) + 15);
  });
  it('goes there and back', () => {
    const c: V3 = [0.4, 0.2, 0.7];
    near(toLinear(fromLinear(c)), c);
    near(fromOklab(oklab(c)), c);
    near(cones(NM.map(() => 1)), [1, 1, 1]);
  });
  it('white stays white without a cone, red and green come together', () => {
    for (const e of ['noL', 'noM', 'noS'] as Eyes[]) near(seenBy([1, 1, 1], e), [1, 1, 1]);
    const far = (a: V3, b: V3) => Math.hypot(...oklab(a).slice(1).map((v, i) => v - oklab(b).slice(1)[i]));
    const r: V3 = [0.5, 0.1, 0.05];
    const g: V3 = [0.12, 0.26, 0.05];
    expect(far(seenBy(r, 'noM').map((v) => Math.max(0, v)) as V3, seenBy(g, 'noM').map((v) => Math.max(0, v)) as V3)).toBeLessThan(far(r, g) * 0.4);
  });
  it('three lamps match four lights, but not the pure blue-green', () => {
    for (const t of Object.keys(TARGETS) as Target[]) {
      const a = answer(t);
      if (t === 'sea') {
        expect(a[0]).toBeLessThan(-5);
        continue;
      }
      a.forEach((v) => {
        expect(v, t).toBeGreaterThan(-3);
        expect(v, t).toBeLessThan(97);
      });
      const set = a.map((v) => Math.round(Math.max(0, v))) as V3;
      expect(off(say(set), cones(TARGETS[t].light), 'all'), t).toBeLessThan(MATCH);
    }
  });
  it('with two kinds of cones, two lamps are enough', () => {
    for (const e of ['noL', 'noM', 'noS'] as Eyes[])
      for (const t of ['street', 'lemon', 'sun', 'plum'] as Target[]) {
        const a = answer(t, e).map((v) => Math.max(0, v)) as V3;
        expect(a.filter((v) => v > 0.5).length).toBeLessThanOrEqual(2);
        expect(off(say(a), cones(TARGETS[t].light), e), `${t} ${e}`).toBeLessThan(0.08);
      }
  });
});
