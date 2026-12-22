import { rng } from '../shared/canvas';

/** One slot, one card, three people. Angles in degrees, 0 = upright, −90 to 90. */
export type Who = 'you' | 'df' | 'oa';
export type Job = 'match' | 'post';

/** Bring an angle back to −90 … 90, because a card that is turned by 180 degrees looks the same */
export const wrap = (a: number): number => ((((a + 90) % 180) + 180) % 180) - 90;
export const TRIALS = 8;
/** The card slips in when it is this close to the angle of the slot */
export const FITS = 13;

/** Standard deviations: how exactly the hand turns, and how far it goes wrong (in slot lengths) */
export const HAND: Record<Who, { turn: number; miss: number }> = {
  you: { turn: 3, miss: 0 },
  df: { turn: 5, miss: 0 },
  oa: { turn: 32, miss: 0.55 },
};

function normal(r: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - r() * 0.999)) * Math.cos(2 * Math.PI * r());
}
export interface Throw {
  /** Error of the angle, degrees */
  turn: number;
  /** Error of the place, in slot lengths */
  dx: number;
  dy: number;
}
export function reach(who: Who, r: () => number): Throw {
  const h = HAND[who];
  const a = r() * Math.PI * 2;
  const d = h.miss ? h.miss * (0.7 + 0.6 * r()) : 0;
  return { turn: Math.max(-80, Math.min(80, normal(r) * h.turn)), dx: Math.cos(a) * d, dy: Math.sin(a) * d };
}
export const goesIn = (t: Throw): boolean => Math.abs(t.turn) < FITS && Math.hypot(t.dx, t.dy) < 0.2;

/** What a person would answer in the matching task: the error in degrees */
export function match(who: Who, r: () => number): number {
  return who === 'df' ? r() * 180 - 90 : normal(r) * (who === 'you' ? 3.5 : 5);
}
/** The slot: never two times nearly the same */
export function slots(seed: number): number[] {
  const r = rng(seed);
  const all = Array.from({ length: TRIALS }, (_, i) => wrap(-80 + i * 22 + r() * 12));
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}
export const typical = (e: number[]): number => (e.length ? e.reduce((s, v) => s + Math.abs(v), 0) / e.length : 0);
