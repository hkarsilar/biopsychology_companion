import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Question } from './question';
import { coreChapters } from '../data/chapters';

const files = import.meta.glob<{ default: Question[] }>('./bank/*.ts', { eager: true });
const banks = Object.entries(files).map(([path, m]) => ({ chapter: Number(/(\d+)\.ts$/.exec(path)![1]), questions: m.default }));
const LESSONS = coreChapters.flatMap((c) => c.lessons.map((l) => l.n));
const all = banks.flatMap((b) => b.questions);

const words = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 3));
const alike = (a: string, b: string) => {
  const x = words(a);
  const y = words(b);
  const both = [...x].filter((w) => y.has(w)).length;
  return both / Math.max(1, x.size + y.size - both);
};
const text = (q: Question): string[] => [q.q, q.explain, ...('right' in q ? [...[q.right].flat(), ...q.wrong] : []), ...('steps' in q ? q.steps : []), ...('points' in q ? q.points : [])];

describe('the practice questions', () => {
  it('has a bank for each of the nine chapters, with only its own lessons', () => {
    expect(banks.map((b) => b.chapter).sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (const b of banks) for (const q of b.questions) expect(q.lesson.startsWith(`${b.chapter}.`), q.q).toBe(true);
  });

  it('has at least eight questions for each lesson, and at least three kinds', () => {
    for (const l of LESSONS) {
      const own = all.filter((q) => q.lesson === l);
      expect(own.length, l).toBeGreaterThanOrEqual(8);
      expect(new Set(own.map((q) => q.kind)).size, l).toBeGreaterThanOrEqual(3);
    }
  });

  it('has no question twice', () => {
    expect(new Set(all.map((q) => q.id)).size).toBe(all.length);
  });

  it('is well formed', () => {
    const wrong: string[] = [];
    for (const q of all) {
      if (q.explain.length < 40) wrong.push(`short explanation: ${q.q}`);
      if (q.kind === 'one' && new Set([q.right, ...q.wrong]).size !== 4) wrong.push(`four different options: ${q.q}`);
      if (q.kind === 'many' && (q.right.length < 1 || new Set([...q.right, ...q.wrong]).size !== q.right.length + q.wrong.length || q.right.length + q.wrong.length < 4)) wrong.push(`options: ${q.q}`);
      if (q.kind === 'order' && (q.steps.length < 3 || new Set(q.steps).size !== q.steps.length)) wrong.push(`steps: ${q.q}`);
      if (q.kind === 'short' && q.points.length < 2) wrong.push(`points: ${q.q}`);
      for (const t of text(q)) if (/[—"']|\s–\s\s|  /.test(t)) wrong.push(`typography: ${t}`);
    }
    expect(wrong).toEqual([]);
  });

  it('does not give the answer away by its length', () => {
    const ones = all.filter((q) => q.kind === 'one');
    const longest = ones.filter((q) => q.wrong.every((w) => q.right.length > w.length));
    expect(longest.length / ones.length).toBeLessThan(0.35);
    const clearly = longest.filter((q) => q.right.length > 1.25 * Math.max(...q.wrong.map((w) => w.length)));
    expect(clearly.length / ones.length).toBeLessThan(0.02);
  });

  it('asks something else than the questions at the end of the lessons', () => {
    const root = join(process.cwd(), 'src/content');
    const mdx = (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.mdx')).map((f) => readFileSync(join(root, f), 'utf8'));
    const asked = mdx.flatMap((m) => {
      const start = m.indexOf('<CheckYourself');
      const part = start < 0 ? '' : m.slice(start, m.indexOf('/>', start));
      return [...part.matchAll(/\bq: (['"`])(.*?)\1,\s*$/gm)].map((x) => x[2]!);
    });
    expect(asked.length).toBeGreaterThan(200);
    const same = all.flatMap((q) => asked.filter((a) => alike(a, q.q) > 0.7).map((a) => `${q.lesson} ${q.q} == ${a}`));
    expect(same).toEqual([]);
  });
});
