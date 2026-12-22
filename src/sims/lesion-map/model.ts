/**
 * Voxel-based lesion-symptom mapping on the left side of the model brain. Somewhere sits a hidden function.
 * Patients come with strokes in random places and with a test score. Which place explains the scores?
 */
import { rng } from '../shared/canvas';

export interface Grid {
  w: number;
  h: number;
  /** Which artery feeds a cell: 0 outside the brain, 1 anterior, 2 middle, 3 posterior */
  land: Uint8Array;
  /** Millimetres per cell */
  mm: number;
}
export interface Patient {
  /** Cells that are destroyed */
  cells: number[];
  score: number;
}
export const LIMIT = 70;
export const RADIUS = 11;

const dist2 = (g: Grid, a: number, b: number) => ((a % g.w) - (b % g.w)) ** 2 + (Math.floor(a / g.w) - Math.floor(b / g.w)) ** 2;
export const mmBetween = (g: Grid, a: number, b: number) => Math.sqrt(dist2(g, a, b)) * g.mm;

/** Cells of a round area */
export function area(g: Grid, at: number, mm = RADIUS): number[] {
  const r = mm / g.mm;
  const out: number[] = [];
  const [cx, cy] = [at % g.w, Math.floor(at / g.w)];
  for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(g.h - 1, cy + r); y++)
    for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(g.w - 1, cx + r); x++) {
      const q = y * g.w + x;
      if (g.land[q] && (x - cx) ** 2 + (y - cy) ** 2 <= r * r) out.push(q);
    }
  return out;
}

/** Strokes are not spread evenly: most of them hit the land of the middle artery, near its trunk. */
export class Ward {
  private r: () => number;
  private hidden: Set<number>;
  private byLand: number[][];
  constructor(
    readonly g: Grid,
    readonly target: number,
    /** Cell where the middle artery comes out */
    readonly trunk: number,
    seed: number,
    /** How strongly strokes gather near the trunk */
    readonly pull = 1,
  ) {
    this.r = rng(seed);
    this.hidden = new Set(area(g, target));
    this.byLand = [0, 1, 2, 3].map((k) => [...g.land.keys()].filter((q) => g.land[q] === k));
  }
  next(): Patient {
    const { g, r } = this;
    const k = r() < 0.7 ? 2 : r() < 0.5 ? 1 : 3;
    const list = this.byLand[k];
    let at = list[Math.floor(r() * list.length)];
    if (k === 2) {
      // A few tries, and the one nearest to the trunk wins
      for (let i = 0; i < this.pull; i++) {
        const other = list[Math.floor(r() * list.length)];
        if (dist2(g, other, this.trunk) < dist2(g, at, this.trunk)) at = other;
      }
    }
    // An uneven blob that stays in the land of its artery
    const size = 10 + r() * r() * 26;
    const [a, b, c] = [r() * 7, r() * 7, 0.12 + r() * 0.16];
    const [cx, cy] = [at % g.w, Math.floor(at / g.w)];
    const cells = area(g, at, size * 1.5).filter((q) => {
      if (g.land[q] !== k) return false;
      const [dx, dy] = [(q % g.w) - cx, Math.floor(q / g.w) - cy];
      const t = Math.atan2(dy, dx);
      return Math.hypot(dx, dy) * g.mm < size * (1 + c * Math.sin(2 * t + a) + c * Math.sin(3 * t + b));
    });
    let hit = 0;
    for (const q of cells) if (this.hidden.has(q)) hit++;
    const loss = Math.min(1, hit / (this.hidden.size * 0.45));
    // One in eight does badly for another reason: tired, sad, or never good at it
    const other = r() < 0.125 ? 22 + r() * 18 : 0;
    const noise = (r() + r() + r() - 1.5) * 13 - other;
    return { cells, score: Math.round(Math.max(3, Math.min(100, 91 - 58 * loss + noise))) };
  }
}

export type Way = 'overlap' | 'compare';
/** Overlap: how many patients with the problem have a lesion here. Compare: how much worse are patients with a lesion here than all others? */
export function mapOf(g: Grid, patients: Patient[], way: Way): Float32Array {
  const out = new Float32Array(g.land.length);
  const n = new Uint16Array(g.land.length);
  const sum = new Float32Array(g.land.length);
  const sq = new Float32Array(g.land.length);
  let [total, squares] = [0, 0];
  for (const p of patients) {
    if (way === 'overlap' && p.score >= LIMIT) continue;
    total += p.score;
    squares += p.score * p.score;
    for (const q of p.cells) {
      n[q]++;
      sum[q] += p.score;
      sq[q] += p.score * p.score;
    }
  }
  if (way === 'overlap') return out.map((_, q) => n[q]);
  const N = patients.length;
  for (let q = 0; q < out.length; q++) {
    const [a, b] = [n[q], N - n[q]];
    if (a < 3 || b < 3) continue;
    const [ma, mb] = [sum[q] / a, (total - sum[q]) / b];
    const v = (sq[q] - a * ma * ma + (squares - sq[q] - b * mb * mb)) / (N - 2);
    out[q] = Math.max(0, (mb - ma) / Math.sqrt(Math.max(4, v) * (1 / a + 1 / b)));
  }
  return out;
}
/** The middle of the strongest area of a map */
export function peak(g: Grid, m: Float32Array): number {
  let top = 0;
  for (const v of m) top = Math.max(top, v);
  if (!top) return -1;
  let [x, y, s] = [0, 0, 0];
  for (let q = 0; q < m.length; q++)
    if (m[q] > top * 0.92) {
      x += q % g.w;
      y += Math.floor(q / g.w);
      s++;
    }
  return Math.round(y / s) * g.w + Math.round(x / s);
}
