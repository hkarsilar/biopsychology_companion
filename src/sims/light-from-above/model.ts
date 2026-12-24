/**
 * "Light from above": shaded discs, and the assumption that gives them a shape.
 *
 * A disc shaded light at the top and dark at the bottom looks like a bump; turn the shading
 * upside down and the same disc looks like a dent. Nothing in the picture says which is which.
 * The brain settles it with an expectation: in a world with one sun, light comes from above.
 *
 * The search task is Ramachandran's (1988): finding the odd disc among its neighbours is quick
 * when the difference is up against down, and slow when it is left against right, because only
 * the first is a difference in shape.
 */

export type Axis = 'updown' | 'leftright';

export interface Disc {
  /** Where the light falls on this disc, in degrees: 90 is from above, 270 from below */
  lit: number;
  odd: boolean;
}

export interface Scene {
  discs: Disc[];
  /** Which disc differs from the rest */
  oddIndex: number;
  axis: Axis;
  columns: number;
}

export const GRID = { columns: 6, rows: 4 };
export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** A small, repeatable random number generator, so a trial can be replayed. */
export function dice(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s ^ (s << 13)) >>> 0;
    s = (s ^ (s >>> 17)) >>> 0;
    s = (s ^ (s << 5)) >>> 0;
    return s / 4294967296;
  };
}

/** Is a disc lit from above, from below, or from the side? */
export function shape(lit: number): 'bump' | 'dent' | 'unclear' {
  const a = ((lit % 360) + 360) % 360;
  if (a > 45 && a < 135) return 'bump';
  if (a > 225 && a < 315) return 'dent';
  return 'unclear';
}

/** Where the light is coming from, in words, for a reader who cannot see the disc. */
export function lightWord(lit: number): string {
  const a = ((Math.round(lit) % 360) + 360) % 360;
  if (a > 45 && a < 135) return 'from above';
  if (a > 225 && a < 315) return 'from below';
  if (a >= 135 && a <= 225) return 'from the left';
  return 'from the right';
}

/**
 * A grid of discs lit the same way, with one lit the opposite way along the given axis.
 * On the up-down axis the odd disc has the opposite shape; on the left-right axis it has
 * the same shape as the rest, because neither is a shape at all.
 */
export function scene(seed: number, axis: Axis, size = GRID.columns * GRID.rows): Scene {
  const random = dice(seed);
  const base = axis === 'updown' ? 90 : 0;
  const oddIndex = Math.floor(random() * size);
  const discs = Array.from({ length: size }, (_, i) => ({ lit: i === oddIndex ? base + 180 : base, odd: i === oddIndex }));
  return { discs, oddIndex, axis, columns: GRID.columns };
}

/** Turn the whole picture upside down: every disc is now lit from the other side. */
export function turnOver(s: Scene): Scene {
  return { ...s, discs: s.discs.map((d) => ({ ...d, lit: (d.lit + 180) % 360 })) };
}

export interface Trial {
  axis: Axis;
  /** Milliseconds from the grid appearing to the right disc being clicked */
  ms: number;
  right: boolean;
}

export interface Summary {
  updown: number | null;
  leftright: number | null;
  /** How many times longer the left-right search took */
  ratio: number | null;
  n: { updown: number; leftright: number };
  text: string;
}

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} seconds`;

/** Read the search times: the comparison is between the two axes, not against any standard. */
export function summarise(trials: readonly Trial[]): Summary {
  const good = trials.filter((t) => t.right);
  const up = good.filter((t) => t.axis === 'updown').map((t) => t.ms);
  const side = good.filter((t) => t.axis === 'leftright').map((t) => t.ms);
  const a = mean(up);
  const b = mean(side);
  const ratio = a !== null && b !== null && a > 0 ? b / a : null;
  const n = { updown: up.length, leftright: side.length };
  let text: string;
  if (n.updown < 2 || n.leftright < 2) text = 'A few more searches of each kind and the two can be compared.';
  else if (ratio !== null && ratio > 1.25)
    text = `Up against down took ${secs(a!)} on average; left against right took ${secs(b!)}, about ${ratio.toFixed(1)} times as long. Only the first difference is a difference in shape, and shape is what the visual system searches for.`;
  else if (ratio !== null && ratio < 0.8)
    text = `Left against right came out faster here, which is the other way round from the usual finding. With this few trials that happens; the published effect is about twice as long for the left-right search.`;
  else text = `The two searches came out about the same, at ${secs(a!)} and ${secs(b!)}. The published effect is a slower left-right search; a handful of trials each is not enough to see it reliably.`;
  return { updown: a, leftright: b, ratio, n, text };
}

/** What the grid is showing, in a sentence. */
export function say(s: Scene, upsideDown: boolean): string {
  const rest = shape(s.discs.find((d) => !d.odd)?.lit ?? 90);
  const odd = shape(s.discs[s.oddIndex]?.lit ?? 270);
  if (s.axis === 'leftright') return `Every disc is lit from one side, and one is lit from the other. None of them has a shape, because the expectation that settles bumps and dents is about up and down, not left and right.${upsideDown ? ' Turning the picture over changes nothing here.' : ''}`;
  return `The discs look like ${rest === 'bump' ? 'bumps' : 'dents'}, and the odd one looks like a ${odd}. The shading is the same picture either way up: ${upsideDown ? 'the page has been turned over, and every bump became a dent.' : 'turn the page over and every bump becomes a dent.'}`;
}
