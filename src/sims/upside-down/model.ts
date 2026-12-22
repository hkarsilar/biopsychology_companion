import { rng } from '../shared/canvas';

export type Thing = 'face' | 'house';
export interface Trial {
  thing: Thing;
  /** Is the picture upside down? */
  down: boolean;
  /** Who, or which house */
  seed: number;
  /** The change in the wrong picture: distance of the eyes (windows), height of the mouth (door) */
  change: { apart: number; mouth: number };
  /** Is the right picture on the left? */
  left: boolean;
}
export const TRIALS = 12;

/** Six upright and six turned, in a random order */
export function trials(thing: Thing, seed: number): Trial[] {
  const r = rng(seed);
  const all = Array.from({ length: TRIALS }, (_, i): Trial => {
    const m = Math.floor(i / 2) % 2 ? 1 : -1;
    return { thing, down: i % 2 === 1, seed: Math.floor(r() * 1e6), change: { apart: m * 1.5, mouth: (i % 3 ? m : -m) * 1.3 }, left: r() < 0.5 };
  });
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

export interface Score {
  n: number;
  right: number;
}
export type Board = Record<Thing, { up: Score; down: Score }>;
export const empty = (): Board => ({ face: { up: { n: 0, right: 0 }, down: { n: 0, right: 0 } }, house: { up: { n: 0, right: 0 }, down: { n: 0, right: 0 } } });
export function count(b: Board, t: Trial, right: boolean): void {
  const s = b[t.thing][t.down ? 'down' : 'up'];
  s.n++;
  if (right) s.right++;
}
export const rate = (s: Score): number | null => (s.n ? s.right / s.n : null);
/** Rounded, from experiments of this kind. Half would be pure guessing. */
export const TYPICAL: Record<Thing, { up: number; down: number }> = { face: { up: 0.89, down: 0.7 }, house: { up: 0.84, down: 0.78 } };
/** How much turning costs */
export const cost = (b: Board, thing: Thing): number | null => {
  const [u, d] = [rate(b[thing].up), rate(b[thing].down)];
  return u === null || d === null ? null : u - d;
};
/** The angle at which most people begin to find the changed face strange, degrees away from upright */
export const STRANGE = 100;
