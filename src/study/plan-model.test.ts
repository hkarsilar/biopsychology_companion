import { describe, expect, it } from 'vitest';
import { dayOf } from '../practice/store';
import { calendar, dayName, enough, fromQuiz, makePlan, minutesOf, nextRepeat, weekday, type Input, type Plan } from './plan-model';

const monday = dayOf(new Date(2027, 3, 5));
const lessons = Array.from({ length: 22 }, (_, k) => ({ n: `${1 + Math.floor(k / 6)}.${1 + (k % 6)}`, minutes: 25 }));
const input = (more: Partial<Input> = {}): Input => ({ today: monday, exam: monday + 35, lessons, days: [1, 2, 3, 4, 5], minutes: 60, read: {}, reps: {}, ...more });
const tasks = (p: Plan, kind: string) => p.days.flatMap((d) => d.tasks.filter((t) => t.kind === kind).map((t) => ({ ...t, day: d.day })));

describe('the study plan', () => {
  it('knows the days of the week', () => {
    expect(weekday(monday)).toBe(1);
    expect(weekday(monday + 6)).toBe(0);
    expect(dayName(monday)).toBe('Mon 5 Apr');
  });

  it('reads every lesson once and in order, and stops before the last day', () => {
    const p = makePlan(input());
    const read = tasks(p, 'read');
    expect(read.map((t) => t.lesson)).toEqual(lessons.map((l) => l.n));
    expect(p.left).toEqual([]);
    // Through after about three quarters of the time
    expect(read.at(-1)!.day).toBeLessThanOrEqual(monday + 28);
  });

  it('uses only the chosen days, and not more time than there is', () => {
    const p = makePlan(input({ days: [2, 6], minutes: 90 }));
    expect(new Set(p.days.map((d) => weekday(d.day)))).toEqual(new Set([2, 6]));
    for (const d of makePlan(input()).days) if (!d.tasks.some((t) => t.kind === 'mock')) expect(minutesOf(d)).toBeLessThanOrEqual(65);
  });

  it('repeats a lesson with growing gaps', () => {
    const p = makePlan(input({ days: [0, 1, 2, 3, 4, 5, 6] }));
    const first = tasks(p, 'repeat').filter((t) => t.lesson === '1.1');
    const days = [monday, ...first.map((t) => t.day)];
    const gaps = days.slice(1).map((d, k) => d - days[k]!);
    expect(gaps).toHaveLength(3);
    expect(gaps[1]).toBeGreaterThan(gaps[0]!);
    expect(gaps[2]).toBeGreaterThan(gaps[1]!);
    expect(first.map((t) => t.nth)).toEqual([0, 1, 2]);
    // Close to the exam, only one repeat still fits
    expect(nextRepeat(monday, 0, monday + 2)).toBe(monday + 1);
    expect(nextRepeat(monday + 1, 1, monday + 2)).toBeNull();
    expect(nextRepeat(monday, 3, monday + 50)).toBeNull();
  });

  it('puts two mock exams before the exam', () => {
    const p = makePlan(input());
    expect(tasks(p, 'mock').map((t) => monday + 35 - t.day)).toEqual([10, 4]);
    expect(tasks(makePlan(input({ exam: monday + 7 })), 'mock')).toHaveLength(1);
    expect(tasks(makePlan(input({ exam: monday + 14 })), 'mock')).toHaveLength(1);
    expect(tasks(makePlan(input({ exam: monday + 2 })), 'mock')).toHaveLength(0);
  });

  it('fills quiet days at the end with a quiz about everything', () => {
    const p = makePlan(input({ days: [0, 1, 2, 3, 4, 5, 6] }));
    const last = tasks(p, 'read').at(-1)!.day;
    const mix = tasks(p, 'mix');
    expect(mix.length).toBeGreaterThan(1);
    for (const t of mix) expect(t.day).toBeGreaterThan(last);
    for (const d of p.days) expect(d.tasks.length).toBeGreaterThan(1);
  });

  it('keeps the list of today while things are ticked off', () => {
    const before = makePlan(input()).days[0]!;
    const n = before.tasks.find((t) => t.kind === 'read')!.lesson!;
    const after = makePlan(input({ read: { [n]: monday } })).days[0]!;
    expect(after.tasks.map((t) => [t.kind, t.lesson])).toEqual(before.tasks.map((t) => [t.kind, t.lesson]));
    expect(after.tasks.filter((t) => t.done).map((t) => t.lesson)).toEqual([n]);
    // Something that was not on the list is added, and it does not come again
    const more = makePlan(input({ read: { '3.3': monday } }));
    expect(more.days[0]!.tasks.find((t) => t.lesson === '3.3')).toMatchObject({ kind: 'read', done: true });
    expect(tasks(more, 'read').filter((t) => t.lesson === '3.3')).toHaveLength(1);
  });

  it('moves the rest when days were missed, and loses nothing', () => {
    const late = makePlan(input({ today: monday + 14, read: { '1.1': monday } }));
    expect(tasks(late, 'read')).toHaveLength(21);
    expect(late.days[0]!.tasks.some((t) => t.kind === 'repeat' && t.lesson === '1.1')).toBe(true);
  });

  it('says so when the time is too short', () => {
    const tight = input({ exam: monday + 8, minutes: 30 });
    expect(makePlan(tight).left.length).toBeGreaterThan(5);
    const m = enough(tight)!;
    expect(m).toBeGreaterThan(60);
    expect(makePlan({ ...tight, minutes: m }).left).toEqual([]);
    expect(enough(input({ exam: monday + 2 }))).toBeNull();
    expect(makePlan(input({ exam: monday })).days).toEqual([]);
    expect(makePlan(input({ days: [] })).days).toEqual([]);
  });

  it('works for every start and every rhythm', () => {
    for (let len = 1; len < 70; len += 3)
      for (const days of [[1], [0, 6], [1, 3, 5], [0, 1, 2, 3, 4, 5, 6]])
        for (const minutes of [20, 45, 120]) {
          const p = makePlan(input({ exam: monday + len, days, minutes }));
          const read = tasks(p, 'read');
          expect(read.length + p.left.length).toBe(22);
          for (const r of tasks(p, 'repeat')) expect(read.find((t) => t.lesson === r.lesson)!.day).toBeLessThan(r.day);
          for (const d of p.days) expect(d.day).toBeLessThan(monday + len);
        }
  });

  it('counts a quiz with three answers as a repeat', () => {
    const q = (id: string, last: number) => [id, { last }] as const;
    expect(fromQuiz(Object.fromEntries([q('2.3-a', 9), q('2.3-b', 9), q('2.3-c', 9), q('2.4-a', 9), q('2.4-b', 8), q('2.4-c', 9)]))).toEqual({ '2.3': [9] });
  });

  it('writes a calendar file that calendars can read', () => {
    const p = makePlan(input({ exam: monday + 7 }));
    const text = calendar(p, (t) => `${t.kind} ${t.lesson ?? ''}, “long enough to need a second line”; with a comma`, { day: monday + 7, title: 'Midterm' }, new Date(Date.UTC(2027, 3, 5, 9)));
    const lines = text.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    for (const l of lines) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(p.days.length + 1);
    expect(text).toContain('DTSTART;VALUE=DATE:20270405');
    expect(text).toContain('DTSTAMP:20270405T090000Z');
    expect(text.replace(/\r\n /g, '')).toContain('second line”\\; with a comma\\nread');
    expect(new Set(lines.filter((l) => l.startsWith('UID:'))).size).toBe(p.days.length + 1);
  });
});
