/**
 * A test of phrenology. In this town, the size of a bump and the character of a person have nothing to do with each
 * other. What you find depends on which visitors you write down.
 */
import { rng } from '../shared/canvas';

export interface Visitor {
  bump: boolean;
  thief: boolean;
  /** For the drawing and the story */
  seed: number;
}
/** Counts: [bump & thief, bump & honest, flat & thief, flat & honest] */
export type Table = [number, number, number, number];

/** Twelve visitors, three of every kind, in random order */
export function morning(seed: number): Visitor[] {
  const r = rng(seed);
  const list = Array.from({ length: 12 }, (_, i) => ({ bump: i % 4 < 2, thief: i % 2 === 0, seed: Math.floor(r() * 1e6) }));
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
/** A town without any relation between bump and character */
export function town(n: number, seed: number): Visitor[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({ bump: r() < 0.45, thief: r() < 0.5, seed: Math.floor(r() * 1e6) }));
}
export const fits = (v: Visitor) => v.bump === v.thief;
export function count(list: Visitor[]): Table {
  const t: Table = [0, 0, 0, 0];
  for (const v of list) t[(v.bump ? 0 : 2) + (v.thief ? 0 : 1)]++;
  return t;
}
/** Share of thieves among people with and without the bump; null when there is nobody */
export function rates([a, b, c, d]: Table): [number | null, number | null] {
  return [a + b ? a / (a + b) : null, c + d ? c / (c + d) : null];
}
const BUMP_HONEST = [
  'The bump of honesty behind it is even larger and keeps it in check.',
  'He will steal one day. The organ is only sleeping.',
  'A bone inflammation in childhood. This is not a real bump.',
  'His mother brought him up strictly. The organ could not grow into action.',
];
const FLAT_THIEF = [
  'He stole out of hunger, not out of character.',
  'The organ is large on the other side of the head.',
  'He was led astray by friends with bumps.',
  'The bump has shrunk since he went to prison.',
];
export const excuse = (v: Visitor) => (v.bump ? BUMP_HONEST : FLAT_THIEF)[v.seed % 4];
const THIEVES = ['was caught with nine silver spoons', 'sells horses that belong to others', 'took the money from the church box', 'collects purses, but not his own'];
const HONEST = ['found a purse and brought it back', 'is a baker and gives full weight', 'keeps the books of the orphanage, to the last penny', 'paid a debt that nobody remembered'];
export const story = (v: Visitor) => (v.thief ? THIEVES : HONEST)[Math.floor(v.seed / 7) % 4];
