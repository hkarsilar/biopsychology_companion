/** Collects everything that the search box can find. Runs when the site is built. */
import { getCollection, render } from 'astro:content';
import { coreChapters } from '../data/chapters';
import { classNotes } from '../data/classes';
import { glossary } from '../data/glossary';
import { schedule } from '../data/schedule';
import { sims } from '../data/sims';
import { transmitters } from '../data/transmitters';
import { atlasPages, termOf } from '../lib/atlas';
import { caseFiles } from '../lib/cases';
import { lessonHref, lessonLinks, writtenLessons } from '../lib/lessons';
import { allTools } from '../lib/tools';
import { url } from '../lib/url';
import { SHEETS } from '../sheets/sheets';
import { faqId, read, tidy } from './mdx';
import type { Item, Text } from './model';
import { PAGES } from './pages';
import { words } from './words';

const base = url('/');
/** Addresses are kept without the base, so that the list stays small */
const short = (href: string): string => (href.startsWith(base) ? href.slice(base.length) : href.replace(/^\//, ''));

let all: Promise<{ items: Item[]; texts: Text[] }> | null = null;
export const collect = (): Promise<{ items: Item[]; texts: Text[] }> => (all ??= build());

async function build(): Promise<{ items: Item[]; texts: Text[] }> {
  const items: Item[] = [];
  const texts: Text[] = [];
  const add = (item: Item): number => items.push(item) - 1;

  const written = await writtenLessons();
  for (const l of await lessonLinks()) {
    const entry = written.get(l.n);
    if (!entry) continue;
    const { headings } = await render(entry);
    const { sections, faqs } = read(entry.body ?? '');
    const places = headings.filter((h) => h.depth === 2);
    const named = sections.filter((s) => s.title);
    // Both lists come from the same file, but the page has curly quotes
    const same = places.length === named.length && places.every((p, i) => words(p.text).join() === words(named[i].title).join());
    if (!same) throw new Error(`Search: the headings of lesson ${l.n} do not match its text`);
    const n = add({ kind: 'lesson', at: l.n, title: entry.data.title, href: short(l.href), about: entry.data.summary, parts: places.map((h) => [h.text, h.slug]) });
    for (const s of sections) if (s.text) texts.push([n, named.indexOf(s), s.text]);
    for (const f of faqs) texts.push([add({ kind: 'question', at: l.n, title: f.q, href: `${short(l.href)}#${faqId(f.q)}`, about: '' }), -1, f.a]);
  }

  const parts = [...(await atlasPages()).values()];
  const inAtlas = new Set(parts.map((p) => termOf(p)?.id));
  for (const p of parts) {
    const { also, words: names, find, where, size, mixup } = p.entry.data;
    const n = add({ kind: 'part', title: p.name, href: short(p.href), about: p.job, more: [...also, ...names, ...find].join(' | ') });
    const text = read(p.entry.body ?? '').sections.map((s) => s.text);
    texts.push([n, -1, [termOf(p)?.definition, where, size, ...text, mixup && tidy(mixup)].filter(Boolean).join(' ')]);
  }
  // A brain part has a page of its own; its entry in the glossary would only say the same again
  for (const g of glossary) if (!inAtlas.has(g.id)) add({ kind: 'word', title: g.term, href: `toolbox/glossary/#${g.id}`, about: g.definition, at: g.lessons?.[0] });

  // The nine cards of lesson 2.7, with the names of the drugs
  for (const t of transmitters)
    add({
      kind: 'word',
      title: t.name,
      href: `${short(lessonHref('neuron', 'drugs'))}#tx-cards-${t.id}-front`,
      about: `${t.tagline} ${t.fact}`,
      more: ['neurotransmitter', ...t.receptors.map((r) => r.name), ...t.drugs.map((d) => d.name)].join(' | '),
      at: '2.7',
    });

  for (const s of sims) if (s.status === 'ready') add({ kind: 'lab', title: s.title, href: `lab/${s.slug}/`, about: s.blurb, more: s.youCan?.join(' '), at: s.lessons[0] });

  for (const c of await caseFiles()) {
    const n = add({ kind: 'case', title: c.data.title, href: short(c.href), about: c.data.line, more: `${c.data.name} | patient | case`, at: c.data.lessons[0] });
    texts.push([n, -1, read(c.entry.body ?? '').sections.map((s) => s.text).join(' ')]);
  }

  for (const t of await allTools()) add({ kind: 'tool', title: t.title, href: short(t.path), about: t.blurb, more: t.find });
  for (const s of SHEETS) add({ kind: 'tool', title: `Cheat sheet ${s.n}: ${s.title}`, href: `toolbox/sheets/${s.slug}/`, about: `Chapter ${s.n} on one page to print: ${s.has}.`, more: `summary chapter ${s.n}` });
  for (const c of coreChapters) add({ kind: 'page', title: `Chapter ${c.n}: ${c.title}`, href: `chapters/${c.slug}/`, about: c.blurb });
  for (const c of schedule) {
    if (c.n === null) continue;
    const notes = classNotes[c.n]!;
    const n = add({
      kind: 'class',
      title: `Class ${c.n}: ${c.title}`,
      href: `course/class-${c.n}/`,
      about: notes.about,
      more: `class ${c.n} | ${(c.lessons ?? []).join(' ')} | ${c.assignment ?? ''} | what to read before the class`,
    });
    texts.push([n, -1, [notes.watch, ...notes.ask].join(' ')]);
  }
  for (const p of PAGES) add({ kind: 'page', title: p.title, href: short(p.path), about: p.about, more: p.find });

  for (const r of await getCollection('research')) {
    const n = add({ kind: 'page', title: r.data.title, href: `research/${r.data.slug}/`, about: r.data.line, more: `research | study | paper | ${r.data.paper.authors} | ${r.data.paper.title}` });
    texts.push([n, -1, [r.data.question, ...read(r.body ?? '').sections.map((s) => s.text)].join(' ')]);
  }

  const seen = new Set<string>();
  for (const i of items) {
    if (seen.has(i.href)) throw new Error(`Search: two entries lead to ${i.href}`);
    seen.add(i.href);
  }
  return { items, texts };
}

