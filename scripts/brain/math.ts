/** Small vector and distance helpers for the brain model. Units are millimetres. */

export type V3 = [number, number, number];
export type V2 = [number, number];

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smooth minimum: the union of two shapes with a rounded seam of about k mm. */
export function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

/** Repeatable random numbers. */
export function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distance from (x, y) to a segment, and how far along it the nearest point is (0 to 1). */
export function segment2(x: number, y: number, a: V2, b: V2): [number, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t];
}

export function inside(x: number, y: number, poly: V2[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** Signed distance to a closed outline: negative inside. */
export function polygon(x: number, y: number, poly: V2[]): number {
  let d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segment2(x, y, poly[j], poly[i])[0]);
  return inside(x, y, poly) ? -d : d;
}

/** A smooth curve through points (Catmull-Rom). Works for any number of coordinates. */
export function smooth<T extends number[]>(pts: T[], per = 8, closed = false): T[] {
  const n = pts.length;
  const at = (i: number) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  const out: T[] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push(
        p1.map((_, d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t)) as T,
      );
    }
  }
  if (!closed) out.push([...pts[n - 1]] as T);
  return out;
}

/** An ellipsoid: approximate signed distance. */
export function ellipsoid(p: V3, c: V3, r: V3): number {
  const x = (p[0] - c[0]) / r[0];
  const y = (p[1] - c[1]) / r[1];
  const z = (p[2] - c[2]) / r[2];
  const k = Math.hypot(x, y, z);
  const g = Math.hypot(x / r[0], y / r[1], z / r[2]) || 1e-6;
  return k < 1e-6 ? -Math.min(...r) : (k * (k - 1)) / g;
}

/** An ellipsoid turned about the left-right axis by `deg` (front end up is positive). */
export function tilted(p: V3, c: V3, r: V3, deg: number): number {
  const a = (deg * Math.PI) / 180;
  const y = p[1] - c[1];
  const z = p[2] - c[2];
  return ellipsoid([p[0], c[1] + y * Math.cos(a) + z * Math.sin(a), c[2] - y * Math.sin(a) + z * Math.cos(a)], c, r);
}

/** A tube through points [x, y, z, radius]. Pass the output of `smooth` for a soft bend. */
export function tube(p: V3, pts: number[][]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy + (p[2] - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
    const d = Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t, p[2] - a[2] - dz * t) - mix(a[3], b[3], t);
    if (d < best) best = d;
  }
  return best;
}
