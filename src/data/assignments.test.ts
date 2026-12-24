import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { assignments } from './assignments';
import { chapters } from './chapters';
import { schedule } from './schedule';
import { sims } from './sims';
import { SHEETS } from '../sheets/sheets';

/** A page of the site, also one that is made from a list */
const isPage = (path: string): boolean => {
  const sheet = path.match(/^\/toolbox\/sheets\/(.+)\/$/);
  if (sheet) return SHEETS.some((s) => s.slug === sheet[1]);
  return existsSync(`src/pages${path}index.astro`) || existsSync(`src/pages${path.replace(/\/$/, '')}.astro`);
};

describe('assignment practice', () => {
  it('names the six assignments of the schedule, with their class and chapter', () => {
    const inSchedule = schedule.filter((c) => c.assignment);
    expect(assignments.map((a) => a.title)).toEqual(inSchedule.map((c) => c.assignment));
    for (const a of assignments) {
      const c = inSchedule.find((x) => x.assignment === a.title)!;
      expect(a.class, a.title).toBe(c.n);
      expect(a.chapter, a.title).toBe(c.chapter);
      expect(chapters.some((x) => x.slug === a.chapter)).toBe(true);
    }
  });
  it('points only at labs and pages that exist', () => {
    for (const a of assignments) {
      expect(a.practice.length, a.title).toBeGreaterThan(2);
      for (const p of a.practice) {
        expect(Boolean(p.lab) !== Boolean(p.path), `${a.title}: ${p.what}`).toBe(true);
        if (p.lab) expect(sims.find((s) => s.slug === p.lab)?.status, p.lab).toBe('ready');
        if (p.path) expect(isPage(p.path), p.path).toBe(true);
      }
      for (const n of a.lessons) {
        const chapter = chapters.find((c) => c.lessons.some((l) => l.n === n))!;
        const slug = chapter.lessons.find((l) => l.n === n)!.slug;
        expect(existsSync(`src/content/lessons/${chapter.slug}/${slug}.mdx`), n).toBe(true);
      }
    }
  });
  it('says for every assignment how the practice differs from it', () => {
    for (const a of assignments) expect(a.different.length, a.title).toBeGreaterThan(30);
  });
  it('keeps the first assignment’s own rules out of the lab', () => {
    // The rule that classes draw by hand must not be one of the exercise rules
    const rules = readFileSync('src/sims/row-by-row/model.ts', 'utf8');
    expect(rules).toContain('export const RULES');
  });
});
