/** Threshold units: the simplest model neuron, shared by the logic, XOR and practice labs. */

export interface Unit {
  weights: number[];
  threshold: number;
}

/** Weighted sum, rounded so that 0.1 + 0.2 reaches a threshold of 0.3. */
export function net(weights: number[], inputs: number[]): number {
  const s = weights.reduce((a, w, i) => a + w * inputs[i], 0);
  return Math.round(s * 1000) / 1000 + 0;
}

export function fire(u: Unit, inputs: number[]): 0 | 1 {
  return net(u.weights, inputs) >= u.threshold ? 1 : 0;
}

/** The four combinations of two inputs, in the order of a truth table. */
export const ROWS: [number, number][] = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];

export interface Task {
  id: string;
  name: string;
  /** The same thing in everyday words */
  story: string;
  /** Wanted output for the four rows */
  wants: [number, number, number, number];
}

export const TASKS: Task[] = [
  { id: 'and', name: 'A AND B', story: 'Fire only if both inputs are on.', wants: [0, 0, 0, 1] },
  { id: 'or', name: 'A OR B', story: 'Fire if at least one input is on.', wants: [0, 1, 1, 1] },
  { id: 'not', name: 'NOT A', story: 'Fire unless A is on. B does not matter.', wants: [1, 1, 0, 0] },
  { id: 'but-not', name: 'A but NOT B', story: 'Fire if A is on, unless B stops it.', wants: [0, 0, 1, 0] },
  { id: 'nor', name: 'Neither A nor B', story: 'Fire only if everything is quiet.', wants: [1, 0, 0, 0] },
  { id: 'nand', name: 'Not both', story: 'Fire unless both inputs are on.', wants: [1, 1, 1, 0] },
  { id: 'xor', name: 'One, but not both', story: 'Fire if exactly one input is on.', wants: [0, 1, 1, 0] },
];

export function outputs(f: (inputs: [number, number]) => number): number[] {
  return ROWS.map((r) => f(r));
}

/** Format a weight or a sum with a real minus sign. */
export function num(x: number): string {
  return (Math.round(x * 100) / 100).toString().replace('-', '−');
}
