import { describe, expect, it } from 'vitest';
import { coreChapters } from '../data/chapters';
import { codeOf, infoOf } from '../sims/shared/brain/regions';
import { blank, CARDS } from './cards';
import { coming, count, future, grade, pile, putBack, recall, sitting, WAIT } from './leitner';
import { PRACTICE_PARTS } from './parts';
import { dayOf, empty, merge, mergeOpen, parse, type CardState } from './store';

const lessons = new Set(coreChapters.flatMap((c) => c.lessons.map((l) => l.n)));

describe('the boxes', () => {
  it('moves a known card up, one box at a time, and waits longer each time', () => {
    let s: CardState | undefined;
    const boxes: number[] = [];
    let day = 100;
    for (let i = 0; i < 6; i++) {
      s = grade(s, true, day);
      boxes.push(s.box);
      expect(s.due - day).toBe(WAIT[s.box - 1]);
      day = s.due;
    }
    expect(boxes).toEqual([2, 3, 4, 5, 5, 5]);
    expect(s!.seen).toBe(6);
  });
  it('sends a card that you miss back to the first box, due today', () => {
    const s = grade({ box: 4, due: 10, seen: 5, last: 3 }, false, 10);
    expect(s).toEqual({ box: 1, due: 10, seen: 6, last: 10 });
  });
  it('finds what is due, low boxes first, and what is new', () => {
    const cards = { a: { box: 3, due: 9, seen: 2, last: 6 }, b: { box: 1, due: 10, seen: 1, last: 10 }, c: { box: 2, due: 11, seen: 1, last: 10 } };
    expect(pile(['a', 'b', 'c', 'd'], cards, 10)).toEqual({ due: ['b', 'a'], fresh: ['d'] });
    expect(count(['a', 'b', 'c', 'd'], cards)).toEqual([1, 1, 1, 1, 0, 0]);
    expect(coming(Object.values(cards), 10, 3)).toEqual([2, 1, 0]);
  });
  it('spreads new cards between the old ones and never repeats a card', () => {
    const due = Array.from({ length: 12 }, (_, i) => `d${i}`);
    const fresh = Array.from({ length: 30 }, (_, i) => `n${i}`);
    const s = sitting({ due, fresh }, 6);
    expect(s).toHaveLength(18);
    expect(new Set(s).size).toBe(18);
    const at = s.map((id, i) => (id[0] === 'n' ? i : -1)).filter((i) => i >= 0);
    expect(Math.max(...at.slice(1).map((x, i) => x - at[i]))).toBeLessThanOrEqual(4);
    expect(s.filter((id) => id[0] === 'd')).toEqual(due);
    expect(sitting({ due: Array(80).fill('x'), fresh }, 10)).toHaveLength(60);
  });
  it('brings a missed card back after a few others', () => {
    expect(putBack(['a', 'b', 'c', 'd', 'e'], 'x')).toEqual(['a', 'b', 'c', 'd', 'x', 'e']);
    expect(putBack([], 'x')).toEqual(['x']);
  });
  it('forgets less when you keep to the boxes', () => {
    expect(recall(3, 3)).toBeCloseTo(0.9);
    expect(recall(3, 0)).toBe(1);
    const states = [grade(undefined, true, 50), grade(undefined, false, 50)];
    const { stop, keep } = future(states, 50, 30);
    expect(stop[0]).toBeCloseTo(2);
    expect(stop[30]).toBeLessThan(0.2);
    expect(keep[30]).toBeGreaterThan(1.7);
    for (let d = 1; d <= 30; d++) {
      expect(stop[d]).toBeLessThan(stop[d - 1]);
      expect(keep[d]).toBeGreaterThanOrEqual(stop[d]);
    }
  });
});

describe('stored progress', () => {
  const some = { ...empty(), cards: { 'w:axon': { box: 2, due: 11, seen: 3, last: 10 } }, quiz: { q1: { right: 1, wrong: 2, ok: true, last: 9 } }, tally: { sure: [3, 4] as [number, number], unsure: [1, 3] as [number, number] } };
  it('survives a trip through a file', () => expect(parse(JSON.stringify(some))).toEqual(some));
  it('refuses other files and leaves out broken entries', () => {
    expect(parse('hello')).toBeNull();
    expect(parse('{"v":2}')).toBeNull();
    expect(parse('null')).toBeNull();
    const p = parse(JSON.stringify({ v: 1, cards: { a: { box: 9, due: 1, seen: 1, last: 1 }, b: { box: 1, due: 1, seen: 1, last: 1, extra: '<b>' } }, quiz: { q: null }, tally: { sure: [5, 2] } }))!;
    expect(Object.keys(p.cards)).toEqual(['b']);
    expect(p.cards.b).not.toHaveProperty('extra');
    expect(p.quiz).toEqual({});
    expect(p.tally.sure).toEqual([0, 0]);
  });
  it('lets the newest answer win when two histories meet', () => {
    const other = parse(JSON.stringify({ v: 1, cards: { 'w:axon': { box: 1, due: 12, seen: 4, last: 12 }, 'w:soma': { box: 1, due: 1, seen: 1, last: 1 } } }))!;
    for (const m of [merge(some, other), merge(other, some)]) {
      expect(m.cards['w:axon'].box).toBe(1);
      expect(Object.keys(m.cards)).toHaveLength(2);
      expect(m.tally).toEqual(some.tally);
      expect(m.quiz.q1.right).toBe(1);
    }
  });
  it('keeps mock exams, essays and exam dates, and joins them without doubles', () => {
    const run = { exam: 'final' as const, sets: 'ab', at: 1000, right: 41, of: 60, guess: 45, secs: 5000, essays: { e1: 7 } };
    const a = { ...empty(), exams: [run], essays: { t: { marks: 6, last: 3 } }, dates: { final: '2027-05-28' } };
    expect(parse(JSON.stringify(a))).toEqual(a);
    // An old file knows nothing about exams
    expect(parse('{"v":1,"cards":{}}')).toEqual(empty());
    const p = parse(JSON.stringify({ v: 1, exams: [{ ...run, right: 61 }, { ...run, sets: 'x' }, { ...run, guess: 'many', essays: { e1: 11, '<b>': 3 } }, null], essays: { t: { marks: 12, last: 1 } }, dates: { final: 'soon', party: '2027-05-28' } }))!;
    expect(p.exams).toEqual([{ ...run, guess: null, essays: {} }]);
    expect(p.essays).toEqual({});
    expect(p.dates).toEqual({});
    const b = { ...empty(), exams: [{ ...run, essays: { e1: 7, e2: 9 } }, { ...run, at: 500 }], essays: { t: { marks: 8, last: 4 } }, dates: { midterm: '2027-04-29' } };
    for (const m of [merge(a, b), merge(b, a)]) {
      expect(m.exams.map((e) => [e.at, Object.keys(e.essays).length])).toEqual([[500, 1], [1000, 2]]);
      expect(m.essays.t).toEqual({ marks: 8, last: 4 });
      expect(m.dates).toEqual({ midterm: '2027-04-29', final: '2027-05-28' });
    }
  });
  it('keeps the study plan, and joins two of them', () => {
    const plan = { exam: 'final' as const, days: [2, 4], minutes: 45, read: { '5.1': 10, '5.2': 12 }, reps: { '5.1': [11, 14] } };
    const a = { ...empty(), plan };
    expect(parse(JSON.stringify(a))).toEqual(a);
    expect(parse(JSON.stringify({ v: 1, plan: { exam: 'x', days: [9, 1, 1, 'a'], minutes: 1e9, read: { '5.1': -1, x: 3 }, reps: { '5.1': 'no' } } }))!.plan).toEqual({ ...empty().plan, days: [1] });
    const b = { ...empty(), plan: { ...plan, minutes: 90, read: { '5.1': 8, '6.1': 20 }, reps: { '5.1': [14, 20] } } };
    expect(merge(a, b).plan).toEqual({ ...plan, minutes: 90, read: { '5.1': 8, '5.2': 12, '6.1': 20 }, reps: { '5.1': [11, 14, 20] } });
    expect(merge(a, empty()).plan).toEqual(plan);
    expect(merge(empty(), a).plan).toEqual(plan);
    // Choices without a ticked lesson count, too: more than an untouched plan, less than one that is in use
    const setUp = { ...empty(), plan: { ...empty().plan, exam: 'final' as const, minutes: 30, days: [6] } };
    expect(merge(empty(), setUp).plan).toEqual(setUp.plan);
    expect(merge(setUp, empty()).plan).toEqual(setUp.plan);
    expect(merge(a, setUp).plan).toEqual(plan);
    expect(merge(setUp, a).plan).toEqual(plan);
  });
  it('takes open work along, and never replaces an open exam', () => {
    const mine = { exam: { v: 1 }, last: { at: 5 }, essay: [{ id: 'a', at: 1, text: 'old' }, { id: 'b', at: 9 }] };
    const file = { exam: { v: 2 }, last: { at: 7 }, essay: [{ id: 'a', at: 2, text: 'new' }, { id: 'c', at: 1 }, null] };
    expect(mergeOpen(mine, file)).toEqual({ exam: { v: 1 }, last: { at: 7 }, essay: [{ id: 'a', at: 2, text: 'new' }, { id: 'b', at: 9 }, { id: 'c', at: 1 }] });
    expect(mergeOpen({}, file)).toEqual({ ...file, essay: file.essay.filter(Boolean) });
    expect(mergeOpen(mine, {})).toEqual(mine);
    expect(mergeOpen({ found: { v1: 1, pons: 3 } }, { found: { v1: 2, broca: 1 } })).toEqual({ found: { v1: 2, pons: 3, broca: 1 } });
  });
  it('counts days on the clock of the student', () => {
    expect(dayOf(new Date(2027, 3, 12, 23, 59)) + 1).toBe(dayOf(new Date(2027, 3, 13, 0, 1)));
    // Also over the night when the clocks change
    expect(dayOf(new Date(2027, 2, 29, 12)) - dayOf(new Date(2027, 2, 28, 1))).toBe(1);
  });
});

describe('the cards', () => {
  it('has a unique id and a lesson for every card, in the order of the course', () => {
    expect(CARDS.length).toBeGreaterThan(400);
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
    for (const c of CARDS) for (const l of c.lessons) expect(lessons.has(l), `${c.id} ${l}`).toBe(true);
    const n = CARDS.map((c) => Number(c.lesson));
    expect(n).toEqual([...n].sort((a, b) => a - b));
  });
  it('takes the word out of its meaning', () => {
    expect(blank('Action potentials jump. An action potential is short.', 'Action potential')).toBe('… jump. An … is short.');
    expect(blank('The receptor adapts.', 'Adaptation (of a receptor)')).toBe('The receptor adapts.');
    expect(blank('EEG measures voltage; an electroencephalogram.', 'EEG (electroencephalogram)')).toBe('… measures voltage; an ….');
    for (const c of CARDS) expect(blank(c.meaning, c.word).replace(/[…\s.,;:]/g, '').length, c.id).toBeGreaterThan(12);
  });
  it('knows every picture, and its description does not give the name away', () => {
    expect(new Set(PRACTICE_PARTS.map((p) => p.id)).size).toBe(PRACTICE_PARTS.length);
    for (const p of PRACTICE_PARTS) {
      const name = infoOf(codeOf(p.id))!.name;
      expect(lessons.has(p.lesson)).toBe(true);
      const words = name.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 4 && !['cortex', 'cord', 'lateral', 'inferior', 'superior', 'temporal', 'parietal', 'nerve', 'nucleus', 'primary', 'spinal', 'white', 'anterior'].includes(w));
      for (const w of words) expect(p.where.toLowerCase(), `${p.id}: ${w}`).not.toContain(w);
    }
  });
});
