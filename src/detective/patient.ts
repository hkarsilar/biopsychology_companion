/** An invented patient from a number: the same number gives the same patient to everybody, for example to a whole class. */
import { lesions, opposite, placeOf, type Hit, type Lesion, type Level } from './model';

export interface Person {
  name: string;
  he: 'he' | 'she';
  age: number;
  job: string;
}
export interface Patient {
  level: Level;
  number: number;
  person: Person;
  lesion: Lesion;
  /** The first sentence, already filled in */
  says: string;
}
const PEOPLE: [string, 'he' | 'she'][] = [
  ['Mila', 'she'], ['Joost', 'he'], ['Amira', 'she'], ['Tomasz', 'he'], ['Ingrid', 'she'], ['Kofi', 'he'], ['Lucia', 'she'], ['Sven', 'he'], ['Yara', 'she'], ['Rohan', 'he'],
  ['Femke', 'she'], ['Mateo', 'he'], ['Hanna', 'she'], ['Emeka', 'he'], ['Soraya', 'she'], ['Pieter', 'he'], ['Noemi', 'she'], ['Andrei', 'he'], ['Marit', 'she'], ['Hiro', 'he'],
];
const JOBS = ['baker', 'bus driver', 'teacher', 'gardener', 'violinist', 'engineer', 'nurse', 'hairdresser', 'beekeeper', 'librarian', 'plumber', 'cook', 'painter', 'postal worker', 'translator', 'carpenter', 'pilot', 'tailor', 'farmer', 'photographer'];

/** A small random number generator (mulberry32) */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const LAST_NUMBER = 9999;

/** Fill in pronouns and sides */
export function fill(text: string, he: 'he' | 'she', hit: Hit = 'both'): string {
  const w = he === 'he' ? { he: 'he', his: 'his', him: 'him' } : { he: 'she', his: 'her', him: 'her' };
  const s = hit === 'both' ? 'left' : hit;
  return text
    .replace(/\{(he|his|him)\}/g, (_, k: 'he' | 'his' | 'him') => w[k])
    .replace(/\{(He|His|Him)\}/g, (_, k: string) => {
      const x = w[k.toLowerCase() as 'he' | 'his' | 'him'];
      return x[0].toUpperCase() + x.slice(1);
    })
    .replace(/\{same\}/g, s)
    .replace(/\{other\}/g, opposite(s));
}

export function patient(level: Level, number: number): Patient {
  const r = dice(number * 7919 + level * 104729);
  const pick = <T>(l: T[]): T => l[Math.floor(r() * l.length)];
  // First the place and then its side, so that places with two sides do not come twice as often
  const all = lesions(level);
  const place = pick([...new Set(all.map((l) => l.place))]);
  const lesion = pick(all.filter((l) => l.place === place));
  const [name, he] = pick(PEOPLE);
  return { level, number, lesion, person: { name, he, age: 24 + Math.floor(r() * 55), job: pick(JOBS) }, says: fill(pick(placeOf(place).says), he, lesion.hit) };
}
/** The number for today: everybody gets the same patient until midnight */
export const today = (d = new Date()): number => (Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000) * 37) % (LAST_NUMBER + 1);
