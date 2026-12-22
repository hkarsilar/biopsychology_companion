import { describe, expect, it } from 'vitest';
import { rng } from '../shared/canvas';
import { Gate, HEALTHY, hertz, HUM, REST, settle, type Settings } from './model';

const open = (s: Partial<Settings>) => settle({ ...HEALTHY, ...s }).open.map(Number).join('');
/** Share of the time that some gate is open while there are only small random wishes */
const restless = (s: Partial<Settings>) => {
  const g = new Gate(rng(4));
  let n = 0;
  for (let i = 0; i < 3000; i++) {
    g.step(0.02, { ...HEALTHY, noise: HUM, ...s });
    if (g.move.some((m) => m > 0.15)) n++;
  }
  return n / 3000;
};
describe('the gate of the basal ganglia', () => {
  it('holds everything back at rest', () => expect(open({})).toBe('000'));
  it('lets one clear wish pass, and the strongest of two', () => {
    expect(open({ wish: [0.7, 0, 0] })).toBe('100');
    expect(open({ wish: [0.4, 0.8, 0] })).toBe('010');
  });
  it('holds the others back harder than at rest', () => {
    const r = settle({ ...HEALTHY, wish: [0.8, 0, 0] });
    expect(r.gpi[1]).toBeGreaterThan(settle(HEALTHY).gpi[1] * 2);
  });
  it('Parkinson: a normal wish does not pass, but a very strong one does', () => {
    expect(open({ wish: [0.65, 0, 0], dopamine: 0.6 })).toBe('100');
    expect(open({ wish: [0.65, 0, 0], dopamine: 0.2 })).toBe('000');
    expect(open({ wish: [1, 0, 0], dopamine: 0.2 })).toBe('100');
  });
  it('stimulation of the subthalamic nucleus opens the gate again', () => expect(open({ wish: [0.65, 0, 0], dopamine: 0.2, dbs: true })).toBe('100'));
  it('too much dopamine opens two gates at once', () => expect(open({ wish: [0.7, 0.5, 0], dopamine: 2 })).toBe('110'));
  it('shows about 75 spikes per second at rest, less when open, never absurdly many', () => {
    expect(hertz(REST)).toBeCloseTo(75, 3);
    expect(settle(HEALTHY).gpi[0]).toBeCloseTo(REST, 2);
    expect(hertz(3)).toBeLessThan(145);
  });
  it('small random wishes pass only when the brakes are weak', () => {
    const [healthy, lost, much] = [restless({}), restless({ stopCells: 0.1 }), restless({ dopamine: 2 })];
    expect(healthy).toBeLessThan(0.02);
    expect(lost).toBeGreaterThan(0.05);
    expect(much).toBeGreaterThan(0.05);
  });
});
