import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { faqId, read } from './mdx';
import { Library, line, marked, needsHelp, type Item } from './model';
import { PAGES } from './pages';
import { alike, steps, words } from './words';

describe('words', () => {
  it('reads American and British spelling, accents and small numbers in the same way', () => {
    expect(words('Color, gray FIBERS, organized')).toEqual(words('colour, grey fibres, organised'));
    expect(words('Ménière’s 5-HT₂ Ca²⁺')).toEqual(['meniere', '5', 'ht2', 'ca2']);
    expect(words('H.M. and HM')).toEqual(['hm', 'and', 'hm']);
    expect(words("don't can’t")).toEqual(['dont', 'cant']);
  });
  it('finds words of one family', () => {
    for (const [a, b] of [['hungry', 'hunger'], ['remember', 'remembering'], ['berry', 'berries'], ['depressed', 'depression'], ['retinotopy', 'retinotopic']]) expect(alike(a, b), `${a} ${b}`).toBeGreaterThan(0.7);
    expect(alike('cookies', 'cook')).toBe(0);
    expect(alike('amyg', 'amygdala')).toBeGreaterThan(0.3);
    expect(alike('port', 'important')).toBe(0);
  });
  it('counts letters that are wrong', () => {
    expect(steps('hipocampus', 'hippocampus', 2)).toBe(1);
    expect(steps('synaspe', 'synapse', 2)).toBe(1);
    expect(steps('neuron', 'neuron', 1)).toBe(0);
    expect(steps('axon', 'dendrite', 2)).toBe(3);
  });
});

describe('reading a lesson', () => {
  const source = `import Hook from '../Hook.astro';

<Hook title="A dangerous dinner">
Chefs train for **years**.
</Hook>

## Two "doors"

The <Term id="x">sodium channel</Term> has p < .05 and *two* gates, see [the lab](/lab/). {/* a remark */}

<Predict question="Is 1 > 2?" options={['a > b', 'no']} explain="Secret." />

| Rod | Cone |
| --- | --- |
| many | few |

### Small

- One
- Two

## Common questions

<Faq q="Why a squid?">
Its axon is *wide*.
</Faq>
`;
  const { sections, faqs } = read(source);
  it('keeps the text, and leaves the code and the answers to predictions out', () => {
    expect(sections.map((s) => s.title)).toEqual(['', 'Two "doors"', 'Common questions']);
    expect(sections[0].text).toBe('A dangerous dinner. Chefs train for years.');
    expect(sections[1].text).toBe('The sodium channel has p < .05 and two gates, see the lab. Rod · Cone. many · few. Small. One Two');
    expect(sections[2].text).toBe('');
  });
  it('keeps questions and their answers apart', () => {
    expect(faqs).toEqual([{ q: 'Why a squid?', a: 'Its axon is wide.' }]);
    expect(faqId('Why can’t I “see” it?')).toBe('q-why-cant-i-see-it');
  });
  it('gives each question of a lesson a place of its own', () => {
    const files = readdirSync('src/content/lessons', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.mdx'));
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) {
      const r = read(readFileSync(join('src/content/lessons', f), 'utf8').replace(/^---[\s\S]*?\n---\n/, ''));
      const ids = r.faqs.map((x) => faqId(x.q));
      expect(new Set(ids).size, f).toBe(ids.length);
      for (const s of [...r.sections.map((x) => x.text), ...r.faqs.map((x) => x.a)]) expect(s, f).not.toMatch(/[{}\\]|\*|\]\(|<\/|\bimport /);
    }
  });
});

const items: Item[] = [
  { kind: 'lesson', at: '2.3', title: 'The action potential', href: 'l/ap/', about: 'How a neuron makes a spike.', parts: [['Meet the doors', 'doors'], ['Refractory periods', 'refractory']] },
  { kind: 'word', at: '2.3', title: 'Action potential', href: 'g/#ap', about: 'A brief reversal of the voltage.' },
  { kind: 'part', title: 'Hippocampus', href: 'a/hippocampus/', about: 'Stores new memories.', more: 'seahorse | forgetting | names' },
  { kind: 'question', at: '7.1', title: 'Why can I not tickle myself?', href: 'l/#q', about: '' },
  { kind: 'word', at: '4.7', title: 'Anterograde amnesia', href: 'g/#aa', about: 'Nothing new stays.' },
  { kind: 'page', title: 'Privacy', href: 'privacy/', about: 'No cookies.' },
];
const library = new Library(items);
library.addTexts([
  [0, -1, 'A pufferfish can kill.'],
  [0, 0, 'The sodium channel opens. The potassium channel is slow.'],
  [0, 1, 'Right after a spike the sodium channel is plugged. No second spike can start.'],
  [3, -1, 'Your brain predicts what your own movements will feel like.'],
]);
const top = (q: string) => library.find(q).hits[0]?.item.href;

describe('finding', () => {
  it('puts the thing with this name first', () => {
    expect(top('action potential')).toBe('g/#ap');
    expect(top('hippoc')).toBe('a/hippocampus/');
    expect(top('2.3')).toBe('l/ap/');
    expect(top('lesson 2.3')).toBe('l/ap/');
  });
  it('finds a place in a lesson, and shows the sentence', () => {
    const [h] = library.find('second spike').hits;
    expect(h.places[0]).toEqual({ title: 'Refractory periods', hash: 'refractory', line: 'No second spike can start.' });
  });
  it('answers questions', () => {
    const [h] = library.find('why can’t I tickle myself?').hits;
    expect(h.answer).toBe('Your brain predicts what your own movements will feel like.');
  });
  it('helps with typing mistakes, and says so', () => {
    const f = library.find('hipocampus');
    expect(f.instead).toBe('hippocampus');
    expect(f.hits[0].item.title).toBe('Hippocampus');
    expect(library.find('potasium').instead).toBe('potassium');
  });
  it('knows some words of everyday life', () => {
    expect(library.find('memory loss').hits.map((h) => h.item.title)).toContain('Anterograde amnesia');
  });
  it('finds nothing for nonsense, and nothing for nothing', () => {
    expect(library.find('xyzzyq').hits).toEqual([]);
    expect(library.find('  ?! ').hits).toEqual([]);
    expect(library.find('the').hits.length).toBeLessThan(3);
  });
});

describe('showing', () => {
  it('marks whole words', () => {
    expect(marked('The sodium channels, not sodas', ['sodium', 'channel']).filter((b) => b.on).map((b) => b.text)).toEqual(['sodium', 'channels']);
    expect(marked('H.M. was', ['hm']).filter((b) => b.on).map((b) => b.text)).toEqual(['H.M']);
    expect(marked('<b> & co', ['b']).map((b) => b.text).join('')).toBe('<b> & co');
  });
  it('cuts long sentences around the word', () => {
    const long = `${'one two three four five '.repeat(20)}hippocampus ${'six seven eight nine ten '.repeat(20)}`.trim();
    const l = line(long, ['hippocampus']);
    expect(l).toContain('hippocampus');
    expect(l.length).toBeLessThan(215);
    expect(l.startsWith('… ')).toBe(true);
    expect(l.endsWith(' …')).toBe(true);
  });
});

it('shows where to find help when somebody may need it, and not for other questions', () => {
  for (const q of ['suicide', 'I want to die', 'how to kill myself', 'self-harm', 'self harm', 'I don’t want to live anymore', 'suicidal thoughts']) expect(needsHelp(q), q).toBe(true);
  for (const q of ['why do neurons die', 'cell death', 'depression', 'kill a neuron', 'living with one eye', 'cut the cord', 'what do I want']) expect(needsHelp(q), q).toBe(false);
});

it('knows every page that is not made from a list', () => {
  const files = readdirSync('src/pages', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.astro') && !f.includes('['));
  const paths = files.map((f) => `/${f.replace(/index\.astro$/, '').replace(/\.astro$/, '/')}`).filter((p) => !['/', '/404/', '/search/', '/offline/'].includes(p));
  const tools = readFileSync('src/lib/tools.ts', 'utf8');
  const known = [...PAGES.map((p) => p.path), ...[...tools.matchAll(/path: '([^']+)'/g)].map((m) => m[1])];
  expect(paths.filter((p) => !known.includes(p))).toEqual([]);
  for (const p of known) expect(existsSync(`src/pages${p}index.astro`) || (existsSync(`src/pages${p.slice(0, -1)}.astro`) && statSync(`src/pages${p.slice(0, -1)}.astro`).isFile()), p).toBe(true);
});
