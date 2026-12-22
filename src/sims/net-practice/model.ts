/** Endless practice problems: work out what a small network of threshold units does. */

import { rng } from '../shared/canvas';
import { fire, net, type Unit } from '../shared/unit';

export type Level = 'one' | 'three' | 'hidden';

export interface Problem {
  level: Level;
  seed: number;
  inputs: number[];
  /** One unit, or two hidden units followed by the output unit */
  units: Unit[];
}

export interface Step {
  /** Name of the unit, as in the drawing */
  name: string;
  /** What arrives at the unit */
  from: number[];
  weights: number[];
  threshold: number;
  sum: number;
  fires: 0 | 1;
}

export const LEVELS: Record<Level, string> = {
  one: 'One neuron, two inputs',
  three: 'One neuron, three inputs',
  hidden: 'A network with a hidden layer',
};

export function makeProblem(level: Level, seed: number): Problem {
  const r = rng(seed * 104729 + level.length * 31 + 7);
  for (let i = 0; i < 5; i++) r();
  const weight = () => {
    const w = (1 + Math.floor(r() * 9)) / 10;
    return r() < 0.36 ? -w : w;
  };
  const unitFor = (inputs: number[]): Unit => {
    // Keep the sum and the threshold apart, so that no answer hangs on a rounding error.
    for (;;) {
      const weights = inputs.map(weight);
      const s = net(weights, inputs);
      const gap = (1 + Math.floor(r() * 4)) / 10;
      const threshold = Math.round((s + (r() < 0.5 ? -gap : gap)) * 10) / 10;
      if (threshold > 0 && threshold <= 1.5) return { weights, threshold };
      if (inputs.every((x) => x === 0)) return { weights, threshold: gap };
    }
  };
  const n = level === 'three' ? 3 : 2;
  let inputs: number[];
  do inputs = Array.from({ length: n }, () => (r() < 0.72 ? 1 : 0));
  while (!inputs.some((x) => x === 1));
  if (level !== 'hidden') return { level, seed, inputs, units: [unitFor(inputs)] };
  // A problem in which no hidden unit fires has nothing left to calculate, so draw again.
  for (;;) {
    const h1 = unitFor(inputs);
    const h2 = unitFor(inputs);
    const hidden = [fire(h1, inputs), fire(h2, inputs)];
    if (hidden[0] + hidden[1] === 0) continue;
    return { level, seed, inputs, units: [h1, h2, unitFor(hidden)] };
  }
}

export function solve(p: Problem): Step[] {
  const step = (name: string, u: Unit, from: number[]): Step => ({ name, from, weights: u.weights, threshold: u.threshold, sum: net(u.weights, from), fires: fire(u, from) });
  if (p.level !== 'hidden') return [step('N', p.units[0], p.inputs)];
  const a = step('H1', p.units[0], p.inputs);
  const b = step('H2', p.units[1], p.inputs);
  return [a, b, step('Output', p.units[2], [a.fires, b.fires])];
}

/** Read a number the way students type it: 0.5, .5, 0,5, −0.5 */
export function parse(text: string): number | null {
  const t = text.trim().replace(',', '.').replace('−', '-');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}
