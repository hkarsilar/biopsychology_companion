import { describe, expect, it } from 'vitest';
import { adjust, defocus, FAR, FRIEND, meeting, needed, NORMAL, REST, sharp, spot, VISITORS, type Eye } from './model';

const eye = (o: Partial<Eye> = {}): Eye => ({ length: NORMAL, age: 21, pupil: 4, glasses: 0, ...o });
const ok = (e: Eye, d: number) => sharp(e, adjust(e, d), d);

describe('focus the eye', () => {
  it('has about 60 dioptres and is sharp from far to near when young', () => {
    expect(REST).toBeCloseTo(59.9, 1);
    expect(meeting(eye(), 0, FAR)).toBeCloseTo(NORMAL, 3);
    for (const d of [FAR, FRIEND, 0.33, 0.1]) expect(ok(eye(), d)).toBe(true);
    expect(adjust(eye(), 0.33)).toBeCloseTo(3.03, 1);
  });
  it('one millimetre too long is about three dioptres', () => {
    expect(needed(24, FAR) - needed(25, FAR)).toBeGreaterThan(2.3);
    expect(needed(24, FAR) - needed(25, FAR)).toBeLessThan(3);
  });
  it('long eyes see near and need minus glasses for far', () => {
    const e = eye({ length: VISITORS.long.length });
    expect(ok(e, FAR)).toBe(false);
    expect(defocus(e, 0, FAR)).toBeGreaterThan(2);
    expect(ok(e, 0.33)).toBe(true);
    for (const d of [FAR, FRIEND, 0.33]) expect(ok({ ...e, glasses: -3.25 }, d)).toBe(true);
  });
  it('short young eyes work all day, and plus glasses give them a rest', () => {
    const e = eye({ length: VISITORS.short.length });
    expect(ok(e, FAR)).toBe(true);
    expect(adjust(e, FAR)).toBeGreaterThan(2);
    expect(adjust({ ...e, glasses: 3 }, FAR)).toBeLessThan(0.5);
  });
  it('no single pair of glasses is enough at 62, unless the pupil is tiny', () => {
    const e = eye({ age: 62 });
    for (let g = -3; g <= 4; g += 0.25) expect(ok({ ...e, glasses: g }, FAR) && ok({ ...e, glasses: g }, 0.33)).toBe(false);
    expect(ok({ ...e, glasses: 2.5 }, 0.33)).toBe(true);
    expect(spot({ ...e, pupil: 1 }, 2.4)).toBeLessThan(0.15);
  });
});
