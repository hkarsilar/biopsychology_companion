import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { CORTEX, CortexModel, plasticity } from './model';

type Event = [number, 'left' | 'right', boolean];
const grow = (events: Event[] = [], squint = false) => {
  const m = new CortexModel(90, 60, rng(9));
  m.squint = squint;
  while (m.week < CORTEX.last) {
    for (const [week, eye, open] of events) if (m.week >= week) m.eyes = { ...m.eyes, [eye]: open };
    m.step();
  }
  return m.stats();
};

describe('ocular dominance', () => {
  it('has a critical period that opens and closes', () => {
    expect(plasticity(1)).toBe(0);
    expect(plasticity(5)).toBeCloseTo(1, 1);
    expect(plasticity(12)).toBeLessThan(0.3);
    expect(plasticity(15)).toBe(0);
  });

  it('shares the cortex equally between two open eyes', () => {
    const s = grow();
    expect(s.left).toBeGreaterThan(0.45);
    expect(s.left).toBeLessThan(0.55);
    expect(s.both).toBeGreaterThan(0.18);
  });

  it('shrinks the covered eye’s share for good, but only early in life', () => {
    expect(grow([[4, 'left', false], [8, 'left', true]]).left).toBeLessThan(0.28);
    expect(grow([[14, 'left', false]]).left).toBeGreaterThan(0.45);
  });

  it('can be reversed inside the critical period', () => {
    expect(grow([[4, 'left', false], [6, 'left', true], [6, 'right', false], [8, 'right', true]]).left).toBeGreaterThan(0.5);
  });

  it('changes little when both eyes are covered', () => {
    const s = grow([[4, 'left', false], [4, 'right', false], [9, 'left', true], [9, 'right', true]]);
    expect(Math.abs(s.left - 0.5)).toBeLessThan(0.06);
  });

  it('leaves almost no cells that listen to both eyes after a squint', () => {
    expect(grow([], true).both).toBeLessThan(0.05);
  });
});
