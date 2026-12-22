/**
 * Two tests and two patients. Can one shared system explain their scores, or do you need two?
 * A score depends on how much of a system is left and on how hard the test is.
 */
export type Mind = 'one' | 'two';
export interface Setup {
  mind: Mind;
  /** Damage of each patient, 0 to 1: to the shared system, or to system A and system B */
  damage: [[number, number], [number, number]];
  /** How much harder test B is than test A, -1 to 1 */
  gap: number;
}
export const FAIL = 60;

/** Per cent correct, from what is left of a system (0 to 1) and how much the test needs (0 to 1) */
export function score(left: number, need: number): number {
  return 100 / (1 + Math.exp(-(left - need) * 11));
}
const NEED = 0.5;
export function needs(gap: number): [number, number] {
  return [NEED - gap * 0.22, NEED + gap * 0.22];
}
/** Scores of a patient (0 or 1) in test A and test B */
export function scores(s: Setup, patient: 0 | 1): [number, number] {
  const [a, b] = s.damage[patient];
  const n = needs(s.gap);
  return s.mind === 'one' ? [score(1 - a, n[0]), score(1 - a, n[1])] : [score(1 - a, n[0]), score(1 - b, n[1])];
}
export type Pattern = 'none' | 'single' | 'double' | 'both';
/** What the scores of the two patients look like */
export function pattern(s: Setup): Pattern {
  const [p, q] = [scores(s, 0), scores(s, 1)];
  const only = (x: [number, number], i: 0 | 1) => x[i] < FAIL && x[1 - i] >= FAIL + 15;
  if ((only(p, 0) && only(q, 1)) || (only(p, 1) && only(q, 0))) return 'double';
  if (only(p, 0) || only(p, 1) || only(q, 0) || only(q, 1)) return 'single';
  if ((p[0] < FAIL && p[1] < FAIL) || (q[0] < FAIL && q[1] < FAIL)) return 'both';
  return 'none';
}
