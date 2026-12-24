/**
 * A clock made of pulses: the pacemaker, the gate and the accumulator.
 *
 * A pacemaker sends pulses. A gate lets them through while you are timing something.
 * An accumulator counts them. To time an interval you learn how many pulses it holds;
 * to make that interval again you wait until the count comes back.
 *
 * Every duration here is in milliseconds, and every count is a number of pulses.
 */

export interface Dials {
  /** Pulses per second the pacemaker sends */
  rate: number;
  /** Share of the pulses that get through the gate, 0 to 1. Attention elsewhere closes it a little. */
  gate: number;
  /** Noise in the memory of the count, as a share of the count itself */
  memory: number;
  /** How fast the pacemaker runs now, as a share of the rate it ran at while you learned */
  speed: number;
}

export const RANGES = {
  rate: { lo: 2, hi: 40 },
  gate: { lo: 0.3, hi: 1 },
  memory: { lo: 0, hi: 0.25 },
  speed: { lo: 0.6, hi: 1.6 },
} as const;

export const START: Dials = { rate: 10, gate: 1, memory: 0.1, speed: 1 };

/** How long the gate takes to open once the interval starts. Fixed, because every trial pays it. */
export const LATENCY = 120;

/** The three intervals the histograms use. */
export const TARGETS = [1000, 2000, 4000] as const;

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** A seeded random number generator, so that a test and a screenshot see the same trials. */
export function dice(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** A number from a bell-shaped distribution with mean 0 and standard deviation 1. */
export function bell(random: () => number): number {
  const u = Math.max(random(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * random());
}

/** The gap between two pulses, in milliseconds. The pacemaker is not a quartz crystal. */
export function gap(rate: number, random: () => number): number {
  const mean = 1000 / rate;
  return Math.max(mean * 0.1, mean * (1 + 0.1 * bell(random)));
}

/**
 * How many pulses reach the accumulator during an interval of `ms`.
 * The gate opens LATENCY milliseconds late, so the first pulses are lost.
 */
export function count(ms: number, d: Dials, random: () => number, speed = 1): number {
  let t = LATENCY;
  let n = 0;
  const rate = d.rate * speed;
  for (let guard = 0; guard < 100000; guard++) {
    t += gap(rate, random);
    if (t > ms) break;
    if (random() < d.gate) n++;
  }
  return n;
}

/** How long it takes for `want` pulses to reach the accumulator. */
export function waitFor(want: number, d: Dials, random: () => number, speed = 1): number {
  let t = LATENCY;
  let n = 0;
  const rate = d.rate * speed;
  for (let guard = 0; guard < 100000 && n < want; guard++) {
    t += gap(rate, random);
    if (random() < d.gate) n++;
  }
  return t;
}

/** What the memory gives back when it is asked for the count of the learned interval. */
export function remember(learned: number, d: Dials, random: () => number): number {
  return Math.max(1, Math.round(learned * (1 + d.memory * bell(random))));
}

export interface Trial {
  /** Pulses counted while the interval was learned */
  learned: number;
  /** Pulses the memory asked for this time */
  wanted: number;
  /** The interval the person made, in milliseconds */
  made: number;
}

/**
 * One trial. The interval was learned once with an unhurried clock and the gate wide open:
 * that is why `learned` uses neither speed nor gate. The dials say what the clock does now.
 */
export function trial(target: number, d: Dials, random: () => number): Trial {
  const learned = count(target, { ...d, gate: 1 }, random);
  const wanted = remember(learned, d, random);
  return { learned, wanted, made: waitFor(wanted, d, random, d.speed) };
}

/** `n` trials of the same interval. */
export function batch(target: number, n: number, d: Dials, random: () => number): number[] {
  return Array.from({ length: n }, () => trial(target, d, random).made);
}

export interface Stats {
  mean: number;
  sd: number;
  /** The spread as a share of the mean: the number that stays the same across intervals */
  cv: number;
}

export function stats(list: readonly number[]): Stats {
  if (list.length === 0) return { mean: 0, sd: 0, cv: 0 };
  const mean = list.reduce((a, b) => a + b, 0) / list.length;
  const sd = Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length);
  return { mean, sd, cv: mean > 0 ? sd / mean : 0 };
}

/** Counts for a histogram: how many of `list` fall in each of `bins` equal boxes between `lo` and `hi`. */
export function hist(list: readonly number[], lo: number, hi: number, bins: number): number[] {
  const out = new Array<number>(bins).fill(0);
  if (hi <= lo) return out;
  for (const v of list) {
    const i = clamp(Math.floor(((v - lo) / (hi - lo)) * bins), 0, bins - 1);
    out[i]!++;
  }
  return out;
}

/** What the dials do to the interval a person makes, in one sentence. */
export function say(target: number, made: Stats, d: Dials): string {
  const off = made.mean / target;
  const where = off > 1.08 ? 'longer than' : off < 0.92 ? 'shorter than' : 'about as long as';
  const why =
    d.speed > 1.08
      ? 'A faster clock reaches the remembered count sooner, so the interval you make comes out short.'
      : d.speed < 0.92
        ? 'A slower clock needs longer to reach the remembered count, so the interval you make comes out long.'
        : d.gate < 0.9
          ? 'With the gate half shut, fewer pulses get through, so the count takes longer to arrive.'
          : 'With the clock unchanged, the count arrives at about the right time.';
  return `You made intervals ${where} the ${(target / 1000).toFixed(0)} second target, and they varied by ${Math.round(made.cv * 100)} per cent of their own length. ${why}`;
}
