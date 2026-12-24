/**
 * "Make it that long again": a short reproduction task you run on yourself.
 *
 * You watch a flash, then mark out the same duration with two presses. Five durations,
 * three times each. The numbers that come out of it are the ones a laboratory looks at:
 * the line through produced against shown, where that line crosses the truth, and how
 * the spread grows with the duration.
 *
 * Durations are in milliseconds.
 */

/** The five durations, spaced evenly on a log scale between half a second and three seconds. */
export const TARGETS = [500, 800, 1265, 2000, 3162] as const;
export type Target = (typeof TARGETS)[number];
export const REPEATS = 3;

export interface Trial {
  ms: Target;
  /** How long the screen stays empty before the flash, in milliseconds */
  wait: number;
}

export interface Answer {
  ms: Target;
  /** What the person marked out, in milliseconds */
  made: number;
}

/** A seeded random number generator, so a test and a screenshot see the same trials. */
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

/**
 * The running order: every duration three times, shuffled so that the same duration
 * never comes three times in a row, and never with the same wait before it.
 */
export function make(seed: number): Trial[] {
  const random = dice(seed);
  const pool: Target[] = TARGETS.flatMap((ms) => Array.from({ length: REPEATS }, () => ms));
  for (let attempt = 0; attempt < 200; attempt++) {
    const order = [...pool];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const thrice = order.some((ms, i) => i >= 2 && order[i - 1] === ms && order[i - 2] === ms);
    if (!thrice) return order.map((ms) => ({ ms, wait: 600 + Math.floor(random() * 700) }));
  }
  return pool.map((ms) => ({ ms, wait: 900 }));
}

export interface PerTarget {
  ms: Target;
  made: number[];
  mean: number;
  sd: number;
  /** The spread as a share of the mean */
  cv: number;
}

/** What the person did at each of the five durations. Durations with no answers are left out. */
export function byTarget(answers: readonly Answer[]): PerTarget[] {
  return TARGETS.map((ms) => {
    const made = answers.filter((a) => a.ms === ms).map((a) => a.made);
    const mean = made.length ? made.reduce((a, b) => a + b, 0) / made.length : 0;
    const sd = made.length ? Math.sqrt(made.reduce((a, b) => a + (b - mean) ** 2, 0) / made.length) : 0;
    return { ms, made, mean, sd, cv: mean > 0 ? sd / mean : 0 };
  }).filter((p) => p.made.length > 0);
}

export interface Line {
  slope: number;
  intercept: number;
}

/** The least-squares line of what was made against what was shown. */
export function fit(answers: readonly Answer[]): Line | null {
  if (answers.length < 3) return null;
  const xs = answers.map((a) => a.ms);
  const ys = answers.map((a) => a.made);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  if (sxx === 0) return null;
  const sxy = xs.reduce((s, x, i) => s + (x - mx) * (ys[i]! - my), 0);
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx };
}

/**
 * The duration where the line crosses the truth: shorter ones come out too long,
 * longer ones too short. Null unless the crossing falls inside the durations that were
 * actually shown, because outside them it is an extrapolation and says nothing about
 * what this person did: a line can be flatter than the truth and still sit below it
 * everywhere that was tested.
 */
export function crossing(line: Line | null): number | null {
  if (!line || line.slope >= 0.995) return null;
  const at = line.intercept / (1 - line.slope);
  const lo = TARGETS[0]!;
  const hi = TARGETS.at(-1)!;
  return at >= lo && at <= hi ? at : null;
}

export interface Verdict {
  line: Line | null;
  /** Where the line crosses the truth, in milliseconds */
  at: number | null;
  /** Does the spread grow with the duration? */
  spreadGrows: boolean;
  /** Is the spread about the same share of each duration? Three trials each cannot settle this; it is a hint. */
  scalar: boolean;
  text: string;
}

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} seconds`;
/** The site writes numbers with a true minus sign. */
const num = (x: number) => x.toFixed(2).replace('-', '\u2212');

/** Read the run: the slope, the crossing, and what the spread did. */
export function read(answers: readonly Answer[]): Verdict {
  const per = byTarget(answers);
  const line = fit(answers);
  const at = crossing(line);
  const first = per[0];
  const last = per.at(-1);
  const spreadGrows = !!first && !!last && per.length > 1 && last.sd > first.sd * 1.3;
  const cvs = per.filter((p) => p.made.length > 1).map((p) => p.cv);
  const scalar = cvs.length > 2 && Math.min(...cvs) > 0 && Math.max(...cvs) / Math.min(...cvs) < 2.5;

  const parts: string[] = [];
  if (!line) parts.push('Three trials are not enough to draw a line through.');
  else if (line.slope < 0.25)
    parts.push(
      `Your line is nearly flat, at a slope of ${num(line.slope)}: what you made hardly followed what you saw. That usually means the presses were not marking out the flash, so the run is worth doing again rather than reading.`,
    );
  else if (line.slope < 0.9 && at !== null)
    parts.push(
      `Your line is flatter than the truth: a slope of ${num(line.slope)} instead of 1. Short durations came out too long and long ones too short, which is what Karl von Vierordt found in 1868.` +
        ` Your two lines cross at about ${secs(at)}, so that is the one duration you reproduced faithfully.`,
    );
  else if (line.slope < 0.9)
    parts.push(
      `Your line is flatter than the truth: a slope of ${num(line.slope)} instead of 1, so the long durations were squeezed towards the short ones. The two lines do not cross inside the durations you saw, though, so every one of them came back ${line.intercept + line.slope * TARGETS[0]! > TARGETS[0]! ? 'too long' : 'too short'} and this run does not show Vierordt's crossing point.`,
    );
  else if (line.slope > 1.1) parts.push(`Your line is steeper than the truth: a slope of ${num(line.slope)}. You stretched the long durations more than the short ones, which is unusual.`);
  else parts.push(`Your line runs almost along the truth: a slope of ${num(line.slope)}. You reproduced all five durations about as they came.`);

  if (spreadGrows) parts.push('Your longer durations scattered more widely than your short ones, in milliseconds.');
  if (scalar) parts.push('As a share of the duration, though, the scatter stayed about the same. That constant share is the scalar property, and it is the strongest regularity in the timing literature.');
  else if (cvs.length > 2) parts.push('As a share of the duration, your scatter was not constant. With three trials each that happens easily, which is why a real experiment runs dozens.');

  return { line, at, spreadGrows, scalar, text: parts.join(' ') };
}
