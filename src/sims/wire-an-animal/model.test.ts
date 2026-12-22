import { describe, expect, it } from 'vitest';
import { CUT, SEG, answer, clock, firstTold, lastTold, movers, steer, travel, wiring, worst, type Setup } from './model';

const s = (o: Partial<Setup> = {}): Setup => ({ plan: 'net', length: 0.02, myelin: false, cut: false, ...o });

describe('wire an animal', () => {
  it('chemicals are fine for a tiny body and hopeless for a large one', () => {
    expect(worst(s({ plan: 'none', length: 0.0001 }))).toBeLessThan(15);
    expect(worst(s({ plan: 'none', length: 0.1 }))).toBeGreaterThan(86400);
    // Ten times as far takes a hundred times as long
    expect(travel(s({ plan: 'none' }), 0.01) / travel(s({ plan: 'none' }), 0.001)).toBeCloseTo(100);
  });
  it('a net moves the whole body, wherever you touch', () => {
    for (const seg of [0, 6, 13]) expect(movers(answer(s(), { seg, side: 1 }))).toBe(2 * SEG);
  });
  it('ganglia give a local answer on the touched side only', () => {
    const a = answer(s({ plan: 'cord' }), { seg: 6, side: 0 });
    expect(movers(a)).toBe(5);
    expect(a.arrive[1].every((t) => t === Infinity)).toBe(true);
    expect(a.escapes).toBe(false);
  });
  it('the brain adds an escape and keeps the fast local reflex', () => {
    const cord = answer(s({ plan: 'cord' }), { seg: 12, side: 0 });
    const brain = answer(s({ plan: 'brain' }), { seg: 12, side: 0 });
    expect(brain.escapes).toBe(true);
    expect(firstTold(brain)).toBeCloseTo(firstTold(cord));
    expect(brain.brain).toBeGreaterThan(firstTold(brain));
  });
  it('after a cut, the net works in both halves and the brain only in front', () => {
    const net = answer(s({ cut: true }), { seg: SEG - 1, side: 0 });
    expect(movers(net)).toBe(2 * (SEG - CUT));
    expect(answer(s({ plan: 'brain', cut: true }), { seg: SEG - 1, side: 0 }).escapes).toBe(false);
    expect(answer(s({ plan: 'brain', cut: true }), { seg: 2, side: 0 }).escapes).toBe(true);
  });
  it('long wires beat many synapses, and myelin beats both', () => {
    const net = worst(s({ length: 1 }));
    const thin = worst(s({ plan: 'brain', length: 1 }));
    const fat = worst(s({ plan: 'brain', length: 1, myelin: true }));
    expect(fat).toBeLessThan(thin / 5);
    expect(lastTold(answer(s({ length: 1 }), { seg: 13, side: 0 }))).toBe(net);
  });
  it('a brain costs the most wire', () => {
    expect(wiring('none')).toBe(0);
    expect(wiring('cord')).toBeLessThan(wiring('brain') / 3);
  });
  it('steers towards the stronger smell', () => {
    expect(steer(0.2, 0.5)).toBeGreaterThan(0);
    expect(steer(0.5, 0.2)).toBeLessThan(0);
    expect(steer(0.4, 0.4)).toBe(0);
  });
  it('writes times for people', () => {
    expect(clock(0.0042)).toBe('4.2 ms');
    expect(clock(120)).toBe('2 minutes');
    expect(clock(1e7)).toBe('116 days');
  });
});
