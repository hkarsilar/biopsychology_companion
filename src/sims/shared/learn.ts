/** The perceptron learning rule, shared by the berry lab and the picture lab. */

import { fire, net, type Unit } from './unit';

export interface Lesson {
  sum: number;
  fired: 0 | 1;
  want: 0 | 1;
  /** want − fired: +1 it should have fired, −1 it should not have */
  error: -1 | 0 | 1;
  before: Unit;
  after: Unit;
}

const tidy = (x: number) => Math.round(x * 1e6) / 1e6 + 0;

/**
 * One example, one correction. Right answers change nothing. After a mistake every weight moves by
 * rate × error × input, and the threshold moves the other way.
 */
export function learn(u: Unit, inputs: number[], want: 0 | 1, rate: number): Lesson {
  const fired = fire(u, inputs);
  const error = (want - fired) as -1 | 0 | 1;
  return {
    sum: net(u.weights, inputs),
    fired,
    want,
    error,
    before: u,
    after: error === 0 ? u : { weights: u.weights.map((w, i) => tidy(w + rate * error * inputs[i])), threshold: tidy(u.threshold - rate * error) },
  };
}

export function countWrong(u: Unit, examples: { inputs: number[]; want: 0 | 1 }[]): number {
  return examples.reduce((n, e) => n + (fire(u, e.inputs) === e.want ? 0 : 1), 0);
}
