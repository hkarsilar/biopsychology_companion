/** What happens in a mock exam and what it tells the student. No page here: easy to test. */
import { shuffle } from '../practice/quiz-model';
import { DRAFTS } from '../practice/store';
import { LETTERS, type Essay, type ExamId, type ExamSet, type Letter, type Mc } from './types';

const files = import.meta.glob<{ default: ExamSet }>('./sets/*.ts');
/** One or more sets, put together into one exam */
export async function loadSets(exam: ExamId, letters: Letter[]): Promise<ExamSet> {
  const sets = await Promise.all(letters.map(async (l) => (await files[`./sets/${exam}-${l}.ts`]!()).default));
  return { questions: sets.flatMap((s) => s.questions), essays: sets.flatMap((s) => s.essays) };
}

export type Size = 'questions' | 'half' | 'whole';
export const SIZES: Record<Size, { name: string; sets: 1 | 2; essays: boolean; minutes: number; text: string }> = {
  questions: { name: 'Only the questions', sets: 1, essays: false, minutes: 30, text: '30 questions in 30 minutes' },
  half: { name: 'Half an exam', sets: 1, essays: true, minutes: 60, text: '30 questions and 2 essays in 60 minutes' },
  whole: { name: 'A whole exam', sets: 2, essays: true, minutes: 120, text: '60 questions and 4 essays in 120 minutes' },
};
export const NAMES: Record<ExamId, string> = { midterm: 'Midterm', final: 'Final' };
/** Which sets one can choose: one of three, or two of three */
export const choices = (size: Size): Letter[][] => (SIZES[size].sets === 1 ? LETTERS.map((l) => [l]) : [['a', 'b'], ['b', 'c'], ['a', 'c']]);
export const setName = (letters: string | string[]): string => {
  const l = [...letters].map((x) => x.toUpperCase());
  return `${l.length > 1 ? 'sets' : 'set'} ${l.join(' and ')}`;
};

// ---------- A sitting ----------

/** An exam in progress, as it is stored in the browser */
export interface Draft {
  v: 1;
  exam: ExamId;
  size: Size;
  letters: Letter[];
  /** Ids of the questions and then of the essays, in the order on the page */
  order: string[];
  /** For each question, which option stands at which place (0 is the right one) */
  places: Record<string, number[]>;
  /** For each question, all options that were chosen, one after the other; the last one counts */
  picks: Record<string, number[]>;
  flags: string[];
  texts: Record<string, string>;
  /** Seconds spent on each question or essay */
  secs: Record<string, number>;
  total: number;
  at: number;
}

export function begin(exam: ExamId, size: Size, letters: Letter[], set: ExamSet, random: () => number): Draft {
  const questions = shuffle(set.questions, random);
  return {
    v: 1,
    exam,
    size,
    letters,
    order: [...questions.map((q) => q.id), ...(SIZES[size].essays ? set.essays.map((e) => e.id) : [])],
    places: Object.fromEntries(questions.map((q) => [q.id, shuffle([0, 1, 2, 3], random)])),
    picks: {},
    flags: [],
    texts: {},
    secs: {},
    total: 0,
    at: 0,
  };
}
export const optionsOf = (q: Mc): string[] => [q.right, ...q.wrong];
export const pickOf = (d: Draft, id: string): number | null => d.picks[id]?.at(-1) ?? null;
export function choose(d: Draft, id: string, option: number): void {
  const trail = (d.picks[id] ??= []);
  if (trail.at(-1) !== option) trail.push(option);
  if (trail.length > 30) trail.splice(1, 1);
}
export const words = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;
export const isDone = (d: Draft, id: string): boolean => (id in d.places ? pickOf(d, id) !== null : words(d.texts[id] ?? '') >= 5);

/** An open exam from the browser. Null when there is none, or when it does not fit the questions of today. */
export function parseDraft(text: string | null): Draft | null {
  try {
    const d = JSON.parse(text ?? '') as Draft;
    const good =
      d.v === 1 &&
      d.exam in NAMES &&
      d.size in SIZES &&
      Array.isArray(d.letters) &&
      d.letters.length === SIZES[d.size].sets &&
      d.letters.every((l) => LETTERS.includes(l)) &&
      Array.isArray(d.order) &&
      d.order.length > 0 &&
      Array.isArray(d.flags) &&
      [d.places, d.picks, d.texts, d.secs].every((x) => x && typeof x === 'object') &&
      Object.values(d.places).every((p) => [...p].sort().join() === '0,1,2,3') &&
      Object.values(d.picks).every((p) => Array.isArray(p) && p.every((x) => [0, 1, 2, 3].includes(x))) &&
      Number.isFinite(d.total) &&
      d.total >= 0 &&
      Number.isInteger(d.at) &&
      d.at >= 0 &&
      d.at < d.order.length;
    return good ? d : null;
  } catch {
    return null;
  }
}
export const fits = (d: Draft, set: ExamSet): boolean => {
  const ids = new Set<string>([...set.questions, ...set.essays].map((x) => x.id));
  return d.order.every((id) => ids.has(id)) && set.questions.every((q) => q.id in d.places);
};
/** The last exam that was handed in. It stays until the next one, so that a closed page does not cost anybody an essay. */
export interface Handed {
  draft: Draft;
  /** The name of its result in the store (ExamRun.at) */
  at: number;
  /** For each essay, the marks that the student gave to each point */
  given: Record<string, (number | null)[]>;
}
export function parseLast(text: string | null): Handed | null {
  try {
    const h = JSON.parse(text ?? '') as Handed;
    const draft = parseDraft(JSON.stringify(h.draft));
    if (!draft || !Number.isInteger(h.at) || !h.given || typeof h.given !== 'object') return null;
    return Object.values(h.given).every((g) => Array.isArray(g) && g.every((m) => m === null || Number.isInteger(m))) ? { draft, at: h.at, given: h.given } : null;
  } catch {
    return null;
  }
}

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: unknown): void => {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    /* this browser stores nothing: the exam lives as long as the page */
  }
};
export const readDraft = (): Draft | null => parseDraft(read(DRAFTS.exam));
export const writeDraft = (d: Draft | null): void => write(DRAFTS.exam, d);
export const readLast = (): Handed | null => parseLast(read(DRAFTS.last));
export const writeLast = (h: Handed): void => write(DRAFTS.last, h);

/** 3725 seconds as 1:02:05 */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(r).padStart(2, '0')}`;
}
/** Seconds in words, for a sentence */
export const spoken = (seconds: number): string => {
  const s = Math.round(seconds);
  if (s < 90) return `${s} ${s === 1 ? 'second' : 'seconds'}`;
  const m = Math.round(s / 60);
  return `${m} minutes`;
};

// ---------- What the answers tell ----------

export interface Outcome {
  q: Mc;
  /** Number on the page, from 1 */
  n: number;
  pick: number | null;
  ok: boolean;
  trail: number[];
  flagged: boolean;
  secs: number;
}
export function outcomes(d: Draft, set: ExamSet): Outcome[] {
  const byId = new Map(set.questions.map((q) => [q.id, q]));
  return d.order.flatMap((id, i) => {
    const q = byId.get(id);
    if (!q) return [];
    const pick = pickOf(d, id);
    return [{ q, n: i + 1, pick, ok: pick === 0, trail: d.picks[id] ?? [], flagged: d.flags.includes(id), secs: d.secs[id] ?? 0 }];
  });
}
export const essaysOf = (d: Draft, set: ExamSet): Essay[] => d.order.flatMap((id) => set.essays.filter((e) => e.id === id));

/** The first choice against the last one */
export function changes(list: Outcome[]): { better: number; worse: number; same: number } {
  const out = { better: 0, worse: 0, same: 0 };
  for (const o of list) {
    const [first, last] = [o.trail[0], o.trail.at(-1)];
    if (first === undefined || first === last) continue;
    if (last === 0) out.better++;
    else if (first === 0) out.worse++;
    else out.same++;
  }
  return out;
}
export function aboutChanges(c: { better: number; worse: number; same: number }): string {
  const all = c.better + c.worse + c.same;
  if (!all) return 'You did not change any answer.';
  const parts = [c.better ? `${c.better} from wrong to right` : '', c.worse ? `${c.worse} from right to wrong` : '', c.same ? `${c.same} from one wrong answer to another` : ''].filter(Boolean);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  const lesson =
    c.better > c.worse
      ? 'So it paid off to look again. This is what most studies find, although many people believe that the first answer is the best one.'
      : c.worse > c.better
        ? 'This time, it did not pay off. In most studies, changes help more often than they harm. Change an answer when you have found a reason, and not only because of a doubt.'
        : 'Change an answer when you have found a reason, and not only because of a doubt.';
  return `You changed ${all} ${all === 1 ? 'answer' : 'answers'}: ${list}. ${lesson}`;
}

/** Lessons with at least one mistake, the weakest one first */
export function weakest(list: Outcome[]): { lesson: string; right: number; of: number }[] {
  const by = new Map<string, { lesson: string; right: number; of: number }>();
  for (const o of list) {
    const l = by.get(o.q.lesson) ?? { lesson: o.q.lesson, right: 0, of: 0 };
    l.of++;
    if (o.ok) l.right++;
    by.set(o.q.lesson, l);
  }
  return [...by.values()].filter((l) => l.right < l.of).sort((a, b) => a.right / a.of - b.right / b.of || b.of - b.right - (a.of - a.right) || a.lesson.localeCompare(b.lesson, 'en', { numeric: true }));
}

export function aboutGuess(guess: number | null, right: number, of: number): string {
  if (guess === null) return '';
  const gap = right - guess;
  if (Math.abs(gap) <= Math.max(1, Math.round(of * 0.05))) return `You thought ${guess}. You know very well what you know.`;
  return gap > 0
    ? `You thought ${guess}. You know more than you think. Trust it a little more, and spend your time on the lessons below.`
    : `You thought ${guess}. Some answers felt right and were not. Look at these first. Without this exam, you would not have repeated them.`;
}

const mean = (l: number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
export function aboutTime(list: Outcome[]): string {
  const seen = list.filter((o) => o.pick !== null && o.secs >= 1);
  const [good, bad] = [seen.filter((o) => o.ok).map((o) => o.secs), seen.filter((o) => !o.ok).map((o) => o.secs)];
  if (!good.length && !bad.length) return '';
  if (!good.length || !bad.length) return `You took ${spoken(mean([...good, ...bad]))} for a question on average.`;
  const [g, b] = [mean(good), mean(bad)];
  const start = `A right answer took you ${spoken(g)} on average, and a wrong one ${spoken(b)}.`;
  if (b > g * 1.25) return `${start} This is normal: what we know comes quickly. In the exam, leave a question that takes too long, flag it and come back.`;
  if (b < g * 0.8) return `${start} So you were quick when you were wrong. Read all four answers before you choose, also when the first one looks good.`;
  return `${start} There is no great difference, so the time was not your problem.`;
}

/** Where a word from the checklist occurs in a text; words count from their beginning, to the end of the word */
export function findWords(text: string, list: string[]): [number, number][] {
  const out: [number, number][] = [];
  for (const w of list) {
    const re = new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\p{L}\\p{N}]*`, 'giu');
    for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]);
  }
  out.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  return out.reduce<[number, number][]>((all, r) => {
    const last = all.at(-1);
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else all.push([r[0], r[1]]);
    return all;
  }, []);
}

/** Whole days from today to an exam date (2027-05-20), on the student's own calendar */
export function daysTo(date: string, now = new Date()): number {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000);
}
export function aboutDate(days: number, lessons: number): string {
  if (days < 0) return 'This day is over. We hope that it went well.';
  if (days === 0) return 'It is today. Close this page, drink some water, and trust what you have done. Good luck!';
  const start = `${days} ${days === 1 ? 'day' : 'days'} to go.`;
  if (days <= 2) return `${start} Do not start anything new. Repeat what you have missed, and sleep: your brain stores things at night.`;
  const pace = Math.ceil(lessons / Math.max(1, days - 2));
  return `${start} If you look at ${pace === 1 ? 'one lesson' : `${pace} lessons`} each day, you see all ${lessons} and have two days left for a mock exam.`;
}

/** The plan in which a student meets the ideas, against a good order: which ones do not belong, which are missing */
export function checkPlan(chosen: string[], use: string[], leave: string[]): { extra: string[]; missing: string[]; inOrder: boolean } {
  const mine = chosen.filter((c) => use.includes(c));
  const at = mine.map((c) => use.indexOf(c));
  return { extra: chosen.filter((c) => leave.includes(c)), missing: use.filter((u) => !chosen.includes(u)), inOrder: at.every((x, i) => !i || x > at[i - 1]!) };
}
