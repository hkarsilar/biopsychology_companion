import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { ARROWS, calm, EVENTS, INDEX, landscape, Life, MOOD, PARTS, pull, trap } from './model';

const none = new Set<number>();
const [week, month, loss] = EVENTS;
function live(level: number, e: (typeof EVENTS)[number], days: number, cut = none, seed = 5, scars = false) {
  const l = new Life(level, new Set(cut), scars, rng(seed));
  l.happen(e);
  for (let i = 0; i < days; i++) l.next();
  return l;
}
const at = (from: string, to: string) => ARROWS.findIndex((a) => a.from === from && a.to === to);

describe('the loop', () => {
  it('gives every part its full weight', () => {
    PARTS.forEach((p) => expect(ARROWS.filter((a) => a.to === p.id).reduce((s, a) => s + a.w, 0)).toBeCloseTo(1, 5));
  });
  it('has one resting place with a weak pull and two with a strong one', () => {
    expect(trap({ pull: pull(2), cut: none })).toBe(false);
    for (const v of [5, 6, 8, 10]) expect(trap({ pull: pull(v), cut: none })).toBe(true);
    for (const v of [0, 5, 9]) expect(calm({ pull: pull(v), cut: none })[MOOD]).toBeLessThan(0.25);
  });
  it('comes back from a small push and not from a large one', () => {
    for (const s of [1, 2, 3]) {
      expect(live(5, month, 250, none, s).x[MOOD]).toBeLessThan(0.3);
      expect(live(5, loss, 200, none, s).x[MOOD]).toBeGreaterThan(0.6);
      expect(live(1, loss, 200, none, s).x[MOOD]).toBeLessThan(0.3);
      expect(live(8, month, 200, none, s).x[MOOD]).toBeGreaterThan(0.7);
      expect(live(8, week, 200, none, s).x[MOOD]).toBeLessThan(0.35);
    }
  });
  it('lets an episode end by itself after many months', () => {
    const l = live(5, loss, 7 * 60);
    expect(l.episodes).toBe(1);
    expect(l.x[MOOD]).toBeLessThan(0.35);
  });
  it('makes the second episode easier when the first one leaves a trace', () => {
    const l = live(5, loss, 7 * 70, none, 2, true);
    expect(l.trace).toBe(2);
    l.happen(month);
    for (let i = 0; i < 200; i++) l.next();
    expect(l.x[MOOD]).toBeGreaterThan(0.6);
  });
  it('can be broken at some places with one cut, and at others not', () => {
    const cut = (k: number) => {
      const l = live(8, loss, 140);
      l.cut = new Set([k]);
      for (let i = 0; i < 300; i++) l.next();
      return l.x[MOOD];
    };
    expect(cut(at('mood', 'worry'))).toBeLessThan(0.3);
    expect(cut(at('mood', 'less'))).toBeLessThan(0.3);
    expect(cut(at('sleep', 'alarm'))).toBeGreaterThan(0.6);
    const two = new Set([at('worry', 'mood'), at('sleep', 'mood')]);
    expect(trap({ pull: pull(9), cut: two })).toBe(false);
    for (const k of two) expect(trap({ pull: pull(9), cut: new Set([k]) })).toBe(true);
  });
  it('starts again when a cut is undone too early, and stays quiet when it is undone late', () => {
    const undo = (weeks: number) => {
      const l = live(7, loss, 140);
      l.cut = new Set([at('mood', 'worry')]);
      for (let i = 0; i < 7 * weeks; i++) l.next();
      l.cut = new Set();
      for (let i = 0; i < 100; i++) l.next();
      return l.x[MOOD];
    };
    expect(undo(4)).toBeGreaterThan(0.6);
    expect(undo(20)).toBeLessThan(0.3);
  });
  it('draws a landscape with two valleys', () => {
    const v = landscape({ pull: pull(6), cut: none });
    const mid = Math.max(...v.slice(8, 24));
    expect(mid).toBeGreaterThan(Math.min(...v.slice(0, 8)));
    expect(mid).toBeGreaterThan(Math.min(...v.slice(24)));
    const w = landscape({ pull: pull(1), cut: none });
    expect(w[32]).toBeGreaterThan(w[16]);
    expect(INDEX.trouble).toBe(0);
  });
});
