import { describe, expect, it } from 'vitest';
import { crosses, left, nameOf, route, sees, SITES, stopped, toPupils, type Site } from './model';

const cut = (...s: Site[]) => new Set<Site>(s);

describe('the way from the eye to the cortex', () => {
  it('sends each half of the world to the other half of the brain, from both eyes', () => {
    for (const e of ['L', 'R'] as const) {
      expect(route(e, -20, 5).at(-1)).toBe('v1R');
      expect(route(e, 20, 5).at(-1)).toBe('v1L');
    }
    expect(crosses('L', -20)).toBe(true);
    expect(crosses('L', 20)).toBe(false);
  });
  it('gives the classic name to every single cut', () => {
    const words = Object.fromEntries(SITES.map((s) => [s.id, nameOf(cut(s.id)).word]));
    expect(words).toMatchObject({
      nerveL: 'monocular blindness',
      chiasm: 'bitemporal hemianopia',
      tractL: 'right homonymous hemianopia',
      tractR: 'left homonymous hemianopia',
      meyerL: 'upper right quadrantanopia',
      parietalR: 'lower left quadrantanopia',
      v1L: 'right homonymous hemianopia with macular sparing',
    });
    expect(nameOf(cut()).word).toBe('full visual fields');
    expect(nameOf(cut('meyerR', 'parietalR')).word).toBe(nameOf(cut('tractR')).word);
  });
  it('spares the centre only in the cortex', () => {
    expect(sees('L', 3, 1, cut('v1L'))).toBe(true);
    expect(sees('L', 3, 1, cut('tractL'))).toBe(false);
    expect(stopped('L', 20, 1, cut('v1L'))).toBe('v1L');
  });
  it('keeps the pupils alive behind the thalamus', () => {
    expect(toPupils('L', 20, 1, cut('v1L'))).toBe(true);
    expect(toPupils('L', 20, 1, cut('tractL'))).toBe(false);
    expect(toPupils('L', 20, 1, cut('nerveL'))).toBe(false);
  });
  it('hides much of a cut chiasm while both eyes are open', () => {
    // Only the far sides are lost, because the other eye sees across the nose
    expect(left(cut('chiasm'))).toBeGreaterThan(0.6);
    expect(left(cut('chiasm'), ['L'])).toBeLessThan(0.5);
    expect(left(cut('tractL'))).toBeLessThan(0.52);
    expect(left(cut())).toBeGreaterThan(0.99);
  });
});
