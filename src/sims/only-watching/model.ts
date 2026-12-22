/** Six areas and a hidden wiring. All busy areas light up in the scanner, but which ones does the task need? */
import { rng } from '../shared/canvas';

/** link: on the only way from the picture to the answer. twin: one of two ways. watcher: gets the signal, sends nothing on. idle: not involved. */
export type Role = 'link' | 'twin' | 'watcher' | 'idle';
export type Verdict = 'needed' | 'spare' | 'watching';
export const VERDICT: Record<Verdict, string> = { needed: 'needed', spare: 'one of two ways', watching: 'only watching' };
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export interface Wiring {
  roles: Role[];
  /** Pairs of areas; -1 is the picture and 6 the answer */
  arrows: [number, number][];
}
export function wire(seed: number, twins: boolean): Wiring {
  const r = rng(seed * 7919 + (twins ? 13 : 1));
  const order = [0, 1, 2, 3, 4, 5];
  for (let i = 5; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const roles: Role[] = new Array(6);
  const arrows: [number, number][] = [];
  if (twins) {
    const [first, a, b, last, w, idle] = order;
    roles[first] = roles[last] = 'link';
    roles[a] = roles[b] = 'twin';
    roles[w] = 'watcher';
    roles[idle] = 'idle';
    arrows.push([-1, first], [first, a], [first, b], [a, last], [b, last], [last, 6], [r() < 0.5 ? first : last, w]);
  } else {
    const [a, b, w1, w2, w3, idle] = order;
    roles[a] = roles[b] = 'link';
    roles[w1] = roles[w2] = roles[w3] = 'watcher';
    roles[idle] = 'idle';
    arrows.push([-1, a], [a, b], [b, 6], [a, w1], [r() < 0.5 ? a : b, w2], [w1, w3]);
  }
  return { roles, arrows };
}
/** Does the signal still reach the answer when some areas are disturbed? */
export function works(w: Wiring, off: number[]): boolean {
  const seen = new Set([-1]);
  for (let round = 0; round < 8; round++) for (const [a, b] of w.arrows) if (seen.has(a) && !off.includes(b)) seen.add(b);
  return seen.has(6);
}
export interface Result {
  off: number[];
  /** Percent right, and mean time to answer in ms */
  right: number;
  ms: number;
}
export const TRIALS = 40;
export function run(w: Wiring, off: number[], luck: () => number): Result {
  const ok = works(w, off);
  const slow = ok && off.some((i) => w.roles[i] === 'twin');
  const p = ok ? 0.97 : 0.52;
  let n = 0;
  for (let i = 0; i < TRIALS; i++) if (luck() < p) n++;
  return { off: [...off].sort(), right: Math.round((100 * n) / TRIALS), ms: Math.round(480 + (ok ? 0 : 190) + (slow ? 70 : 0) + (luck() + luck() - 1) * 18) };
}
export const truth = (r: Role): Verdict => (r === 'link' ? 'needed' : r === 'twin' ? 'spare' : 'watching');
