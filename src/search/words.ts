/** Small helpers for all search boxes of the site: cutting a text into words, and comparing words. */

/** Words that say nothing about what somebody is looking for */
export const EMPTY = new Set(
  'a an the and or of in on at to for from with without my your me you i is are am be was were do does did can could it its this that these those what where which who why when how makes make lets let feel feeling something not no we our they their there then than as if so but about after before into have has get got will would should some any cant cannot dont doesnt didnt isnt arent wasnt wont wouldnt im ive id youre thats whats hows really actually exactly please tell explain many much eg ie'.split(
    ' ',
  ),
);

/** The site is written in British English. American spelling finds the same pages. */
const BRITISH: [RegExp, string][] = [
  [/color/g, 'colour'],
  [/gray/g, 'grey'],
  [/odor/g, 'odour'],
  [/flavor/g, 'flavour'],
  [/behavior/g, 'behaviour'],
  [/\bcenter/g, 'centre'],
  [/\bfiber/g, 'fibre'],
  [/anesthe/g, 'anaesthe'],
  [/\bhemo/g, 'haemo'],
  [/\bfet(us|al)/g, 'foet$1'],
  [/recogniz/g, 'recognis'],
  [/iz(e|ed|es|er|ing|ation|ations)\b/g, 'is$1'],
];
const SMALL: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '⁺': '+', '⁻': '-', '²': '2' };

export function words(text: string): string[] {
  let t = text
    .toLowerCase()
    .replace(/[₀-₄⁺⁻²]/g, (c) => SMALL[c])
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']s\b/g, '')
    // H.M. and HM are the same patient
    .replace(/\b([a-z])\.([a-z])\.?(?![a-z])/g, '$1$2')
    // don't and can't are one word each
    .replace(/([a-z])[’']([a-z])/g, '$1$2');
  for (const [a, b] of BRITISH) t = t.replace(a, b);
  return t.split(/[^a-z0-9α-ω]+/).filter(Boolean);
}

const ENDING = /^(|s|es|ies|d|ed|e|y|ry|er|ers|or|ing|ion|ions|al|ful|ness|ly|ity|ment|ic|ical|ically)$/;
/** 1 for the same word, less for the beginning of a word, and for hungry and hunger or remember and remembering */
export function alike(asked: string, word: string): number {
  if (asked === word) return 1;
  let n = 0;
  while (asked[n] && asked[n] === word[n]) n++;
  const [a, b] = [asked.slice(n), word.slice(n)];
  // berry and berries, but not cook and cookies
  const plural = (x: string, y: string) => x !== 'ies' || y === 'y';
  if (n >= 4 && ENDING.test(a) && ENDING.test(b) && plural(a, b) && plural(b, a)) return 0.8;
  return asked.length >= 2 && n === asked.length ? 0.2 + (0.5 * n) / word.length : 0;
}

/** How many letters you have to change, add, leave out or swap to get from one word to the other; stops counting above `most` */
export function steps(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      row[j] = Math.min(row[j - 1] + 1, last[j] + 1, last[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > most) return most + 1;
    before = last;
    last = row;
  }
  return last[b.length];
}
