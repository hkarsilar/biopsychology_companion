/**
 * Throwing with glasses that shift the world to one side. A simple learner corrects itself by a part of every error;
 * that is enough to give the slow recovery and the error in the other direction when the glasses come off.
 */
import { rng } from '../shared/canvas';

export type Who = 'healthy' | 'cerebellum';
export type Phase = 'before' | 'glasses' | 'after';
export const PHASES: [Phase, number][] = [['before', 6], ['glasses', 16], ['after', 8]];
export const THROWS = PHASES.reduce((a, [, n]) => a + n, 0);
/** How far the glasses shift the throw, in degrees to the right */
export const SHIFT = 18;
export function phaseOf(n: number): Phase {
  return n < 6 ? 'before' : n < 22 ? 'glasses' : 'after';
}
/** Direction of the target in every throw, in degrees from straight ahead */
export const TARGETS = Array.from({ length: THROWS }, (_, i) => [0, -9, 7, -4, 11, -12, 3, 9, -7][i % 9]);

export interface Learner {
  /** Correction that the cerebellum has learned, in degrees */
  own: number;
  rate: number;
  spread: number;
}
export const LEARNER: Record<Who, { rate: number; spread: number }> = {
  healthy: { rate: 0.24, spread: 1.8 },
  cerebellum: { rate: 0.015, spread: 4.2 },
};
/** Errors of one series of throws, in degrees; plus is to the right of the target. */
export function series(who: Who, seed = 3): number[] {
  const r = rng(seed);
  const { rate, spread } = LEARNER[who];
  let own = 0;
  return Array.from({ length: THROWS }, (_, n) => {
    const noise = (r() + r() + r() - 1.5) * 1.6 * spread;
    const e = own + (phaseOf(n) === 'glasses' ? SHIFT : 0) + noise;
    own = own * 0.99 - rate * (own + (phaseOf(n) === 'glasses' ? SHIFT : 0) + noise * 0.4);
    return e;
  });
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
/** The three numbers that tell the story */
export function summary(errors: number[]): { first: number; last: number; after: number } {
  return { first: mean(errors.slice(6, 8)), last: mean(errors.slice(18, 22)), after: mean(errors.slice(22, 24)) };
}
