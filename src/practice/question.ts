/**
 * The kinds of practice questions, and short helpers to write them down.
 * All questions are written for this site. They are never taken from an exam or an assignment.
 */

interface Common {
  id: string;
  /** Lesson number that the question belongs to */
  lesson: string;
  q: string;
  /** Shown after the answer: why it is right, and where the others go wrong */
  explain: string;
}
export interface One extends Common {
  kind: 'one';
  right: string;
  wrong: string[];
}
export interface Many extends Common {
  kind: 'many';
  right: string[];
  wrong: string[];
}
export interface Order extends Common {
  kind: 'order';
  /** In the right order */
  steps: string[];
}
/** Written in the student's own words, then compared with a model answer */
export interface Short extends Common {
  kind: 'short';
  points: string[];
}
/** A calculation. The numbers are new each time. */
export interface Sum extends Common {
  kind: 'number';
  make(random: () => number): { q: string; answer: number; within: number; unit: string; explain: string };
}
/** Which part of the brain is blue? */
export interface Name extends Common {
  kind: 'name';
  part: string;
}
/** Point at a part of the brain. */
export interface Point extends Common {
  kind: 'point';
  part: string;
}
export type Question = One | Many | Order | Short | Sum | Name | Point;

/** A short, stable id from the text, so that a question keeps its history when others are added around it. */
export function idOf(lesson: string, text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return `${lesson}-${h.toString(36)}`;
}

/** Choose one answer. The right one comes first here; the quiz shuffles them. */
export const one = (lesson: string, q: string, right: string, wrong: [string, string, string], explain: string): One => ({ kind: 'one', id: idOf(lesson, q), lesson, q, right, wrong, explain });
/** Choose all that are right. */
export const many = (lesson: string, q: string, right: string[], wrong: string[], explain: string): Many => ({ kind: 'many', id: idOf(lesson, q), lesson, q, right, wrong, explain });
/** Put the steps in order. */
export const order = (lesson: string, q: string, steps: string[], explain: string): Order => ({ kind: 'order', id: idOf(lesson, q), lesson, q, steps, explain });
/** Answer in your own words; `model` is a good answer, `points` is what it must contain. */
export const short = (lesson: string, q: string, model: string, points: string[]): Short => ({ kind: 'short', id: idOf(lesson, q), lesson, q, explain: model, points });
