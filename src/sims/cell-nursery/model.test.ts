import { describe, expect, it } from 'vitest';
import { average, CALM, cells, clear, test as trial, young } from './model';

const T = { ...CALM, tablets: true };
const X = { ...CALM, xray: true };
const TX = { ...T, xray: true };
describe('the nursery', () => {
  it('is in balance when nothing is done', () => {
    for (const d of [0, 14, 28, 56]) expect(young(CALM, d)).toBeCloseTo(1, 1);
  });
  it('needs weeks until more births become more connected neurons', () => {
    expect(young(T, 5)).toBeLessThan(1.1);
    expect(young(T, 28)).toBeGreaterThan(1.25);
    expect(young(T, 49)).toBeGreaterThan(1.5);
    expect(young({ ...CALM, stress: true }, 42)).toBeLessThan(0.6);
    expect(young(X, 42)).toBeLessThan(0.25);
  });
  it('draws the same share as it counts', () => {
    const share = (b: typeof CALM, d: number) => cells(b, d).filter((c) => c.gone < 0 && c.age >= 14 && c.age < 42).length;
    expect(share(T, 49) / share(CALM, 49)).toBeGreaterThan(1.35);
    expect(share(CALM, 0)).toBeGreaterThan(30);
  });
  it('repeats the famous experiment', () => {
    const go = (b: typeof CALM, d: number, s: number) => trial(b, d, s);
    for (const s of [3, 11, 27]) {
      expect(clear(go(CALM, 5, s), go(T, 5, s + 1))).toBe(false);
      expect(clear(go(CALM, 28, s), go(T, 28, s + 1))).toBe(true);
      expect(clear(go(CALM, 28, s), go(X, 28, s + 1))).toBe(false);
      expect(clear(go(X, 28, s), go(TX, 28, s + 1))).toBe(false);
      expect(clear(go(T, 28, s), go(TX, 28, s + 1))).toBe(true);
    }
    expect(average(go(CALM, 28, 5))).toBeGreaterThan(200);
  });
});
