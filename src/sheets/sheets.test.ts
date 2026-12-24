import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { coreChapters } from '../data/chapters';
import { textWidth } from './measure';
import { cellsPath, seeded } from './pixels';
import { lessonPath, SHEETS } from './sheets';

const file = (slug: string) => `src/sheets/pages/${slug[0].toUpperCase()}${slug.slice(1)}.astro`;

describe('the cheat sheets', () => {
  it('are one for each chapter, in the same order', () => {
    expect(SHEETS.map((s) => [s.n, s.slug])).toEqual(coreChapters.map((c) => [c.n, c.slug]));
    for (const s of SHEETS) expect(existsSync(file(s.slug)), s.slug).toBe(true);
    expect(readdirSync('src/sheets/pages').length).toBe(SHEETS.length);
  });
  it('point to lessons of their own chapter, and leave none out', () => {
    for (const s of SHEETS) {
      const text = readFileSync(file(s.slug), 'utf8');
      const seen = new Set([...text.matchAll(/see=\{\[([^\]]*)\]\}/g)].flatMap((m) => [...m[1].matchAll(/'([\d.]+)'/g)].map((x) => x[1])));
      const own = coreChapters.find((c) => c.n === s.n)!.lessons.map((l) => l.n);
      expect(own.filter((n) => !seen.has(n)), `sheet ${s.n} says nothing about`).toEqual([]);
      for (const n of seen) expect(lessonPath(n), n).toContain('/chapters/');
    }
  });
  it('hide enough words in the version with gaps, and ask something', () => {
    for (const s of SHEETS) {
      const text = readFileSync(file(s.slug), 'utf8');
      expect((text.match(/<K>|<K /g) ?? []).length, s.slug).toBeGreaterThan(20);
      expect(text, s.slug).toContain('<Ask');
    }
  });
  it('do not know a lesson that does not exist', () => {
    expect(() => lessonPath('99.9')).toThrow('99.9');
  });
});

describe('the helpers for drawings', () => {
  it('guess that a longer word is wider', () => {
    expect(textWidth('hypothalamus')).toBeGreaterThan(textWidth('thalamus'));
    expect(textWidth('pons', true)).toBeGreaterThan(textWidth('pons'));
  });
  it('join cells that lie beside each other', () => {
    expect(cellsPath(4, 1, (x) => x !== 2)).toBe('M0,0h2v1h-2zM3,0h1v1h-1z');
  });
  it('draw the same picture in every build', () => {
    const [a, b] = [seeded(7), seeded(7)];
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
