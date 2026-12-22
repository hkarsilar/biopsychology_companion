import { describe, expect, it } from 'vitest';
import { feels, LONG, rate, RECEPTORS, script, step, still, threshold, type Kind, type Move } from './model';

/** Expected number of spikes of each fibre between two moments */
function run(m: Move, a = 0, b = LONG[m], hz = 250, um = 5): Record<Kind, number> {
  let s = still();
  const n = { meissner: 0, merkel: 0, ruffini: 0, pacini: 0 };
  while (s.t < b) {
    s = step(s, script(m, s.t, hz, um), 0.002);
    if (s.t >= a) for (const r of RECEPTORS) n[r.id] += rate(r, s) * 0.002;
  }
  return n;
}

describe('four receptors in the skin', () => {
  it('press and hold: two speak only at the beginning and the end', () => {
    const middle = run('hold', 1, 2.8);
    expect(middle.meissner).toBeLessThan(0.5);
    expect(middle.pacini).toBeLessThan(0.5);
    expect(middle.merkel).toBeGreaterThan(25);
    const start = run('hold', 0.3, 0.6);
    expect(start.meissner).toBeGreaterThan(3);
    expect(start.pacini).toBeGreaterThan(1);
    const end = run('hold', 2.95, 3.3);
    expect(end.meissner).toBeGreaterThan(3);
    expect(end.pacini).toBeGreaterThan(1);
  });
  it('stroke: Meissner is the loudest', () => {
    const n = run('stroke', 1, 2.9);
    expect(n.meissner).toBeGreaterThan(n.merkel);
    expect(n.meissner).toBeGreaterThan(n.ruffini);
    expect(n.meissner).toBeGreaterThan(20);
  });
  it('stretch: Ruffini goes on as long as the skin is pulled', () => {
    const n = run('stretch', 1.8, 3.2);
    expect(n.ruffini).toBeGreaterThan(25);
    expect(n.meissner).toBeLessThan(1);
    expect(run('hold', 1.8, 2.9).ruffini).toBeLessThan(12);
  });
  it('a fine, fast vibration belongs to the Pacinian corpuscle alone', () => {
    const n = run('buzz', 1, 2.7, 250, 2);
    expect(n.pacini).toBeGreaterThan(200);
    expect(n.meissner).toBeLessThan(3);
    expect(feels(250, 2)).toEqual(['pacini']);
    expect(feels(30, 9)).toEqual(['meissner']);
  });
  it('each fibre has its favourite frequency', () => {
    const best = (k: Kind) => [2, 5, 10, 30, 60, 120, 250, 500].sort((a, b) => threshold(k, a) - threshold(k, b))[0];
    expect(best('pacini')).toBe(250);
    expect(best('meissner')).toBe(30);
    expect(best('merkel')).toBeLessThanOrEqual(10);
  });
  it('small fields near the surface, large ones in the depth', () => {
    const at = (x: number) => ({ ...still(), x, d: 0.5, v: 5 });
    const [me, , ru, pa] = RECEPTORS;
    expect(rate(me, at(3.5))).toBeLessThan(0.1 * rate(me, at(-0.5)));
    expect(rate(pa, at(-3.5))).toBeGreaterThan(0.5 * rate(pa, at(1.9)));
    expect(ru.reach).toBeGreaterThan(3 * me.reach);
  });
});
