/** Two inputs, two hidden units, one output: the smallest network that can do "one, but not both". */

import { ROWS, TASKS, fire, net, type Task, type Unit } from '../shared/unit';

export interface Network {
  /** Hidden units H1 and H2, each listening to A and B */
  h1: Unit;
  h2: Unit;
  /** Output unit, listening to H1 and H2 */
  out: Unit;
}

export interface Trace {
  input: [number, number];
  hidden: [number, number];
  sums: [number, number, number];
  output: number;
}

export function run(n: Network, input: [number, number]): Trace {
  const hidden: [number, number] = [fire(n.h1, input), fire(n.h2, input)];
  return { input, hidden, sums: [net(n.h1.weights, input), net(n.h2.weights, input), net(n.out.weights, hidden)], output: fire(n.out, hidden) };
}

export function table(n: Network): Trace[] {
  return ROWS.map((r) => run(n, r));
}

export function scoreNetwork(n: Network, task: Task) {
  const rows = table(n);
  const right = rows.filter((r, i) => r.output === task.wants[i]).length;
  return { rows, right, solved: right === 4 };
}

const u = (a: number, b: number, threshold: number): Unit => ({ weights: [a, b], threshold });

/** Three different ways to solve XOR. */
export const RECIPES: Record<string, { name: string; how: string; network: Network }> = {
  veto: {
    name: 'OR, but not AND',
    how: 'H1 fires if at least one input is on. H2 fires if both are on, and it vetoes the output.',
    network: { h1: u(1, 1, 0.5), h2: u(1, 1, 1.5), out: u(1, -1, 0.5) },
  },
  specialists: {
    name: 'Two specialists',
    how: 'H1 fires for “A but not B”, H2 for “B but not A”. The output fires for either of them.',
    network: { h1: u(1, -1, 0.5), h2: u(-1, 1, 0.5), out: u(1, 1, 0.5) },
  },
  nand: {
    name: 'At least one, and not both',
    how: 'H1 fires if at least one input is on, H2 unless both are on. The output needs both of them.',
    network: { h1: u(1, 1, 0.5), h2: u(-1, -1, -1.5), out: u(1, 1, 1.5) },
  },
};

export const BLANK: Network = { h1: u(1, 1, 0.5), h2: u(1, 1, 0.5), out: u(1, 1, 0.5) };

export const XOR = TASKS.find((t) => t.id === 'xor')!;

/** Can the output unit still tell the wanted rows apart, given what the hidden units report? */
export function hiddenVerdict(n: Network, task: Task): 'mixed' | 'separable' | 'crossed' {
  const rows = table(n);
  const want = new Map<string, Set<number>>();
  rows.forEach((r, i) => {
    const k = r.hidden.join();
    want.set(k, (want.get(k) ?? new Set()).add(task.wants[i]));
  });
  if ([...want.values()].some((s) => s.size > 1)) return 'mixed';
  // The only way four corners fail to be separable is the crossed pattern.
  const at = (a: number, b: number) => [...(want.get(`${a},${b}`) ?? [])][0];
  const [oo, oi, io, ii] = [at(0, 0), at(0, 1), at(1, 0), at(1, 1)];
  if (oo !== undefined && oi !== undefined && io !== undefined && ii !== undefined && oo === ii && oi === io && oo !== oi) return 'crossed';
  return 'separable';
}
