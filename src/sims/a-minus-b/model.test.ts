import { describe, expect, it } from 'vitest';
import { codeOf } from '../shared/brain/regions';
import { flow, minus, MISSIONS, NEEDS, solved, TASKS, type Task } from './model';

const tasks = Object.keys(TASKS) as Task[];

describe('A minus B', () => {
  it('knows all areas', () => {
    for (const n of Object.values(NEEDS)) for (const id of Object.keys(n)) if (id !== 'middle') expect(() => codeOf(id)).not.toThrow();
  });
  it('what both tasks need disappears', () => {
    const d = minus('faces', 'houses');
    expect(d.v1).toBeUndefined();
    expect(d.fusiform).toBeGreaterThan(0.9);
    expect(d.parahippocampal).toBeLessThan(-0.9);
    expect(minus('faces', 'cross').v1).toBeGreaterThan(0.9);
    expect(minus('read', 'read')).toEqual({});
  });
  it('every question has an answer, and most pairs are wrong', () => {
    for (const m of MISSIONS) {
      const right = tasks.flatMap((a) => tasks.filter((b) => solved(m, a, b)).map((b) => [a, b]));
      expect(right.length).toBeGreaterThan(0);
      expect(right.length).toBeLessThan(12);
    }
    expect(solved(MISSIONS[0], 'faces', 'houses')).toBe(true);
    expect(solved(MISSIONS[0], 'faces', 'cross')).toBe(false);
    expect(solved(MISSIONS[1], 'words', 'beeps')).toBe(true);
    expect(solved(MISSIONS[2], 'verb', 'aloud')).toBe(true);
    expect(solved(MISSIONS[3], 'cross', 'verb')).toBe(true);
  });
  it('reading aloud needs more than reading silently', () => {
    expect(flow('aloud').motor).toBeGreaterThan(0.5);
    expect(flow('read').motor).toBeUndefined();
  });
});
