/**
 * "The brain's best guess": what a noisy measurement and an expectation add up to.
 *
 * The worked case is the speed of something moving in poor light. Measurements of speed are
 * noisier when contrast is low, and people expect things to be still rather than moving, so
 * the guess is pulled towards zero: a dim moving thing looks slower than a bright one going
 * the same speed. Weiss, Simoncelli and Adelson put it this way in 2002, and the same
 * arithmetic covers a great deal of perception.
 *
 * Speeds are degrees of visual angle a second, the unit the literature uses.
 */

export const SPEED = { lo: 0.5, hi: 12, start: 6 };
export const CONTRAST = { lo: 5, hi: 100, start: 100 };
/** How sure the expectation is that things are still: a width in degrees a second. */
export const PRIOR = { lo: 0.5, hi: 12, start: 3 };

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/**
 * How noisy the measurement is at this contrast, as a standard deviation in degrees a second.
 * Halving the contrast roughly doubles it, which is what the psychophysics shows.
 */
export function noise(contrastPercent: number): number {
  const c = clamp(contrastPercent, 1, 100) / 100;
  return 0.35 / c;
}

export interface Guess {
  /** What the eye measured, before anything was expected of it */
  measured: number;
  /** The width of that measurement */
  spread: number;
  /** The guess the two together come to */
  seen: number;
  /** How much of the way to zero the guess was pulled, from 0 to 1 */
  pull: number;
}

/**
 * Combine a measurement with the expectation of stillness. Both are Gaussian, so the answer
 * is the weighted average of their means, each weighted by how sure it is.
 */
export function guess(speed: number, contrastPercent: number, priorSd: number): Guess {
  const spread = noise(contrastPercent);
  const wMeasure = 1 / spread ** 2;
  const wPrior = 1 / Math.max(priorSd, 0.01) ** 2;
  const seen = (speed * wMeasure) / (wMeasure + wPrior);
  return { measured: speed, spread, seen, pull: speed === 0 ? 0 : 1 - seen / speed };
}

/** A Gaussian, for drawing the three curves. */
export const bell = (x: number, mean: number, sd: number): number => Math.exp(-((x - mean) ** 2) / (2 * sd ** 2));

export interface Curves {
  xs: number[];
  prior: number[];
  likelihood: number[];
  posterior: number[];
}

/** The three curves over a range of speeds, each scaled to a peak of one. */
export function curves(speed: number, contrastPercent: number, priorSd: number, steps = 160): Curves {
  const g = guess(speed, contrastPercent, priorSd);
  const postSd = Math.sqrt(1 / (1 / g.spread ** 2 + 1 / Math.max(priorSd, 0.01) ** 2));
  const xs = Array.from({ length: steps }, (_, i) => (i / (steps - 1)) * SPEED.hi * 1.2 - SPEED.hi * 0.1);
  return {
    xs,
    prior: xs.map((x) => bell(x, 0, priorSd)),
    likelihood: xs.map((x) => bell(x, speed, g.spread)),
    posterior: xs.map((x) => bell(x, g.seen, postSd)),
  };
}

/**
 * Two patches moving at the same speed, one bright and one dim: what each one looks like,
 * and how much faster the bright one appears.
 */
export function race(speed: number, dimContrast: number, priorSd: number): { bright: number; dim: number; ratio: number } {
  const bright = guess(speed, 100, priorSd).seen;
  const dim = guess(speed, dimContrast, priorSd).seen;
  return { bright, dim, ratio: dim === 0 ? Infinity : bright / dim };
}

/** The speed the dim patch would have to move at to look as fast as the bright one. */
export function matchSpeed(speed: number, dimContrast: number, priorSd: number): number {
  const target = guess(speed, 100, priorSd).seen;
  const w = guess(1, dimContrast, priorSd).seen;
  return w === 0 ? Infinity : target / w;
}

const deg = (x: number) => `${x.toFixed(1)} degrees a second`;

export function say(speed: number, contrastPercent: number, priorSd: number): string {
  const g = guess(speed, contrastPercent, priorSd);
  const share = Math.round(g.pull * 100);
  const sure = priorSd <= 1.5 ? 'A narrow expectation, so the guess leans on it heavily.' : priorSd >= 8 ? 'A wide expectation, which barely pulls the measurement at all.' : 'An expectation of middling width.';
  if (share < 3) return `The measurement is sharp at this contrast, so the guess sits almost on it: ${deg(g.seen)} against a real ${deg(speed)}. ${sure}`;
  return `The measurement is ${deg(g.spread)} wide at ${Math.round(contrastPercent)} per cent contrast, so it is pulled ${share} per cent of the way towards standing still: the thing looks like it is going ${deg(g.seen)} when it is really going ${deg(speed)}. ${sure}`;
}
