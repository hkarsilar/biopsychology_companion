import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { ATLAS_IDS } from '../atlas/places';
import { chapters } from '../data/chapters';
import { getTerm } from '../data/glossary';
import { sims } from '../data/sims';
import { abilityOf } from './abilities';
import { compare, doubles, testable, type Profile } from './pairs';

const dir = 'src/content/cases';
interface Data {
  title: string;
  name: string;
  year: number;
  chapter: number;
  line: string;
  invented?: boolean;
  support?: boolean;
  lessons: string[];
  labs?: string[];
  words?: [string, string];
  tests: { ask: string; short: string; works: boolean; say: string; ability?: string | string[] }[];
  where: { options: string[]; answer: number; parts?: string[]; side?: string };
  sources: { text: string; url?: string }[];
}
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.mdx'))
  .map((f) => {
    const [, head, body] = readFileSync(`${dir}/${f}`, 'utf8').split(/^---$/m);
    return { id: f.replace('.mdx', ''), data: parse(head) as Data, body };
  });
const lessons = chapters.flatMap((c) => c.lessons.map((l) => l.n));

describe('case files', () => {
  it('point to lessons, labs, brain parts, abilities, words and files that exist', () => {
    const lost: string[] = [];
    for (const { id, data, body } of files) {
      for (const n of data.lessons) if (!lessons.includes(n)) lost.push(`${id}: lesson ${n}`);
      for (const s of data.labs ?? []) if (!sims.some((x) => x.slug === s && x.status === 'ready')) lost.push(`${id}: lab ${s}`);
      for (const p of data.where.parts ?? []) if (!ATLAS_IDS.includes(p)) lost.push(`${id}: part ${p}`);
      for (const t of data.tests) for (const a of [t.ability ?? []].flat()) expect(abilityOf(a).id).toBe(a);
      for (const m of body.matchAll(/<Term id="([^"]+)"/g)) if (!getTerm(m[1])) lost.push(`${id}: word ${m[1]}`);
      for (const m of body.matchAll(/\]\(\.\.\/([^)#/]+)\//g)) if (!files.some((f) => f.id === m[1])) lost.push(`${id}: file ${m[1]}`);
      for (const m of body.matchAll(/lessons? (\d+\.\d+)/g)) if (!lessons.includes(m[1])) lost.push(`${id}: text says lesson ${m[1]}`);
    }
    expect(lost).toEqual([]);
  });
  it('belong to the chapter of one of their lessons', () => {
    for (const { id, data } of files) expect(data.lessons.map((n) => Number(n.split('.')[0])), id).toContain(data.chapter);
  });
  it('have an examination with something on both sides, and one question about the place', () => {
    for (const { id, data, body } of files) {
      expect(data.tests.some((t) => t.works), id).toBe(true);
      expect(data.tests.some((t) => !t.works), id).toBe(true);
      expect(data.where.answer, id).toBeLessThan(data.where.options.length);
      expect(new Set(data.where.options).size, id).toBe(data.where.options.length);
      expect(body.match(/^## .+$/gm), id).toEqual(['## What happened', '## What it teaches', '## Be careful']);
      expect(body, id).toContain(`<Examine case="${id}" />`);
      expect(body, id).toContain(`<Where case="${id}" />`);
    }
  });
  it('do not always hide the answer at the same place', () => {
    const at = files.map((f) => f.data.where.answer);
    for (const i of [0, 1, 2]) expect(at.filter((x) => x === i).length / at.length).toBeLessThan(0.62);
  });
  it('show the note about help with depression and mania', () => {
    for (const { id, data } of files) if (data.chapter === 9) expect(data.support, id).toBe(true);
  });
  it('contain double dissociations to find', () => {
    const all: Profile[] = files.map(({ id, data }) => ({
      id,
      name: data.name,
      can: Object.fromEntries(data.tests.flatMap((t) => [t.ability ?? []].flat().map((a) => [a, t.works]))),
    }));
    expect(compare(all, 'things', 'faces').kind).toBe('double');
    expect(compare(all, 'things', 'grasp').kind).toBe('double');
    expect(compare(all, 'colour', 'motion').kind).toBe('double');
    expect(compare(all, 'fluent', 'understand').kind).toBe('double');
    expect(doubles(all).length).toBeGreaterThanOrEqual(6);
    expect(testable(all).length).toBeGreaterThan(12);
  });
});
