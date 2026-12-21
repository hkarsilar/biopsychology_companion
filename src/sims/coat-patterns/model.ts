import { NearFar, type Reach } from '../shared/near-far';

/**
 * Coat patterns from local activation and long-range inhibition (after Young, 1984, a cellular
 * automaton version of Turing's idea). A cell makes pigment when the pigment in the disc around it
 * outweighs `k` times the pigment in the ring beyond it.
 */

export interface CoatParams extends Reach {
  /** Strength of the long-range inhibition relative to the short-range help */
  k: number;
}

export class CoatModel {
  field: NearFar;
  t = 0;

  constructor(
    public w: number,
    public h: number,
    public params: CoatParams,
    public wrap = true,
    /** 1 where there is skin */
    public mask: Uint8Array | null = null,
  ) {
    this.field = new NearFar(w, h, params, wrap);
  }

  get u(): Float32Array {
    return this.field.u;
  }

  inside(i: number): boolean {
    return !this.mask || this.mask[i] === 1;
  }

  /** A few random pigment cells. */
  sprinkle(rand: () => number, density = 0.3): void {
    for (let i = 0; i < this.u.length; i++) this.u[i] = this.inside(i) && rand() < density ? 1 : 0;
    this.t = 0;
  }

  setParams(p: Partial<CoatParams>): void {
    Object.assign(this.params, p);
    this.field.setReach(this.params);
  }

  /** What a cell gets from near and far: positive means "make pigment". */
  drive(i: number): number {
    return this.field.near[i] - this.params.k * this.field.far[i];
  }

  /** One update. `rate` is how far each cell moves towards its goal (1 = at once). */
  step(rate = 0.35): number {
    const { field, u } = this;
    field.sums();
    let change = 0;
    for (let i = 0; i < u.length; i++) {
      if (!this.inside(i)) continue;
      const d = this.drive(i);
      const goal = d > 0.004 ? 1 : d < -0.004 ? 0 : u[i];
      const next = u[i] + rate * (goal - u[i]);
      change += Math.abs(next - u[i]);
      u[i] = next < 0.002 ? 0 : next > 0.998 ? 1 : next;
    }
    this.t++;
    return change / u.length;
  }

  /** Remove or add pigment in a round patch. */
  dab(cx: number, cy: number, r: number, value: 0 | 1): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue;
        if (!this.wrap && (x < 0 || y < 0 || x >= this.w || y >= this.h)) continue;
        const i = (((y % this.h) + this.h) % this.h) * this.w + (((x % this.w) + this.w) % this.w);
        if (this.inside(i)) this.u[i] = value;
      }
  }

  /** Grow: copy the given columns and rows, so every part of the skin gets bigger by itself. */
  grow(columns: number[], rowsToCopy: number[]): void {
    const cols = new Set(columns);
    const rws = new Set(rowsToCopy);
    const w2 = this.w + cols.size;
    const h2 = this.h + rws.size;
    const next = new NearFar(w2, h2, this.params, this.wrap);
    let y2 = 0;
    for (let y = 0; y < this.h; y++)
      for (let twice = rws.has(y) ? 2 : 1; twice > 0; twice--, y2++) {
        let x2 = 0;
        for (let x = 0; x < this.w; x++) {
          const v = this.u[y * this.w + x];
          next.u[y2 * w2 + x2++] = v;
          if (cols.has(x)) next.u[y2 * w2 + x2++] = v;
        }
      }
    this.w = w2;
    this.h = h2;
    this.field = next;
  }

  /** Share of the skin that is pigmented. */
  coverage(): number {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < this.u.length; i++)
      if (this.inside(i)) {
        n++;
        sum += this.u[i];
      }
    return sum / Math.max(1, n);
  }
}

/** Connected patches of cells for which `test` is true (four neighbours, no wrapping). */
export function patches(w: number, h: number, test: (i: number) => boolean): number[] {
  const seen = new Uint8Array(w * h);
  const sizes: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || !test(s)) continue;
    let n = 0;
    const stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      n++;
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < w * h && !seen[j] && test(j)) {
          seen[j] = 1;
          stack.push(j);
        }
    }
    sizes.push(n);
  }
  return sizes;
}

/** Put a pattern into words: spots, stripes, a net of light lines, plain. */
export type PatternKind = 'plain light' | 'spots' | 'stripes' | 'net' | 'plain dark';

export function describe(model: CoatModel): PatternKind {
  const { w, h, u } = model;
  const c = model.coverage();
  if (c < 0.02) return 'plain light';
  if (c > 0.98) return 'plain dark';
  const inside = (i: number) => model.inside(i);
  const dark = patches(w, h, (i) => inside(i) && u[i] > 0.5).filter((n) => n > 4);
  const light = patches(w, h, (i) => inside(i) && u[i] <= 0.5).filter((n) => n > 4);
  const total = u.length;
  const biggest = (a: number[]) => Math.max(0, ...a);
  // One light sea around many dark islands: spots. One dark sea around light islands: a net turned inside out.
  if (biggest(light) > 0.6 * (total * (1 - c)) && dark.length > 6 && biggest(dark) < 0.12 * total * c) return 'spots';
  if (biggest(dark) > 0.6 * total * c && light.length > 6 && biggest(light) < 0.12 * total * (1 - c)) return 'net';
  return 'stripes';
}
