import { describe, expect, it } from 'vitest';
import { angle, eye, track, turned, WIDE } from './model';

describe('columns in V1', () => {
  it('has the same favourite line all the way down', () => {
    for (const x of [0.4, 1.1, 2.3]) {
      const t = track(x, 0);
      expect(t.length).toBeGreaterThan(25);
      expect(turned(t)).toBeLessThan(10);
      expect(new Set(t.map((u) => u.eye)).size).toBe(1);
    }
  });
  it('turns the favourite line step by step along the surface', () => {
    const t = track(0.2, 70);
    expect(turned(t)).toBeGreaterThan(150);
    const steps = t.slice(1).map((u, i) => Math.abs(u.turned - t[i].turned));
    expect(steps.sort((a, b) => a - b)[Math.floor(steps.length / 2)]).toBeLessThan(25);
  });
  it('has all lines and both eyes in one or two millimetres', () => {
    const bins = new Set<number>();
    const eyes = new Set<string>();
    for (let x = 0; x < 1.2; x += 0.04) for (let y = 0; y < 1.2; y += 0.04) bins.add(Math.floor((angle(x, y) + 90) / 22.51)), eyes.add(eye(x, y));
    expect(bins.size).toBe(8);
    expect(eyes.size).toBe(2);
    expect(WIDE).toBeGreaterThan(3);
  });
});
