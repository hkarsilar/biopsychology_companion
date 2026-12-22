/**
 * A trial of a tablet against depression, on a scale from 0 (well) to 52 points.
 *
 * Everybody who gets better does so for a mixture of reasons: people join a study in a bad week, eight weeks go by,
 * somebody takes care of them and they have hope, and then there is the tablet. The model knows all four. A real study
 * only sees the sum, and must find out about the tablet by choosing the right people to compare with.
 */
export type Control = 'none' | 'wait' | 'dummy';
export interface Design {
  n: number;
  control: Control;
  /** Nobody knows who gets the tablet */
  blind: boolean;
  /** Points that the tablet itself takes away */
  power: number;
}
export const CAUSES = [
  { id: 'week', name: 'they joined in a bad week', short: 'bad week', colour: '#8f9bb3' },
  { id: 'time', name: 'eight weeks went by', short: 'time', colour: '#5b8def' },
  { id: 'care', name: 'care and hope', short: 'care and hope', colour: '#e0a030' },
  { id: 'tablet', name: 'the tablet itself', short: 'tablet', colour: '#2fa58a' },
] as const;
/** Strength of the real ones on average: about 0.3 standard deviations better than a placebo */
export const REAL = 2.2;
export const STRONG = 7;
const JOIN = 20;
const [TIME, CARE, KNOW] = [2.8, 4, 1.8];

export interface Group {
  start: number[];
  end: number[];
  /** Average points per cause, in the order of CAUSES */
  causes: number[];
  /** How many have lost at least half of their points */
  half: number;
}
export interface Trial {
  groups: Group[];
  /** What the study says about the tablet: points, and the limits of the 95 % interval */
  says: number;
  low: number;
  high: number;
  design: Design;
}
const bell = (r: () => number) => (r() + r() + r() + r() + r() + r() - 3) * Math.SQRT2;

function group(r: () => number, n: number, care: number, tablet: number): Group {
  const g: Group = { start: [], end: [], causes: [0, 0, 0, 0], half: 0 };
  while (g.start.length < n) {
    const real = 21 + 4 * bell(r);
    const start = real + 3.6 * bell(r);
    if (start < JOIN || start > 44) continue;
    const parts = [0, TIME + 4 * bell(r), care ? care + 3 * bell(r) : 0, tablet ? tablet + 0.9 * tablet * bell(r) : 0];
    const end = Math.max(0, Math.min(50, real - parts[1] - parts[2] - parts[3] + 3.6 * bell(r)));
    // What is left over belongs to the good or bad week in which somebody was measured
    parts[0] = start - end - parts[1] - parts[2] - parts[3];
    g.start.push(start);
    g.end.push(end);
    parts.forEach((v, i) => (g.causes[i] += v / n));
    if (end <= start / 2) g.half++;
  }
  return g;
}
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export const better = (g: Group): number => mean(g.start.map((v, i) => v - g.end[i]));
function error(g: Group): number {
  const d = g.start.map((v, i) => v - g.end[i]);
  const m = mean(d);
  return d.reduce((s, v) => s + (v - m) ** 2, 0) / (d.length - 1) / d.length;
}
export function runTrial(r: () => number, design: Design): Trial {
  const { n, control, power } = design;
  const blind = design.blind && control === 'dummy';
  const groups = [group(r, n, blind ? CARE : CARE + KNOW * 0.6, power)];
  if (control !== 'none') groups.push(group(r, n, control === 'wait' ? 0 : blind ? CARE : CARE - KNOW, 0));
  const says = better(groups[0]) - (groups[1] ? better(groups[1]) : 0);
  const wide = 1.96 * Math.sqrt(groups.reduce((s, g) => s + error(g), 0));
  return { groups, says, low: says - wide, high: says + wide, design };
}
/** The sentence that a paper would print */
export type Verdict = 'works' | 'unclear' | 'worse';
export const verdict = (t: Trial): Verdict => (t.low > 0 ? 'works' : t.high < 0 ? 'worse' : 'unclear');
