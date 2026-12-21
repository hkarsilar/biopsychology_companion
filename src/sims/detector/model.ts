/** One neuron that looks at 25 points of light. Its weights and its threshold decide what it detects. */

export const N = 5;
export const CELLS = N * N;
export type Weight = -1 | 0 | 1;

export interface Pattern {
  id: string;
  name: string;
  light: boolean[];
}

const draw = (rows: string) => [...rows.replace(/\s/g, '')].map((c) => c === '#');

export const PATTERNS: Pattern[] = [
  { id: 'upright', name: 'upright bar', light: draw('..#.. ..#.. ..#.. ..#.. ..#..') },
  { id: 'broken', name: 'upright bar with a gap', light: draw('..#.. ..#.. ..... ..#.. ..#..') },
  { id: 'flat', name: 'flat bar', light: draw('..... ..... ##### ..... .....') },
  { id: 'rising', name: 'rising bar', light: draw('....# ...#. ..#.. .#... #....') },
  { id: 'falling', name: 'falling bar', light: draw('#.... .#... ..#.. ...#. ....#') },
  { id: 'plus', name: 'plus sign', light: draw('..#.. ..#.. ##### ..#.. ..#..') },
  { id: 'cross', name: 'cross', light: draw('#...# .#.#. ..#.. .#.#. #...#') },
  { id: 'dot', name: 'single dot', light: draw('..... ..... ..#.. ..... .....') },
  { id: 'full', name: 'light everywhere', light: draw('##### ##### ##### ##### #####') },
  { id: 'dark', name: 'no light at all', light: draw('..... ..... ..... ..... .....') },
];

export interface Goal {
  id: string;
  name: string;
  /** Patterns the neuron should fire for; it should stay silent for all others */
  wants: string[];
  hint: string;
}

export const GOALS: Goal[] = [
  { id: 'upright', name: 'An upright bar, and nothing else', wants: ['upright'], hint: 'Make the points on the bar excite the neuron. Then let the points next to it inhibit the neuron, or it will also like a plus sign and light everywhere.' },
  { id: 'sloppy', name: 'An upright bar, even with a gap in it', wants: ['upright', 'broken'], hint: 'Start with a neuron that detects an upright bar, and lower the threshold by one.' },
  { id: 'rising', name: 'A rising bar, and nothing else', wants: ['rising'], hint: 'The same plan as for the upright bar, with other points.' },
  { id: 'plus', name: 'A plus sign, and nothing else', wants: ['plus'], hint: 'A plus has nine points. The threshold has to be so high that neither of its bars is enough.' },
  { id: 'light', name: 'Any light at all', wants: ['upright', 'broken', 'flat', 'rising', 'falling', 'plus', 'cross', 'dot', 'full'], hint: 'Excitation from everywhere, and a very low threshold.' },
];

export interface Sum {
  excitation: number;
  inhibition: number;
  total: number;
}

export function sum(weights: Weight[], light: boolean[]): Sum {
  let excitation = 0;
  let inhibition = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!light[i]) continue;
    if (weights[i] > 0) excitation++;
    if (weights[i] < 0) inhibition++;
  }
  return { excitation, inhibition, total: excitation - inhibition };
}

export function fires(weights: Weight[], threshold: number, light: boolean[]): boolean {
  return sum(weights, light).total >= threshold;
}

/** For each test picture: does the neuron fire, and should it? */
export function judge(weights: Weight[], threshold: number, goal: Goal) {
  const rows = PATTERNS.map((p) => {
    const yes = fires(weights, threshold, p.light);
    const want = goal.wants.includes(p.id);
    return { pattern: p, fires: yes, want, right: yes === want };
  });
  return { rows, right: rows.filter((r) => r.right).length, solved: rows.every((r) => r.right) };
}

export function weightsFor(kind: 'none' | 'upright' | 'upright-plain' | 'rising' | 'plus' | 'all'): Weight[] {
  const on = (id: string, else_: Weight) => PATTERNS.find((p) => p.id === id)!.light.map((l): Weight => (l ? 1 : else_));
  switch (kind) {
    case 'none':
      return new Array<Weight>(CELLS).fill(0);
    case 'all':
      return new Array<Weight>(CELLS).fill(1);
    case 'upright-plain':
      return on('upright', 0);
    default:
      return on(kind, -1);
  }
}

/** Weights as a short text for links: one character per point, + . or - */
export function encode(weights: Weight[]): string {
  return weights.map((w) => (w > 0 ? 'p' : w < 0 ? 'n' : '0')).join('');
}
export function decode(text: string | null): Weight[] | null {
  if (!text || !new RegExp(`^[pn0]{${CELLS}}$`).test(text)) return null;
  return [...text].map((c): Weight => (c === 'p' ? 1 : c === 'n' ? -1 : 0));
}
