import { describe, expect, it } from 'vitest';
import { hurt, type Setup } from './model';

const base: Setup = { heat: 48, mind: 'plain', drug: 'none', who: 'healthy' };
describe('the same heat', () => {
  it('begins to hurt around 45 degrees', () => {
    expect(hurt({ ...base, heat: 41 }).strong).toBeLessThan(0.5);
    expect(hurt(base).strong).toBeGreaterThan(7);
  });
  it('a cream without anything in it helps, unless naloxone blocks it', () => {
    const p = hurt(base).strong;
    expect(hurt({ ...base, mind: 'cream' }).strong).toBeLessThan(p * 0.65);
    expect(hurt({ ...base, mind: 'cream', drug: 'naloxone' }).strong).toBeGreaterThan(p * 0.95);
    expect(hurt({ ...base, drug: 'naloxone' }).strong).toBe(p);
  });
  it('one can change how bad it is without changing how strong it is', () => {
    const [a, b] = [hurt(base), hurt({ ...base, mind: 'calm' })];
    expect(b.strong).toBe(a.strong);
    expect(b.s1).toBe(a.s1);
    expect(b.bad).toBeLessThan(a.bad * 0.6);
    expect(b.acc).toBeLessThan(a.acc * 0.6);
  });
  it('without the insula it is strong and not bad, without the channel it is nothing', () => {
    const i = hurt({ ...base, who: 'insula' });
    expect(i.strong).toBeGreaterThan(7);
    expect(i.bad).toBeLessThan(1);
    expect(hurt({ ...base, who: 'channel' }).strong).toBe(0);
  });
  it('the nerve does not know what you think', () => {
    for (const mind of ['cream', 'fear', 'game', 'calm'] as const) expect(hurt({ ...base, mind }).nerve).toBe(hurt(base).nerve);
  });
});
