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
export interface Progress {
  v: 1;
  cards: Record<string, CardState>;
  quiz: Record<string, QuizState>;
  tally: Tally;
}

const KEY = 'nc-practice';
export const FILE_NAME = 'neurocapybara-progress.json';

export const empty = (): Progress => ({ v: 1, cards: {}, quiz: {}, tally: { sure: [0, 0], unsure: [0, 0] } });

/** Days are counted from midnight to midnight on the student's own clock. */
export const dayOf = (d = new Date()): number => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

const whole = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi;
const DAY_MAX = 100_000;

/** Read progress from text. Anything that does not look right is left out; null when it is no progress file at all. */
export function parse(text: string): Progress | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object' || (raw as { v?: unknown }).v !== 1) return null;
  const r = raw as { cards?: Record<string, Partial<CardState>>; quiz?: Record<string, Partial<QuizState>>; tally?: Partial<Tally> };
  const out = empty();
  for (const [id, c] of Object.entries(r.cards ?? {}))
    if (c && whole(c.box, 1, 5) && whole(c.due, 0, DAY_MAX) && whole(c.seen, 1, 1e6) && whole(c.last, 0, DAY_MAX)) out.cards[id] = { box: c.box, due: c.due, seen: c.seen, last: c.last };
  for (const [id, q] of Object.entries(r.quiz ?? {}))
    if (q && whole(q.right, 0, 1e6) && whole(q.wrong, 0, 1e6) && typeof q.ok === 'boolean' && whole(q.last, 0, DAY_MAX)) out.quiz[id] = { right: q.right, wrong: q.wrong, ok: q.ok, last: q.last };
  for (const k of ['sure', 'unsure'] as const) {
    const t = r.tally?.[k];
    if (Array.isArray(t) && whole(t[1], 0, 1e6) && whole(t[0], 0, t[1])) out.tally[k] = [t[0], t[1]];
  }
  return out;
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
export function forget(): void {
  try {
    localStorage.removeItem(KEY);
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
