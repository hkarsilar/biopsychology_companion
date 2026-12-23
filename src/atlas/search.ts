/** Search the atlas by name or by what a part does: "balance", "why am I hungry", "V1". */
export interface Entry {
  id: string;
  name: string;
  job: string;
  also: string[];
  find: string[];
  /** Parts that it gets news from, and parts that it sends news to */
  in: string[];
  out: string[];
}

const EMPTY = new Set(
  'a an the and or of in on at to for from with without my your me you i is are am be do does did can could it its this that what where which who why when how part parts brain area region cortex makes make lets let feel feeling something not no'.split(' '),
);
const BRITISH: [RegExp, string][] = [
  [/color/g, 'colour'],
  [/gray/g, 'grey'],
  [/recogniz/g, 'recognis'],
  [/odor/g, 'odour'],
  [/flavor/g, 'flavour'],
];
export function words(text: string): string[] {
  let t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']s\b/g, '');
  for (const [a, b] of BRITISH) t = t.replace(a, b);
  return t.split(/[^a-z0-9]+/).filter(Boolean);
}
const ENDING = /^(|s|es|ies|d|ed|e|y|ry|er|ers|or|ing|ion|ions|al|ful|ness|ly|ity|ment)$/;
/** 1 for the same word, less for the beginning of a word, and for hungry and hunger or remember and remembering */
function alike(asked: string, word: string): number {
  if (asked === word) return 1;
  let n = 0;
  while (asked[n] && asked[n] === word[n]) n++;
  if (n >= 4 && ENDING.test(asked.slice(n)) && ENDING.test(word.slice(n))) return 0.8;
  return asked.length >= 2 && n === asked.length ? 0.2 + (0.5 * n) / word.length : 0;
}
const best = (asked: string, list: string[]): number => Math.max(0, ...list.map((w) => alike(asked, w)));

export function search(query: string, entries: Entry[], most = 8): Entry[] {
  const all = words(query);
  const useful = all.filter((w) => !EMPTY.has(w));
  const asked = useful.length ? useful : all;
  if (!asked.length) return [];
  const scored = entries.map((e) => {
    const [name, also, find, job] = [words(e.name), e.also.flatMap(words), e.find.flatMap(words), words(e.job)];
    let hits = 0;
    let score = 0;
    for (const w of asked) {
      const s = Math.max(best(w, name) * 10, best(w, also) * 8, best(w, find) * 6, best(w, job) * 3);
      if (s > 0) hits++;
      score += s;
    }
    // Words that stand at the front of the list describe the part best
    const first = e.find.findIndex((f) => words(f).some((x) => asked.some((w) => alike(w, x) >= 0.5)));
    if (first >= 0) score += 2 / (first + 1);
    // While you are still typing a name
    if (name.join(' ').startsWith(all.join(' '))) score += 6;
    return { e, hits, score };
  });
  const top = Math.max(...scored.map((s) => s.hits));
  if (!top) return [];
  const high = Math.max(...scored.filter((s) => s.hits === top).map((s) => s.score));
  return scored
    .filter((s) => s.hits === top && s.score > high * 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map((s) => s.e);
}
