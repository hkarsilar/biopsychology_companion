import { describe, expect, it } from 'vitest';
import { fire } from '../shared/unit';
import { CELLS, MARK, N, SHAPES, Training, bar, exam, makePictures } from './model';

function train(t: Training, max = 100) {
  for (let i = 0; i < max && !t.done; i++) t.round();
  return t;
}

describe('teach a detector', () => {
  it('has shapes of the right size, with an empty corner for the mark', () => {
    for (const s of Object.values(SHAPES)) {
      expect(s).toHaveLength(CELLS);
      for (const i of MARK) expect(s[i]).toBe(0);
    }
  });
  it('learns T and L, and recognises new ones', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const t = train(new Training(makePictures('letters', 30, seed)));
      expect(t.done).toBe(true);
      expect(exam(t.unit, 'letters', 'none')).toBeGreaterThan(0.95);
    }
  });
  it('learns the mark instead of the capybara', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const t = train(new Training(makePictures('photos', 30, seed, 'yes')));
      expect(t.done).toBe(true);
      expect(exam(t.unit, 'photos', 'yes')).toBeGreaterThan(0.9);
      expect(exam(t.unit, 'photos', 'none')).toBeLessThan(0.75);
      expect(exam(t.unit, 'photos', 'swap')).toBeLessThan(0.4);
    }
  });
  it('learns the capybara once the mark is gone', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const t = train(new Training(makePictures('photos', 30, seed, 'none')));
      expect(t.done).toBe(true);
      expect(exam(t.unit, 'photos', 'none')).toBeGreaterThan(0.74);
    }
  });
  it('cannot learn standing against lying bars', () => {
    const t = train(new Training(makePictures('anywhere', 14, 1)));
    expect(t.done).toBe(false);
    // Why: all standing bars together light every point once, and so do all lying bars.
    const all = (standing: boolean) => Array.from({ length: N }, (_, k) => bar(standing, k)).reduce((a, b) => a.map((x, i) => x + b[i]));
    expect(all(true)).toEqual(all(false));
    expect(fire(t.unit, bar(true, 0))).toBeTypeOf('number');
  });
});
