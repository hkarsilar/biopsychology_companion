/** A drink that empties the brain of serotonin for a few hours, and five groups of people who drink it. */
import { rng } from '../shared/canvas';

export type Group = 'healthy' | 'family' | 'free' | 'nora' | 'ssri';
export interface About {
  id: Group;
  name: string;
  about: string;
  /** How many of 12 get clearly worse */
  worse: number;
  /** How far the mood of these goes down, and that of the others */
  deep: number;
  light: number;
}
export const GROUPS: About[] = [
  { id: 'healthy', name: 'Healthy people', about: 'never depressed, and nobody in the family either', worse: 0, deep: 0, light: 1 },
  { id: 'family', name: 'Healthy, but a parent was depressed', about: 'never depressed themselves', worse: 1, deep: 16, light: 5 },
  { id: 'free', name: 'Depressed in the past, no medicine now', about: 'well for at least half a year', worse: 4, deep: 24, light: 5 },
  { id: 'nora', name: 'Well again with a noradrenaline medicine', about: 'it blocks the transporters for noradrenaline', worse: 1, deep: 20, light: 3 },
  { id: 'ssri', name: 'Well again with an SSRI', about: 'it blocks the transporters for serotonin', worse: 6, deep: 31, light: 6 },
];
export const PEOPLE = 12;
/** The hours of the study day */
export const HOURS = 24;
/** Tryptophan in the blood, in percent of the morning */
export const blood = (t: number, real: boolean): number => {
  if (!real) return 100 + 18 * bump(t, 2.5, 2);
  const down = 1 - Math.exp(-t / 1.9);
  const up = 1 / (1 + Math.exp(-(t - 12.5) / 1.6));
  return 100 - 85 * down * (1 - up);
};
const bump = (t: number, mid: number, wide: number) => Math.exp(-(((t - mid) / wide) ** 2));
/** The mood follows the serotonin, a few hours later */
const dip = (t: number) => (1 / (1 + Math.exp(-(t - 4) / 0.8))) * (1 / (1 + Math.exp((t - 14.5) / 1.8)));

export interface Person {
  start: number;
  drop: number;
  phase: number;
  worse: boolean;
}
export function people(group: Group, real: boolean, seed: number): Person[] {
  const g = GROUPS.find((x) => x.id === group)!;
  const r = rng(seed);
  const order = Array.from({ length: PEOPLE }, (_, i) => i);
  for (let i = PEOPLE - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((k, i) => {
    const worse = real && k < g.worse;
    return { start: 64 + 20 * ((i * 5) % 12) / 12 + 4 * r(), drop: worse ? g.deep * (0.8 + 0.4 * r()) : real ? Math.min(8.5, g.light * 2 * r()) : 3 * (r() - 0.5), phase: r() * 6.3, worse };
  });
}
export const mood = (p: Person, t: number): number => p.start - p.drop * dip(t) + 1.6 * Math.sin(t * 0.9 + p.phase) * Math.min(1, t);
/** "Clearly worse" is a fall of ten points or more */
export const counted = (ps: Person[]): number => ps.filter((p) => p.drop >= 10).length;
