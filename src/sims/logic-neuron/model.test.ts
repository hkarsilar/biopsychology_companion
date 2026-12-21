import { describe, expect, it } from 'vitest';
import { fire, net } from '../shared/unit';
import { SOLUTIONS, TASKS, boundary, nameOf, score, search } from './model';

const task = (id: string) => TASKS.find((t) => t.id === id)!;

describe('logic with one neuron', () => {
  it('adds without rounding surprises', () => {
    expect(net([0.1, 0.2], [1, 1])).toBe(0.3);
    expect(fire({ weights: [0.1, 0.2], threshold: 0.3 }, [1, 1])).toBe(1);
  });

  it('the listed solutions are right', () => {
    for (const t of TASKS) {
      const s = SOLUTIONS[t.id];
      if (s) {
        expect(score(s, t).solved).toBe(true);
        expect(nameOf(s)?.id).toBe(t.id);
      }
    }
  });

  it('one setting solves AND in many ways, but nothing solves XOR', () => {
    expect(search(task('and')).found).toBeGreaterThan(5);
    const x = search(task('xor'));
    expect(x.tried).toBeGreaterThan(1000);
    expect(x.found).toBe(0);
    expect(x.best).toBe(3);
  });

  it('the line separates the corners that fire from those that do not', () => {
    const b = boundary({ weights: [1, 1], threshold: 1.5 }, -0.5, 1.5)!;
    expect(b[0] + b[1]).toBeCloseTo(1.5);
    expect(b[2] + b[3]).toBeCloseTo(1.5);
    expect(boundary({ weights: [0, 0], threshold: 1 }, 0, 1)).toBeNull();
  });
});
