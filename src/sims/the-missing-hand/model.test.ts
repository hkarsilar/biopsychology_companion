import { describe, expect, it } from 'vitest';
import { felt, fingerAt, moved, Phantom, PLACES, STRIP } from './model';

describe('the missing hand', () => {
  it('right after the loss, every touch is felt where it is', () => {
    for (const p of PLACES) expect(felt(p, 0)).toBe(null);
  });
  it('later, face and arm reach the fingers next to them', () => {
    const at = (id: string, w: number) => felt(PLACES.find((p) => p.id === id)!, w);
    expect(at('lip', 2)).toBe(0);
    expect(at('stump', 2)).toBe(4);
    expect(at('cheek', 2)).toBe(null);
    expect(at('cheek', 12)).toBe(2);
    expect(at('forehead', 50)).toBe(null);
    expect(at('other', 50)).toBe(null);
  });
  it('the neighbours never take more than the hand had', () => {
    const m = moved(100);
    expect(m.face + m.arm).toBeCloseTo(0.36, 5);
    for (const p of PLACES)
      for (const w of [1, 2, 3, 6, 8, 20]) {
        const f = felt(p, w);
        if (f === null) continue;
        const d = moved(w);
        expect(f <= 2 ? fingerAt(f) < 0.32 + d.face : fingerAt(f) > 0.68 - d.arm).toBe(true);
      }
    expect(STRIP[STRIP.length - 1].to).toBe(1);
  });
  it('the mirror opens the fist, and it closes again without it', () => {
    const p = new Phantom();
    const before = p.pain;
    for (let i = 0; i < 40; i++) p.step(0.1, 1);
    expect(p.open).toBeGreaterThan(0.95);
    expect(p.pain).toBeLessThan(before - 4);
    for (let i = 0; i < 200; i++) p.step(0.1, null);
    expect(p.pain).toBeCloseTo(before, 1);
  });
});
