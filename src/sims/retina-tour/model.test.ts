import { describe, expect, it } from 'vitest';
import { build, caught, route, sharing } from './model';

describe('retina tour', () => {
  it('every receptor in our retina reaches a ganglion cell in three steps', () => {
    for (const p of ['edge', 'fovea', 'blind'] as const) {
      const c = build(p);
      c.forEach((x, i) => {
        if (x.kind !== 'rod' && x.kind !== 'cone') return;
        const r = route(c, i);
        expect(r).toHaveLength(3);
        expect(c[r[2]].kind).toBe('ganglion');
      });
    }
  });
  it('the fovea shares nothing, the edge shares a lot', () => {
    expect(sharing(build('fovea'))).toBe(1);
    expect(sharing(build('edge'))).toBeGreaterThan(7);
  });
  it('nobody catches light in the blind spot, and an octopus has none', () => {
    expect(caught(build('blind'), 0.5)).toBe(-1);
    for (let x = 0.03; x < 0.98; x += 0.01) expect(caught(build('octopus'), x)).toBeGreaterThanOrEqual(0);
  });
});
