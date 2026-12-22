import { describe, expect, it } from 'vitest';
import { board, busy, greys, H, mean, Rebuild, send, side, smooth, toLight, W } from './model';

const eye = { inhibition: true, size: 2 };
const rebuilt = (l: Float32Array) => {
  const r = new Rebuild(send(l, eye), eye.size);
  r.run(900);
  return toLight(r.x);
};

describe('what the eye sends', () => {
  it('smoothing keeps the mean', () => {
    const x = new Float32Array(W * H).map((_, i) => (i % 7 === 0 ? 1 : 0));
    const s = smooth(x, 3);
    const m = (q: Float32Array) => q.reduce((a, b) => a + b, 0) / q.length;
    expect(m(s)).toBeCloseTo(m(x), 3);
  });
  it('an even wall sends nothing, in any light', () => {
    expect(busy(send(new Float32Array(W * H).fill(0.5), eye))).toBe(0);
    expect(busy(send(side(new Float32Array(W * H).fill(0.5)), eye))).toBeLessThan(0.02);
  });
  it('a hundred times more light changes hardly anything', () => {
    const { light } = board();
    const a = send(light, eye);
    const b = send(light.map((v) => v * 100), eye);
    let d = 0;
    for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i]));
    expect(d).toBeLessThan(0.08);
    expect(busy(a)).toBeLessThan(0.6);
  });
  it('the same light on the board, but a different square', () => {
    const p = board();
    expect(mean(p.light, p.a) / mean(p.light, p.b)).toBeCloseTo(1, 1);
    const r = rebuilt(p.light);
    expect(mean(r, p.b) / mean(r, p.a)).toBeGreaterThan(1.35);
  });
  it('two equal greys become unequal', () => {
    const p = greys();
    expect(mean(p.light, p.a) / mean(p.light, p.b)).toBeCloseTo(1, 1);
    const r = rebuilt(p.light);
    expect(mean(r, p.a) / mean(r, p.b)).toBeGreaterThan(1.18);
  });
});
