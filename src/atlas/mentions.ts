/** Finds the names of brain parts in the text of a lesson. */

/** The words to look for: the name without what stands in brackets, the other names, and extra words. */
export function wordsOf(name: string, also: string[], words: string[]): string[] {
  const inside = name.match(/\(([^)]+)\)/)?.[1];
  return [...new Set([name.replace(/ \(.*\)/, ''), ...(inside ? [inside] : []), ...also, ...words])];
}

/** Lesson text without its header, imports and the code around it */
export function plain(mdx: string): string {
  return mdx
    .replace(/^import .*$/gm, ' ')
    .replace(/<[A-Z][^>]*?\bid="[^"]*"/g, ' ')
    .replace(/https?:\S+/g, ' ')
    .replace(/[’]/g, "'")
    .replace(/<[^>]+>/g, '')
    .replace(/\*\*/g, '');
}

const cache = new Map<string, RegExp>();
function pattern(words: string[]): RegExp {
  const key = words.join('|');
  let p = cache.get(key);
  if (!p) {
    const parts = [...words]
      .sort((a, b) => b.length - a.length)
      .map((w) => {
        const q = w.replace(/[’]/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        // Short names in capitals (V1, MT) count only in capitals; the others in any case, with an s at the end
        return /^[A-Z0-9]{2,4}$/.test(w) ? { q, exact: true } : { q: `${q}s?`, exact: false };
      });
    const any = parts.map((x) => (x.exact ? x.q : [...x.q].map((c) => (/[a-z]/i.test(c) ? `[${c.toLowerCase()}${c.toUpperCase()}]` : c)).join('')));
    cache.set(key, (p = new RegExp(`(?<![A-Za-z0-9])(?:${any.join('|')})(?![A-Za-z0-9])`, 'g')));
  }
  return p;
}
export function count(text: string, words: string[]): number {
  return [...plain(text).matchAll(pattern(words))].length;
}
