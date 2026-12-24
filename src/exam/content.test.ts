import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { schedule } from '../data/schedule';
import { PRACTICE_PARTS } from '../practice/parts';
import type { Question } from '../practice/question';
import { TRAINER } from './trainer';
import { LETTERS, MARKS, type Essay, type ExamId, type ExamSet } from './types';

const files = import.meta.glob<{ default: ExamSet }>('./sets/*.ts', { eager: true });
const sets = Object.entries(files).map(([path, m]) => {
  const [, exam, letter] = /(midterm|final)-(\w)\.ts$/.exec(path)!;
  return { exam: exam as ExamId, letter: letter!, ...m.default };
});
const banks = import.meta.glob<{ default: Question[] }>('../practice/bank/*.ts', { eager: true });
const quiz = Object.values(banks).flatMap((m) => m.default);
const all = sets.flatMap((s) => s.questions);
const essays = sets.flatMap((s) => s.essays);

const words = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 3));
const alike = (a: string, b: string) => {
  const x = words(a);
  const y = words(b);
  const both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, x.size + y.size - both);
};
const middle = schedule.findIndex((c) => c.kind === 'exam');
const EARLY = schedule.slice(0, middle).filter((c) => c.kind !== 'self-study');
const COVERS: Record<ExamId, string[]> = {
  midterm: EARLY.flatMap((c) => c.lessons ?? []),
  final: schedule.filter((c) => !EARLY.includes(c)).flatMap((c) => c.lessons ?? []),
};

/** What must hold for every essay, in an exam or in the trainer */
function faults(e: Essay): string[] {
  const out: string[] = [];
  const say = (t: string) => out.push(`${e.id}: ${t}`);
  if (e.points.reduce((s, p) => s + p.marks, 0) !== MARKS) say(`marks ${e.points.reduce((s, p) => s + p.marks, 0)}`);
  if (e.parts.length < 2 || e.points.length < 4) say('parts or points');
  e.points.forEach((p, i) => {
    if (!e.model.some(([, at]) => at === i)) say(`the model answer never earns point ${i}`);
    if (!p.words.length || p.words.some((w) => w !== w.toLowerCase() || w.length < 3)) say(`words of point ${i}`);
    // The words must at least find the point in the model answer itself
    const text = e.model.filter(([, at]) => at === i).map(([t]) => t.toLowerCase()).join(' ');
    if (!p.words.some((w) => text.includes(w))) say(`no word of point ${i} is in its own model answer`);
  });
  if (e.model.some(([, at]) => at < -1 || at >= e.points.length)) say('model index');
  const length = e.model.map(([t]) => t).join(' ').split(/\s+/).length;
  if (length < 150 || length > 380) say(`model answer has ${length} words`);
  const texts = [e.q, e.title, e.trap, ...e.parts, ...e.points.map((p) => p.say), ...e.model.map(([t]) => t)];
  for (const t of texts) if (/[—"']|  /.test(t)) say(`typography: ${t}`);
  return out;
}

describe('the exam warm-ups', () => {
  it('has three sets for each exam, each with 30 questions and 2 essays', () => {
    expect(sets.map((s) => `${s.exam}-${s.letter}`).sort()).toEqual(['final', 'midterm'].flatMap((e) => LETTERS.map((l) => `${e}-${l}`)));
    for (const s of sets) {
      expect(s.questions.length, `${s.exam}-${s.letter}`).toBe(30);
      expect(s.essays.length, `${s.exam}-${s.letter}`).toBe(2);
    }
  });

  it('asks about what the exam covers, and leaves no lesson out', () => {
    for (const id of ['midterm', 'final'] as const) {
      const own = sets.filter((s) => s.exam === id);
      for (const s of own) {
        for (const q of s.questions) expect(COVERS[id], `${q.lesson} ${q.q}`).toContain(q.lesson);
        for (const e of s.essays) for (const l of e.lessons) expect(COVERS[id], e.id).toContain(l);
      }
      const asked = new Set(own.flatMap((s) => s.questions.map((q) => q.lesson)));
      expect(COVERS[id].filter((l) => !asked.has(l))).toEqual([]);
    }
  });

  it('is well formed', () => {
    const wrong: string[] = [];
    const parts = PRACTICE_PARTS.map((p) => p.id);
    for (const q of all) {
      if (new Set([q.right, ...q.wrong]).size !== 4) wrong.push(`four different options: ${q.q}`);
      if (q.explain.length < 40) wrong.push(`short explanation: ${q.q}`);
      if (q.part && !parts.includes(q.part)) wrong.push(`no picture for ${q.part}`);
      for (const t of [q.q, q.right, ...q.wrong, q.explain]) if (/[—"']|  /.test(t)) wrong.push(`typography: ${t}`);
    }
    expect(wrong).toEqual([]);
    expect(essays.flatMap(faults)).toEqual([]);
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
    expect(new Set(essays.map((e) => e.id)).size).toBe(essays.length);
  });

  it('does not give the answer away by its length', () => {
    for (const s of sets) {
      const longest = s.questions.filter((q) => q.wrong.every((w) => q.right.length > w.length));
      expect(longest.length, `${s.exam}-${s.letter}`).toBeLessThanOrEqual(11);
    }
    const clearly = all.filter((q) => q.right.length > 6 + 1.12 * Math.max(...q.wrong.map((w) => w.length)));
    expect(clearly.map((q) => q.q)).toEqual([]);
  });

  it('asks something else than the quizzes and the lessons', () => {
    const root = join(process.cwd(), 'src/content');
    const mdx = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.mdx')).map((f) => readFileSync(join(root, f), 'utf8'));
    const asked = mdx.flatMap((m) => {
      const start = m.indexOf('<CheckYourself');
      const part = start < 0 ? '' : m.slice(start, m.indexOf('/>', start));
      return [...part.matchAll(/\bq: (['"`])(.*?)\1,\s*$/gm)].map((x) => x[2]!);
    });
    expect(asked.length).toBeGreaterThan(200);
    const same = all.flatMap((q) => [...asked, ...quiz.map((x) => x.q)].filter((a) => alike(a, q.q) > 0.5).map((a) => `${q.lesson} ${q.q} == ${a}`));
    expect(same).toEqual([]);
    const twice = all.flatMap((q, i) => all.slice(i + 1).filter((x) => alike(x.q, q.q) > 0.5).map((x) => `${q.q} == ${x.q}`));
    expect(twice).toEqual([]);
  });

  it('trains with essays that are not in the mock exams', () => {
    expect(TRAINER.flatMap(({ essay }) => faults(essay))).toEqual([]);
    const ids = [...essays, ...TRAINER.map((t) => t.essay)].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { exam, essay } of TRAINER) {
      for (const l of essay.lessons) expect(COVERS[exam], essay.id).toContain(l);
      expect(essay.use.length, essay.id).toBeGreaterThanOrEqual(5);
      expect(essay.leave.length, essay.id).toBe(3);
      const texts = [...essay.use, ...essay.leave.flat()];
      expect(texts.filter((t) => /[—"']|  /.test(t)), essay.id).toEqual([]);
    }
    expect(new Set(TRAINER.map((t) => t.essay.kind)).size).toBe(4);
  });
});
