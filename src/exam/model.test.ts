import { describe, expect, it } from 'vitest';
import { aboutChanges, aboutDate, aboutGuess, aboutTime, begin, changes, checkPlan, choices, choose, clock, daysTo, findWords, fits, isDone, loadSets, optionsOf, outcomes, parseDraft, parseLast, pickOf, SIZES, spoken, weakest, words, type Size } from './model';

const seeded = (s = 1) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe('a mock exam', () => {
  it('has the format that it promises', async () => {
    for (const size of Object.keys(SIZES) as Size[])
      for (const letters of choices(size)) {
        const set = await loadSets('final', letters);
        const d = begin('final', size, letters, set, seeded());
        const n = 30 * letters.length;
        expect(Object.keys(d.places)).toHaveLength(n);
        expect(d.order).toHaveLength(n + (SIZES[size].essays ? 2 * letters.length : 0));
        expect(new Set(d.order).size).toBe(d.order.length);
        expect(fits(d, set)).toBe(true);
      }
    expect(choices('whole').map((c) => c.join(''))).toEqual(['ab', 'bc', 'ac']);
  });

  it('puts the right answer at every place about equally often', async () => {
    const set = await loadSets('midterm', ['a']);
    const n = [0, 0, 0, 0];
    for (let s = 1; s <= 40; s++) for (const p of Object.values(begin('midterm', 'half', ['a'], set, seeded(s * 977)).places)) n[p.indexOf(0)]!++;
    for (const x of n) expect(x / 1200).toBeCloseTo(0.25, 1);
  });

  it('remembers each change of an answer, and counts the last one', async () => {
    const set = await loadSets('midterm', ['b']);
    const d = begin('midterm', 'half', ['b'], set, seeded());
    const [a, b, c, e] = d.order as [string, string, string, string];
    for (const o of [2, 2, 0]) choose(d, a, o);
    for (const o of [0, 3]) choose(d, b, o);
    for (const o of [1, 2]) choose(d, c, o);
    choose(d, e, 0);
    expect(d.picks[a]).toEqual([2, 0]);
    expect(pickOf(d, a)).toBe(0);
    expect(isDone(d, d.order[4]!)).toBe(false);
    const list = outcomes(d, set);
    expect(list).toHaveLength(30);
    expect(list.filter((o) => o.ok).map((o) => o.n)).toEqual([1, 4]);
    expect(changes(list)).toEqual({ better: 1, worse: 1, same: 1 });
    expect(aboutChanges({ better: 2, worse: 1, same: 0 })).toMatch(/^You changed 3 answers: 2 from wrong to right and 1 from right to wrong\. So it paid off/);
    expect(aboutChanges({ better: 0, worse: 0, same: 0 })).toBe('You did not change any answer.');
    expect(optionsOf(list[0]!.q)[0]).toBe(list[0]!.q.right);
    for (let i = 0; i < 50; i++) choose(d, a, i % 4);
    expect(d.picks[a]!.length).toBeLessThanOrEqual(30);
    expect(d.picks[a]![0]).toBe(2);
  });

  it('counts an essay as answered when there are some words', async () => {
    const set = await loadSets('midterm', ['a']);
    const d = begin('midterm', 'half', ['a'], set, seeded());
    const id = d.order.at(-1)!;
    expect(isDone(d, id)).toBe(false);
    d.texts[id] = 'The heart beats faster because';
    expect(isDone(d, id)).toBe(true);
    expect(words('  one  two\nthree ')).toBe(3);
    expect(words(' ')).toBe(0);
  });

  it('reads its own draft back, and nothing that is broken', async () => {
    const set = await loadSets('final', ['c']);
    const d = begin('final', 'half', ['c'], set, seeded());
    choose(d, d.order[0]!, 1);
    expect(parseDraft(JSON.stringify(d))).toEqual(d);
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft('{')).toBeNull();
    for (const bad of [{ v: 2 }, { exam: 'x' }, { letters: ['a', 'b'] }, { letters: ['z'] }, { at: 99 }, { order: [] }, { picks: { x: [7] } }, { places: { x: [0, 1, 1, 3] } }, { total: null }]) expect(parseDraft(JSON.stringify({ ...d, ...bad })), JSON.stringify(bad)).toBeNull();
    expect(fits(d, await loadSets('final', ['a']))).toBe(false);
    const last = { draft: d, at: 1000, given: { [set.essays[0]!.id]: [2, null, 0] } };
    expect(parseLast(JSON.stringify(last))).toEqual(last);
    for (const bad of [{ draft: null }, { draft: { ...d, v: 2 } }, { at: '1' }, { given: null }, { given: { e: ['<b>'] } }]) expect(parseLast(JSON.stringify({ ...last, ...bad })), JSON.stringify(bad)).toBeNull();
    expect(parseLast(null)).toBeNull();
  });
});

describe('what the answers tell', () => {
  const q = (lesson: string) => ({ id: lesson, lesson, q: '', right: '', wrong: ['', '', ''] as [string, string, string], explain: '' });
  const o = (lesson: string, ok: boolean, secs = 30) => ({ q: q(lesson), n: 1, pick: ok ? 0 : 1, ok, trail: [], flagged: false, secs });
  it('finds the weakest lessons first', () => {
    expect(weakest([o('2.3', true), o('2.3', false), o('10.1', false), o('1.1', true), o('4.2', false), o('4.2', false)]).map((l) => l.lesson)).toEqual(['4.2', '10.1', '2.3']);
  });
  it('compares the guess with the result', () => {
    expect(aboutGuess(null, 20, 30)).toBe('');
    expect(aboutGuess(21, 20, 30)).toMatch(/know very well/);
    expect(aboutGuess(12, 20, 30)).toMatch(/more than you think/);
    expect(aboutGuess(28, 20, 30)).toMatch(/felt right/);
  });
  it('says something about the time', () => {
    expect(aboutTime([])).toBe('');
    expect(aboutTime([o('1.1', true, 20), o('1.1', false, 100)])).toMatch(/took you 20 seconds on average, and a wrong one 2 minutes\. This is normal/);
    expect(aboutTime([o('1.1', true, 60), o('1.1', false, 20)])).toMatch(/quick when you were wrong/);
    expect(aboutTime([o('1.1', true, 60)])).toBe('You took 60 seconds for a question on average.');
  });
  it('writes times for the clock and for a sentence', () => {
    expect([0, 65, 3600, 3725].map(clock)).toEqual(['0:00', '1:05', '1:00:00', '1:02:05']);
    expect([1, 89, 90, 600].map(spoken)).toEqual(['1 second', '89 seconds', '2 minutes', '10 minutes']);
  });
  it('counts the days to the exam', () => {
    const now = new Date(2027, 2, 27, 23, 30);
    expect(daysTo('2027-03-29', now)).toBe(2);
    expect(daysTo('2027-03-27', now)).toBe(0);
    expect(aboutDate(13, 22)).toBe('13 days to go. If you look at 2 lessons each day, you see all 22 and have two days left for a mock exam.');
    expect(aboutDate(60, 22)).toMatch(/one lesson each day/);
    expect(aboutDate(1, 22)).toMatch(/^1 day to go\. Do not start anything new/);
    expect(aboutDate(-1, 22)).toMatch(/is over/);
  });
  it('finds the words of a point in a text', () => {
    const text = 'Sodium channels open. The sodium-potassium pump, pseudosodium, Na⁺ (sodium).';
    expect(findWords(text, ['sodium']).map(([a, b]) => text.slice(a, b))).toEqual(['Sodium', 'sodium', 'sodium']);
    expect(findWords('It depolarises to −40 mV.', ['depolar', '−40']).map(([a, b]) => 'It depolarises to −40 mV.'.slice(a, b))).toEqual(['depolarises', '−40']);
    expect(findWords('G protein (x)', ['g protein', '(x)'])).toEqual([[0, 9], [10, 13]]);
    expect(findWords('synaptic', ['synap', 'synaptic'])).toEqual([[0, 8]]);
  });
  it('checks a plan', () => {
    expect(checkPlan(['a', 'c', 'x'], ['a', 'b', 'c'], ['x', 'y'])).toEqual({ extra: ['x'], missing: ['b'], inOrder: true });
    expect(checkPlan(['c', 'a', 'b'], ['a', 'b', 'c'], ['x']).inOrder).toBe(false);
  });
});
