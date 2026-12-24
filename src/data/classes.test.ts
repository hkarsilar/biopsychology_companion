import { describe, expect, it } from 'vitest';
import { chapters } from './chapters';
import { classNotes } from './classes';
import { objectives } from './objectives';
import { schedule } from './schedule';

const meetings = schedule.filter((c) => c.n !== null);

describe('the notes for each class', () => {
  it('covers every class of the schedule, and nothing else', () => {
    expect(Object.keys(classNotes).map(Number).sort((a, b) => a - b)).toEqual(meetings.map((c) => c.n));
  });

  it('says something about the class, not only about the course', () => {
    for (const [n, notes] of Object.entries(classNotes)) {
      expect(notes.about.length, `class ${n} about`).toBeGreaterThan(120);
      expect(notes.watch.length, `class ${n} watch`).toBeGreaterThan(60);
      // Full sentences, so that the page reads like prose
      for (const s of [notes.about, notes.watch]) expect(s.trim(), `class ${n}`).toMatch(/[.!?]$/);
    }
  });

  it('asks two to four questions per class, each a question', () => {
    for (const [n, notes] of Object.entries(classNotes)) {
      expect(notes.ask.length, `class ${n}`).toBeGreaterThanOrEqual(2);
      expect(notes.ask.length, `class ${n}`).toBeLessThanOrEqual(4);
      for (const q of notes.ask) {
        expect(q.trim(), `class ${n}: ${q}`).toMatch(/[.?]$/);
        expect(q.length, `class ${n}: ${q}`).toBeGreaterThan(25);
      }
    }
  });

  it('keeps the house style: no em dashes', () => {
    for (const notes of Object.values(classNotes)) {
      for (const s of [notes.about, notes.watch, ...notes.ask]) expect(s).not.toMatch(/—/);
    }
  });
});

describe('the schedule behind the class pages', () => {
  it('names a chapter that exists, and lessons that the chapter plans', () => {
    for (const c of meetings) {
      if (!c.chapter) continue;
      const chapter = chapters.find((ch) => ch.slug === c.chapter);
      expect(chapter, `class ${c.n}: chapter ${c.chapter}`).toBeDefined();
      for (const n of c.lessons ?? []) expect(chapter!.lessons.map((l) => l.n), `class ${c.n}`).toContain(n);
    }
  });

  it('gives every lesson of the course to exactly one class', () => {
    const planned = chapters.filter((c) => !c.extension).flatMap((c) => c.lessons.map((l) => l.n));
    const taught = meetings.flatMap((c) => c.lessons ?? []);
    expect(new Set(taught).size, 'a lesson is in two classes').toBe(taught.length);
    // 7.7 is the optional pain lesson; everything else belongs to a class
    expect(planned.filter((n) => !taught.includes(n))).toEqual(['7.7']);
  });

  it('has six learning objectives, which the classes between them serve', () => {
    expect(Object.keys(objectives)).toHaveLength(6);
  });
});
