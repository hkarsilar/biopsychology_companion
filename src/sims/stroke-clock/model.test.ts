import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { unpack } from '../shared/brain/load';
import { awake, dead, fresh, grown, loss, neurons, orders, shares, trouble, type Stroke } from './model';
import type { Artery } from '../shared/brain/regions';

const pic = (view: string) => {
  const raw = readFileSync(new URL(`../shared/brain/data/${view}.bin`, import.meta.url));
  const { head, body } = unpack<{ w: number; h: number }>(new Uint8Array(raw[0] === 0x1f ? gunzipSync(raw) : raw));
  const [w, h] = [head.w >> 1, head.h >> 1];
  return { w, h, codes: body.subarray(0, w * h), arteries: body.subarray(w * h, 2 * w * h) };
};
const pics = { lateral: pic('lateral'), medial: pic('medial') };
const [lateral, medial] = orders([pics.lateral, pics.medial]);
const share = shares(pics, { lateral, medial });
const see = (artery: Artery, over: Partial<Stroke> = {}) => {
  const s = { ...fresh(), artery, ...over };
  return Object.fromEntries(Object.entries(share[artery]).map(([k, v]) => [k, trouble(loss(v, s))]));
};

describe('stroke against the clock', () => {
  it('costs about two million neurons a minute in a typical stroke', () => {
    const s = { ...fresh(), hours: 5 };
    expect(neurons(s) / 300 / 1e6).toBeGreaterThan(1.7);
    expect(neurons(s) / 300 / 1e6).toBeLessThan(2.3);
  });
  it('grows faster with few side roads', () => {
    expect(grown(3, 'few')).toBeGreaterThan(grown(3, 'some') * 1.8);
    expect(grown(3, 'many')).toBeLessThan(grown(3, 'some') * 0.6);
    expect(grown(24, 'few')).toBeGreaterThan(0.97);
  });
  it('stops growing when the artery opens, and wakes up the living cells', () => {
    const s: Stroke = { ...fresh(), hours: 8, opened: 2 };
    expect(dead(s)).toBeCloseTo(grown(2, 'some'));
    expect(awake(s)).toBe(1);
    expect(awake({ ...s, hours: 1 })).toBe(0);
  });
  it('ranks every territory from 0 to 1', () => {
    const inside = [...lateral, ...medial].filter((v) => v <= 1);
    expect(Math.min(...inside.slice(0, 5000))).toBeGreaterThanOrEqual(0);
    const third = inside.filter((v) => v < 1 / 3).length / inside.length;
    expect(third).toBeCloseTo(1 / 3, 1);
  });
  it('middle cerebral artery: face, arm and language, but not the leg or V1', () => {
    const t = see('middle');
    expect([t.face, t.arm, t.speak, t.understand]).toEqual([2, 2, 2, 2]);
    expect([t.leg, t.see, t.start]).toEqual([0, 0, 0]);
  });
  it('anterior: the leg and starting things', () => {
    const t = see('anterior');
    expect([t.leg, t.start]).toEqual([2, 2]);
    expect([t.face, t.speak, t.see]).toEqual([0, 0, 0]);
  });
  it('posterior: seeing', () => {
    const t = see('posterior');
    expect(t.see).toBe(2);
    expect([t.face, t.arm, t.leg, t.speak]).toEqual([0, 0, 0, 0]);
  });
  it('is just as bad in the first minute as later, but early treatment gives it back', () => {
    const first = see('middle', { hours: 0.02 });
    expect(first.arm).toBe(2);
    const early = see('middle', { hours: 5, opened: 1 });
    const late = see('middle', { hours: 14, opened: 9 });
    const sum = (t: Record<string, number>) => Object.values(t).reduce((a, b) => a + b, 0);
    expect(sum(early)).toBeLessThan(sum(late) - 4);
  });
});
