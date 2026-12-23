import { describe, expect, it } from 'vitest';
import { broken, route, SPOTS } from '../shared/pathways';
import { KINDS, reflex, times, WAKES } from './model';

const [ab, ad, c] = KINDS;

describe('stub your toe', () => {
  it('touch first, then the sharp pain, and the dull pain about a second later', () => {
    const t = KINDS.map((k) => times(k, 'foot', 1.75).cortex);
    expect(t[0]).toBeGreaterThan(0.02);
    expect(t[0]).toBeLessThan(0.045);
    expect(t[1]).toBeGreaterThan(0.08);
    expect(t[1]).toBeLessThan(0.16);
    expect(t[2]).toBeGreaterThan(0.9);
    expect(t[2]).toBeLessThan(1.3);
  });
  it('the foot is up before the pain arrives', () => {
    expect(reflex('foot', 1.75)).toBeLessThan(times(ad, 'foot', 1.75).cortex);
    expect(reflex('foot', 1.75)).toBeGreaterThan(times(ab, 'foot', 1.75).cortex);
  });
  it('the two pains come nearly together in the face, and far apart in a whale', () => {
    const gap = (from: 'foot' | 'face', m: number) => times(c, from, m).cortex - times(ad, from, m).cortex;
    expect(gap('face', 1.75)).toBeLessThan(0.12);
    expect(gap('foot', 27)).toBeGreaterThan(12);
  });
  it('a feather wakes only the fast fibres', () => {
    expect(WAKES.feather).toEqual(['ab']);
  });
});

describe('the two ways up', () => {
  it('everything ends on the other side', () => {
    for (const s of SPOTS) for (const q of ['touch', 'pain'] as const) expect(route(s, 'R', q).at(-1)!.site).toBe(`s1-${s}-L`);
  });
  it('pain crosses in the cord, touch in the medulla', () => {
    const half = (site: string) => site === 'back-neck-R' || site === 'side-cord-R';
    expect(broken(route('foot', 'R', 'touch'), half)).toBeGreaterThan(0);
    expect(broken(route('foot', 'L', 'touch'), half)).toBe(-1);
    expect(broken(route('foot', 'L', 'pain'), half)).toBeGreaterThan(0);
    expect(broken(route('foot', 'R', 'pain'), half)).toBe(-1);
  });
});
