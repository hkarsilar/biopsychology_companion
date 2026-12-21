/**
 * "Help your neighbours, hold back the ones further away": the engine behind animal coat patterns
 * and ocular dominance stripes. Every cell adds up what it finds in a disc around itself (near)
 * and in the ring beyond it (far). Sums use running totals per row, so large rings stay cheap.
 */

export interface Reach {
  /** Radius of the inner disc, in cells */
  near: number;
  /** Outer radius of the ring, in cells */
  far: number;
  /** Stretch of the outer ellipse: above 1 is wider than tall, below 1 is taller than wide */
  stretch?: number;
}

/** Half-width of an ellipse (radii rx, ry) at each row from −ry to ry. */
function rows(rx: number, ry: number): { dy: number; hw: number }[] {
  const out: { dy: number; hw: number }[] = [];
  const top = Math.floor(ry);
  for (let dy = -top; dy <= top; dy++) out.push({ dy, hw: Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))) });
  return out;
}

export class NearFar {
  u: Float32Array;
  /** Mean of u in the inner disc, and in the ring around it */
  readonly near: Float32Array;
  readonly far: Float32Array;
  nearCount = 1;
  farCount = 1;
  private inner: { dy: number; hw: number }[] = [];
  private outer: { dy: number; hw: number }[] = [];
  private pad = 1;
  private prefix = new Float64Array(0);

  constructor(
    readonly w: number,
    readonly h: number,
    reach: Reach,
    /** Join opposite edges */
    readonly wrap = true,
  ) {
    this.u = new Float32Array(w * h);
    this.near = new Float32Array(w * h);
    this.far = new Float32Array(w * h);
    this.setReach(reach);
  }

  setReach(r: Reach): void {
    const s = Math.sqrt(r.stretch ?? 1);
    this.inner = rows(r.near, r.near);
    this.outer = rows(r.far * s, r.far / s);
    const area = (d: { hw: number }[]) => d.reduce((a, x) => a + 2 * x.hw + 1, 0);
    this.nearCount = area(this.inner);
    this.farCount = Math.max(1, area(this.outer) - this.nearCount);
    this.pad = Math.ceil(Math.max(r.far * s, r.far / s)) + 1;
    this.prefix = new Float64Array((this.w + 2 * this.pad + 1) * (this.h + 2 * this.pad));
  }

  /** Fill `near` and `far` from the present values of `u`. */
  sums(): void {
    const { w, h, u, pad, prefix, inner, outer, wrap } = this;
    const PW = w + 2 * pad + 1;
    for (let y = -pad; y < h + pad; y++) {
      const base = (y + pad) * PW;
      const yy = wrap ? ((y % h) + h) % h : y;
      let acc = 0;
      prefix[base] = 0;
      for (let x = -pad; x < w + pad; x++) {
        const xx = wrap ? ((x % w) + w) % w : x;
        if (yy >= 0 && yy < h && xx >= 0 && xx < w) acc += u[yy * w + xx];
        prefix[base + x + pad + 1] = acc;
      }
    }
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let a = 0;
        for (const r of inner) {
          const base = (y + r.dy + pad) * PW + x + pad;
          a += prefix[base + r.hw + 1] - prefix[base - r.hw];
        }
        let b = 0;
        for (const r of outer) {
          const base = (y + r.dy + pad) * PW + x + pad;
          b += prefix[base + r.hw + 1] - prefix[base - r.hw];
        }
        const i = y * w + x;
        this.near[i] = a / this.nearCount;
        this.far[i] = (b - a) / this.farCount;
      }
  }
}
