/** What one threshold unit with two inputs can and cannot do. */

import { ROWS, TASKS, fire, outputs, type Task, type Unit } from '../shared/unit';

export function score(u: Unit, task: Task): { got: number[]; right: number; solved: boolean } {
  const got = outputs((x) => fire(u, x));
  const right = got.filter((g, i) => g === task.wants[i]).length;
  return { got, right, solved: right === 4 };
}

/** Which of the known tasks does this unit compute right now, if any? */
export function nameOf(u: Unit): Task | null {
  const got = outputs((x) => fire(u, x));
  return TASKS.find((t) => t.wants.every((w, i) => w === got[i])) ?? null;
}

/** One setting that solves the task, for "show me". XOR has none. */
export const SOLUTIONS: Record<string, Unit | null> = {
  and: { weights: [1, 1], threshold: 1.5 },
  or: { weights: [1, 1], threshold: 0.5 },
  not: { weights: [-1, 0], threshold: -0.5 },
  'but-not': { weights: [1, -1], threshold: 0.5 },
  nor: { weights: [-1, -1], threshold: -0.5 },
  nand: { weights: [-1, -1], threshold: -1.5 },
  xor: null,
};

/** Try every setting on the sliders. Used by the "let the computer search" button and the tests. */
export function search(task: Task, step = 0.5, limit = 2): { tried: number; found: number; best: number } {
  let tried = 0;
  let found = 0;
  let best = 0;
  for (let a = -limit; a <= limit; a += step) {
    for (let b = -limit; b <= limit; b += step) {
      for (let t = -limit * 1.5; t <= limit * 1.5; t += step / 2) {
        tried++;
        const r = score({ weights: [a, b], threshold: t }, task).right;
        best = Math.max(best, r);
        if (r === 4) found++;
      }
    }
  }
  return { tried, found, best };
}

/** The straight line on which the sum equals the threshold, cut to a square, or null if there is none. */
export function boundary(u: Unit, lo: number, hi: number): [number, number, number, number] | null {
  const [a, b] = u.weights;
  const t = u.threshold;
  if (Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9) return null;
  const pts: [number, number][] = [];
  const add = (x: number, y: number) => {
    if (x >= lo - 1e-9 && x <= hi + 1e-9 && y >= lo - 1e-9 && y <= hi + 1e-9 && !pts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 1e-6)) pts.push([x, y]);
  };
  if (Math.abs(b) > 1e-9) {
    add(lo, (t - a * lo) / b);
    add(hi, (t - a * hi) / b);
  }
  if (Math.abs(a) > 1e-9) {
    add((t - b * lo) / a, lo);
    add((t - b * hi) / a, hi);
  }
  return pts.length >= 2 ? [pts[0][0], pts[0][1], pts[1][0], pts[1][1]] : null;
}

export { ROWS, TASKS };
