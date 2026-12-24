/**
 * A study plan that is made anew every day, from today to the exam. Nothing gets "overdue": a day that you miss only moves the rest.
 *
 * The rules: read every lesson once, then repeat it three times from memory with growing gaps, and take a mock exam ten and four days
 * before the exam. How long to wait before you repeat depends on how far away the exam is (Cepeda et al., 2008).
 */

export const MINUTES = { repeat: 8, cards: 5, mix: 12, mock: 75 };
/** The first repeat comes after a tenth of the time that is left, the second after a quarter, the third after half of it. */
export const GAPS = [0.1, 0.25, 0.5];
/** Days before the exam. The early one is only worth it when there is enough time to learn from it. */
const MOCKS = [10, 4];
const EARLY = 18;

export interface Input {
  /** Day numbers, see dayOf() in practice/store.ts */
  today: number;
  exam: number;
  /** In the order in which they are read */
  lessons: { n: string; minutes: number }[];
  /** Days of the week with time to study; 0 is Sunday */
  days: number[];
  /** Time on such a day */
  minutes: number;
  /** When a lesson was read, and when it was repeated */
  read: Record<string, number>;
  reps: Record<string, number[]>;
  /** Days on which a mock exam was handed in */
  mocks?: number[];
  /** Were there flashcards today? A quiz about several lessons? */
  cards?: boolean;
  mixed?: boolean;
}
export type Kind = 'read' | 'repeat' | 'mix' | 'mock' | 'cards';
export interface Task {
  kind: Kind;
  lesson?: string;
  /** For a repeat: the first, second or third one */
  nth?: number;
  minutes: number;
  done: boolean;
}
export interface Day {
  day: number;
  tasks: Task[];
}
export interface Plan {
  days: Day[];
  /** Lessons that do not fit in */
  left: string[];
}

/** 0 is Sunday. Day number 0 was a Thursday. */
export const weekday = (day: number): number => (((day + 4) % 7) + 7) % 7;
export const minutesOf = (d: Day): number => d.tasks.reduce((s, t) => s + t.minutes, 0);

/** The day on which to repeat a lesson, counted from the last time that it was read or repeated; null when it was repeated often enough. */
export function nextRepeat(last: number, done: number, exam: number): number | null {
  if (done >= GAPS.length) return null;
  const day = last + Math.max(1, Math.round(GAPS[done]! * (exam - last)));
  return day < exam ? day : null;
}

/** The study day that is closest to each wish, and no day twice */
function mockDays(study: number[], i: Input): Set<number> {
  const out = new Set<number>();
  for (const before of MOCKS) {
    const want = i.exam - before;
    if (want < i.today || (before === MOCKS[0] && i.exam - i.today < EARLY)) continue;
    const best = study.filter((d) => d < i.exam - 1 && !out.has(d)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want) || a - b)[0];
    if (best !== undefined && Math.abs(best - want) <= 3) out.add(best);
  }
  return out;
}

export function makePlan(i: Input): Plan {
  const { today, exam } = i;
  // The list for today is the one that the day began with. So it does not change while you tick things off.
  const read = new Map(Object.entries(i.read).filter(([, d]) => d < today));
  const reps = new Map(Object.entries(i.reps).map(([n, ds]) => [n, ds.filter((d) => d < today)]));
  const readToday = i.lessons.filter((l) => i.read[l.n] === today).map((l) => l.n);
  const repsToday = i.lessons.filter((l) => i.reps[l.n]?.includes(today) && l.n in i.read).map((l) => l.n);
  const busy = readToday.length + repsToday.length > 0 || (i.mocks ?? []).includes(today);

  const study: number[] = [];
  for (let d = today; d < exam; d++) if (i.days.includes(weekday(d)) || (d === today && busy)) study.push(d);
  const mocks = mockDays(study, i);
  // The last quarter of the time belongs to repeating, and the last day has nothing new
  const readBy = exam - Math.max(2, Math.round((exam - today) / 4));

  const out: Day[] = [];
  for (const day of study) {
    const tasks: Task[] = [];
    let used = 0;
    const add = (t: Omit<Task, 'done'>) => {
      tasks.push({ ...t, done: false });
      used += t.minutes;
    };
    if (mocks.has(day)) add({ kind: 'mock', minutes: MINUTES.mock });

    const due = i.lessons
      .filter((l) => read.has(l.n))
      .map((l) => {
        const done = reps.get(l.n) ?? [];
        return { l, nth: done.length, day: nextRepeat(Math.max(read.get(l.n)!, ...done), done.length, exam) };
      })
      .filter((x): x is typeof x & { day: number } => x.day !== null && x.day <= day)
      .sort((a, b) => a.day - b.day);

    // New lessons: as many as it takes to be through in time, with room for at least one repeat
    const unread = i.lessons.filter((l) => !read.has(l.n));
    if (unread.length && day <= exam - 2 && !mocks.has(day)) {
      const left = Math.max(1, study.filter((d) => d >= day && d <= readBy && !mocks.has(d)).length);
      const pace = unread.reduce((s, l) => s + l.minutes, 0) / left;
      const room = i.minutes - (due.length ? MINUTES.repeat : 0);
      let sum = 0;
      for (const l of unread) {
        if (sum && (sum + l.minutes / 2 > pace || sum + l.minutes > room)) break;
        add({ kind: 'read', lesson: l.n, minutes: l.minutes });
        read.set(l.n, day);
        sum += l.minutes;
      }
    }
    for (const { l, nth } of due) {
      if (used && used + MINUTES.repeat > i.minutes) break;
      add({ kind: 'repeat', lesson: l.n, nth, minutes: MINUTES.repeat });
      reps.set(l.n, [...(reps.get(l.n) ?? []), day]);
    }
    // On a quiet day after the last lesson, there is time for a quiz about everything
    if (tasks.length < 2 && !mocks.has(day) && i.lessons.every((l) => read.has(l.n))) add({ kind: 'mix', minutes: MINUTES.mix });
    add({ kind: 'cards', minutes: MINUTES.cards });

    if (day === today) {
      for (const t of tasks) t.done = t.kind === 'read' ? readToday.includes(t.lesson!) : t.kind === 'repeat' ? repsToday.includes(t.lesson!) : t.kind === 'mock' ? (i.mocks ?? []).includes(today) : t.kind === 'mix' ? !!i.mixed : !!i.cards;
      // What was done today without being on the list counts just as well
      for (const n of readToday)
        if (!tasks.some((t) => t.kind === 'read' && t.lesson === n)) {
          tasks.push({ kind: 'read', lesson: n, minutes: i.lessons.find((l) => l.n === n)!.minutes, done: true });
          read.set(n, today);
        }
      for (const n of repsToday)
        if (!tasks.some((t) => t.kind === 'repeat' && t.lesson === n)) {
          tasks.push({ kind: 'repeat', lesson: n, nth: reps.get(n)?.length ?? 0, minutes: MINUTES.repeat, done: true });
          reps.set(n, [...(reps.get(n) ?? []), today]);
        }
    }
    out.push({ day, tasks });
  }
  return { days: out, left: i.lessons.filter((l) => !read.has(l.n)).map((l) => l.n) };
}

/** How many minutes on each study day would be enough for all lessons; null when even three hours are not. */
export function enough(i: Input): number | null {
  for (let m = 20; m <= 180; m += 5) if (!makePlan({ ...i, minutes: m }).left.length) return m;
  return null;
}

/** A lesson with three or more quiz answers on one day was repeated on that day. */
export function fromQuiz(quiz: Record<string, { last: number }>): Record<string, number[]> {
  const n = new Map<string, number>();
  for (const [id, q] of Object.entries(quiz)) {
    const key = `${id.split('-')[0]}@${q.last}`;
    n.set(key, (n.get(key) ?? 0) + 1);
  }
  const out: Record<string, number[]> = {};
  for (const [key, count] of n)
    if (count >= 3) {
      const [lesson, day] = key.split('@') as [string, string];
      (out[lesson] ??= []).push(Number(day));
    }
  for (const l of Object.values(out)) l.sort((a, b) => a - b);
  return out;
}

const pad = (n: number): string => String(n).padStart(2, '0');
const dateOf = (day: number): Date => new Date(day * 86_400_000);
/** 20270503, as calendars write it */
const compact = (day: number): string => {
  const d = dateOf(day);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
};
/** Mon 3 May */
export const dayName = (day: number, long = false): string => dateOf(day).toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });

const safe = (s: string): string => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
/** Calendar files may have at most 75 bytes on a line; the rest goes to the next one after a space. */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let now = '';
  for (const ch of line) {
    if (bytes.encode(now + ch).length > (out.length ? 74 : 75)) {
      out.push(now);
      now = '';
    }
    now += ch;
  }
  return [...out, now].join('\r\n ');
}
/** The plan as a calendar file (RFC 5545), one entry for each day */
export function calendar(plan: Plan, name: (t: Task) => string, exam: { day: number; title: string }, stamp = new Date()): string {
  const now = stamp.toISOString().replace(/[-:]|\.\d+/g, '');
  const event = (day: number, title: string, text: string) => ['BEGIN:VEVENT', `UID:${compact(day)}-${now}@neurocapybara`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${compact(day)}`, `DTEND;VALUE=DATE:${compact(day + 1)}`, `SUMMARY:${safe(title)}`, ...(text ? [`DESCRIPTION:${safe(text)}`] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT'];
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NeuroCapybara//Study plan//EN',
    ...plan.days.flatMap((d) => event(d.day, `Biopsychology, ${minutesOf(d)} min`, d.tasks.map(name).join('\n'))),
    ...event(exam.day, exam.title, ''),
    'END:VCALENDAR',
  ]
    .map(fold)
    .join('\r\n')
    .concat('\r\n');
}
