import { describe, expect, it } from 'vitest';
import { chapters } from './chapters';
import { videos, videosFor, videosIn } from './videos';
import { embedUrl, watchUrl } from '../video/embed';

const lessonNumbers = new Set(chapters.flatMap((c) => c.lessons.map((l) => l.n)));
const chapterSlugs = new Set(chapters.map((c) => c.slug));

describe('the videos', () => {
  it('has a YouTube id that looks like one, and each only once', () => {
    for (const v of videos) expect(v.id, v.title).toMatch(/^[A-Za-z0-9_-]{11}$/);
    expect(new Set(videos.map((v) => v.id)).size).toBe(videos.length);
  });

  it('sits in a chapter that exists, under lessons that exist', () => {
    for (const v of videos) {
      expect(chapterSlugs, v.title).toContain(v.chapter);
      for (const n of v.lessons) expect(lessonNumbers, `${v.title}: ${n}`).toContain(n);
    }
  });

  it('puts every video under lessons of its own chapter', () => {
    for (const v of videos) {
      const chapter = chapters.find((c) => c.slug === v.chapter)!;
      const mine = new Set(chapter.lessons.map((l) => l.n));
      for (const n of v.lessons) expect(mine, `${v.title}: ${n} is not in ${v.chapter}`).toContain(n);
    }
  });

  it('says in one sentence why it is worth the minutes', () => {
    for (const v of videos) {
      expect(v.title.trim(), v.id).not.toBe('');
      expect(v.why.length, v.title).toBeGreaterThan(40);
      expect(v.why.trim(), v.title).toMatch(/[.!?]$/);
      // The house style: no em dashes, and no markdown in a field that is printed as text
      expect(v.why, v.title).not.toMatch(/[—*_[\]]/);
      expect(v.title, v.title).not.toMatch(/—/);
    }
  });

  it('covers every chapter that the course examines, and says so where it does not', () => {
    const examined = chapters.filter((c) => !c.extension);
    for (const c of examined) expect(videosIn(c.slug).length, c.title).toBeGreaterThan(0);
  });

  it('finds the videos of a lesson and of a chapter', () => {
    expect(videosFor('4.6').length).toBe(3);
    expect(videosFor('does-not-exist')).toEqual([]);
    expect(videosIn('anatomy').every((v) => v.chapter === 'anatomy')).toBe(true);
    expect(videosIn('nowhere')).toEqual([]);
  });

  it('asks nothing of YouTube itself until somebody presses Play', () => {
    for (const v of videos) {
      // The link out goes to the real page, so a reader can open it there instead
      expect(watchUrl(v.id)).toBe(`https://www.youtube.com/watch?v=${v.id}`);
      // The player loads the nocookie host, and only on a press
      expect(embedUrl(v.id)).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\//);
      expect(embedUrl(v.id)).toContain('rel=0');
    }
  });
});
