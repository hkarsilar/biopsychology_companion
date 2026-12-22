/** The star of the mirror drawing task: a track between two lines, an attempt with its errors, and a learner. */
export type P = [number, number];

/** Half of the width of the track. The star fits into a square from 0 to 1. */
export const HALF = 0.032;
export const DAYS = 3;
export const PER_DAY = 3;

/** Corners of a star with five points, clockwise from the top. */
export function corners(n = 5, outer = 0.41, inner = 0.2, cy = 0.52): P[] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    return [0.5 + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}
export interface Track {
  points: P[];
  /** Distance along the track at every point; the last entry is the whole length */
  at: number[];
  length: number;
}
export function track(points: P[]): Track {
  const closed = [...points, points[0]];
  const at = [0];
  for (let i = 1; i < closed.length; i++) at.push(at[i - 1] + Math.hypot(closed[i][0] - closed[i - 1][0], closed[i][1] - closed[i - 1][1]));
  return { points: closed, at, length: at[at.length - 1] };
}
/** The point at a share `s` (0 to 1) of the way round. */
export function along(t: Track, s: number): P {
  const d = Math.max(0, Math.min(1, s)) * t.length;
  let i = 1;
  while (i < t.at.length - 1 && t.at[i] < d) i++;
  const k = (d - t.at[i - 1]) / (t.at[i] - t.at[i - 1] || 1);
  const [a, b] = [t.points[i - 1], t.points[i]];
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}
/** How far is a point from the middle of the track, and where is the nearest place? */
export function nearest(t: Track, p: P): { s: number; d: number } {
  let best = { s: 0, d: Infinity };
  for (let i = 1; i < t.points.length; i++) {
    const [a, b] = [t.points[i - 1], t.points[i]];
    const [vx, vy] = [b[0] - a[0], b[1] - a[1]];
    const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(p[0] - a[0] - vx * k, p[1] - a[1] - vy * k);
    if (d < best.d) best = { s: (t.at[i - 1] + (t.at[i] - t.at[i - 1]) * k) / t.length, d };
  }
  return best;
}

/** One attempt: the line that was drawn, how often it left the track, and how much of the star is done. */
export class Attempt {
  line: P[] = [];
  off: boolean[] = [];
  errors = 0;
  done = 0;
  time = 0;
  private outside = false;
  constructor(private readonly t: Track) {
    this.line.push(t.points[0]);
    this.off.push(false);
  }
  get pen(): P {
    return this.line[this.line.length - 1];
  }
  get finished(): boolean {
    return this.done >= 0.985;
  }
  move(dx: number, dy: number): void {
    if (this.finished) return;
    // Small steps, so that a fast hand cannot jump over the edge of the track
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.012));
    for (let i = 0; i < n && !this.finished; i++) this.step(dx / n, dy / n);
  }
  private step(dx: number, dy: number) {
    const p: P = [Math.min(1, Math.max(0, this.pen[0] + dx)), Math.min(1, Math.max(0, this.pen[1] + dy))];
    const { s, d } = nearest(this.t, p);
    if (!this.outside && d > HALF) {
      this.outside = true;
      this.errors++;
    } else if (this.outside && d < HALF * 0.85) this.outside = false;
    this.line.push(p);
    this.off.push(this.outside);
    // Only progress in small steps counts, so that nobody can cut across the star
    if (s > this.done && s - this.done < 0.07) this.done = s;
  }
}

/** Errors of a person who learns: many at first, fewer every time, and a small step back after each night. `n` counts from 0. */
export function learner(n: number): number {
  const day = Math.floor(n / PER_DAY);
  const k = n % PER_DAY;
  return Math.max(1, Math.round([26, 12, 5][Math.min(2, day)] * Math.exp(-0.5 * k)));
}
/** The pen of the simulated patient at a share `s` of the way: it wobbles over the edge about `errors` times. */
export function wobble(t: Track, s: number, errors: number): P {
  const [x, y] = along(t, s);
  const size = HALF * (errors > 1 ? 1.75 : 0.8);
  const a = s * Math.PI * errors;
  return [x + size * Math.sin(a) * 0.8, y + size * Math.sin(a) * Math.cos(a * 0.31)];
}
