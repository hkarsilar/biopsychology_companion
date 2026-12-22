/**
 * Faces that smile on one half only, and their mirror images. Which one looks happier?
 * After the free-viewing test of Levy, Heller, Banich and Burton (1983).
 */
import { rng } from '../shared/canvas';

export const TRIALS = 12;
export interface Look {
  skin: string;
  hair: string;
  style: number;
  shirt: string;
  wide: number;
  glasses: boolean;
}
export interface Trial {
  look: Look;
  /** Is the smile of the upper face on the viewer's left? */
  upperLeft: boolean;
}
/** Skin, and hair to go with it */
const SKIN: [string, string[]][] = [
  ['#f3cfb3', ['#5a3a22', '#a8743a', '#d9b35c', '#8d8f96', '#9c3f23']],
  ['#e3b08c', ['#2b211d', '#5a3a22', '#a8743a', '#8d8f96']],
  ['#c98d64', ['#2b211d', '#4a2f1f', '#8d8f96']],
  ['#9a6644', ['#201a18', '#3a2720', '#8d8f96']],
  ['#6f4630', ['#1b1615', '#2e211d', '#a3a4a8']],
];
const pick = <T>(list: T[], r: number) => list[Math.floor(r * list.length)];

export function series(seed: number): Trial[] {
  const r = rng(seed);
  // As often on top as below, in a random order
  const sides = Array.from({ length: TRIALS }, (_, i) => i % 2 === 0);
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }
  const start = Math.floor(r() * SKIN.length);
  return sides.map((upperLeft, i) => ({
    upperLeft,
    look: {
      skin: SKIN[(start + i * 2) % SKIN.length][0],
      hair: pick(SKIN[(start + i * 2) % SKIN.length][1], r()),
      style: (i + Math.floor(r() * 2)) % 4,
      shirt: pick(['#4f7fc4', '#4a9b74', '#b8587c', '#7d6bc4', '#c98a3a'], r()),
      wide: 0.92 + r() * 0.14,
      glasses: r() < 0.25,
    },
  }));
}

/** Chance of exactly k out of n when both answers are equally likely */
export function chance(k: number, n: number): number {
  let c = 1;
  for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
  return c / 2 ** n;
}
/** Chance of a result that is at least this far from the middle, in both directions */
export function atLeast(k: number, n: number): number {
  let p = 0;
  for (let i = 0; i <= n; i++) if (Math.abs(i - n / 2) >= Math.abs(k - n / 2) - 1e-9) p += chance(i, n);
  return p;
}
