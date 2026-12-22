import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { rng } from '../shared/canvas';
import { BREAK, many, NORMAL } from './model';

describe('no gut feeling', () => {
  it('decides quickly and well with a feeling, and hardly at all without one', () => {
    const f = (feeling: number, care: number) => many({ feeling, care }, rng(3));
    if (process.env.OUT) writeFileSync(process.env.OUT, [0, 0.2, 0.4, 0.7, 1].map((g) => [0, 0.25, 0.5, 0.75, 1].map((c) => { const m = f(g, c); return `feel ${g} care ${c}: middle ${m.middle.toFixed(1)} fav ${m.favourite.toFixed(2)} never ${m.never.toFixed(2)}`; }).join('\n')).join('\n\n'));
    const ok = many(NORMAL, rng(3));
    expect(ok.middle).toBeLessThan(12);
    expect(ok.favourite).toBeGreaterThan(0.7);
    const numb = f(0, 0.5);
    expect(numb.middle).toBeGreaterThan(2.5 * ok.middle);
    expect(numb.never).toBeGreaterThan(0.25);
    expect(numb.favourite).toBeLessThan(0.35);
    // Being hasty saves the lunch break, but then any dish may win
    expect(f(0, 0).middle).toBeLessThan(6);
    expect(Math.max(...numb.times)).toBe(BREAK);
  });
});
