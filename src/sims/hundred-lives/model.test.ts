import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { rng } from '../shared/canvas';
import { ASKS, share, town } from './model';

describe('a hundred lives', () => {
  const big = town(rng(5), 40000);
  it('gives the numbers that large surveys find', () => {
    const [today, year, sofar, whole] = ASKS.map((a) => share(big, a.id));
    if (process.env.OUT) writeFileSync(process.env.OUT, [today, year, sofar, whole].join(' ') + '\n' + Array.from({ length: 80 }, (_, s) => `${s + 1}: ${ASKS.map((a) => Math.round(share(town(rng((s + 1) * 7919)), a.id) * 100)).join(' ')}`).join('\n'));
    // Between 2 and 5 percent today, 5 to 7 percent in a year, 14 to 20 percent so far
    expect(today).toBeGreaterThan(0.02);
    expect(today).toBeLessThan(0.05);
    expect(year).toBeGreaterThan(0.045);
    expect(year).toBeLessThan(0.075);
    expect(sofar).toBeGreaterThan(0.14);
    expect(sofar).toBeLessThan(0.2);
    expect(whole).toBeGreaterThan(sofar + 0.03);
  });
  it('finds nearly twice as many women as men', () => {
    const f = share(big.filter((l) => l.woman), 'year') / share(big.filter((l) => !l.woman), 'year');
    expect(f).toBeGreaterThan(1.6);
    expect(f).toBeLessThan(2.1);
  });
  it('lasts about half a year in the middle, and often comes back', () => {
    const all = big.flatMap((l) => l.episodes.map(([a, b]) => b - a)).sort((a, b) => a - b);
    const middle = all[Math.floor(all.length / 2)] * 12;
    expect(middle).toBeGreaterThan(5);
    expect(middle).toBeLessThan(10);
    const ill = big.filter((l) => l.episodes.length);
    expect(ill.filter((l) => l.episodes.length > 1).length / ill.length).toBeGreaterThan(0.45);
  });
});
