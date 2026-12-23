import { describe, expect, it } from 'vitest';
import { follows, rest, step, type Bulb } from './model';

function press(layers: number, from = 10, to = 80, end = 120): { b: Bulb; hold: Bulb } {
  let b = rest();
  let hold = b;
  while (b.t < end) {
    b = step(b, b.t > from && b.t < to ? 1 : 0, layers, 0.05);
    if (Math.abs(b.t - 60) < 0.03) hold = b;
  }
  return { b, hold };
}

describe('a Pacinian corpuscle', () => {
  it('with its layers: one spike when it begins, one when it ends', () => {
    const { b, hold } = press(1);
    expect(b.spikes.filter((s) => s < 20).length).toBe(1);
    expect(b.spikes.filter((s) => s >= 20 && s < 80).length).toBe(0);
    expect(b.spikes.filter((s) => s >= 80).length).toBe(1);
    expect(hold.v).toBeLessThan(0.5);
    expect(hold.outer).toBeGreaterThan(0.99);
  });
  it('peeled: the voltage lasts as long as the pressure', () => {
    const { b, hold } = press(0);
    expect(hold.v).toBeGreaterThan(15);
    expect(b.spikes.filter((s) => s >= 80).length).toBe(0);
    // The fibre itself gets used to it as well
    expect(b.spikes.length).toBeGreaterThan(1);
    expect(b.spikes.filter((s) => s > 60).length).toBe(0);
  });
  it('the layers turn it into a sensor for fast vibration', () => {
    for (const f of [10, 30, 60]) expect(follows(f, 1)).toBe(0);
    for (const f of [100, 200, 400]) expect(follows(f, 1)).toBeCloseTo(1, 1);
    // Without them, it answers to slow waves, with several spikes each
    expect(follows(10, 0)).toBeGreaterThan(5);
    expect(follows(60, 0)).toBeGreaterThan(2);
  });
});
