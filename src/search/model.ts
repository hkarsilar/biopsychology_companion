/** What the search box of the site knows, and how it finds the best pages for what you type. No server: it all runs in the browser. */
import { alike, EMPTY, steps, words } from './words';

export const KINDS = {
  lesson: { name: 'Lesson', many: 'Lessons' },
  question: { name: 'Question', many: 'Questions' },
  word: { name: 'Word', many: 'Words' },
  part: { name: 'Brain part', many: 'Brain parts' },
  lab: { name: 'Lab', many: 'Labs' },
  case: { name: 'Case file', many: 'Case files' },
  tool: { name: 'Tool', many: 'Tools' },
  class: { name: 'Class', many: 'Classes' },
  page: { name: 'Page', many: 'Other pages' },
} as const;
export type Kind = keyof typeof KINDS;

/** One thing that can be found */
export interface Item {
  kind: Kind;
  title: string;
  /** Address inside the site, without the base: "lab/action-potential/" */
  href: string;
  /** One or two sentences: the definition of a word, the summary of a lesson */
  about: string;
  /** Other names and everyday words, not shown */
  more?: string;
  /** Where it belongs: "2.3" */
  at?: string;
  /** Headings of a lesson, each with its place on the page */
  parts?: [title: string, hash: string][];
}
/** A piece of longer text: the number of its item, the number of its heading (-1 when it stands before the first one), and the text */
export type Text = [item: number, part: number, text: string];

export interface Hit {
  item: Item;
  score: number;
  /** The text of an answered question */
  answer?: string;
  /** Places in a lesson that fit, the best first */
  places: { title: string; hash: string; line: string }[];
}
export interface Found {
  hits: Hit[];
  /** The words that were looked for, to mark them in the results */
  asked: string[];
  /** What we looked for instead, when a word was not found anywhere */
  instead?: string;
}

/** What people type, and what it is called here. A pair of words counts only when both are typed. */
const ALSO: Record<string, string> = {
  communicate: 'synapse',
  talk: 'synapse',
  message: 'signal',
  electricity: 'electrical',
  scared: 'fear',
  afraid: 'fear',
  forget: 'memory',
  forgetting: 'memory',
  pill: 'drug',
  pills: 'drug',
  medicine: 'drug',
  medication: 'drug',
  scanner: 'mri',
  sad: 'depression',
  sadness: 'depression',
  ache: 'pain',
  hurt: 'pain',
  hurts: 'pain',
  'memory loss': 'amnesia',
  'lost memory': 'amnesia',
  'nerve cell': 'neuron',
  'nerve cells': 'neuron',
  'brain cell': 'neuron',
  'brain cells': 'neuron',
  'brain scan': 'mri',
  'face blindness': 'prosopagnosia',
  'many neurons': 'billion neurons',
  'many cells': 'billion cells',
  'left brain': 'hemisphere',
  'right brain': 'hemisphere',
  'happy hormone': 'dopamine',
  'happiness hormone': 'dopamine',
  'electric shock': 'electroconvulsive',
  'shock therapy': 'electroconvulsive',
  'practice test': 'exam',
  'old exam': 'exam',
  'past exam': 'exam',
};

const WEIGHT = { title: 10, more: 7, heading: 5, about: 3, text: 1.4 };
/** A good answer of one of these kinds goes a little before the others */
const LIKED: Record<Kind, number> = { lesson: 1.12, question: 1, word: 1.1, part: 1.1, lab: 1, case: 0.95, tool: 1.3, class: 0.85, page: 0.95 };

interface Unit {
  item: number;
  /** -1 for the item itself, otherwise the number of the text */
  text: number;
}

export class Library {
  private units: Unit[] = [];
  private texts: Text[] = [];
  /** The answer to each question */
  private answers = new Map<Item, string>();
  /** For each word: in which units it stands, and how much it counts there */
  private lists = new Map<string, Map<number, number>>();
  readonly items: Item[];

  constructor(items: Item[]) {
    this.items = items;
    items.forEach((item, i) => {
      const u = this.units.push({ item: i, text: -1 }) - 1;
      const title = words(item.title);
      this.note(u, title, WEIGHT.title * (0.75 + 0.25 / Math.max(1, title.length)));
      if (item.more) this.note(u, words(item.more), WEIGHT.more);
      if (item.at) this.note(u, [item.at.replace('.', '')], WEIGHT.title);
      for (const [t] of item.parts ?? []) this.note(u, words(t), WEIGHT.heading);
      this.note(u, words(item.about), WEIGHT.about);
    });
  }

  /** The longer texts arrive later than the names, because they are larger. */
  addTexts(texts: Text[]): void {
    for (const t of texts) {
      const n = this.texts.push(t) - 1;
      if (this.items[t[0]].kind === 'question') this.answers.set(this.items[t[0]], t[2]);
      const u = this.units.push({ item: t[0], text: n }) - 1;
      const heading = this.items[t[0]].parts?.[t[1]]?.[0];
      if (heading) this.note(u, words(heading), WEIGHT.heading * 1.1);
      const list = words(t[2]);
      const often = new Map<string, number>();
      for (const w of list) often.set(w, (often.get(w) ?? 0) + 1);
      const long = 0.75 + (0.25 * list.length) / 180;
      for (const [w, times] of often) this.note(u, [w], (WEIGHT.text * (1 + 0.6 * Math.log(times))) / long);
    }
  }

  private note(unit: number, list: string[], weight: number): void {
    for (const w of list) {
      let m = this.lists.get(w);
      if (!m) this.lists.set(w, (m = new Map()));
      if ((m.get(unit) ?? 0) < weight) m.set(unit, weight);
    }
  }

  /** Words of the site that are close to a word that we do not have: hipocampus */
  private nearest(w: string): string | undefined {
    if (w.length < 4 || /\d/.test(w)) return undefined;
    const most = w.length < 8 ? 1 : 2;
    let best: { word: string; by: number; times: number } | undefined;
    for (const [word, m] of this.lists) {
      if (word.length < 4) continue;
      const by = steps(w, word, most);
      if (by <= most && (!best || by < best.by || (by === best.by && m.size > best.times))) best = { word, by, times: m.size };
    }
    return best?.word;
  }

  find(query: string): Found {
    const typed = words(query);
    const found = this.search(query);
    const both = Object.keys(ALSO).find((k) => k.includes(' ') && ` ${typed.join(' ')} `.includes(` ${k} `));
    if (!both) return found;
    // The same question in the words of the course, next to the words that were typed
    const other = this.search(typed.join(' ').replace(both, ALSO[both]));
    const best = new Map(found.hits.map((h) => [h.item, h]));
    const top = (f: Found) => f.hits[0]?.score || 1;
    for (const h of other.hits) {
      const score = (h.score * top(found)) / top(other);
      const have = best.get(h.item);
      if (!have || have.score < score) best.set(h.item, { ...h, score: score * 1.05 });
    }
    return { hits: [...best.values()].sort((a, b) => b.score - a.score), asked: [...new Set([...found.asked, ...other.asked])] };
  }

  private search(query: string): Found {
    const all = words(query);
    // "2.3" and "lesson 2.3" mean the lesson with this number
    const number = query.match(/^\s*(?:lesson\s*)?(\d)\.(\d+)\s*$/i);
    const useful = all.filter((w) => !EMPTY.has(w));
    let asked = number ? [`${number[1]}${number[2]}`] : [...new Set(useful.length ? useful : all)];
    if (!asked.length) return { hits: [], asked: [] };

    // Which words of the site fit each word that was typed, and how well
    let changed = false;
    const fits = asked.map((w, i) => {
      const f = this.like(w);
      if (f.size) return f;
      const near = this.nearest(w);
      if (!near) return f;
      changed = true;
      asked[i] = near;
      return this.like(near);
    });
    if (fits.every((f) => !f.size)) return { hits: [], asked };

    const total = this.items.length;
    const per: Map<number, number>[] = [];
    const rare = fits.map((f) => {
      const best = new Map<number, number>();
      const items = new Set<number>();
      for (const [word, strength] of f)
        for (const [u, weight] of this.lists.get(word)!) {
          const v = weight * strength;
          if (v > (best.get(u) ?? 0)) best.set(u, v);
          if (strength >= 0.8) items.add(this.units[u].item);
        }
      per.push(best);
      return Math.log(1 + total / (1 + items.size));
    });
    // A word that nobody has ever written here cannot be found, but it should not cost all results the same
    const wanted = rare.reduce((s, r, i) => s + (fits[i].size ? r : 0), 0);

    const own = new Map<number, number[]>();
    const inText = new Map<number, Map<number, number[]>>();
    const row = (m: Map<number, number[]>, k: number) => m.get(k) ?? (m.set(k, asked.map(() => 0)), m.get(k)!);
    per.forEach((best, i) => {
      for (const [u, v] of best) {
        const { item, text } = this.units[u];
        if (text < 0) row(own, item)[i] = v;
        else {
          if (!inText.has(item)) inText.set(item, new Map());
          row(inText.get(item)!, text)[i] = v;
        }
      }
    });

    const scored = [...new Set([...own.keys(), ...inText.keys()])].map((n) => {
      const mine = own.get(n) ?? asked.map(() => 0);
      const places = [...(inText.get(n) ?? [])]
        .map(([text, v]) => {
          const here = v.filter((x) => x > 0).length / asked.length;
          return { text, score: v.reduce((s, x, i) => s + rare[i] * x, 0) * here * this.together(this.texts[text][2], asked) };
        })
        .sort((a, b) => b.score - a.score);
      const top = places[0] ? inText.get(n)!.get(places[0].text)! : undefined;
      let score = 0;
      let there = 0;
      asked.forEach((_, i) => {
        // The words should stand close together: what stands only in another part of a long lesson counts for less
        const anywhere = Math.max(0, ...[...(inText.get(n)?.values() ?? [])].map((v) => v[i]));
        const v = Math.max(mine[i], top?.[i] ?? 0, 0.5 * anywhere) + 0.15 * Math.min(mine[i], top?.[i] ?? 0);
        score += rare[i] * v;
        if (v > 0) there += rare[i];
      });
      const item = this.items[n];
      const share = wanted ? there / wanted : 0;
      const plain = score * share ** 2 * LIKED[item.kind];
      return { item, places, share, plain, score: plain * this.named(item, all, asked) };
    });
    const most = Math.max(...scored.map((s) => s.share));
    const good = scored.filter((s) => s.share >= most * 0.75).sort((a, b) => b.score - a.score);
    const least = Math.max(0, ...good.map((s) => s.plain)) * 0.14;

    const hits = good
      .filter((s) => s.plain > least)
      .slice(0, 60)
      .map(({ item, score, places }): Hit => {
        const strong = places.filter((p) => p.score >= places[0].score * 0.45).slice(0, 3);
        return {
          item,
          score,
          answer: this.answers.get(item),
          places:
            item.kind === 'question'
              ? []
              : strong.map((p) => {
                  const [, part, text] = this.texts[p.text];
                  const [title, hash] = item.parts?.[part] ?? ['', ''];
                  return { title, hash, line: line(text, asked) };
                }),
        };
      });
    return { hits, asked, instead: changed ? asked.join(' ') : undefined };
  }

  private like(w: string): Map<string, number> {
    const out = new Map<string, number>();
    const other = ALSO[w];
    for (const word of this.lists.keys()) {
      const s = Math.max(alike(w, word), other ? 0.7 * alike(other, word) : 0);
      if (s > 0) out.set(word, s);
    }
    return out;
  }
  /** More when the title is what was typed, or begins with it */
  private named(item: Item, all: string[], asked: string[]): number {
    const typed = all.join(' ');
    const names = [item.title, ...(item.more?.split(' | ') ?? [])].map((t) => words(t).join(' '));
    if (names.some((t) => t === typed || t === asked.join(' '))) return 1.8;
    if (names[0].startsWith(typed)) return 1.35;
    return asked.length > 1 ? this.together(`${item.title}. ${item.about}`, asked) : 1;
  }
  /** More when several words stand next to each other, as they were typed */
  private together(text: string, asked: string[]): number {
    if (asked.length < 2) return 1;
    return ` ${words(text).join(' ')}`.includes(` ${asked.join(' ')}`) ? 1.5 : 1;
  }
}

/** Does this word of a text belong to one of the words that were asked for? */
export const fitsAny = (word: string, asked: string[]): boolean => words(word).some((w) => asked.some((a) => alike(a, w) >= (a.length < 4 ? 0.6 : 0.5)));

/** A text in pieces, with a mark on each word that was asked for */
export function marked(text: string, asked: string[]): { text: string; on: boolean }[] {
  const out: { text: string; on: boolean }[] = [];
  for (const bit of text.split(/([\p{L}\p{N}₀-₄⁺⁻²](?:[\p{L}\p{N}₀-₄⁺⁻²]|[’'.](?=\p{L}))*)/u)) {
    if (!bit) continue;
    const on = /[\p{L}\p{N}]/u.test(bit) && fitsAny(bit, asked);
    const last = out.at(-1);
    if (last && last.on === on) last.text += bit;
    else out.push({ text: bit, on });
  }
  return out;
}

const STOP = /(?<=[.!?…]["”’)]?)\s+(?=["“‘(]?[A-ZÀ-Ý0-9])/;
/** The sentence that has the most of the words, not longer than about 200 letters */
export function line(text: string, asked: string[], most = 200): string {
  let best = '';
  let top = -1;
  for (const s of text.split(STOP)) {
    const list = words(s);
    const n = asked.reduce((sum, a) => sum + Math.max(0, ...list.map((w) => alike(a, w))), 0) - (s.length > most ? 0.15 : 0);
    if (n > top) [top, best] = [n, s];
  }
  if (best.length <= most) return best;
  // Too long: keep the piece around the first word that fits
  const bits = best.split(' ');
  const first = Math.max(0, bits.findIndex((b) => fitsAny(b, asked)));
  let [from, to] = [first, first + 1];
  while (bits.slice(from, to).join(' ').length < most - 20 && (from > 0 || to < bits.length)) {
    if (to < bits.length) to++;
    if (from > 0 && to - first > (first - from) * 2) from--;
    else if (to >= bits.length) from--;
  }
  return `${from > 0 ? '… ' : ''}${bits.slice(from, to).join(' ')}${to < bits.length ? ' …' : ''}`;
}

/** Words of somebody who may need a person, and not a lesson */
const HELP =
  /\bsuicid|\bkill(ing)? (myself|me)\b|\b(want|wish|going|like) to die\b|\bend(ing)? (my life|it all)\b|\bself[- ]?harm|\bhurt(ing)? myself\b|\bcut(ting)? myself\b|\b(don.?t|do not|dont) want to (live|be here|wake up)\b|\bno reason to live\b|\bbetter off dead\b|\bzelfmoord/i;
export const needsHelp = (query: string): boolean => HELP.test(query.replace(/[’']/g, "'"));
