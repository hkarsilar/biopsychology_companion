import { describe, expect, it } from 'vitest';
import { apply, body, heart, ORGANS, SITUATIONS, step, variability, type Body, type EventId } from './model';

const run = (b: Body, s: number) => {
  for (let i = 0; i < s * 50; i++) step(b, 0.02);
};
const at = (id: EventId, seconds = 60): Body => {
  const b = body();
  apply(b, SITUATIONS.find((s) => s.id === id)!);
  run(b, seconds);
  return b;
};
const mean = (b: Body) => {
  const x = b.beats.slice(-20);
  return (60 * (x.length - 1)) / (x[x.length - 1] - x[0]);
};

describe('gas and brake', () => {
  it('has a calm heart at rest, a slower one in sleep and a fast one near a jaguar', () => {
    expect(mean(at('rest'))).toBeGreaterThan(62);
    expect(mean(at('rest'))).toBeLessThan(80);
    expect(mean(at('sleep'))).toBeLessThan(60);
    expect(mean(at('jaguar'))).toBeGreaterThan(150);
  });

  it('beats about 100 times per minute without any nerves', () => {
    const b = at('rest');
    b.drugs.add('atropine').add('propranolol');
    expect(heart(b)).toBe(100);
    b.drugs.delete('propranolol');
    expect(heart(b)).toBeGreaterThan(105);
  });

  it('lets go of the brake faster than the gas builds up', () => {
    const b = body();
    apply(b, SITUATIONS[1]);
    run(b, 1);
    const brakeDone = (0.68 - b.brake) / (0.68 - 0.05);
    const adrenalineDone = b.adrenaline;
    expect(brakeDone).toBeGreaterThan(0.5);
    expect(adrenalineDone).toBeLessThan(0.3);
  });

  it('shows two ways to calm down, and only slow breathing raises the variability a lot', () => {
    const stress = at('jaguar');
    const gone = at('gone', 90);
    const breathe = at('breathe', 90);
    expect(mean(gone)).toBeLessThan(mean(stress) - 40);
    expect(mean(breathe)).toBeLessThan(mean(stress) - 40);
    expect(variability(breathe.beats)!).toBeGreaterThan(variability(gone.beats)! * 1.8);
    expect(variability(stress.beats)!).toBeLessThan(8);
    expect(variability(at('rest').beats)!).toBeGreaterThan(20);
  });

  it('has words for every organ in every situation', () => {
    for (const s of SITUATIONS) {
      const b = at(s.id, 30);
      for (const o of ORGANS) {
        expect(o.now(b).length).toBeGreaterThan(2);
        expect(o.level(b)).toBeGreaterThanOrEqual(0);
        expect(o.level(b)).toBeLessThanOrEqual(1);
      }
    }
    expect(ORGANS.find((o) => o.id === 'saliva')!.now(at('jaguar'))).toBe('dry');
    expect(ORGANS.find((o) => o.id === 'gut')!.now(at('lunch'))).toBe('very busy');
  });
});
