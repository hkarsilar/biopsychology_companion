import { describe, expect, it } from 'vitest';
import { coreChapters } from '../data/chapters';
import { fits, NUMBERS, readNumbers, written } from './numbers';
import { PRACTICE_PARTS } from './parts';
import type { Question } from './question';
import { answered, kindOf, loadBank, others, PICTURES, round, sameOrder, sameSet, verdict } from './quiz-model';
import type { QuizState } from './store';

/** Always the same row of random numbers */
function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lessons = new Set(coreChapters.flatMap((c) => c.lessons.map((l) => l.n)));

describe('calculations', () => {
  it('gives clean text and an answer that counts as right, whatever the numbers', () => {
    const wrong: string[] = [];
    for (const n of NUMBERS) {
      expect(lessons.has(n.lesson), n.q).toBe(true);
      const r = dice(7);
      const texts = new Set<string>();
      for (let i = 0; i < 400; i++) {
        const s = n.make(r);
        texts.add(s.q);
        const t = `${s.q} ${s.explain}`;
        if (!Number.isFinite(s.answer)) wrong.push(`${n.q}: ${s.answer}`);
        if (/NaN|undefined|Infinity|\d\.\d{6,}|−−|[—"']|  | -\d/.test(t)) wrong.push(`${n.q}: ${t}`);
        if (!fits(written(s.answer), s.answer, s.within)) wrong.push(`${n.q}: ${written(s.answer)} is not ${s.answer}`);
        if (fits(String(s.answer * 1.3 + 3.37), s.answer, s.within)) wrong.push(`${n.q}: too generous`);
      }
      expect(texts.size, n.q).toBeGreaterThanOrEqual(5);
    }
    expect([...new Set(wrong)]).toEqual([]);
  });

  it('knows a few answers', () => {
    const nernst = NUMBERS.find((n) => n.q === 'Equilibrium potential')!;
    // Potassium, 3 outside and 100 inside: 61.5 × log10(0.03)
    expect(nernst.make(() => 0).answer).toBeCloseTo(-93.7, 1);
    const learn = NUMBERS.find((n) => n.q === 'One step of learning')!;
    // Weight 0.2, rate 0.1, input 1, was silent and should have fired
    expect(learn.make(() => 0).answer).toBeCloseTo(0.3, 6);
  });

  it('reads numbers as people type them', () => {
    expect(readNumbers('-89 mV')).toEqual([-89]);
    expect(readNumbers('−89,5')).toEqual([-89.5]);
    expect(readNumbers(' .5')).toEqual([0.5]);
    expect(readNumbers('400 000 neurons')).toEqual([400000]);
    expect(readNumbers('1,200,000')).toEqual([1200000]);
    expect(readNumbers('400.000')).toEqual([400, 400000]);
    expect(readNumbers('about 12')).toEqual([12]);
    expect(readNumbers('no idea')).toEqual([]);
    expect(fits('0,012', 0.012, 0.001)).toBe(true);
    expect(fits('12', 12.4, 0.2)).toBe(false);
  });
});

describe('a round', async () => {
  const pool = (await Promise.all(coreChapters.map((c) => loadBank(c.n!)))).flat();
  const chapter4 = pool.filter((q) => q.lesson.startsWith('4.'));
  const topic = (q: Question) => (q.kind === 'name' || q.kind === 'point' ? q.part : q.id);

  it('has unique questions in every lesson', () => {
    expect(new Set(pool.map((q) => q.id)).size).toBe(pool.length);
    expect(new Set(pool.map((q) => q.lesson))).toEqual(lessons);
    for (const q of pool) expect(q.id.split('-')[0]).toBe(q.lesson);
  });

  it('is as long as asked, without repeats, and spread over the lessons', () => {
    for (let s = 1; s < 60; s++) {
      const r = round(pool, {}, 20, dice(s));
      expect(r.length).toBe(20);
      expect(new Set(r.map((q) => q.id)).size).toBe(20);
      expect(new Set(r.map((q) => q.lesson)).size).toBeGreaterThanOrEqual(18);
      expect(r.filter((q) => kindOf(q) === 'words').length).toBeLessThanOrEqual(4);
      const c = round(chapter4, {}, 10, dice(s));
      expect(c.length).toBe(10);
      expect(c.filter((q) => kindOf(q) === 'picture').length).toBeLessThanOrEqual(4);
      expect(new Set(c.map(topic)).size).toBe(10);
    }
  });

  it('begins with what you missed, but fills at most half of the round with it', () => {
    const state: Record<string, QuizState> = {};
    chapter4.slice(0, 30).forEach((q, i) => (state[q.id] = { right: i < 20 ? 0 : 1, wrong: i < 20 ? 1 : 0, ok: i >= 20, last: 100 }));
    for (let s = 1; s < 30; s++) {
      const r = round(chapter4, state, 10, dice(s));
      const missed = r.filter((q) => state[q.id] && !state[q.id].ok).length;
      expect(missed).toBe(5);
      expect(r.slice(0, 5).every((q) => state[q.id] && !state[q.id].ok)).toBe(true);
      expect(r.filter((q) => state[q.id]?.ok).length).toBe(0);
    }
  });

  it('takes what there is when the choice is small', () => {
    const few = pool.filter((q) => q.lesson === '2.2' && kindOf(q) === 'number');
    expect(round(few, {}, 10, dice(1)).length).toBe(few.length);
    const words = pool.filter((q) => kindOf(q) === 'words');
    expect(round(words, {}, 10, dice(1)).length).toBe(10);
    expect(round([], {}, 10, dice(1))).toEqual([]);
  });
});

describe('pictures', () => {
  it('asks two questions about each part, and gives three other names', () => {
    expect(PICTURES.length).toBe(2 * PRACTICE_PARTS.length);
    for (const p of PRACTICE_PARTS) {
      const o = others(p, dice(3));
      expect(new Set([p.id, ...o.map((x) => x.id)]).size).toBe(4);
    }
    for (const q of PICTURES) expect(q.q).not.toMatch(/the (Broca|Wernicke|area)|undefined/);
  });
});

describe('answers', () => {
  it('compares sets and orders', () => {
    expect(sameSet(['b', 'a'], ['a', 'b'])).toBe(true);
    expect(sameSet(['a'], ['a', 'b'])).toBe(false);
    expect(sameSet(['a', 'c'], ['a', 'b'])).toBe(false);
    expect(sameOrder(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameOrder(['b', 'a'], ['a', 'b'])).toBe(false);
  });
  it('counts right and wrong, and remembers the last time', () => {
    const a = answered(undefined, false, 10);
    expect(a).toEqual({ right: 0, wrong: 1, ok: false, last: 10 });
    expect(answered(a, true, 12)).toEqual({ right: 1, wrong: 1, ok: true, last: 12 });
  });
  it('says something about being sure only after ten answers', () => {
    expect(verdict({ sure: [0, 0], unsure: [0, 0] })).toMatch(/After ten answers/);
    expect(verdict({ sure: [5, 10], unsure: [1, 3] })).toMatch(/sure when you should not/);
    expect(verdict({ sure: [6, 6], unsure: [9, 10] })).toMatch(/more than you think/);
    expect(verdict({ sure: [19, 20], unsure: [3, 8] })).toMatch(/very well/);
    expect(verdict({ sure: [12, 13], unsure: [0, 0] })).toMatch(/habit/);
  });
});
