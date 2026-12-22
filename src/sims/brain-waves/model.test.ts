import { describe, expect, it } from 'vitest';
import { bandOf, cell, FULL, scalp, spectrum, STATES } from './model';

const size = (sync: number) => {
  let top = 0;
  for (let i = 0; i < 400; i++) top = Math.max(top, Math.abs(scalp(i * 0.31, sync, i * 0.02)));
  return top;
};
describe('brain waves', () => {
  it('needs cells that swing together', () => {
    expect(size(1)).toBeGreaterThan(FULL * 0.98);
    expect(size(0)).toBeLessThan(FULL * 0.2);
    expect(size(0.6)).toBeGreaterThan(size(0.3));
  });
  it('lets every cell swing fully, whatever the others do', () => {
    let top = 0;
    for (let i = 0; i < 100; i++) top = Math.max(top, Math.abs(cell(7, i * 0.1, 0, i * 0.02)));
    expect(top).toBeGreaterThan(0.98);
  });
  it('makes large slow waves in deep sleep and small fast ones when awake', () => {
    expect(size(STATES.deep.sync)).toBeGreaterThan(size(STATES.closed.sync));
    expect(size(STATES.closed.sync)).toBeGreaterThan(size(STATES.open.sync) * 1.5);
    expect(Object.values(STATES).map((s) => bandOf(s.hz))).toEqual(Object.values(STATES).map((s) => s.wave));
  });
  it('finds the frequency in the signal', () => {
    const x = Array.from({ length: 500 }, (_, i) => 40 * Math.sin((2 * Math.PI * 10 * i) / 250) + 5);
    const s = spectrum(x, 250);
    expect(s.indexOf(Math.max(...s)) + 1).toBe(10);
    expect(s[9]).toBeCloseTo(40, 0);
  });
});
