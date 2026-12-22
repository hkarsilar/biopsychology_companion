/** Direction words on an animal that gets up. The animal itself is drawn in shared/animal.ts. */
import { lean, type Spot } from '../shared/animal';

export type Place = Spot;
export type Word = 'rostral' | 'caudal' | 'dorsal' | 'ventral';
export const WORDS: Word[] = ['rostral', 'caudal', 'dorsal', 'ventral'];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The direction of a word at a place, in degrees; 0 is towards the right, where the animal looks, and 90 is up. */
export function direction(place: Place, word: Word, t: number): number {
  const along = place === 'brain' ? 0 : place === 'neck' ? mix(32, 90, t) : lean(t);
  const turn: Record<Word, number> = { rostral: 0, caudal: 180, dorsal: 90, ventral: 270 };
  return (along + turn[word]) % 360;
}

/** The words for a person who stands: they belong to the body, not to the nervous system. */
export const STANDING: { word: string; angle: number }[] = [
  { word: 'anterior', angle: 0 },
  { word: 'superior', angle: 90 },
  { word: 'posterior', angle: 180 },
  { word: 'inferior', angle: 270 },
];

export interface Question {
  t: number;
  place: Place;
  word: Word;
}
export function question(random: () => number, before?: Question): Question {
  const places: Place[] = ['brain', 'back', 'back', 'neck'];
  for (;;) {
    const q: Question = { t: [0, 1, 1][Math.floor(random() * 3)], place: places[Math.floor(random() * 4)], word: WORDS[Math.floor(random() * 4)] };
    if (!before || q.word !== before.word || q.place !== before.place) return q;
  }
}

const WHY: Record<Word, string> = {
  rostral: 'Rostral is the way to the nose: follow the nervous system forwards.',
  caudal: 'Caudal is the way to the tail: follow the nervous system backwards.',
  dorsal: 'Dorsal is the side of the back, where a shark has its dorsal fin.',
  ventral: 'Ventral is the side of the belly.',
};
export function explain(q: Question): string {
  const extra = q.t === 1 && q.place === 'brain' ? (q.word === 'dorsal' ? ' In a human head, this means the top.' : q.word === 'ventral' ? ' In a human head, this means the bottom.' : '') : '';
  return WHY[q.word] + extra;
}
