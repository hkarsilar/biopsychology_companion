import { describe, expect, it } from 'vitest';
import { clock, fresh, pass, pressure, START, state, total, type Block } from './model';

const after = (hours: number, ...blocks: Block[]) => {
  const c = fresh();
  blocks.forEach((b) => c.blocked.add(b));
  pass(c, hours * 60);
  return c;
};

describe('the plumbing of the brain', () => {
  it('is in balance when nothing is blocked', () => {
    const c = after(48);
    expect(pressure(c)).toBeCloseTo(10, 0);
    expect(total(c)).toBeCloseTo(150, 0);
    expect(c.v.third).toBeCloseTo(START.third, 0);
  });

  it('swells everything before a blocked aqueduct, and nothing behind it', () => {
    const c = after(5, 'aqueduct');
    expect(c.v.right).toBeGreaterThan(START.right * 2.5);
    expect(c.v.left).toBeGreaterThan(START.left * 2.5);
    expect(c.v.third).toBeGreaterThan(START.third * 1.3);
    expect(c.v.fourth).toBeLessThan(START.fourth * 1.2);
  });

  it('swells one side only when one passage is blocked', () => {
    const c = after(6, 'monro');
    expect(c.v.right).toBeGreaterThan(START.right * 2);
    expect(c.v.left).toBeLessThan(START.left * 1.4);
  });

  it('swells the fourth ventricle too when the exits are blocked', () => {
    expect(after(5, 'exits').v.fourth).toBeGreaterThan(START.fourth * 1.3);
  });

  it('keeps the pressure low at first, because fluid outside the brain makes room, and then not any more', () => {
    const early = pressure(after(2, 'aqueduct'));
    const late = after(24, 'aqueduct');
    expect(early).toBeLessThan(17);
    expect(late.over).toBe(true);
    expect(state(late).level).toBe(3);
    // Without uptake there is no such reserve.
    expect(pressure(after(2, 'uptake'))).toBeGreaterThan(early + 5);
  });

  it('is saved by a shunt', () => {
    const c = after(5, 'aqueduct');
    c.shunt = true;
    pass(c, 24 * 60);
    expect(pressure(c)).toBeLessThan(16);
    expect(c.over).toBe(false);
    expect(c.v.right).toBeLessThan(28);
    expect(c.v.left).toBeLessThan(28);
  });

  it('writes the time', () => {
    expect(clock(42)).toBe('42 min');
    expect(clock(125)).toBe('2 h 05 min');
  });
});
