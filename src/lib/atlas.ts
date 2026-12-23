import { getCollection, type CollectionEntry } from 'astro:content';
import { glossary, type GlossaryEntry } from '../data/glossary';
import { sims, type SimInfo } from '../data/sims';
import { atlasInfo, ATLAS_IDS, GROUPS, type AtlasInfo } from '../atlas/places';
import { count, wordsOf } from '../atlas/mentions';
import { PRACTICE_PARTS } from '../practice/parts';
import { lessonLinks, writtenLessons, type LessonLink } from './lessons';
import { url } from './url';

export interface AtlasPage extends AtlasInfo {
  entry: CollectionEntry<'atlas'>;
  href: string;
  /** Name of the group in the atlas */
  group: string;
  /** Lessons that mention it, with how often, in course order */
  lessons: { link: LessonLink; times: number }[];
  /** The one to three lessons that teach it, the best first */
  main: LessonLink[];
  labs: SimInfo[];
}
export const atlasHref = (id: string): string => url(`/atlas/${id}/`);

let pages: Promise<Map<string, AtlasPage>> | null = null;
/** All pages of the atlas in reading order. */
export function atlasPages(): Promise<Map<string, AtlasPage>> {
  return (pages ??= build());
}

async function build(): Promise<Map<string, AtlasPage>> {
  const entries = new Map((await getCollection('atlas')).map((e) => [e.id, e]));
  for (const id of entries.keys()) if (!ATLAS_IDS.includes(id)) throw new Error(`src/content/atlas/${id}.md: there is no brain part with this name`);
  const written = await writtenLessons();
  const links = (await lessonLinks()).filter((l) => written.has(l.n));
  const out = new Map<string, AtlasPage>();
  for (const id of ATLAS_IDS) {
    const entry = entries.get(id);
    if (!entry) throw new Error(`src/content/atlas/${id}.md is missing`);
    const info = atlasInfo(id);
    const words = wordsOf(info.name, entry.data.also, entry.data.words);
    const teach = entry.data.lessons;
    const lost = teach.find((n) => !links.some((l) => l.n === n));
    if (lost) throw new Error(`src/content/atlas/${id}.md: there is no lesson ${lost}`);
    const lessons = links
      .map((link) => ({ link, times: count(`${link.title} ${written.get(link.n)!.body ?? ''}`, words) }))
      .filter((l) => l.times > 0 || teach.includes(l.link.n));
    // A lesson that explains the word, or that practises the part with a picture, counts for more than one that only says it often
    const explained = new Set([...teach, ...(termOf({ ...info, entry })?.lessons ?? []), ...PRACTICE_PARTS.filter((p) => p.id === id).map((p) => p.lesson)]);
    const score = (l: (typeof lessons)[number]) => l.times + (explained.has(l.link.n) ? 4 : 0);
    const top = Math.max(0, ...lessons.map(score));
    const main = [...lessons]
      .sort((a, b) => score(b) - score(a))
      .filter((l) => score(l) >= Math.max(1, top * 0.45))
      .slice(0, 3)
      .map((l) => l.link);
    // Labs that name it, and those of the lesson that teaches it
    const ready = sims.filter((s) => s.status === 'ready' && s.slug !== 'brain-explorer');
    const named = ready.filter((s) => count([s.title, s.blurb, ...(s.youCan ?? [])].join(' '), words) > 0);
    const near = ready.filter((s) => !named.includes(s) && main[0] && s.lessons.includes(main[0].n));
    const labs = [...named, ...near].slice(0, 5);
    out.set(id, { ...info, entry, href: atlasHref(id), group: GROUPS.find((g) => g.items.includes(id))!.name, lessons, main, labs });
  }
  return out;
}

/** The brain parts that a lesson talks about: those that it teaches first, then those that it mentions more than once. */
export async function partsIn(lesson: string, least = 2, most = 9): Promise<AtlasPage[]> {
  return [...(await atlasPages()).values()]
    .map((p) => ({ p, times: p.lessons.find((l) => l.link.n === lesson)?.times ?? 0, main: p.main.some((l) => l.n === lesson) }))
    .filter((x) => x.main || x.times >= least)
    .sort((a, b) => b.times + (b.main ? 3 : 0) - a.times - (a.main ? 3 : 0))
    .slice(0, most)
    .map((x) => x.p);
}

/** Names without brackets, and what stands in them: "MT (V5)" gives mt and v5 */
const namesIn = (name: string): string[] => {
  const inside = name.match(/\(([^)]+)\)/)?.[1];
  return [name.replace(/ \(.*\)/, ''), ...(inside ? [inside] : [])].map((n) => n.toLowerCase());
};
/** The entry of the glossary for this part, if there is one */
export function termOf(p: Pick<AtlasPage, 'id' | 'name' | 'entry'>): GlossaryEntry | undefined {
  const id = p.entry.data.glossary;
  if (id) {
    const g = glossary.find((x) => x.id === id);
    if (!g) throw new Error(`src/content/atlas/${p.id}.md: the glossary has no entry "${id}"`);
    return g;
  }
  const names = namesIn(p.name);
  return glossary.find((g) => g.id === p.id || namesIn(g.term).some((n) => names.includes(n)));
}
/** The pages of the atlas that belong to an entry of the glossary */
export async function partsOfTerm(id: string): Promise<AtlasPage[]> {
  return [...(await atlasPages()).values()].filter((p) => termOf(p)?.id === id);
}
/** Word roots from the page, or from the glossary */
export const rootsOf = (p: AtlasPage): string | undefined => p.entry.data.roots ?? termOf(p)?.roots;
