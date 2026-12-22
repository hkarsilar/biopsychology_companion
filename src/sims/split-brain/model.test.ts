import { describe, expect, it } from 'vitest';
import { answer, CARDS, choices, reason, ROUNDS, truth, WORDS, type Show } from './model';

const show = (o: Partial<Show>): Show => ({ left: 'star', right: 'fish', cut: true, ms: 100, ...o });

describe('split-brain bench', () => {
  it('gives each half its own word after the cut', () => {
    expect(answer(show({}), 'voice').say).toBe('Fish.');
    expect(answer(show({}), 'left-hand').card).toBe('star');
    expect(answer(show({}), 'right-hand').card).toBe('fish');
  });
  it('joins the words in a healthy brain', () => {
    for (const way of ['voice', 'left-hand', 'right-hand'] as const) expect(answer(show({ cut: false }), way).card).toBe('starfish');
    expect(answer(show({ cut: false, left: 'fish', right: 'sun' }), 'voice').say).toBe('Fish and sun.');
  });
  it('cannot name a word on the left, but the left hand finds it', () => {
    const s = show({ left: 'tooth', right: null });
    expect(answer(s, 'voice')).toMatchObject({ card: null, guess: true });
    expect(answer(s, 'left-hand')).toMatchObject({ card: 'tooth', guess: false });
    expect(answer(s, 'right-hand').guess).toBe(true);
    expect(answer(s, 'right-hand').card).not.toBe('tooth');
  });
  it('shows no split when the eyes have time to move', () => {
    expect(answer(show({ ms: 600 }), 'voice').say).toBe('Starfish!');
  });
  it('has a reason for every pair of different words', () => {
    for (const left of WORDS)
      for (const right of WORDS) {
        const r = reason(show({ left, right }));
        expect(r).not.toBe('They go well together.');
        if (left === right) expect(r).toBe('Because that is what I read.');
      }
    expect(reason(show({ right: null }))).toContain('My hand just went there');
  });
  it('has quiz rounds with the right answer among the choices', () => {
    for (const r of ROUNDS) expect(choices(r)).toContain(truth(r));
    expect(ROUNDS.map(truth)).toEqual(['fish', 'star', 'none', 'tooth', 'butterfly', 'sunflower', 'none', 'sun']);
    expect(new Set(CARDS).size).toBe(12);
  });
});
