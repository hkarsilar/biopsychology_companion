import { describe, expect, it } from 'vitest';
import { HEIGHT, REST_RATE, WIDTH, angleBetween, check, newCell, normal, rate, type Cell } from './model';

const base: Cell = { kind: 'place', x: 8, y: 4.5, angle: 90, dir: 1 };

describe('mystery cell', () => {
  it('measures angles between bars, not arrows', () => {
    expect(angleBetween(10, 170)).toBe(20);
    expect(angleBetween(0, 90)).toBe(90);
    expect(angleBetween(5, 5)).toBe(0);
  });

  it('every kind prefers its own angle', () => {
    for (const kind of ['place', 'anywhere', 'one-way'] as const) {
      const c = { ...base, kind };
      const best = rate(c, { x: 8, y: 4.5, angle: 90 }, 4, 0);
      expect(best).toBeGreaterThan(50);
      expect(rate(c, { x: 8, y: 4.5, angle: 0 }, 4, 0)).toBeLessThan(5);
      expect(rate(c, { x: 8, y: 4.5, angle: 45 }, 4, 0)).toBeLessThan(best / 3);
    }
  });

  it('a simple cell cares about the place, a complex cell does not', () => {
    const moved = { x: 9.25, y: 4.5, angle: 90 };
    expect(rate(base, moved)).toBeLessThan(REST_RATE);
    expect(rate({ ...base, kind: 'anywhere' }, moved)).toBeGreaterThan(25);
  });

  it('a direction-selective cell fires for one direction only', () => {
    const c: Cell = { ...base, kind: 'one-way' };
    const bar = { x: 8, y: 4.5, angle: 90 };
    expect(rate(c, bar, 4, 0)).toBeGreaterThan(10 * rate(c, bar, -4, 0));
    const [nx, ny] = normal(90);
    expect([Math.round(nx), Math.round(ny)]).toEqual([1, 0]);
  });

  it('hidden cells keep their whole area on the screen', () => {
    for (let s = 1; s < 200; s++) {
      const c = newCell(s);
      expect(c.x).toBeGreaterThan(2.3);
      expect(c.x).toBeLessThan(WIDTH - 2.3);
      expect(c.y).toBeGreaterThan(2.3);
      expect(c.y).toBeLessThan(HEIGHT - 2.3);
    }
    expect(new Set(Array.from({ length: 60 }, (_, s) => newCell(s + 1).kind)).size).toBe(3);
  });

  it('accepts answers within fifteen degrees', () => {
    expect(check(base, 80, 'place')).toEqual({ off: 10, angleRight: true, kindRight: true });
    expect(check(base, 60, 'one-way')).toMatchObject({ angleRight: false, kindRight: false });
  });
});
