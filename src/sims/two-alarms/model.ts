import { HEALTHY, QUIET, step, type Axis } from '../shared/hpa';

/** Five things that happen after a fright, and the time each of them needs. Time in seconds, drawn as its logarithm. */
export type Lane = 'heart' | 'adrenaline' | 'acth' | 'cortisol' | 'genes';
export const LANES: [Lane, string][] = [
  ['cortisol', 'Cortisol in the blood'],
  ['heart', 'The heart beats faster'],
  ['genes', 'Cells read other genes'],
  ['adrenaline', 'Adrenaline in the blood'],
  ['acth', 'ACTH in the blood'],
];
export type WhatIf = 'normal' | 'nerve' | 'pituitary' | 'blocker';
export const WHAT_IF: [WhatIf, string][] = [
  ['normal', 'A healthy body'],
  ['nerve', 'The nerves to the adrenal glands are cut'],
  ['pituitary', 'The pituitary gland is silent'],
  ['blocker', 'A tablet that blocks adrenaline at the heart'],
];
/** The axis goes from 1 second to 28 hours: 0 to 5 */
export const LOG_MAX = 5;
export const TICKS: [number, string][] = [[1, '1 s'], [10, '10 s'], [60, '1 min'], [600, '10 min'], [3600, '1 h'], [36000, '10 h']];
export const seconds = (log: number) => 10 ** log;

/** Slow part, from the model of the HPA axis: a fright that keeps the alarm on for five minutes */
const slow = (() => {
  const dt = 0.25;
  let s: Axis = { ...QUIET };
  let g1 = 0;
  let g2 = 0;
  const out: { acth: number; cortisol: number; genes: number }[] = [];
  for (let m = 0; m <= 1800; m += dt) {
    out.push({ acth: Math.max(0, s.acth - 1), cortisol: Math.max(0, s.cortisol - 1), genes: g2 });
    s = step(s, 1 + (m < 5 ? 14 : 0), HEALTHY, dt);
    g1 += ((Math.max(0, s.cortisol - 1) - g1) * dt) / 45;
    g2 += ((g1 - g2) * dt) / 100;
  }
  const top = (k: 'acth' | 'cortisol' | 'genes') => Math.max(...out.map((o) => o[k]));
  const t = { acth: top('acth'), cortisol: top('cortisol'), genes: top('genes') };
  return { dt, rows: out.map((o) => ({ acth: o.acth / t.acth, cortisol: o.cortisol / t.cortisol, genes: o.genes / t.genes })) };
})();

/** Height of one lane at a time, 0 to 1 */
export function level(lane: Lane, t: number, w: WhatIf = 'normal'): number {
  if (t <= 0) return 0;
  if (lane === 'heart') return w === 'blocker' ? 0.12 * raw(1.2, 60, t) : raw(1.2, 60, t);
  if (lane === 'adrenaline') return w === 'nerve' ? 0 : raw(12, 170, t);
  if (w === 'pituitary') return 0;
  const q = t / 60 / slow.dt;
  const i = Math.min(slow.rows.length - 2, Math.floor(q));
  const f = Math.min(1, q - i);
  return slow.rows[i][lane] * (1 - f) + slow.rows[i + 1][lane] * f;
}
function raw(rise: number, fall: number, t: number): number {
  const f = (x: number) => (1 - Math.exp(-x / rise)) * Math.exp(-x / fall);
  return f(t) / f(rise * Math.log(1 + fall / rise));
}
/** When a lane has its peak, in seconds */
export const PEAK = Object.fromEntries(
  LANES.map(([l]) => {
    let best = 0;
    for (let q = 0; q <= LOG_MAX; q += 0.005) if (level(l, seconds(q)) > level(l, seconds(best))) best = q;
    return [l, seconds(best)];
  }),
) as Record<Lane, number>;

/** A time in words that one can say */
export function say(t: number): string {
  if (t < 90) return t < 1.5 ? '1 second' : `${t < 10 ? Math.round(t) : Math.round(t / 5) * 5} seconds`;
  const m = t / 60;
  if (m < 90) return `${m < 10 ? Math.round(m) : Math.round(m / 5) * 5} minutes`;
  const h = m / 60;
  return `${h < 10 ? Math.round(h) : Math.round(h / 2) * 2} hours`;
}
/** How far a guess is off, as a sentence */
export function verdict(guess: number, truth: number): { good: boolean; text: string } {
  const f = guess / truth;
  const k = f > 1 ? f : 1 / f;
  if (k < 2) return { good: true, text: 'very close' };
  const n = k < 10 ? Math.round(k) : k < 100 ? Math.round(k / 10) * 10 : Math.round(k / 100) * 100;
  return { good: false, text: `${n} times too ${f > 1 ? 'late' : 'early'}` };
}
