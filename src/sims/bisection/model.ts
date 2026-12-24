/**
 * "How long was that?": the sums behind a small temporal bisection task.
 *
 * A participant learns a short reference (200 ms) and a long one (800 ms), then
 * judges probe durations in between as short or long. Half of the probes are shown
 * as a dim circle and half as a bright one. The question is whether the bright
 * circle has to be shorter than the dim one to feel equally long.
 */

export const SHORT = 200;
export const LONG = 800;
/** Seven probes, evenly spaced on a log scale between the two references */
export const PROBES = [200, 252, 317, 400, 504, 635, 800];
export const LEVELS = ['dim', 'bright'] as const;
export type Level = (typeof LEVELS)[number];
/** How often each probe is shown at each brightness */
export const REPEATS = 2;

export interface Trial {
  ms: number;
  level: Level;
  /** The pause before the circle, so the moment of onset cannot be guessed */
  wait: number;
}

/** A small, repeatable random number generator, so a seed always gives the same run. */
export function dice(seed: number): () => number {
  let s = (seed || 1) >>> 0;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** The whole run, shuffled, with no more than three of one brightness in a row. */
export function make(seed: number): Trial[] {
  const rnd = dice(seed);
  const pool: Trial[] = [];
  for (const level of LEVELS) for (const ms of PROBES) for (let i = 0; i < REPEATS; i++) pool.push({ ms, level, wait: 0 });
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  // Break up long runs of one brightness, so the task does not feel like two blocks
  for (let i = 3; i < pool.length; i++) {
    const run = pool.slice(i - 3, i + 1);
    if (run.every((t) => t.level === run[0]!.level)) {
      const j = pool.findIndex((t, k) => k > i && t.level !== run[0]!.level);
      if (j > 0) [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
  }
  return pool.map((t) => ({ ...t, wait: 700 + Math.floor(rnd() * 600) }));
}

export interface Answer {
  ms: number;
  level: Level;
  /** What the person said */
  long: boolean;
}

/** For one brightness: how often "long" was said at each probe duration. */
export function curve(answers: Answer[], level: Level): { ms: number; said: number; of: number }[] {
  return PROBES.map((ms) => {
    const here = answers.filter((a) => a.level === level && a.ms === ms);
    return { ms, said: here.filter((a) => a.long).length, of: here.length };
  });
}

/**
 * The point of subjective equality: the duration that is called long half of the time.
 * Found by walking the curve and interpolating on a log scale, which is how durations are spaced.
 * Returns null when the answers never cross the halfway line, which happens with very few trials.
 */
export function pse(points: { ms: number; said: number; of: number }[]): number | null {
  const seen = points.filter((p) => p.of > 0).map((p) => ({ ms: p.ms, p: p.said / p.of }));
  if (seen.length < 2) return null;
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1]!;
    const b = seen[i]!;
    if ((a.p - 0.5) * (b.p - 0.5) > 0) continue;
    if (a.p === b.p) return Math.round(Math.sqrt(a.ms * b.ms));
    const part = (0.5 - a.p) / (b.p - a.p);
    return Math.round(Math.exp(Math.log(a.ms) + part * (Math.log(b.ms) - Math.log(a.ms))));
  }
  return null;
}

/** How many trials still have no answer */
export function left(trials: Trial[], answers: Answer[]): number {
  return trials.length - answers.length;
}

export interface Verdict {
  /** The two points of subjective equality, in milliseconds */
  dim: number | null;
  bright: number | null;
  /** How much earlier the bright circle reached the halfway line */
  shift: number | null;
  text: string;
}

/**
 * What one person's run says, and what it does not say. The published finding is that a
 * brighter stimulus feels longer, which would put the bright curve to the LEFT: the bright
 * circle needs fewer milliseconds to be called long.
 */
export function read(answers: Answer[]): Verdict {
  const dim = pse(curve(answers, 'dim'));
  const bright = pse(curve(answers, 'bright'));
  if (dim === null || bright === null) {
    return { dim, bright, shift: null, text: 'Your answers never cross the halfway line, so there is no point of equality to read off. That happens when almost every duration felt short, or almost every one felt long. Another run with more attention on the two reference durations usually fixes it.' };
  }
  const shift = dim - bright;
  const text =
    Math.abs(shift) < 20
      ? `Your two points of equality are ${dim} ms and ${bright} ms, which is as good as the same. On this run, brightness made no difference to you.`
      : shift > 0
        ? `The bright circle reached the halfway line ${shift} ms earlier than the dim one (${bright} ms against ${dim} ms). In other words, the bright circle needed less time to feel long, which is the direction the published study found.`
        : `The dim circle reached the halfway line ${-shift} ms earlier than the bright one (${dim} ms against ${bright} ms). That is the opposite of the published finding, which is a perfectly ordinary thing to happen in one person with ${answers.length} trials.`;
  return { dim, bright, shift, text };
}
