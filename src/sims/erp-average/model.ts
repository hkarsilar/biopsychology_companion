/**
 * An event-related potential hides in the EEG. One trial shows nothing. The mean of many trials does, because the
 * answer of the brain comes at the same time after every tone and the rest of the EEG does not.
 */
import { rng } from '../shared/canvas';

export type Tone = 'common' | 'rare';
/** From 100 ms before the tone to 700 ms after it, one point every 5 ms */
export const T0 = -100;
export const T1 = 700;
export const STEP = 5;
export const N = (T1 - T0) / STEP + 1;
export const time = (i: number) => T0 + i * STEP;
export const NOISE = 14;

const bump = (t: number, at: number, wide: number, size: number) => size * Math.exp(-(((t - at) / wide) ** 2) / 2);
export const PEAKS: { name: string; at: number; only?: Tone; attend?: boolean }[] = [
  { name: 'P1', at: 55 },
  { name: 'N1', at: 105 },
  { name: 'P2', at: 180 },
  { name: 'N2', at: 245, only: 'rare' },
  { name: 'P3', at: 360, only: 'rare', attend: true },
];
/** The answer of the brain, in microvolts */
export function truth(t: number, tone: Tone, attend: boolean): number {
  if (t < 0) return 0;
  let v = bump(t, 55, 13, 1.3) + bump(t, 105, 19, -4.2) + bump(t, 180, 27, 3.2);
  if (tone === 'rare') {
    v += bump(t, 245, 25, attend ? -2.2 : -1.6);
    if (attend) v += bump(t, 360, 62, 8.5);
  } else if (attend) v += bump(t, 340, 60, 1.1);
  return v;
}
export class Session {
  private r: () => number;
  trials: Record<Tone, number> = { common: 0, rare: 0 };
  sum: Record<Tone, Float64Array> = { common: new Float64Array(N), rare: new Float64Array(N) };
  last: { tone: Tone; x: Float64Array } | null = null;
  constructor(
    readonly attend: boolean,
    seed: number,
    readonly noise = NOISE,
  ) {
    this.r = rng(seed);
  }
  /** One tone. About one in five is rare, and never two rare ones in a row. */
  trial(): void {
    const n = this.trials.common + this.trials.rare;
    const tone: Tone = n % 5 === 4 ? 'rare' : 'common';
    const { r } = this;
    // Ongoing EEG: a few rhythms with a phase that has nothing to do with the tone, and some fast noise
    const waves = [[2.1, 0.55], [6, 0.5], [10, 0.85], [10.9, 0.4], [21, 0.3]].map(([hz, a]) => [hz * (0.92 + r() * 0.16), a * (0.6 + r() * 0.8), r() * 2 * Math.PI]);
    const x = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const t = time(i);
      let v = truth(t, tone, this.attend);
      for (const [hz, a, p] of waves) v += this.noise * a * Math.sin(2 * Math.PI * hz * (t / 1000) + p);
      x[i] = v + this.noise * 0.3 * (r() + r() - 1) * 1.7;
    }
    let base = 0;
    const b = -T0 / STEP;
    for (let i = 0; i < b; i++) base += x[i] / b;
    for (let i = 0; i < N; i++) this.sum[tone][i] += x[i] -= base;
    this.trials[tone]++;
    this.last = { tone, x };
  }
  mean(tone: Tone): Float64Array | null {
    const n = this.trials[tone];
    return n ? this.sum[tone].map((v) => v / n) : null;
  }
}
/** Mean size of a stretch of a curve */
export function level(x: ArrayLike<number>, from: number, to: number): number {
  let [s, n] = [0, 0];
  for (let i = 0; i < x.length; i++)
    if (time(i) >= from && time(i) <= to) {
      s += x[i];
      n++;
    }
  return s / n;
}
/** Noise that is left: mean distance from the true answer */
export function rest(x: ArrayLike<number>, tone: Tone, attend: boolean): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += (x[i] - truth(time(i), tone, attend)) ** 2;
  return Math.sqrt(s / x.length);
}
