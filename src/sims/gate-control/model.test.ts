import { describe, expect, it } from 'vitest';
import { painFibres, rates, type Inputs } from './model';

const off: Inputs = { rub: false, brain: false, morphine: false };
describe('the gate', () => {
  it('a hit hurts twice, and then it slowly stops', () => {
    expect(painFibres(0.05).fast).toBeGreaterThan(0.8);
    expect(painFibres(0.5).slow).toBe(0);
    expect(painFibres(1.5).slow).toBeGreaterThan(0.8);
    expect(painFibres(40).slow).toBeLessThan(0.1);
  });
  it('rubbing, the brain and morphine each make the message weaker', () => {
    const t = 3;
    const all = rates(t, off).up;
    expect(all).toBeGreaterThan(0.6);
    for (const k of ['rub', 'brain', 'morphine'] as const) expect(rates(t, { ...off, [k]: true }).up).toBeLessThan(all * 0.55);
  });
  it('the pain fibres themselves do not fire less', () => expect(rates(3, { ...off, rub: true }).slow).toBe(rates(3, off).slow));
  it('without pain nothing goes up, with or without rubbing', () => {
    expect(rates(-1, off).up).toBe(0);
    expect(rates(-1, { ...off, rub: true }).up).toBe(0);
  });
});
