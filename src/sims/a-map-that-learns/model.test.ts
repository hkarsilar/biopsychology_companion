import { describe, expect, it } from 'vitest';
import { HandMap, LOST, N, touch, TRAINED } from './model';

describe('a map that learns', () => {
  const run = (change: 'none' | 'lost' | 'fused' | 'trained', n = 6000) => {
    const m = new HandMap();
    const before = m.shares();
    m.change = change;
    for (let i = 0; i < n; i++) m.step();
    return { m, before, after: m.shares() };
  };
  it('has a place for each finger after normal life, and stays stable', () => {
    const { before, after } = run('none');
    for (const s of [before, after]) for (const v of s.by) expect(v).toBeGreaterThan(6);
  });
  it('neighbours take over the place of a lost finger', () => {
    const { before, after } = run('lost');
    expect(after.by[LOST]).toBeLessThan(before.by[LOST] * 0.3);
    expect(after.by[1] + after.by[3]).toBeGreaterThan((before.by[1] + before.by[3]) * 1.1);
  });
  it('sewn fingers share their cells', () => {
    const { before, after } = run('fused');
    expect(before.both).toBeLessThan(6);
    expect(after.both).toBeGreaterThan(25);
  });
  it('a trained fingertip gets more cells', () => {
    const { before, after } = run('trained');
    expect(after.tip).toBeGreaterThan(before.tip * 1.5);
    expect(after.by[TRAINED]).toBeGreaterThan(before.by[TRAINED]);
  });
  it('touches stay on one finger, unless two are sewn together', () => {
    const p = 2 * 8 + 5;
    const on = (v: Float32Array, f: number) => v.slice(f * 8, f * 8 + 8).reduce((a, b) => a + b, 0);
    expect(on(touch(p, 'none'), 3)).toBe(0);
    expect(on(touch(p, 'fused'), 3)).toBeGreaterThan(0.5);
    expect(N).toBeGreaterThan(20);
  });
});
