import { describe, expect, it } from 'vitest';
import { BITS, CRITTERS, inCortex } from './critters';
import { between, cortical, mirror, off, PARTS } from './model';

describe('homunculus', () => {
  it('skin and cortex both add up to 100%', () => {
    expect(PARTS.reduce((a, p) => a + p.skin, 0)).toBeCloseTo(100, 5);
    expect(PARTS.reduce((a, p) => a + p.cortex, 0)).toBeCloseTo(100, 5);
  });
  it('lips and hands grow, trunk and legs shrink', () => {
    const c = cortical();
    expect(c.lips).toBeGreaterThan(c.hand);
    expect(c.hand).toBeGreaterThan(2);
    expect(c.trunk).toBeLessThan(0.6);
    expect(c.leg).toBeLessThan(0.6);
  });
  it('the real answer is perfect, whatever its size', () => {
    expect(off(cortical()).mean).toBeCloseTo(1, 5);
    expect(off(between(mirror(), mirror(), 0)).mean).toBeGreaterThan(1.8);
    const twice = Object.fromEntries(Object.entries(cortical()).map(([k, v]) => [k, v * 2])) as ReturnType<typeof cortical>;
    expect(off(twice).mean).toBeCloseTo(1, 5);
  });
  it('names the worst part', () => {
    const g = cortical();
    g.trunk *= 4;
    expect(off(g)).toMatchObject({ worst: 'trunk', tooBig: true });
  });
  it('morphs smoothly', () => {
    expect(between(mirror(), cortical(), 0.5).hand).toBeCloseTo(Math.sqrt(cortical().hand), 5);
  });
  it('six animals, each with 100% of skin and cortex', () => {
    for (const k of CRITTERS) {
      expect(BITS.reduce((a, b) => a + k.share[b][0], 0), k.name).toBe(100);
      expect(BITS.reduce((a, b) => a + k.share[b][1], 0), k.name).toBe(100);
      expect(inCortex(k).body).toBeLessThan(0.5);
    }
  });
});
