import { describe, expect, it } from 'vitest';
import { best, BORDER, direction, drive, field, follow, heard, likes, type Cell, type Kind, type Stimulus } from './model';

const cell = (kind: Kind, angle = 30): Cell => ({ kind, x: 0.5, y: -0.75, angle });
const stim = (c: Cell, o: Partial<Stimulus>): Stimulus => ({ ...best(c), ...o });

describe('receptive fields', () => {
  it('an ON cell likes a spot that just fills its centre', () => {
    const c = cell('on');
    const f = field(c);
    const by = [0.5, 1, 2 * BORDER, 4, 8].map((size) => drive(f, stim(c, { size })));
    expect(by[2]).toBeCloseTo(1, 5);
    expect(Math.max(...by)).toBe(by[2]);
    expect(by[4]).toBeLessThan(0.25);
    expect(drive(f, stim(c, { shape: 'ring', size: 2 * BORDER }))).toBeLessThan(-0.4);
    expect(drive(f, stim(c, { sign: -1 }))).toBeCloseTo(-1, 5);
    expect(drive(field(cell('off')), stim(c, { sign: -1 }))).toBeCloseTo(1, 5);
  });
  it('a retinal cell does not care about orientation, a simple cell does', () => {
    const on = cell('on');
    const s = cell('simple');
    const bar = (a: number, c: Cell) => drive(field(c), stim(c, { shape: 'bar', size: 6, angle: a }));
    expect(bar(120, on) / bar(30, on)).toBeGreaterThan(0.95);
    expect(bar(120, s)).toBeLessThan(0.1);
    expect(bar(45, s)).toBeLessThan(bar(30, s));
  });
  it('a simple cell cares about the place of the bar, a complex cell does not', () => {
    const answers = (k: Kind) => {
      const c = cell(k);
      const [nx, ny] = likes(c);
      return [-0.5, 0, 0.5, 1].map((d) => drive(field(c), stim(c, { x: c.x + nx * d, y: c.y + ny * d })));
    };
    const s = answers('simple');
    expect(s[3]).toBeLessThan(0);
    const x = answers('complex');
    expect(Math.min(...x)).toBeGreaterThan(0.5);
    const c = cell('complex');
    expect(drive(field(c), stim(c, { sign: -1 }))).toBeCloseTo(1, 5);
  });
  it('an end-stopped cell dislikes long bars', () => {
    const c = cell('stopped');
    const f = field(c);
    expect(drive(f, stim(c, { size: 9 }))).toBeLessThan(0.45);
  });
  it('a direction cell wants the bar to move one way', () => {
    const c = cell('direction');
    const [x, y] = likes(c);
    expect(direction(c, [3 * x, 3 * y])).toBeCloseTo(1, 5);
    expect(direction(c, [-3 * x, -3 * y])).toBeLessThan(0.2);
    expect(direction(c, [0, 0])).toBeLessThan(0.2);
  });
  it('answers to a change more than to what stays, and rebounds', () => {
    let m = { fast: 0, slow: 0 };
    for (let i = 0; i < 10; i++) m = follow(m, 1, 0.01);
    const early = heard(m);
    for (let i = 0; i < 200; i++) m = follow(m, 1, 0.01);
    expect(early).toBeGreaterThan(heard(m) * 1.2);
    m = { fast: -0.5, slow: -0.5 };
    for (let i = 0; i < 10; i++) m = follow(m, 0, 0.01);
    expect(heard(m)).toBeGreaterThan(0.05);
  });
});
