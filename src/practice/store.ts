/**
 * What a student has practised, kept in this browser only (localStorage) and never sent anywhere.
 * It can be saved to a file and read back, for a new laptop or a phone.
 */

export interface CardState {
  /** Leitner box, 1 to 5 */
  box: number;
  /** Day number on which the card is due */
  due: number;
  /** How often it was shown */
  seen: number;
  /** Day number of the last time */
  last: number;
}
export interface QuizState {
  right: number;
  wrong: number;
  /** Was the last answer right? */
  ok: boolean;
  last: number;
}
/** Right answers and all answers, for "I am sure" and "I am not sure" */
export interface Tally {
  sure: [number, number];
  unsure: [number, number];
}
export type ExamName = 'midterm' | 'final';
/** One mock exam that was handed in */
export interface ExamRun {
  exam: ExamName;
  /** Which sets: "a", or "ab" for a whole exam */
  sets: string;
  /** The moment when it was handed in, in milliseconds; also its name */
  at: number;
  right: number;
  of: number;
  guess: number | null;
  /** Seconds that it took */
  secs: number;
  /** Marks (0 to 10) for the essays that the student has marked */
  essays: Record<string, number>;
}
export interface EssayRun {
  marks: number;
  last: number;
}
/** The study plan: when there is time, and which lessons were read and repeated on which day */
export interface StudyPlan {
  exam: ExamName;
  /** Days of the week, 0 is Sunday */
  days: number[];
  minutes: number;
  read: Record<string, number>;
  reps: Record<string, number[]>;
}
export interface Progress {
  v: 1;
  cards: Record<string, CardState>;
  quiz: Record<string, QuizState>;
  tally: Tally;
  exams: ExamRun[];
  /** Essays from the trainer */
  essays: Record<string, EssayRun>;
  /** The student's own exam dates, as 2027-05-20 */
  dates: Partial<Record<ExamName, string>>;
  plan: StudyPlan;
}

const KEY = 'nc-practice';
/** What is not finished yet, the last exam to look at again, the experiment in the study guide, and the places found in the detective game; deleted together with everything else */
export const DRAFTS = { exam: 'nc-exam-draft', last: 'nc-exam-last', essay: 'nc-essay-draft', memory: 'nc-memory-test', found: 'nc-detective' };
const EXAMS_KEPT = 60;
export const FILE_NAME = 'neurocapybara-progress.json';

export const empty = (): Progress => ({ v: 1, cards: {}, quiz: {}, tally: { sure: [0, 0], unsure: [0, 0] }, exams: [], essays: {}, dates: {}, plan: { exam: 'midterm', days: [1, 2, 3, 4, 5], minutes: 60, read: {}, reps: {} } });

/** Days are counted from midnight to midnight on the student's own clock. */
export const dayOf = (d = new Date()): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

const whole = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const DAY_MAX = 100_000;
const isExam = (x: unknown): x is ExamName => x === 'midterm' || x === 'final';

function readRun(r: Partial<ExamRun> | null): ExamRun | null {
  if (!r || !isExam(r.exam) || typeof r.sets !== 'string' || !/^[a-c]{1,3}$/.test(r.sets) || !whole(r.at, 1, 1e14) || !whole(r.of, 1, 1000) || !whole(r.right, 0, r.of) || !whole(r.secs, 0, 1e7)) return null;
  const essays: Record<string, number> = {};
  for (const [id, m] of Object.entries(r.essays ?? {})) if (/^[\w-]{1,40}$/.test(id) && whole(m, 0, 10)) essays[id] = m;
  return { exam: r.exam, sets: r.sets, at: r.at, right: r.right, of: r.of, guess: whole(r.guess, 0, r.of) ? r.guess : null, secs: r.secs, essays };
}

const LESSON = /^\d+\.\d+$/;
function readPlan(r: Partial<StudyPlan> | undefined): StudyPlan {
  const out = empty().plan;
  if (!r || typeof r !== 'object') return out;
  if (isExam(r.exam)) out.exam = r.exam;
  if (Array.isArray(r.days)) out.days = [...new Set(r.days.filter((d) => whole(d, 0, 6)))].sort();
  if (whole(r.minutes, 10, 300)) out.minutes = r.minutes;
  for (const [n, d] of Object.entries(r.read ?? {})) if (LESSON.test(n) && whole(d, 0, DAY_MAX)) out.read[n] = d;
  for (const [n, ds] of Object.entries(r.reps ?? {})) if (LESSON.test(n) && Array.isArray(ds)) out.reps[n] = joinDays(ds.filter((d) => whole(d, 0, DAY_MAX)));
  return out;
}
const joinDays = (...lists: (number[] | undefined)[]): number[] => [...new Set(lists.flatMap((l) => l ?? []))].sort((a, b) => a - b);

/** Read progress from text. Anything that does not look right is left out; null when it is no progress file at all. */
export function parse(text: string): Progress | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 1) return null;
  const r = raw as { cards?: Record<string, Partial<CardState>>; quiz?: Record<string, Partial<QuizState>>; tally?: Partial<Tally>; exams?: unknown; essays?: Record<string, Partial<EssayRun>>; dates?: Record<string, unknown>; plan?: Partial<StudyPlan> };
  const out = empty();
  for (const [id, c] of Object.entries(r.cards ?? {}))
    if (c && whole(c.box, 1, 5) && whole(c.due, 0, DAY_MAX) && whole(c.seen, 1, 1e6) && whole(c.last, 0, DAY_MAX)) out.cards[id] = { box: c.box, due: c.due, seen: c.seen, last: c.last };
  for (const [id, q] of Object.entries(r.quiz ?? {}))
    if (q && whole(q.right, 0, 1e6) && whole(q.wrong, 0, 1e6) && typeof q.ok === 'boolean' && whole(q.last, 0, DAY_MAX)) out.quiz[id] = { right: q.right, wrong: q.wrong, ok: q.ok, last: q.last };
  for (const k of ['sure', 'unsure'] as const) {
    const t = r.tally?.[k];
    if (Array.isArray(t) && whole(t[1], 0, 1e6) && whole(t[0], 0, t[1])) out.tally[k] = [t[0], t[1]];
  }
  if (Array.isArray(r.exams)) out.exams = r.exams.map((x) => readRun(x as Partial<ExamRun> | null)).filter((x) => x !== null);
  for (const [id, e] of Object.entries(r.essays ?? {})) if (e && whole(e.marks, 0, 10) && whole(e.last, 0, DAY_MAX)) out.essays[id] = { marks: e.marks, last: e.last };
  for (const [id, d] of Object.entries(r.dates ?? {})) if (isExam(id) && typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) out.dates[id] = d;
  out.plan = readPlan(r.plan);
  return out;
}

/** 0: a plan that nobody has touched, 1: exam, days or minutes are chosen, 2: lessons are ticked off */
function used(p: StudyPlan): number {
  if (Object.keys(p.read).length || Object.keys(p.reps).length) return 2;
  const { exam, days, minutes } = empty().plan;
  return p.exam === exam && p.minutes === minutes && p.days.join() === days.join() ? 0 : 1;
}

/** Put two histories together: for each card and question, the one that was practised last wins. */
export function merge(a: Progress, b: Progress): Progress {
  const out = empty();
  const later = <T extends { last: number }>(x: T | undefined, y: T | undefined, more: (t: T) => number): T => {
    if (!x) return y!;
    if (!y) return x;
    return y.last > x.last || (y.last === x.last && more(y) > more(x)) ? y : x;
  };
  for (const id of new Set([...Object.keys(a.cards), ...Object.keys(b.cards)])) out.cards[id] = later(a.cards[id], b.cards[id], (c) => c.seen);
  for (const id of new Set([...Object.keys(a.quiz), ...Object.keys(b.quiz)])) out.quiz[id] = later(a.quiz[id], b.quiz[id], (q) => q.right + q.wrong);
  // The same answers may be in both files, so the longer count wins instead of the sum
  for (const k of ['sure', 'unsure'] as const) out.tally[k] = a.tally[k][1] >= b.tally[k][1] ? a.tally[k] : b.tally[k];
  // The same exam may be in both files; the one with more marked essays is the newer one
  const runs = new Map<number, ExamRun>();
  for (const e of [...a.exams, ...b.exams]) {
    const have = runs.get(e.at);
    if (!have || Object.keys(e.essays).length > Object.keys(have.essays).length) runs.set(e.at, e);
  }
  out.exams = [...runs.values()].sort((x, y) => x.at - y.at).slice(-EXAMS_KEPT);
  for (const id of new Set([...Object.keys(a.essays), ...Object.keys(b.essays)])) out.essays[id] = later(a.essays[id], b.essays[id], (e) => e.marks);
  out.dates = { ...a.dates, ...b.dates };
  // The settings come from the side that has got further with the plan; if both are equally far, from the second one, which is the file
  const [p, q] = used(b.plan) >= used(a.plan) ? [a.plan, b.plan] : [b.plan, a.plan];
  out.plan = { ...q, read: { ...p.read, ...q.read }, reps: {} };
  for (const n of Object.keys(p.read)) if (n in q.read) out.plan.read[n] = Math.min(p.read[n]!, q.read[n]!);
  for (const n of new Set([...Object.keys(p.reps), ...Object.keys(q.reps)])) out.plan.reps[n] = joinDays(p.reps[n], q.reps[n]);
  return out;
}

export function load(): Progress {
  try {
    return parse(localStorage.getItem(KEY) ?? '') ?? empty();
  } catch {
    return empty();
  }
}
/** False when the browser does not let us store anything (some private windows). */
export function save(p: Progress): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
/** Some private windows refuse to store anything. */
export function canStore(): boolean {
  try {
    localStorage.setItem(`${KEY}-test`, '1');
    localStorage.removeItem(`${KEY}-test`);
    return true;
  } catch {
    return false;
  }
}

// ---------- The file ----------

type Raw = { at?: unknown; id?: unknown };
/** What is stored under the keys in DRAFTS. The pages check it when they read it, so here it is only carried around. */
function drafts(): Partial<Record<keyof typeof DRAFTS, unknown>> {
  const out: Partial<Record<keyof typeof DRAFTS, unknown>> = {};
  for (const [k, key] of Object.entries(DRAFTS) as [keyof typeof DRAFTS, string][]) {
    try {
      const x = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
      if (x) out[k] = x;
    } catch {
      /* not readable, so it stays out of the file */
    }
  }
  return out;
}
/** Everything as text, also an open exam and essays that are not finished: a student can go on with them on another device. */
export const toFile = (): string => JSON.stringify({ ...load(), open: drafts() });

const newer = (a: unknown, b: unknown): unknown => (Number((b as Raw).at) > Number((a as Raw).at) ? b : a);
/** Two collections of open work together. An open exam on this device is never replaced. */
export function mergeOpen(mine: ReturnType<typeof drafts>, file: ReturnType<typeof drafts>): ReturnType<typeof drafts> {
  const out = { ...file, ...mine };
  if (mine.last && file.last) out.last = newer(mine.last, file.last);
  const essays = new Map<unknown, unknown>();
  for (const e of [mine.essay, file.essay].filter(Array.isArray).flat() as Raw[]) if (e && typeof e === 'object') essays.set(e.id, essays.has(e.id) ? newer(essays.get(e.id), e) : e);
  if (essays.size) out.essay = [...essays.values()];
  if (mine.found && file.found) {
    const [a, b] = [mine.found, file.found] as Record<string, number>[];
    out.found = Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.max(Number(a[k]) || 0, Number(b[k]) || 0)]));
  }
  return out;
}
/** Read a file and put it together with what is here. Null when it is no progress file. */
export function fromFile(text: string): { file: Progress; kept: boolean; exam: 'none' | 'taken' | 'left' } | null {
  const file = parse(text);
  if (!file) return null;
  const raw = (JSON.parse(text) as { open?: unknown }).open;
  const open: ReturnType<typeof drafts> = {};
  if (raw && typeof raw === 'object') for (const k of Object.keys(DRAFTS) as (keyof typeof DRAFTS)[]) if ((raw as Record<string, unknown>)[k] && typeof (raw as Record<string, unknown>)[k] === 'object') open[k] = (raw as Record<string, unknown>)[k];
  const mine = drafts();
  let kept = save(merge(load(), file));
  try {
    for (const [k, x] of Object.entries(mergeOpen(mine, open)) as [keyof typeof DRAFTS, unknown][]) localStorage.setItem(DRAFTS[k], JSON.stringify(x));
  } catch {
    kept = false;
  }
  return { file, kept, exam: !open.exam ? 'none' : mine.exam ? 'left' : 'taken' };
}

export function forget(): void {
  try {
    for (const k of [KEY, ...Object.values(DRAFTS)]) localStorage.removeItem(k);
  } catch {
    /* nothing was stored */
  }
}
/** Change what is stored, starting from the newest version (another tab may have written in the meantime). */
export function update(change: (p: Progress) => void): Progress {
  const p = load();
  change(p);
  save(p);
  return p;
}
