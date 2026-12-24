/**
 * What an exam warm-up is made of. All questions and essays were written for this site.
 * They are not taken from an exam or an assignment, and they appear nowhere else on the site,
 * so that a mock exam tests what a student knows, and not which quiz they have seen.
 */
import { idOf } from '../practice/question';

export interface Mc {
  id: string;
  lesson: string;
  q: string;
  right: string;
  wrong: [string, string, string];
  explain: string;
  /** A part of the brain that is shown in blue above the question (ids in practice/parts.ts) */
  part?: string;
}
/** One question with four answers. The right one comes first here; the exam shuffles them. */
export const mc = (lesson: string, q: string, right: string, wrong: [string, string, string], explain: string, part?: string): Mc => ({ id: idOf(lesson, q), lesson, q, right, wrong, explain, ...(part ? { part } : {}) });

export type EssayKind = 'steps' | 'compare' | 'case' | 'evidence';
export const ESSAY_KINDS: Record<EssayKind, { name: string; ask: string; how: string }> = {
  steps: { name: 'Explain a sequence', ask: 'What happens, step by step?', how: 'Say what each step does to the next one. “Then” is weak, “therefore” is strong. Leave no step out, also when it seems obvious.' },
  compare: { name: 'Compare', ask: 'What is the same, and what is different?', how: 'Choose the points of comparison first, and treat both sides under each point. Two separate descriptions are not a comparison.' },
  case: { name: 'Apply it to a case', ask: 'What does the theory say about this person?', how: 'Start from the facts of the case and tie each of them to an idea from the course. General knowledge that is not tied to the case gives no points.' },
  evidence: { name: 'Judge the evidence', ask: 'What follows from this, and what does not?', how: 'Say what was found, what it allows you to conclude, and which other explanation is still open. Then say how you would test that.' },
};

/** Something that a good answer contains */
export interface Point {
  say: string;
  marks: number;
  /** Beginnings of words that often appear when the point was made; only used to show the student where to look */
  words: string[];
}
export interface Essay {
  id: string;
  kind: EssayKind;
  title: string;
  lessons: string[];
  /** The question; the parts are printed below it as a), b), c) */
  q: string;
  parts: string[];
  points: Point[];
  /** A good answer in pieces, each with the number of the point that it earns (-1: a sentence that only connects) */
  model: [string, number][];
  /** What goes wrong most often */
  trap: string;
}
/** An essay for the trainer: first choose what belongs in the answer, then write it. */
export interface Trained extends Essay {
  /** Ideas that belong in the answer, in a good order */
  use: string[];
  /** Ideas that are true but do not help here, with the reason */
  leave: [string, string][];
}
export interface ExamSet {
  questions: Mc[];
  essays: Essay[];
}

export type ExamId = 'midterm' | 'final';
export type Letter = 'a' | 'b' | 'c';
export const LETTERS: Letter[] = ['a', 'b', 'c'];
export const MARKS = 10;
