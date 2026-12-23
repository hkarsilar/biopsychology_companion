/** Finding a blind spot with key presses. All places in canvas units: x to the right, y down, the cross at 0,0. */
export type P = [number, number];

/** Where the blind spot lies for most people: degrees from the centre of gaze, towards the ear */
export const TYPICAL = { x: 15.5, y: 1.5, w: 5.5, h: 7.5 };
export const MOON = 0.52;

/** Each edge is crossed on the way out and on the way back. Late presses pull the two apart, and the mean is right again. */
export function edges(outGone: number, outBack: number, inGone: number, inBack: number): { near: number; far: number; late: number } {
  return { near: (outGone + inBack) / 2, far: (outBack + inGone) / 2, late: (outGone - inBack + outBack - inGone) / 4 };
}

export const DIRECTIONS = 8;
/** End points of the rays, corrected for the delay of the finger */
export function outline(centre: P, radii: number[], late = 0): P[] {
  return radii.map((r, i) => {
    const a = (i / radii.length) * Math.PI * 2;
    const q = Math.max(r * 0.2, r - late);
    return [centre[0] + Math.cos(a) * q, centre[1] + Math.sin(a) * q];
  });
}
export function area(p: P[]): number {
  let s = 0;
  p.forEach(([x, y], i) => {
    const [u, v] = p[(i + 1) % p.length];
    s += x * v - u * y;
  });
  return Math.abs(s) / 2;
}
export function middle(p: P[]): P {
  return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
}

export interface Size {
  /** Width and height in degrees */
  w: number;
  h: number;
  /** How many full moons fit into it */
  moons: number;
  /** Viewing distance, as a multiple of the distance between cross and spot */
  ratio: number;
}
/**
 * We do not know how far away the student sits. But the blind spot itself tells us:
 * it is about 15.5 degrees from the centre in nearly everybody.
 */
export function size(p: P[]): Size {
  const m = middle(p);
  const deg = TYPICAL.x / Math.abs(m[0]);
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  return {
    w: (Math.max(...xs) - Math.min(...xs)) * deg,
    h: (Math.max(...ys) - Math.min(...ys)) * deg,
    moons: (area(p) * deg * deg) / (Math.PI * (MOON / 2) ** 2),
    ratio: 1 / Math.tan((TYPICAL.x * Math.PI) / 180),
  };
}
/** A typical outline, if somebody does not want to measure */
export function typical(pxPerDegree: number, side: 1 | -1): P[] {
  return Array.from({ length: DIRECTIONS }, (_, i) => {
    const a = (i / DIRECTIONS) * Math.PI * 2;
    return [side * TYPICAL.x * pxPerDegree + (Math.cos(a) * TYPICAL.w * pxPerDegree) / 2, TYPICAL.y * pxPerDegree + (Math.sin(a) * TYPICAL.h * pxPerDegree) / 2] as P;
  });
}
