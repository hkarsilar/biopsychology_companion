/**
 * Studies about one gene variant, hard events and depression, and what becomes of them.
 *
 * Hard events raise the risk in every world. Whether the variant makes them worse depends on the world.
 */
export const EVENTS = [0, 1, 2, 3, 4];
/** How many people have had so many hard events in the last years */
const SHARE = [0.3, 0.25, 0.2, 0.13, 0.12];
const [BASE, SLOPE] = [0.07, 0.04];
/** A real effect: with four events, the risk is this many points higher with the variant */
export const REAL = 6;

export interface Study {
  n: number;
  /** Share of depressed people with 0 to 4 events: without the variant, with it */
  rates: [number[], number[]];
  /** Difference between the two lines at four events, in points, and its uncertainty */
  diff: number;
  se: number;
  /** Clear and in the direction that everybody expects */
  clear: boolean;
}
function binomial(n: number, p: number, r: () => number): number {
  if (n > 80) {
    const z = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    return Math.max(0, Math.min(n, Math.round(n * p + z * Math.sqrt(n * p * (1 - p)))));
  }
  let k = 0;
  for (let i = 0; i < n; i++) if (r() < p) k++;
  return k;
}
function once(n: number, real: boolean, r: () => number): Study {
  const rates: [number[], number[]] = [[], []];
  const slopes = [0, 0];
  let variance = 0;
  const cell = SHARE.map((s) => Math.max(1, Math.round((n / 2) * s)));
  const total = cell.reduce((a, b) => a + b, 0);
  const mean = cell.reduce((a, c, e) => a + c * e, 0) / total;
  const spread = cell.reduce((a, c, e) => a + c * (e - mean) ** 2, 0);
  for (const g of [0, 1]) {
    const hits = cell.map((c, e) => binomial(c, BASE + SLOPE * e + (real ? ((g - 0.5) * REAL * e) / 400 : 0), r));
    rates[g] = hits.map((h, e) => h / cell[e]);
    const p = hits.reduce((a, b) => a + b, 0) / total;
    slopes[g] = cell.reduce((a, c, e) => a + c * (e - mean) * (rates[g][e] - p), 0) / spread;
    variance += (Math.max(p, 0.01) * (1 - p)) / spread;
  }
  const diff = (slopes[1] - slopes[0]) * 400;
  const se = Math.sqrt(variance) * 400;
  return { n, rates, diff, se, clear: diff / se > 1.96 };
}
/** A study may look at its question in several ways. If one of them comes out clear, this is the one that gets reported. */
export function study(n: number, real: boolean, looks: number, r: () => number): Study {
  const first = once(n, real, r);
  let best = first;
  for (let i = 1; i < looks; i++) {
    const s = once(n, real, r);
    if (s.diff / s.se > best.diff / best.se) best = s;
  }
  return best.clear ? best : first;
}
/** The straight line through the rates of one group */
export function line(rates: number[]): [number, number] {
  const m = SHARE.reduce((a, s, e) => a + s * e, 0);
  const v = SHARE.reduce((a, s, e) => a + s * (e - m) ** 2, 0);
  const p = SHARE.reduce((a, s, e) => a + s * rates[e], 0);
  const b = SHARE.reduce((a, s, e) => a + s * (e - m) * (rates[e] - p), 0) / v;
  return [p - b * m, p + b * (4 - m)];
}
/** Mean difference, larger studies count more */
export function pooled(list: Study[]): number | null {
  if (!list.length) return null;
  const w = list.map((s) => 1 / s.se ** 2);
  return list.reduce((a, s, i) => a + s.diff * w[i], 0) / w.reduce((a, b) => a + b, 0);
}
