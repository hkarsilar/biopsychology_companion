/** Six years of mood, week by week, for seven people. 0 is ordinary, −4 cannot get out of bed, +4 does not sleep at all. */
import { rng } from '../shared/canvas';

export const WEEKS = 312;
export const LOW = -2;
export const HIGH = 2;
export type Kind = 'ordinary' | 'grief' | 'one' | 'many' | 'persistent' | 'bipolar1' | 'bipolar2';
export const KINDS: { id: Kind; name: string; about: string }[] = [
  { id: 'ordinary', name: 'Ordinary ups and downs', about: 'Bad weeks and good weeks, and none of them stays.' },
  { id: 'grief', name: 'Grief after a loss', about: 'The low mood comes in waves, with better days between them, and the waves slowly get further apart.' },
  { id: 'one', name: 'One depressive episode', about: 'Several months far below, and then the person is back.' },
  { id: 'many', name: 'Recurrent depression', about: 'Episode after episode, with ordinary times between them.' },
  { id: 'persistent', name: 'Persistent depressive disorder', about: 'Never quite as low as in an episode, but low for years. Many people think that this is just their character.' },
  { id: 'bipolar1', name: 'Bipolar I disorder', about: 'Depressions, and at least one mania: a week or more far above, with hardly any sleep and plans that end badly.' },
  { id: 'bipolar2', name: 'Bipolar II disorder', about: 'Depressions and short, milder highs. Nobody goes to a doctor because of these highs.' },
];
export interface Case {
  name: string;
  kind: Kind;
  mood: number[];
  /** The week in which this person asks for help */
  visit: number;
}
/** A smooth hill or valley from week a to week b */
function bump(m: number[], a: number, b: number, depth: number, edge = 5) {
  for (let i = Math.max(0, Math.ceil(a - edge)); i < Math.min(WEEKS, b + edge); i++) {
    const up = Math.min(1, Math.max(0, (i - a + edge) / edge));
    const down = Math.min(1, Math.max(0, (b + edge - i) / edge));
    const k = Math.min(up, down);
    m[i] += depth * k * k * (3 - 2 * k);
  }
}
const SHAPE: Record<Kind, (m: number[], r: () => number) => number> = {
  ordinary: () => 152,
  grief: (m, r) => {
    let at = 120;
    for (let k = 0; k < 10; k++) {
      bump(m, at, at + 1, -3.1 + k * 0.24, 1.5);
      at += Math.round(5 + k * 2.4 + r() * 2);
    }
    return 128;
  },
  one: (m) => {
    bump(m, 142, 172, -3);
    return 156;
  },
  many: (m) => {
    bump(m, 28, 54, -2.9);
    bump(m, 128, 168, -3.1);
    bump(m, 232, 262, -3);
    return 246;
  },
  persistent: (m) => {
    bump(m, 40, 290, -1.55, 14);
    return 170;
  },
  bipolar1: (m) => {
    bump(m, 60, 67, 3.5, 2);
    bump(m, 76, 108, -3.1);
    bump(m, 214, 250, -3);
    return 232;
  },
  bipolar2: (m) => {
    bump(m, 20, 52, -2.8);
    bump(m, 60, 63, 2.7, 1.5);
    bump(m, 118, 150, -3);
    bump(m, 194, 197, 2.8, 1.5);
    bump(m, 226, 262, -2.9);
    return 244;
  },
};
export function diary(kind: Kind, seed: number): { mood: number[]; visit: number } {
  const r = rng(seed * 4447);
  const mood: number[] = [];
  let v = 0;
  for (let i = 0; i < WEEKS; i++) {
    v = v * 0.55 + (r() - 0.5) * 1.35;
    mood.push(v);
  }
  const visit = SHAPE[kind](mood, r);
  // A single bad week belongs to every life
  if (kind === 'ordinary') for (const w of [47, 151, 236]) mood[w] = -2.3;
  return { mood: mood.map((x) => Math.max(-4, Math.min(4, x))), visit };
}
const PEOPLE: [string, Kind][] = [
  ['Fenna', 'one'],
  ['Milan', 'bipolar1'],
  ['Sara', 'persistent'],
  ['Joost', 'many'],
  ['Amira', 'grief'],
  ['Lotte', 'bipolar2'],
  ['Emre', 'ordinary'],
];
export const CASES: Case[] = PEOPLE.map(([name, kind], i) => ({ name, kind, ...diary(kind, i + 2) }));

export interface Seen {
  weeks: number;
  low: number;
  high: number;
  /** The longest run of low weeks in the window */
  run: number;
  mean: number;
}
export function look(mood: number[], from: number, to: number): Seen {
  const part = mood.slice(Math.max(0, from), Math.min(WEEKS, to));
  let run = 0;
  let best = 0;
  for (const v of part) {
    run = v <= LOW ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { weeks: part.length, low: part.filter((v) => v <= LOW).length, high: part.filter((v) => v >= HIGH).length, run: best, mean: part.reduce((a, b) => a + b, 0) / Math.max(1, part.length) };
}
