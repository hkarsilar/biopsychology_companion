import { describe, expect, it } from 'vitest';
import { Loop } from './model';

const top = (l: Loop, k: 'cortisol' | 'acth' | 'plain') => l.log.reduce((a, b) => (b[k] > a[k] ? b : a));

describe('loop with a brake', () => {
  it('rests at a normal level, answers to stress, and comes back by itself', () => {
    const l = new Loop('afternoon');
    l.go(20);
    expect(l.last.cortisol).toBeCloseTo(250, -1);
    l.stress();
    l.go(240);
    const c = top(l, 'cortisol');
    const a = top(l, 'acth');
    expect(c.cortisol).toBeGreaterThan(420);
    expect(c.cortisol).toBeLessThan(700);
    expect(a.m).toBeLessThan(c.m);
    expect(c.m - 20).toBeGreaterThan(25);
    expect(c.m - 20).toBeLessThan(45);
    expect(l.last.cortisol).toBeLessThan(290);
  });
  it('is higher at rest and after stress when the brain is hard of hearing', () => {
    const l = new Loop('afternoon');
    l.ears = 0.25;
    l.settle();
    expect(l.last.cortisol).toBeGreaterThan(450);
    l.stress();
    l.go(200);
    expect(top(l, 'cortisol').cortisol).toBeGreaterThan(1.7 * top(l, 'plain').plain);
  });
  it('does not come down when stress follows stress', () => {
    const l = new Loop('afternoon');
    l.again = true;
    l.go(300);
    expect(Math.min(...l.log.filter((s) => s.m > 120).map((s) => s.cortisol))).toBeGreaterThan(300);
  });
  it('is high in the morning and low at midnight, and a tablet erases the morning', () => {
    const l = new Loop('days');
    l.go(180);
    expect(l.hour).toBeCloseTo(23, 1);
    l.go(60);
    expect(l.last.cortisol).toBeLessThan(60);
    l.go(8 * 60);
    expect(l.last.cortisol).toBeGreaterThan(330);
    const p = new Loop('days');
    p.go(180);
    p.tablet();
    p.go(9 * 60);
    expect(p.last.cortisol).toBeLessThan(80);
    p.go(24 * 60);
    expect(p.last.cortisol).toBeGreaterThan(80);
  });
});
