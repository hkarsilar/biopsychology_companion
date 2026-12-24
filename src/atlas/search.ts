/** Search the atlas by name or by what a part does: "balance", "why am I hungry", "V1". */
import { alike, EMPTY as COMMON, words } from '../search/words';

export { words };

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

/** In the atlas, everything is a part of the brain, so these words say nothing either */
const EMPTY = new Set([...COMMON, 'part', 'parts', 'brain', 'area', 'region', 'cortex']);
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
