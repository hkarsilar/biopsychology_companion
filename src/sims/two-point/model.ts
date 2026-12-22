/**
 * Two-point touch. Each place of the body is covered with receptive fields of a certain size (mm).
 * Two needles are felt as two when the pattern of activity has a dip between them.
 */
export interface Place {
  id: string;
  name: string;
  /** Average two-point threshold in mm, rounded, after Weinstein (1968) */
  mm: number;
  /** Place on the drawing (0 to 1) */
  x: number;
  y: number;
}
export const PLACES: Place[] = [
  { id: 'lip', name: 'Upper lip', mm: 5, x: 0.5, y: 0.158 },
  { id: 'cheek', name: 'Cheek', mm: 7, x: 0.545, y: 0.135 },
  { id: 'forehead', name: 'Forehead', mm: 16, x: 0.5, y: 0.075 },
  { id: 'finger', name: 'Fingertip', mm: 2.5, x: 0.905, y: 0.6 },
  { id: 'palm', name: 'Palm', mm: 11, x: 0.845, y: 0.535 },
  { id: 'forearm', name: 'Forearm', mm: 38, x: 0.765, y: 0.44 },
  { id: 'belly', name: 'Belly', mm: 34, x: 0.5, y: 0.45 },
  { id: 'thigh', name: 'Thigh', mm: 44, x: 0.4, y: 0.62 },
  { id: 'calf', name: 'Lower leg', mm: 46, x: 0.39, y: 0.81 },
  { id: 'toe', name: 'Big toe', mm: 10, x: 0.415, y: 0.965 },
];

/** Width of one receptive field (standard deviation): the dip between two humps appears at about two of these. */
export const sigma = (p: Place): number => p.mm / 2.25;
/** Distance between the centres of two neighbouring fields */
export const spacing = (p: Place): number => p.mm * 0.32;

/** Activity of a fibre whose field is centred at x, when needles press at the given places. */
export function activity(p: Place, x: number, needles: number[], inhibition = 0): number {
  const s = sigma(p);
  let sum = 0;
  for (const n of needles) sum += Math.exp(-0.5 * ((x - n) / s) ** 2) - inhibition * 0.55 * Math.exp(-0.5 * ((x - n) / (1.9 * s)) ** 2);
  return Math.max(0, sum);
}
/** How deep is the dip in the middle, compared with the humps? 0: no dip. */
export function dip(p: Place, d: number, inhibition = 0): number {
  const at = (x: number) => activity(p, x, [-d / 2, d / 2], inhibition);
  const mid = at(0);
  let top = 0;
  for (let i = 0; i <= 60; i++) top = Math.max(top, at((i / 60) * d * 0.75));
  return top > 0 ? Math.max(0, 1 - mid / top) : 0;
}
/** Chance that a person with closed eyes says "two" */
export function says2(p: Place, d: number, needles = 2, inhibition = 0): number {
  if (needles === 1) return 0.04;
  return 0.04 + 0.94 / (1 + Math.exp(-(dip(p, d, inhibition) - 0.045) / 0.013));
}

export interface Trial {
  d: number;
  two: boolean;
}
/** The threshold lies between the largest "one" and the smallest "two", if these are close enough. */
export function found(trials: Trial[]): number | null {
  const twos = trials.filter((t) => t.two).map((t) => t.d);
  const ones = trials.filter((t) => !t.two).map((t) => t.d);
  let best: number | null = null;
  let gap = 1.45;
  for (const a of ones)
    for (const b of twos)
      if (b > a && b / a < gap) {
        gap = b / a;
        best = Math.sqrt(a * b);
      }
  return best;
}
