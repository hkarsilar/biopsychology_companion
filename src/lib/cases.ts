import { getCollection, type CollectionEntry } from 'astro:content';
import { abilityOf } from '../cases/abilities';
import type { Profile } from '../cases/pairs';
import { chapters, type Chapter } from '../data/chapters';
import { sims, type SimInfo } from '../data/sims';
import { atlasPages, type AtlasPage } from './atlas';
import { lessonLinks, type LessonLink } from './lessons';
import { url } from './url';

export interface CaseFile {
  id: string;
  href: string;
  entry: CollectionEntry<'cases'>;
  data: CollectionEntry<'cases'>['data'];
  chapter: Chapter;
  /** The lessons to read with it, the best first */
  lessons: LessonLink[];
  labs: SimInfo[];
  parts: AtlasPage[];
}

let files: Promise<CaseFile[]> | null = null;
/** All case files, by chapter and in each chapter by year. */
export const caseFiles = (): Promise<CaseFile[]> => (files ??= build());

async function build(): Promise<CaseFile[]> {
  const links = await lessonLinks();
  const atlas = await atlasPages();
  const out = (await getCollection('cases')).map((entry): CaseFile => {
    const { data, id } = entry;
    const wrong = (what: string): never => {
      throw new Error(`src/content/cases/${id}.mdx: ${what}`);
    };
    if (data.where.answer >= data.where.options.length) wrong('"answer" is larger than the number of options');
    can(entry);
    return {
      id,
      href: url(`/cases/${id}/`),
      entry,
      data,
      chapter: chapters.find((c) => c.n === data.chapter)!,
      lessons: data.lessons.map((n) => links.find((l) => l.n === n && l.ready) ?? wrong(`there is no lesson ${n}`)),
      labs: data.labs.map((slug) => sims.find((s) => s.slug === slug && s.status === 'ready') ?? wrong(`there is no lab "${slug}"`)),
      parts: data.where.parts.map((p) => atlas.get(p) ?? wrong(`the atlas has no part "${p}"`)),
    };
  });
  return out.sort((a, b) => a.data.chapter - b.data.chapter || a.data.year - b.data.year || a.data.name.localeCompare(b.data.name));
}

/** What this person can and cannot do, in the shared words of src/cases/abilities.ts */
function can({ id, data }: CollectionEntry<'cases'>): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const t of data.tests)
    for (const a of [t.ability ?? []].flat()) {
      abilityOf(a);
      if (out[a] !== undefined && out[a] !== t.works) throw new Error(`src/content/cases/${id}.mdx: "${a}" works and does not work`);
      out[a] = t.works;
    }
  return out;
}
export const profiles = async (): Promise<Profile[]> =>
  (await caseFiles()).map((c) => ({ id: c.id, name: c.data.name, can: can(c.entry) })).filter((p) => Object.keys(p.can).length > 0);

/** One case, for the components inside its text */
export async function caseFile(id: string): Promise<CaseFile> {
  const c = (await caseFiles()).find((x) => x.id === id);
  if (!c) throw new Error(`There is no case file "${id}"`);
  return c;
}
/** The files that go with a lesson: first those for which it is the main lesson */
export const casesOf = async (lesson: string): Promise<CaseFile[]> =>
  (await caseFiles()).filter((c) => c.data.lessons.includes(lesson)).sort((a, b) => a.data.lessons.indexOf(lesson) - b.data.lessons.indexOf(lesson));
/** The files of people with damage in this part of the brain */
export const casesWith = async (part: string): Promise<CaseFile[]> => (await caseFiles()).filter((c) => c.data.where.parts.includes(part));
/** JSON that can stand in a script element */
export const inScript = (x: unknown): string => JSON.stringify(x).replace(/</g, '\\u003c');
