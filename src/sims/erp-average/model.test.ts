import { describe, expect, it } from 'vitest';
import { level, rest, Session, truth } from './model';

const run = (n: number, attend = true, seed = 3) => {
  const s = new Session(attend, seed);
  for (let i = 0; i < n; i++) s.trial();
  return s;
};
describe('averaging an ERP', () => {
  it('leaves less noise with more trials, by the square root', () => {
    const mean = (n: number) => [1, 2, 3, 4, 5, 6].reduce((s, seed) => s + rest(run(n, true, seed).mean('common')!, 'common', true), 0) / 6;
    const [a, b] = [mean(25), mean(400)];
    expect(a / b).toBeGreaterThan(2.7);
    expect(a / b).toBeLessThan(5.5);
  });
  it('shows a P3 for rare tones, but only when the person pays attention', () => {
    const p3 = (attend: boolean) => {
      const s = run(1500, attend);
      return level(s.mean('rare')!, 300, 420) - level(s.mean('common')!, 300, 420);
    };
    expect(p3(true)).toBeGreaterThan(4);
    expect(Math.abs(p3(false))).toBeLessThan(2);
  });
  it('plays one rare tone in five', () => {
    expect(run(100).trials).toEqual({ common: 80, rare: 20 });
    expect(truth(-50, 'rare', true)).toBe(0);
    expect(truth(105, 'common', true)).toBeLessThan(-3);
  });
});
