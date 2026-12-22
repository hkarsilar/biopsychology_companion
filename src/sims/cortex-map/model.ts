/**
 * The visual field on V1, as a “wedge and dipole” map (Schwartz; Balasubramanian and others).
 * Degrees in the field, millimetres on the flattened cortex. The left half of the brain gets x > 0.
 */
export type Side = 'L' | 'R';
export const K = 17.3;
const A = 0.75;
const B = 120;
/** Angles are squeezed a little, so that the map gets as narrow as the real one */
const WEDGE = 0.72;
const ZERO = K * Math.log(B / A);

export interface Spot {
  side: Side;
  /** Distance along the map from the centre of the view, mm */
  u: number;
  /** Across the map, mm. Positive is the upper bank, which gets the lower half of the view */
  v: number;
}
export function toCortex(x: number, y: number): Spot {
  const side: Side = x < 0 ? 'R' : 'L';
  const e = Math.hypot(x, y);
  const a = Math.atan2(y, Math.abs(x)) * WEDGE;
  const [zx, zy] = [e * Math.cos(a), e * Math.sin(a)];
  // log((z + A) / (z + B))
  const u = K * (Math.log(Math.hypot(zx + A, zy)) - Math.log(Math.hypot(zx + B, zy))) + ZERO;
  const v = -K * (Math.atan2(zy, zx + A) - Math.atan2(zy, zx + B));
  return { side, u, v };
}
/** Back to the field, or null where there is no map */
export function toField(s: Spot, reach = 90): [number, number] | null {
  const r = Math.exp((s.u - ZERO) / K);
  const t = -s.v / K;
  const [ux, uy] = [r * Math.cos(t), r * Math.sin(t)];
  // z = (B u − A) / (1 − u)
  const [nx, ny] = [B * ux - A, B * uy];
  const [dx, dy] = [1 - ux, -uy];
  const d = dx * dx + dy * dy;
  const [zx, zy] = [(nx * dx + ny * dy) / d, (ny * dx - nx * dy) / d];
  const e = Math.hypot(zx, zy);
  const a = Math.atan2(zy, zx) / WEDGE;
  if (Math.abs(a) > Math.PI / 2 || e > reach) return null;
  return [e * Math.cos(a) * (s.side === 'L' ? 1 : -1), e * Math.sin(a)];
}
/** How many millimetres of cortex one degree gets, at this distance from the centre */
export const magnification = (e: number): number => K * (1 / (e + A) - 1 / (e + B));

/** Share of the map (out to `reach` degrees) that takes care of the inner `e` degrees */
export function share(e: number, reach = 90): number {
  const step = 0.5;
  let inner = 0;
  let all = 0;
  for (let u = 0; u < 80; u += step)
    for (let v = -30; v <= 30; v += step) {
      const p = toField({ side: 'L', u, v }, reach);
      if (!p) continue;
      all++;
      if (Math.hypot(...p) <= e) inner++;
    }
  return inner / all;
}
/** Migraine: a slow wave runs over the cortex, away from the centre. mm per minute (Lashley 1941; Hadjikhani 2001). */
export const WAVE = 3;
export function eccentricityAt(mm: number): number {
  const p = toField({ side: 'L', u: mm, v: 0 });
  return p ? Math.hypot(...p) : 90;
}

/** Places in the field (degrees from the centre) that form a T */
export const LETTER: [number, number][] = [[4, 6], [6.5, 6], [9, 6], [11.5, 6], [14, 6], [9, 3], [9, 0], [9, -3], [9, -6]];
