import { rng } from '../shared/canvas';

/** How well the two roads know a snake from a stick, in standard deviations */
export const FAST_D = 1.5;
/** When each road has its answer, in seconds after the light reaches the eye */
export const TIMES = { fast: 0.12, slow: 0.35 };
/** If the first jump comes only from the slow road, the snake is quicker than you in this share of cases */
export const LATE_BITE = 0.4;

export type Roads = 'both' | 'fast' | 'slow';
export const ROADS: [Roads, string][] = [
  ['both', 'Both roads'],
  ['fast', 'Only the fast road'],
  ['slow', 'Only the slow road'],
];
export interface World {
  /** Snakes among 1000 shapes on the path */
  snakes: number;
  /** How bad a bite is, counted in jumps for nothing */
  bite: number;
}
/** Chance to be above a limit, for a normal curve */
export function above(limit: number, mean: number): number {
  const x = (limit - mean) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const e = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-x * x);
  return 0.5 * (1 - (x < 0 ? -e : e));
}
export interface Result {
  /** Per 1000 shapes */
  bites: number;
  /** Jumps for nothing */
  jumps: number;
  /** Jumps after which nobody said "it was a stick" */
  unsettled: number;
  cost: number;
}
/** What 1000 shapes cost. `limit` is where the alarm of the fast road goes off: low means nervous. */
export function thousand(limit: number, w: World, roads: Roads): Result {
  const n = w.snakes;
  const hit = roads === 'slow' ? 0 : above(limit, FAST_D);
  const bites = n * (1 - hit) * (roads === 'fast' ? 0.9 : LATE_BITE);
  const jumps = roads === 'slow' ? 0 : (1000 - n) * above(limit, 0);
  const unsettled = roads === 'fast' ? jumps : 0;
  return { bites, jumps, unsettled, cost: bites * w.bite + jumps + unsettled * 4 };
}
export const LIMITS = Array.from({ length: 101 }, (_, i) => -2.5 + (i / 100) * 6.5);
/** Slider 0 (cool) to 100 (nervous) to the limit */
export const limitOf = (nerves: number) => LIMITS[100 - Math.round(nerves)];
/** The setting that costs least */
export function best(w: World, roads: Roads): number {
  let k = 0;
  for (let i = 1; i <= 100; i++) if (thousand(limitOf(i), w, roads).cost < thousand(limitOf(k), w, roads).cost) k = i;
  return k;
}

export interface Shape {
  snake: boolean;
  /** What the fast road makes of it: around 0 for a stick, around FAST_D for a snake */
  feels: number;
  /** For the picture */
  bends: number;
  wave: number;
  turn: number;
  tone: number;
}
/** One shape on the path. In the first minutes, there are more snakes than in a real forest. */
export function shape(r: () => number, share = 0.4): Shape {
  const snake = r() < share;
  const noise = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const feels = (snake ? FAST_D : 0) + noise;
  // A curved stick feels more like a snake, a straight snake less
  const curl = Math.min(1, Math.max(0, 0.32 + feels * 0.17));
  return { snake, feels, bends: 1.6 + r() * 1.5, wave: curl, turn: (r() - 0.5) * 0.7, tone: r() };
}
export type Outcome = 'jumped-snake' | 'late' | 'bitten' | 'jumped-stick' | 'calm';
export function outcome(s: Shape, limit: number, roads: Roads, luck: number): Outcome {
  const alarm = roads !== 'slow' && s.feels > limit;
  if (s.snake) return alarm ? 'jumped-snake' : luck < (roads === 'fast' ? 0.9 : LATE_BITE) ? 'bitten' : 'late';
  return alarm ? 'jumped-stick' : 'calm';
}
export const START: World = { snakes: 10, bite: 1000 };
export { rng };
