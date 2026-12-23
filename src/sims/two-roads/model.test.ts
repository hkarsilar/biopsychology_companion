import { describe, expect, it } from 'vitest';
import { arrival, blockedAt, REQUESTS, STOPS, works } from './model';

describe('two roads out of V1', () => {
  it('starts every request at the thalamus and V1', () => {
    for (const q of REQUESTS) expect(q.path.slice(0, 2)).toEqual(['lgn', 'v1']);
  });
  it('keeps every request on its own road until the movement begins', () => {
    for (const q of REQUESTS) for (const s of q.path) if (STOPS[s].road && !['premotor', 'motor'].includes(s)) expect(STOPS[s].road).toBe(q.road);
  });
  it('has both kinds, and one trap', () => {
    expect(REQUESTS.filter((q) => q.road === 'upper')).toHaveLength(3);
    const trap = REQUESTS.find((q) => q.id === 'later')!;
    expect(trap.hand && trap.road === 'lower').toBe(true);
  });
  it('blocks one road and leaves the other alone', () => {
    const [what, pick] = ['what', 'pick'].map((id) => REQUESTS.find((q) => q.id === id)!);
    expect(works(what, 'upper')).toBe(false);
    expect(works(pick, 'upper')).toBe(true);
    expect(what.path[blockedAt(what, 'upper')]).toBe('v4');
    expect(blockedAt(pick, 'upper')).toBe(-1);
  });
  it('is faster on the upper road', () => {
    const last = (id: string) => {
      const q = REQUESTS.find((v) => v.id === id)!;
      return arrival(q, q.path.length - 1);
    };
    expect(last('catch')).toBeLessThan(last('who'));
  });
});
