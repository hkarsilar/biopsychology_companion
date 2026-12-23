/**
 * A town of a hundred adults, 18 to 80 years old today, and every depressive episode of their lives.
 * Time is in years, 0 is today.
 */
export interface Life {
  woman: boolean;
  /** Year of birth, before today */
  birth: number;
  /** Episodes as [begin, end] */
  episodes: [number, number][];
}
export const TOWN = 100;
export const END = 85;
/** The chance to have at least one episode before the age of 75 */
export const RISK = { woman: 0.3, man: 0.16 };

function normal(r: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}
export function life(woman: boolean, age: number, r: () => number): Life {
  const birth = -age;
  const episodes: [number, number][] = [];
  if (r() < (woman ? RISK.woman : RISK.man)) {
    // The first one comes most often between 18 and 35
    let at = 12 + Math.exp(Math.log(17) + 0.62 * normal(r));
    let again = 0.7;
    while (at < END) {
      // Half of the episodes end within seven months, some last for years
      const long = r() < 0.12 ? 2 + r() * 7 : Math.max(0.1, Math.exp(Math.log(0.55) + 0.6 * normal(r)));
      episodes.push([birth + at, birth + Math.min(END, at + long)]);
      if (r() > again) break;
      again = 0.92;
      at += long + 0.3 - Math.log(1 - r()) * 2;
    }
  }
  return { woman, birth, episodes };
}
export function town(r: () => number, n = TOWN): Life[] {
  return Array.from({ length: n }, (_, i) => life(i % 2 === 0, 18 + r() * 62, r)).sort((a, b) => a.birth - b.birth);
}
export type Ask = 'today' | 'year' | 'sofar' | 'whole';
export const ASKS: { id: Ask; name: string; from: number; to: number; say: string }[] = [
  { id: 'today', name: 'Today', from: 0, to: 0, say: 'are in an episode today' },
  { id: 'year', name: 'In the last 12 months', from: -1, to: 0, say: 'had an episode in the last 12 months' },
  { id: 'sofar', name: 'At any time so far', from: -200, to: 0, say: 'have had an episode at some time in their life so far' },
  { id: 'whole', name: 'At any time in the whole life', from: -200, to: 200, say: 'have an episode at some time between birth and old age' },
];
export const hit = (l: Life, a: Ask): boolean => {
  const q = ASKS.find((x) => x.id === a)!;
  return l.episodes.some(([s, e]) => s <= q.to && e >= q.from);
};
export const share = (t: Life[], a: Ask) => t.filter((l) => hit(l, a)).length / Math.max(1, t.length);
