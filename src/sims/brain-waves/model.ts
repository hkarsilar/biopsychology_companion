/**
 * From cells to the scalp. Every cell of a small patch swings between plus and minus. The electrode sees the mean of all
 * of them, so it matters less how strongly they swing than whether they swing together.
 */
import { rng } from '../shared/canvas';

export type State = 'open' | 'closed' | 'drowsy' | 'deep' | 'free';
export interface Rhythm {
  /** Swings per second */
  hz: number;
  /** 0: every cell for itself, 1: all together */
  sync: number;
}
export const STATES: Record<Exclude<State, 'free'>, Rhythm & { name: string; wave: string }> = {
  open: { hz: 20, sync: 0.3, name: 'Awake, eyes open', wave: 'beta' },
  closed: { hz: 10, sync: 0.66, name: 'Eyes closed', wave: 'alpha' },
  drowsy: { hz: 6, sync: 0.6, name: 'Drowsy', wave: 'theta' },
  deep: { hz: 1.6, sync: 0.93, name: 'Deep sleep', wave: 'delta' },
};
export const BANDS: [string, number, number][] = [['delta', 0.5, 4], ['theta', 4, 8], ['alpha', 8, 13], ['beta', 13, 30]];
export const bandOf = (hz: number) => (BANDS.find(([, a, b]) => hz >= a && hz < b) ?? BANDS[3])[0];

export const CELLS = 60;
/** Peak on the scalp when all cells swing together, in microvolts */
export const FULL = 110;

const OWN = (() => {
  const r = rng(12);
  return Array.from({ length: CELLS }, (_, i) => ({
    // Evenly spread, so that cells without any synchrony cancel out
    phase: ((i * 23) % CELLS) / CELLS * 2 * Math.PI - Math.PI,
    drift: 0.4 + r() * 0.7,
    start: r() * 6,
  }));
})();
/** What cell i does at time t: -1 to 1. `turn` is the common phase in radians. */
export function cell(i: number, turn: number, sync: number, t: number): number {
  const c = OWN[i];
  const free = 1 - sync;
  return Math.cos(turn + free * (c.phase + 0.5 * Math.sin(t * c.drift + c.start)));
}
/** The electrode: the mean of all cells, in microvolts */
export function scalp(turn: number, sync: number, t: number): number {
  let s = 0;
  for (let i = 0; i < CELLS; i++) s += cell(i, turn, sync, t);
  return (s / CELLS) * FULL;
}

/** Things that are not the brain, in microvolts */
export function hum(t: number): number {
  return 28 * Math.sin(2 * Math.PI * 50 * t);
}
export function blink(since: number): number {
  return since < 0 || since > 0.45 ? 0 : 190 * Math.sin((since / 0.45) * Math.PI) ** 2;
}
export function jaw(since: number, noise: number): number {
  return since < 0 || since > 1 ? 0 : 75 * noise * Math.min(1, since * 8, (1 - since) * 8);
}

/** Strength of the frequencies 1 to 30 Hz in a piece of signal (amplitude in microvolts) */
export function spectrum(x: ArrayLike<number>, rate: number, from = 1, to = 30): number[] {
  const n = x.length;
  let mean = 0;
  for (let i = 0; i < n; i++) mean += x[i] / n;
  const out: number[] = [];
  for (let f = from; f <= to; f++) {
    let [a, b] = [0, 0];
    for (let i = 0; i < n; i++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
      const p = (2 * Math.PI * f * i) / rate;
      a += (x[i] - mean) * w * Math.cos(p);
      b += (x[i] - mean) * w * Math.sin(p);
    }
    out.push((Math.hypot(a, b) * 4) / n);
  }
  return out;
}
