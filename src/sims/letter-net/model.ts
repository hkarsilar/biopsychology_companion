/** Two machines that read letters: one compares with templates, the other has a hidden layer. */

import { rng } from '../shared/canvas';
import { LETTERS, PIXELS, drawLetter, rasterise, transform, type Move } from './letters';
import { HIDDEN, hiddenBias, inputWeights, outputBias, outputWeights, templates } from './weights';

export { HIDDEN };
const OUT = LETTERS.length;

function unpack(p: { scale: number; data: string }): Float32Array {
  const raw = atob(p.data);
  return Float32Array.from({ length: raw.length }, (_, i) => ((raw.charCodeAt(i) << 24) >> 24) * p.scale);
}

const W = unpack(inputWeights);
const T = unpack(templates);

/** The weights of one hidden neuron, one for every pixel. */
export function weightsOf(j: number): Float32Array {
  return W.subarray(j * PIXELS, (j + 1) * PIXELS);
}

export function templateOf(k: number): Float32Array {
  return T.subarray(k * PIXELS, (k + 1) * PIXELS);
}

/** What a hidden neuron says to each letter. */
export function votesOf(j: number): number[] {
  return LETTERS.map((_, k) => outputWeights[k * HIDDEN + j]);
}

/** Activity of the hidden neurons, 0 (silent) to 1 (firing as fast as it can). */
export function look(x: ArrayLike<number>): Float32Array {
  const h = new Float32Array(HIDDEN);
  for (let j = 0; j < HIDDEN; j++) {
    let s = hiddenBias[j];
    for (let i = 0; i < PIXELS; i++) if (x[i]) s += W[j * PIXELS + i] * x[i];
    h[j] = 1 / (1 + Math.exp(-s));
  }
  return h;
}

/** How sure the network is of each letter; the ten numbers add up to 1. Dead neurons are silent. */
export function decide(h: ArrayLike<number>, dead?: ReadonlySet<number>): number[] {
  const y = outputBias.map((b, k) => {
    let s = b;
    for (let j = 0; j < HIDDEN; j++) if (!dead?.has(j)) s += outputWeights[k * HIDDEN + j] * h[j];
    return s;
  });
  const max = Math.max(...y);
  const e = y.map((v) => Math.exp(v - max));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
}

const centre = (x: ArrayLike<number>) => {
  let m = 0;
  for (let i = 0; i < PIXELS; i++) m += x[i] / PIXELS;
  const d = Float32Array.from({ length: PIXELS }, (_, i) => x[i] - m);
  const n = Math.sqrt(d.reduce((a, v) => a + v * v, 0)) || 1;
  return d.map((v) => v / n);
};
const T0 = LETTERS.map((_, k) => centre(templateOf(k)));

/** Overlap of the drawing with every template: 1 is a perfect match, 0 no relation. */
export function match(x: ArrayLike<number>): number[] {
  const c = centre(x);
  return T0.map((t) => t.reduce((a, v, i) => a + v * c[i], 0));
}

export function best(scores: number[], dead?: ReadonlySet<number>): number {
  let b = -1;
  scores.forEach((v, i) => {
    if (!dead?.has(i) && (b < 0 || v > scores[b])) b = i;
  });
  return b;
}

export interface Sheet {
  letter: number;
  hidden: Float32Array;
  overlap: number[];
}

/** A stack of new drawings, the same number of every letter, already seen by both readers. */
export function makeSheets(each: number, seed: number, move?: Move): Sheet[] {
  const r = rng(seed * 7907 + 13);
  return Array.from({ length: each * OUT }, (_, i) => {
    const letter = i % OUT;
    let s = drawLetter(LETTERS[letter], r, 1);
    if (move) s = transform(s, move);
    const x = rasterise(s, 1.2 + r() * 0.9);
    return { letter, hidden: look(x), overlap: match(x) };
  });
}

/** Share of right answers for every letter. */
export function scoreNet(sheets: Sheet[], dead: ReadonlySet<number>): number[] {
  return perLetter(sheets, (s) => best(decide(s.hidden, dead)));
}
export function scoreTemplates(sheets: Sheet[], dead: ReadonlySet<number>): number[] {
  return perLetter(sheets, (s) => best(s.overlap, dead));
}
function perLetter(sheets: Sheet[], answer: (s: Sheet) => number): number[] {
  const right = new Array<number>(OUT).fill(0);
  const all = new Array<number>(OUT).fill(0);
  for (const s of sheets) {
    all[s.letter]++;
    if (answer(s) === s.letter) right[s.letter]++;
  }
  return right.map((v, i) => v / all[i]);
}

export const average = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

/** The order in which an illness destroys cells: a shuffled list of 0 … n − 1. */
export function orderOfLoss(n: number, seed: number): number[] {
  const r = rng(seed * 611953 + n);
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
