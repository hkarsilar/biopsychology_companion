/** How much skin a part of the body has, and how much of S1 (both in percent, rounded). */
export type PartId = 'hand' | 'lips' | 'tongue' | 'face' | 'trunk' | 'arm' | 'leg' | 'foot';
export interface Part {
  id: PartId;
  name: string;
  skin: number;
  cortex: number;
}
export const PARTS: Part[] = [
  { id: 'hand', name: 'Hands', skin: 5, cortex: 30 },
  { id: 'lips', name: 'Lips', skin: 0.4, cortex: 14 },
  { id: 'tongue', name: 'Tongue', skin: 0.4, cortex: 8 },
  { id: 'face', name: 'Rest of the face', skin: 4, cortex: 15 },
  { id: 'trunk', name: 'Trunk', skin: 36, cortex: 8 },
  { id: 'arm', name: 'Arms', skin: 14, cortex: 10 },
  { id: 'leg', name: 'Legs', skin: 33, cortex: 7 },
  { id: 'foot', name: 'Feet', skin: 7.2, cortex: 8 },
];
export type Sizes = Record<PartId, number>;
export const mirror = (): Sizes => ({ hand: 1, lips: 1, tongue: 1, face: 1, trunk: 1, arm: 1, leg: 1, foot: 1 });
/** Length of each part when its area follows the cortex and not the skin */
export const cortical = (): Sizes => Object.fromEntries(PARTS.map((p) => [p.id, Math.sqrt(p.cortex / p.skin)])) as Sizes;
/** From the mirror (0) to the cortex (1) */
export function between(a: Sizes, b: Sizes, f: number): Sizes {
  return Object.fromEntries(PARTS.map((p) => [p.id, a[p.id] ** (1 - f) * b[p.id] ** f])) as Sizes;
}

/**
 * How well does a guess fit? Only proportions count, so the best common factor is taken out first.
 * Returns the average factor by which the parts are off (1: perfect).
 */
export function off(guess: Sizes): { mean: number; worst: PartId; tooBig: boolean } {
  const real = cortical();
  const d = PARTS.map((p) => Math.log2(guess[p.id] / real[p.id]));
  const mid = d.reduce((a, b) => a + b, 0) / d.length;
  const e = d.map((x) => x - mid);
  const w = e.reduce((best, x, i) => (Math.abs(x) > Math.abs(e[best]) ? i : best), 0);
  return { mean: 2 ** (e.reduce((a, x) => a + Math.abs(x), 0) / e.length), worst: PARTS[w].id, tooBig: e[w] > 0 };
}
