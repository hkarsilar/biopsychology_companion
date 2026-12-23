import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { ANIMALS, attack, blind, distanceError, leap, overlap, seenBy, total } from './model';

const share = (h: { angle: number; width: number }) => {
  const r = rng(5);
  let a = 0;
  let b = 0;
  for (let i = 0; i < 4000; i++) {
    a += Number(attack(h, r).seen);
    b += Number(leap(h, r).hit);
  }
  return [a / 4000, b / 4000];
};

describe('eyes on a head', () => {
  it('gives the textbook fields', () => {
    expect([total(ANIMALS.human), overlap(ANIMALS.human)]).toEqual([200, 120]);
    expect([total(ANIMALS.cat), overlap(ANIMALS.cat)]).toEqual([200, 140]);
    expect(total(ANIMALS.horse)).toBeCloseTo(349, 0);
    expect(overlap(ANIMALS.horse)).toBeCloseTo(65, 0);
    expect(total(ANIMALS.rabbit)).toBeGreaterThan(355);
  });
  it('agrees with counting every direction', () => {
    for (const h of Object.values(ANIMALS)) {
      let any = 0;
      for (let d = -180; d < 180; d += 0.5) {
        const s = seenBy(h, d + 0.25);
        any += Number(s.left || s.right) * 0.5;
      }
      expect(Math.abs(any - total(h))).toBeLessThanOrEqual(1);
      expect(blind(h)).toBeCloseTo(360 - total(h), 6);
    }
  });
  it('total and overlap always add up to two eyes', () => {
    for (let angle = 0; angle <= 80; angle += 10) expect(total({ angle, width: 170 }) + overlap({ angle, width: 170 })).toBe(340);
  });
  it('two eyes judge distance better than one, above all nearby', () => {
    const h = ANIMALS.cat;
    expect(distanceError(h, 0, 2)).toBeLessThan(0.17);
    expect(distanceError(h, 80, 2)).toBeCloseTo(0.44, 2);
    expect(distanceError(h, 0, 50)).toBeCloseTo(11, 0);
  });
  it('grazers notice, hunters land', () => {
    const [seeR, hitR] = share(ANIMALS.rabbit);
    const [seeC, hitC] = share(ANIMALS.cat);
    expect(seeR).toBeGreaterThan(0.97);
    expect(hitR).toBeLessThan(0.7);
    expect(seeC).toBeLessThan(0.6);
    expect(hitC).toBeGreaterThan(0.85);
  });
});
