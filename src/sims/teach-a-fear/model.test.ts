import { describe, expect, it } from 'vitest';
import { play, PLANS, type Step } from './model';

const last = (name: string, who: Parameters<typeof play>[1] = PLANS[name].who ?? 'healthy') => {
  const o = play(PLANS[name].plan, who);
  return o[o.length - 1].sweat!;
};
const n = (s: Step, k: number) => Array.from({ length: k }, () => s);

describe('teach a fear', () => {
  it('learns in a few trials, fast at first', () => {
    const o = play(PLANS.start.plan, 'healthy').map((q) => q.sweat!);
    expect(o[0]).toBe(0);
    expect(o[1]).toBeGreaterThan(0.35);
    expect(o[4]).toBeGreaterThan(0.85);
    expect(o[2] - o[1]).toBeGreaterThan(o[4] - o[3]);
  });
  it('goes down without the horn, and is back in part after a night', () => {
    expect(last('over')).toBeLessThan(0.1);
    expect(last('night')).toBeGreaterThan(0.35);
    expect(last('night')).toBeLessThan(0.7);
    // Three days of practice are better than one
    const p: Step[] = [...n('B+', 5), ...n('B', 7), 'night', ...n('B', 7), 'night', ...n('B', 7), 'night', 'B'];
    expect(play(p, 'healthy').at(-1)!.sweat!).toBeLessThan(0.22);
  });
  it('keeps the fear below the brake', () => {
    expect(play(PLANS.over.plan, 'healthy').at(-1)!.mind.fear.b).toBeGreaterThan(0.85);
  });
  it('comes back in the old room, but not without hippocampi', () => {
    expect(last('room')).toBeGreaterThan(0.7);
    expect(last('hippocampus')).toBeLessThan(0.15);
  });
  it('does not learn about a second picture that says nothing new', () => {
    expect(last('block')).toBeLessThan(0.15);
    expect(play([...n('BY+', 6), 'Y'], 'healthy').at(-1)!.sweat!).toBeGreaterThan(0.4);
  });
  it('needs the amygdala to learn, and the vmPFC to remember that it is over', () => {
    expect(last('amygdala')).toBe(0);
    expect(play(PLANS.over.plan, 'vmpfc').at(-1)!.sweat!).toBeLessThan(0.1);
    expect(last('vmpfc')).toBeGreaterThan(0.75);
  });
});
