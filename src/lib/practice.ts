import { coreChapters } from '../data/chapters';
import { schedule } from '../data/schedule';
import type { CourseData } from '../practice/base';
import { lessonHref, writtenLessons } from './lessons';

/** What the practice tools need to know about the course: lessons with links, and what each exam covers. */
export async function courseData(): Promise<CourseData> {
  const written = await writtenLessons();
  const chapters = coreChapters.map((c) => ({
    n: c.n!,
    title: c.title,
    lessons: c.lessons.filter((l) => written.has(l.n)).map((l) => ({ n: l.n, title: l.title, href: lessonHref(c.slug, l.slug), objectives: written.get(l.n)!.data.objectives, minutes: written.get(l.n)!.data.minutes })),
  }));
  // Every class before the midterm is on it, except the self-study class, which is on the final with the rest
  const middle = schedule.findIndex((c) => c.kind === 'exam');
  const early = schedule.slice(0, middle).filter((c) => c.kind !== 'self-study');
  const late = schedule.filter((c) => c.n !== null && !early.includes(c));
  const of = (list: typeof schedule) => [...new Set(list.flatMap((c) => c.lessons ?? []))].filter((n) => written.has(n));
  return {
    chapters,
    exams: [
      { id: 'midterm', title: 'For the midterm', note: 'Classes 1–7', lessons: of(early) },
      { id: 'final', title: 'For the final', note: 'Methods and classes 9–15', lessons: of(late) },
    ],
  };
}
