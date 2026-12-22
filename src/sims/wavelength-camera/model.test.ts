import { describe, expect, it } from 'vitest';
import { glow, grey, look, QUESTS, reaches, sun, throughWater } from './model';

describe('wavelength camera', () => {
  it('has a window for eyes: only here is there both sunlight and clear water', () => {
    const both = (nm: number) => sun(nm) * throughWater(nm);
    expect(both(500)).toBeGreaterThan(0.9);
    expect(both(280)).toBeLessThan(0.02);
    expect(both(1450)).toBeLessThan(0.001);
    expect(both(1000)).toBeLessThan(both(650) / 2);
  });
  it('shows the message, the landing marks and the mouse only where they should be', () => {
    const differ = (a: Parameters<typeof grey>[0], b: Parameters<typeof grey>[0], nm: number) => Math.abs(grey(a, nm) - grey(b, nm));
    expect(differ('sign', 'cream', 360)).toBeGreaterThan(0.6);
    expect(differ('sign', 'cream', 550)).toBeLessThan(0.02);
    expect(differ('petal', 'guide', 360)).toBeGreaterThan(0.4);
    expect(differ('petal', 'guide', 560)).toBeLessThan(0.02);
    expect(differ('mouse', 'straw', 560)).toBe(0);
    expect(differ('mouse', 'straw', 10000)).toBeGreaterThan(0.4);
    expect(grey('grass', 900)).toBeGreaterThan(0.7);
    expect(grey('grass', 660)).toBeLessThan(0.25);
  });
  it('gives every quest a wavelength at which light reaches the camera', () => {
    for (const q of QUESTS) expect([330, 360, 900, 10000].some((nm) => q.found(nm) && reaches(nm) > 0.5)).toBe(true);
    expect(glow(1000)).toBe(0);
    expect(glow(10000)).toBe(1);
  });
  it('makes red poppies and green grass alike for a dog', () => {
    const [p, g] = [look('poppy', 'human'), look('grass', 'human')];
    expect(p[0]).toBeGreaterThan(p[1] * 1.5);
    expect(g[1]).toBeGreaterThan(g[0]);
    const [dp, dg] = [look('poppy', 'dog'), look('grass', 'dog')];
    expect(Math.abs(dp[0] - dg[0])).toBeLessThan(45);
  });
});
