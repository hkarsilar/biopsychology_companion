import { describe, expect, it } from 'vitest';
import { against, answer, ASKS, PLACES, possible } from './model';

describe('one area is gone', () => {
  it('healthy people answer everything', () => {
    for (const a of ASKS) expect(answer(null, a.id).ok).toBe(true);
  });
  it('the six questions together always lead to one place', () => {
    for (const p of PLACES) expect(possible(p.id, ASKS.map((a) => a.id))).toEqual([p.id]);
  });
  it('no single question is enough for all of them', () => {
    for (const a of ASKS) expect(PLACES.some((p) => possible(p.id, [a.id]).length > 1)).toBe(true);
  });
  it('blindsight: nothing seen, and the guess is right', () => {
    expect(answer('v1', 'left').ok).toBe(false);
    expect(answer('v1', 'guess')).toMatchObject({ ok: true });
    expect(answer('v1', 'guess').say).toContain('not seen anything');
    expect(against('v1', 'attend', ['guess'])).toBe('guess');
  });
  it('without shapes, there are no faces either; without faces, there are still shapes', () => {
    expect(answer('loc', 'face').ok).toBe(false);
    expect(answer('ffa', 'shape').ok).toBe(true);
    expect(against('ffa', 'loc', ['face'])).toBeNull();
  });
});
