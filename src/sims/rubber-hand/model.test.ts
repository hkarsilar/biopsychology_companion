import { describe, expect, it } from 'vitest';
import { Belief, fits, LONG, type Lies } from './model';

const after = (delay: number, lies: Lies = 'like', t = LONG) => {
  const b = new Belief();
  for (let i = 0; i < t * 10; i++) b.step(0.1, delay, lies, true);
  return b;
};
describe('rubber hand', () => {
  it('strokes at the same moment make it yours, strokes with a delay do not', () => {
    expect(after(0).answer).toBeGreaterThan(1.5);
    expect(after(0.7).answer).toBeLessThan(-2);
    expect(fits(0.3)).toBeGreaterThan(0.4);
  });
  it('it needs some seconds', () => {
    expect(after(0, 'like', 3).answer).toBeLessThan(0);
    expect(after(0, 'like', 25).answer).toBeGreaterThan(0);
  });
  it('a turned hand or a block of wood does not work', () => {
    expect(after(0, 'turned').answer).toBeLessThan(-1);
    expect(after(0, 'block').answer).toBeLessThan(-1);
  });
  it('the hand moves some centimetres in the mind, but not all the way', () => {
    expect(after(0).drift).toBeGreaterThan(2.5);
    expect(after(0).drift).toBeLessThan(5);
  });
  it('the hammer scares the owner more', () => expect(after(0).scare()).toBeGreaterThan(after(0.7).scare() * 4));
});
