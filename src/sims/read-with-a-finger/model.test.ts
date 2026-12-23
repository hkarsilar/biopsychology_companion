import { describe, expect, it } from 'vitest';
import { answer, BRAILLE, emboss, likeness, WORDS, type Fibre, type Script } from './model';

const alike = (w: string, s: Script, tall: number, f: Fibre) => {
  const p = emboss(w, s, tall);
  return likeness(p.z, answer(p, f).z);
};

describe('reading with one fibre', () => {
  it('knows every letter of every word, in both scripts', () => {
    for (const w of WORDS) for (const s of ['letters', 'braille'] as const) expect(emboss(w, s, 6).z.reduce((a, b) => a + b, 0)).toBeGreaterThan(50);
    expect(BRAILLE.C).toEqual([1, 4]);
  });
  it('Merkel draws the letters, Meissner blurs them, the Pacinian corpuscle knows only that something is there', () => {
    const [me, mi, pa] = (['merkel', 'meissner', 'pacini'] as const).map((f) => alike('BOAT', 'letters', 6, f));
    expect(me).toBeGreaterThan(0.75);
    expect(mi).toBeLessThan(me - 0.1);
    expect(pa).toBeLessThan(0.4);
  });
  it('small print is lost', () => {
    expect(alike('BEAR', 'letters', 2.5, 'merkel')).toBeLessThan(alike('BEAR', 'letters', 7, 'merkel') - 0.1);
  });
  it('different words give different pictures', () => {
    const a = answer(emboss('BOAT', 'braille', 5), 'merkel').z;
    const b = answer(emboss('COAT', 'braille', 5), 'merkel').z;
    expect(likeness(a, b)).toBeLessThan(0.95);
  });
});
