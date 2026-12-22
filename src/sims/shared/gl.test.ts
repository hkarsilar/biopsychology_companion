import { describe, expect, it } from 'vitest';
import { multiply, orbit, perspective, project, type Vec } from './gl';

const see = (turn: number, tilt: number, p: Vec) => project(multiply(perspective(30, 1, 10, 1000), orbit([0, 0, 0], 300, turn, tilt).view), p);

describe('camera', () => {
  it('puts the middle in the middle', () => {
    const [x, y, d] = see(33, 12, [0, 0, 0]);
    expect([x, y]).toEqual([expect.closeTo(0.5), expect.closeTo(0.5)]);
    expect(d).toBeCloseTo(300, 0);
  });
  it('from the left side the front is on the left and up is up', () => {
    expect(see(90, 0, [0, 40, 0])[0]).toBeLessThan(0.45);
    expect(see(90, 0, [0, 0, 40])[1]).toBeLessThan(0.45);
    expect(see(90, 0, [-40, 0, 0])[2]).toBeLessThan(270);
  });
  it('from the front the right side of the brain is on the left', () => {
    expect(see(0, 0, [40, 0, 0])[0]).toBeLessThan(0.45);
  });
  it('from above, with the back of the head below, left is left', () => {
    const p = see(180, 89.9, [-40, 0, 0]);
    expect(p[0]).toBeLessThan(0.45);
    expect(see(180, 89.9, [0, 40, 0])[1]).toBeLessThan(0.45);
  });
});
