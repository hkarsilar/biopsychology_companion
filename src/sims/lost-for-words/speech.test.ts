import { describe, expect, it } from 'vitest';
import { obey, ORDERS, reaches, repeat, seeded, slip, speak } from './speech';

const S = 'Yesterday my brother was walking to the market because he wanted to buy a kettle.';
describe('aphasia', () => {
  it('says a sentence as it is without damage', () => expect(speak(S, 'none').text).toBe(S));
  it('Broca: slow, no small words, but the right content words', () => {
    const { text, speed } = speak(S, 'broca');
    expect(speed).toBeLessThan(50);
    expect(text).not.toMatch(/\b(was|to|the|my|because)\b/i);
    for (const w of ['yesterday', 'brother', 'walk', 'market', 'kettle']) expect(text.toLowerCase()).toContain(w);
  });
  it('Wernicke: fast, keeps the small words, loses most content', () => {
    const { text, speed } = speak(S, 'wernicke');
    expect(speed).toBeGreaterThan(140);
    expect(text).toMatch(/\b(was|to|the)\b/);
    const kept = ['yesterday', 'brother', 'walking', 'market', 'wanted', 'kettle'].filter((w) => text.toLowerCase().includes(w));
    expect(kept.length).toBeLessThan(3);
  });
  it('conduction: worse when repeating than when speaking', () => {
    const own = speak(S, 'bundle').text.toLowerCase();
    const again = repeat(S, 'bundle').text.toLowerCase();
    expect(own).toContain('kettle');
    expect(again).toContain('comes out wrong');
    expect(repeat(S, 'bundle').speed).toBeLessThan(speak(S, 'bundle').speed);
  });
  it('gives the same answer to the same sentence, and copes with odd input', () => {
    expect(speak(S, 'wernicke')).toEqual(speak(S, 'wernicke'));
    expect(speak('', 'broca').text).toBe('…');
    expect(speak('!!!', 'wernicke').text).toBe('…');
    expect(speak('the', 'broca').text).toBe('The.');
    expect(speak('Çok güzel, naar huis!', 'broca').text.length).toBeGreaterThan(5);
  });
  it('understands orders as each patient would', () => {
    expect(ORDERS.map((o) => obey(o, 'broca').ok)).toEqual([true, true, false]);
    expect(ORDERS.map((o) => obey(o, 'wernicke').ok)).toEqual([false, false, false]);
    expect(ORDERS.map((o) => obey(o, 'bundle').ok)).toEqual([true, true, true]);
    expect([reaches('none'), reaches('broca'), reaches('bundle'), reaches('wernicke')]).toEqual([4, 3, 2, 1]);
  });
  it('slips change a word but keep it readable', () => {
    const r = seeded('x');
    for (const w of ['kettle', 'market', 'yesterday', 'umbrella']) expect(slip(w, r)).not.toBe(w);
  });
});
