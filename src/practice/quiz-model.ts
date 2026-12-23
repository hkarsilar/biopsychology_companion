/** Which questions there are, which ones come next, and whether an answer is right. No page, no storage: easy to test. */
import { codeOf, infoOf } from '../sims/shared/brain/regions';
import { NUMBERS } from './numbers';
import { PRACTICE_PARTS, shotKey, type PracticePart } from './parts';
import type { Name, Point, Question } from './question';
import type { QuizState, Tally } from './store';

export type Kind = 'choose' | 'number' | 'picture' | 'words';
export const KINDS: Kind[] = ['choose', 'number', 'picture', 'words'];
export const kindOf = (q: Question): Kind => (q.kind === 'number' ? 'number' : q.kind === 'name' || q.kind === 'point' ? 'picture' : q.kind === 'short' ? 'words' : 'choose');

const partInfo = (id: string) => infoOf(codeOf(id))!;
const lower = (s: string) => (/^(V\d|Broca|Wernicke)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

/** Two questions for each picture: what is this, and where is that? */
export const PICTURES: (Name | Point)[] = PRACTICE_PARTS.flatMap((p): (Name | Point)[] => {
  const i = partInfo(p.id);
  const explain = `${i.name}. ${i.job}`;
  const the = /’s area|^(Area|V\d)/.test(i.name) ? '' : 'the ';
  return [
    { kind: 'name', id: `${p.lesson}-name-${p.id}`, lesson: p.lesson, part: p.id, q: 'What is the blue part called?', explain },
    { kind: 'point', id: `${p.lesson}-point-${p.id}`, lesson: p.lesson, part: p.id, q: `Click on ${the}${lower(i.name)}.`, explain: `${explain} ${p.where}` },
  ];
});

const banks = import.meta.glob<{ default: Question[] }>('./bank/[0-9].ts');
export async function loadBank(chapter: number): Promise<Question[]> {
  const written = (await banks[`./bank/${chapter}.ts`]?.())?.default ?? [];
  const own = (q: Question) => q.lesson.startsWith(`${chapter}.`);
  return [...written, ...NUMBERS.filter(own), ...PICTURES.filter(own)];
}

// ---------- Which questions come next ----------

export function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Take turns between the lessons, so that ten questions about a chapter do not all come from one lesson. */
function takeTurns(list: Question[], random: () => number): Question[] {
  const piles = new Map<string, Question[]>();
  for (const q of list) piles.set(q.lesson, [...(piles.get(q.lesson) ?? []), q]);
  const order = shuffle([...piles.values()], random);
  const out: Question[] = [];
  for (let i = 0; out.length < list.length; i++) for (const p of order) if (p[i]) out.push(p[i]!);
  return out;
}

/** Name and place of the same part must not come together: one gives the other away. */
const topic = (q: Question): string => (q.kind === 'name' || q.kind === 'point' ? `part ${q.part}` : q.id);

/**
 * A round of n questions. Those that you missed the last time come first (at most half of the round),
 * then new ones, then those that you have not seen for the longest time.
 */
export function round(pool: Question[], state: Record<string, QuizState>, n: number, random: () => number): Question[] {
  const mixed = shuffle(pool, random);
  const missed = takeTurns(mixed.filter((q) => state[q.id] && !state[q.id]!.ok), random);
  const fresh = takeTurns(mixed.filter((q) => !state[q.id]), random);
  const known = mixed.filter((q) => state[q.id]?.ok).sort((a, b) => state[a.id]!.last - state[b.id]!.last);
  const out: Question[] = [];
  const topics = new Set<string>();
  const count = { words: 0, picture: 0 };
  const only = new Set(pool.map(kindOf)).size === 1;
  const take = (list: Question[], upTo: number, strict: boolean) => {
    for (const q of list) {
      if (out.length >= upTo) return;
      if (topics.has(topic(q))) continue;
      const k = kindOf(q);
      // Writing takes long, so at most one in five; pictures at most two in five
      if (strict && !only && k === 'words' && count.words >= Math.max(1, Math.floor(n / 5))) continue;
      if (strict && !only && k === 'picture' && count.picture >= Math.max(1, Math.floor((2 * n) / 5))) continue;
      if (k === 'words' || k === 'picture') count[k]++;
      topics.add(topic(q));
      out.push(q);
    }
  };
  take(missed, Math.ceil(n / 2), true);
  take(fresh, n, true);
  take([...missed, ...known], n, true);
  take([...missed, ...fresh, ...known], n, false);
  // Mixed within each group, but the missed ones stay at the front: somebody who stops early has seen them
  const again = out.filter((q) => missed.includes(q));
  return [...shuffle(again, random), ...shuffle(out.filter((q) => !missed.includes(q)), random)];
}

// ---------- Pictures ----------

/** Three other parts for a picture: from the same picture where there are enough of them. */
export function others(part: PracticePart, random: () => number): PracticePart[] {
  const key = shotKey(part.shot);
  const cut = 'plane' in part.shot;
  const rest = shuffle(PRACTICE_PARTS.filter((p) => p.id !== part.id), random);
  const near = rest.filter((p) => shotKey(p.shot) === key);
  const alike = rest.filter((p) => shotKey(p.shot) !== key && 'plane' in p.shot === cut);
  return [...near, ...alike, ...rest.filter((p) => !near.includes(p) && !alike.includes(p))].slice(0, 3);
}
export const nameOf = (id: string): string => partInfo(id).name;
export const nameOfCode = (code: number): string | null => infoOf(code)?.name ?? null;

// ---------- Is it right? ----------

export const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));
export const sameOrder = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

export function answered(s: QuizState | undefined, ok: boolean, today: number): QuizState {
  return { right: (s?.right ?? 0) + (ok ? 1 : 0), wrong: (s?.wrong ?? 0) + (ok ? 0 : 1), ok, last: today };
}

// ---------- Do you know what you know? ----------

const share = ([right, all]: readonly [number, number]) => (all ? right / all : 0);
/** One sentence about how well "sure" and "not sure" fit the answers. Says little until there are enough of them. */
export function verdict(t: Tally): string {
  const [sure, unsure] = [t.sure, t.unsure];
  if (sure[1] + unsure[1] < 10) return `After ten answers, you can see here how well you know what you know. ${sure[1] + unsure[1] ? `You have ${sure[1] + unsure[1]}.` : ''}`.trim();
  if (sure[1] >= 5 && share(sure) < 0.75) return 'You are often sure when you should not be. Before you answer, ask yourself: could I explain why the others are wrong?';
  if (unsure[1] >= 5 && share(unsure) > 0.75) return 'You know more than you think. Trust yourself a little more.';
  if (sure[1] >= 5 && share(sure) >= 0.9 && unsure[1] >= 5) return 'You know very well what you know. Spend your time on the lessons where you are not sure.';
  if (!unsure[1]) return 'You have been sure every time. Is that true, or is it a habit?';
  if (!sure[1]) return 'You have never been sure. Be brave, and see what happens.';
  return 'Your feeling is a fairly good guide. Read the explanation above all when you were sure and it was wrong.';
}
