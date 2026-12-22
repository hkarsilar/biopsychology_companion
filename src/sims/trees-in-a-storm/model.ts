/**
 * Two neurons under the same stress, day by day for sixteen weeks: a pyramidal cell in the hippocampus (CA3)
 * and one in the amygdala. Lengths are relative to a quiet life = 1.
 *
 * The pattern follows work with rats by Bruce McEwen, Sumantra Chattarji and others: weeks of stress shorten the
 * dendrites in the hippocampus, and quiet weeks bring them back. In the amygdala they grow, and they stay.
 */
export const WEEKS = 16;
export type Load = 0 | 1 | 2;
export interface Day {
  /** Average cortisol of the day, 1 = quiet */
  cortisol: number;
  hippocampus: number;
  amygdala: number;
}
export const QUIET: Day = { cortisol: 1, hippocampus: 1, amygdala: 1 };
const PUSH = [1, 1.7, 2.4];

export function next(d: Day, load: Load): Day {
  // A worn hippocampus holds the HPA axis back less well
  const worn = 1 + 0.9 * Math.max(0, 1 - d.hippocampus);
  const aim = load === 0 ? 1 + (worn - 1) * 0.6 : PUSH[load] * worn;
  const cortisol = d.cortisol + (aim - d.cortisol) * 0.35;
  const over = Math.max(0, cortisol - 1.25);
  const hippocampus = d.hippocampus - 0.0245 * over * (d.hippocampus - 0.45) + 0.028 * (1 - d.hippocampus);
  const amygdala = d.amygdala + 0.05 * over * (1.45 - d.amygdala) - 0.0016 * (d.amygdala - 1);
  return { cortisol, hippocampus, amygdala };
}
export function course(plan: Load[]): Day[] {
  const out = [QUIET];
  for (const w of plan) for (let d = 0; d < 7; d++) out.push(next(out[out.length - 1], w));
  return out;
}

export interface Branch {
  /** From and to, as shares of the drawing, with the cell body at 0, 0 and up as positive y */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Distance from the cell body along the tree, at the beginning and at the end of this piece */
  d0: number;
  d1: number;
  /** Number of forks before this piece */
  order: number;
}
/** A dendritic tree that is always the same for one seed. It is grown to 1.5, and drawn up to the length of the day. */
export function tree(r: () => number, down = true): Branch[] {
  const out: Branch[] = [];
  const grow = (x: number, y: number, angle: number, d: number, order: number, piece: number, end: number) => {
    let [px, py, a, s] = [x, y, angle, d];
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const l = piece / steps;
      a += (r() - 0.5) * 0.34;
      const nx = px + Math.sin(a) * l;
      const ny = py + Math.cos(a) * l;
      out.push({ x0: px, y0: py, x1: nx, y1: ny, d0: s, d1: s + l, order });
      [px, py, s] = [nx, ny, s + l];
    }
    if (s >= end) return;
    const open = 0.32 + r() * 0.2;
    grow(px, py, a - open, s, order + 1, piece * (0.72 + r() * 0.2), end);
    grow(px, py, a + open * (0.8 + r() * 0.4), s, order + 1, piece * (0.72 + r() * 0.2), end);
  };
  // One thick dendrite up, with a fork early on
  grow(0, 0.05, 0.02, 0, 0, 0.34, 1.22);
  if (down) for (const a of [2.35, 3.05, 3.9]) grow(Math.sin(a) * 0.05, Math.cos(a) * 0.05, a, 0.45, 1, 0.24, 1.15);
  return out;
}
/** How far from the cell body the tips are drawn, for a relative length */
export const reach = (length: number) => 0.34 + 0.62 * length;
