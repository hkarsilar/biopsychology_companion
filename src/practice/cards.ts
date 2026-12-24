/** The flashcards: one for every word in the glossary, and one for every part of the brain that has a picture. */
import { glossary, type GlossaryEntry } from '../data/glossary';
import { infoOf, codeOf } from '../sims/shared/brain/regions';
import { PRACTICE_PARTS, type PracticePart } from './parts';

export interface Card {
  id: string;
  /** The lesson where you meet it first */
  lesson: string;
  /** All lessons that use it */
  lessons: string[];
  word: string;
  meaning: string;
  roots?: string;
  part?: PracticePart;
}

const byNumber = (a: string, b: string) => {
  const [x, y] = [a, b].map((n) => n.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1];
};

/** The extension chapters (T.1, P.2, H.3…) are not examined, so their words stay out of the flashcards. */
const examined = (n: string) => /^\d/.test(n);

const wordCard = (e: GlossaryEntry): Card | null => {
  const lessons = (e.lessons ?? []).filter(examined).sort(byNumber);
  return lessons.length ? { id: `w:${e.id}`, lesson: lessons[0], lessons, word: e.term, meaning: e.definition, roots: e.roots } : null;
};
const pictureCard = (p: PracticePart): Card => {
  const i = infoOf(codeOf(p.id))!;
  return { id: `p:${p.id}`, lesson: p.lesson, lessons: [p.lesson], word: i.name, meaning: i.job, part: p };
};

/** In the order of the course. */
export const CARDS: Card[] = [...glossary.map(wordCard).filter((c): c is Card => c !== null), ...PRACTICE_PARTS.map(pictureCard)].sort(
  (a, b) => byNumber(a.lesson, b.lesson) || Number(!!a.part) - Number(!!b.part) || a.word.localeCompare(b.word, 'en'),
);
export const CARD = new Map(CARDS.map((c) => [c.id, c]));

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Take the word itself out of its meaning, so that the back of the card is not given away. */
export function blank(meaning: string, word: string): string {
  const names = [word, word.replace(/\s*\([^)]*\)/g, ''), ...[...word.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]).filter((n) => !n.startsWith('of '))].flatMap((n) => n.split(/,| or | and /)).map((n) => n.trim()).filter((n) => n.length > 2);
  let out = meaning;
  for (const n of [...new Set(names)].sort((a, b) => b.length - a.length)) {
    const stem = n.length > 5 ? n.replace(/(ies|es|s|y|e)$/i, '') : n;
    out = out.replace(new RegExp(`(?<![\\p{L}])${escape(stem)}\\p{L}{0,3}(?![\\p{L}])`, 'giu'), '…');
  }
  return out;
}
