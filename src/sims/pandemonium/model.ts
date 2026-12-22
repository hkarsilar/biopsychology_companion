/**
 * Pandemonium, after an idea of Oliver Selfridge (1959): feature demons count simple things in a
 * drawing, letter demons shout louder the better the counts fit, and the loudest one wins.
 */

/** Nine corner points in three rows of three, numbered 0 to 8 */
export type Kind = 'upright' | 'lying' | 'sloping';

export interface Segment {
  id: string;
  a: number;
  b: number;
  kind: Kind;
  name: string;
}

const seg = (id: string, a: number, b: number, kind: Kind, name: string): Segment => ({ id, a, b, kind, name });

export const SEGMENTS: Segment[] = [
  seg('a', 0, 1, 'lying', 'Top line, left half'),
  seg('b', 1, 2, 'lying', 'Top line, right half'),
  seg('c', 3, 4, 'lying', 'Middle line, left half'),
  seg('d', 4, 5, 'lying', 'Middle line, right half'),
  seg('e', 6, 7, 'lying', 'Bottom line, left half'),
  seg('f', 7, 8, 'lying', 'Bottom line, right half'),
  seg('g', 0, 3, 'upright', 'Left side, upper half'),
  seg('h', 3, 6, 'upright', 'Left side, lower half'),
  seg('i', 1, 4, 'upright', 'Centre, upper half'),
  seg('j', 4, 7, 'upright', 'Centre, lower half'),
  seg('k', 2, 5, 'upright', 'Right side, upper half'),
  seg('l', 5, 8, 'upright', 'Right side, lower half'),
  seg('m', 0, 4, 'sloping', 'From the upper left corner to the centre'),
  seg('n', 2, 4, 'sloping', 'From the upper right corner to the centre'),
  seg('o', 4, 6, 'sloping', 'From the centre to the lower left corner'),
  seg('p', 4, 8, 'sloping', 'From the centre to the lower right corner'),
  seg('q', 3, 7, 'sloping', 'From the middle of the left side to the middle of the bottom'),
  seg('r', 5, 7, 'sloping', 'From the middle of the right side to the middle of the bottom'),
];

export const LETTER_SHAPES: Record<string, string> = {
  A: 'abcdghkl',
  C: 'abefgh',
  E: 'abcdefgh',
  F: 'abcdgh',
  H: 'cdghkl',
  I: 'ij',
  K: 'cghnp',
  L: 'efgh',
  N: 'ghklmp',
  O: 'abefghkl',
  T: 'abij',
  U: 'efghkl',
  V: 'gkqr',
  X: 'mnop',
};
export const NAMES = Object.keys(LETTER_SHAPES);

export const FEATURES = [
  { id: 'upright', name: 'Upright lines', weight: 0.5 },
  { id: 'lying', name: 'Lying lines', weight: 0.5 },
  { id: 'sloping', name: 'Sloping lines', weight: 0.5 },
  { id: 'ends', name: 'Loose ends', weight: 0.8 },
  { id: 'corners', name: 'Corners', weight: 0.5 },
  { id: 'junctions', name: 'Junctions', weight: 1 },
  { id: 'holes', name: 'Closed spaces', weight: 1.2 },
] as const;
export type Counts = Record<(typeof FEATURES)[number]['id'], number>;

const at = (n: number): [number, number] => [n % 3, Math.floor(n / 3)];

/** What the feature demons report. They count, but they do not say where. */
export function count(on: Iterable<string>): Counts {
  const set = new Set(on);
  const segs = SEGMENTS.filter((s) => set.has(s.id));
  const near: Segment[][] = Array.from({ length: 9 }, (_, n) => segs.filter((s) => s.a === n || s.b === n));
  const straight = (n: number) => {
    const [p, q] = near[n].map((s) => at(s.a === n ? s.b : s.a));
    const [x, y] = at(n);
    return p[0] + q[0] === 2 * x && p[1] + q[1] === 2 * y;
  };
  let ends = 0;
  let corners = 0;
  let junctions = 0;
  near.forEach((l, n) => {
    if (l.length === 1) ends++;
    else if (l.length === 2 && !straight(n)) corners++;
    else if (l.length > 2) junctions++;
  });
  // Closed spaces, from Euler's formula: lines − points + separate pieces
  const root = Array.from({ length: 9 }, (_, i) => i);
  const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i])));
  segs.forEach((s) => (root[find(s.a)] = find(s.b)));
  const used = near.map((l, n) => (l.length ? n : -1)).filter((n) => n >= 0);
  const pieces = new Set(used.map(find)).size;
  return {
    // Two halves in a row count as one long line, a single half as a half
    upright: segs.filter((s) => s.kind === 'upright').length / 2,
    lying: segs.filter((s) => s.kind === 'lying').length / 2,
    sloping: segs.filter((s) => s.kind === 'sloping').length / 2,
    ends,
    corners,
    junctions,
    holes: segs.length - used.length + pieces,
  };
}

const PLAN: Record<string, Counts> = Object.fromEntries(NAMES.map((l) => [l, count(LETTER_SHAPES[l])]));
export const planOf = (letter: string): Counts => PLAN[letter];

export type Context = 'alone' | '-gg' | '-ox';
/** Words that a letter would complete */
export const WORDS: Record<Context, Record<string, string>> = {
  alone: {},
  '-gg': { E: 'EGG' },
  '-ox': { F: 'FOX' },
};
const HELP = 0.12;

/** How loud every letter demon shouts, 0 to 1. Word demons shout along when the letter makes a word. */
export function shouts(c: Counts, context: Context = 'alone'): Record<string, number> {
  const empty = FEATURES.every((f) => c[f.id] === 0);
  return Object.fromEntries(
    NAMES.map((l) => {
      if (empty) return [l, 0];
      const d = FEATURES.reduce((s, f) => s + f.weight * Math.abs(c[f.id] - PLAN[l][f.id]), 0);
      const own = Math.max(0, 1 - d / 5);
      return [l, context === 'alone' ? own : own * (1 - HELP) + (WORDS[context][l] && own > 0.3 ? HELP : 0)];
    }),
  );
}

/** The decision demon: the loudest letters. More than one if they are equally loud. */
export function loudest(s: Record<string, number>): string[] {
  const max = Math.max(...Object.values(s));
  return max <= 0 ? [] : NAMES.filter((l) => s[l] > max - 1e-9);
}

const BITS = SEGMENTS.length;
const mask = (kind: Kind) => SEGMENTS.reduce((m, s, i) => (s.kind === kind ? m | (1 << i) : m), 0);
const MASKS = [mask('upright'), mask('lying'), mask('sloping')];
const ones = (m: number) => {
  let n = 0;
  for (; m; m &= m - 1) n++;
  return n;
};

/** Another drawing for which every feature demon reports the same number, or null if there is none. */
export function twin(on: ReadonlySet<string>, seed: number): string[] | null {
  const own = SEGMENTS.reduce((m, s, i) => (on.has(s.id) ? m | (1 << i) : m), 0);
  if (!own) return null;
  const want = JSON.stringify(count(on));
  const per = MASKS.map((k) => ones(own & k));
  const all = 1 << BITS;
  // An odd step visits every drawing once, in an order that looks random
  const step = 97001;
  for (let n = 1, m = (seed * 7919) % all; n < all; n++, m = (m + step) % all) {
    if (m === own || MASKS.some((k, i) => ones(m & k) !== per[i])) continue;
    const ids = SEGMENTS.filter((_, i) => (m >> i) & 1).map((s) => s.id);
    if (JSON.stringify(count(ids)) === want) return ids;
  }
  return null;
}
