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
/** hungry and hunger, remember and remembering: long words that begin alike count as the same */
function alike(asked: string, word: string): number {
  if (asked === word) return 1;
  if (word.startsWith(asked)) return asked.length >= 3 ? 0.8 : 0.3;
  if (asked.length < 4 || word.length < 4) return 0;
  if (asked.startsWith(word)) return 0.7;
  let n = 0;
  while (asked[n] && asked[n] === word[n]) n++;
  return n >= 4 && Math.max(asked.length, word.length) - n <= 3 ? 0.5 : 0;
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
      if (s >= 1) hits++;
      score += s;
    }
    // Words that stand at the front of the list describe the part best
    const first = e.find.findIndex((f) => words(f).some((x) => asked.some((w) => alike(w, x) >= 0.7)));
    if (first >= 0) score += 2 / (first + 1);
    return { e, hits, score };
  });
  const top = Math.max(...scored.map((s) => s.hits));
  if (!top) return [];
  return scored
    .filter((s) => s.hits === top)
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map((s) => s.e);
}
