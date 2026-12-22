/**
 * The outer shape of one cerebral hemisphere, without its folds.
 *
 * Coordinates: x to the right of the midline, y forwards, z upwards, in millimetres, with the
 * origin near the anterior commissure, as in the standard atlases. Every number here was
 * chosen by hand from the known size and position of the lobes. Nothing is traced from a scan.
 */
import { clamp, inside, mix, segment2, smax, smin, smooth, tube, type V2, type V3 } from './math.ts';

/** Outline of the hemisphere without the temporal lobe, seen from the side: y, z, and how softly the edge is rounded. */
const SIDE = smooth(
  [
    [68, 2, 28],
    [66, 20, 34],
    [57, 38, 46],
    [41, 55, 60],
    [18, 68, 62],
    [-8, 75, 62],
    [-34, 77, 62],
    [-57, 70, 60],
    [-78, 54, 56],
    [-93, 32, 50],
    [-102, 8, 42],
    [-103, -6, 32],
    [-95, -16, 24],
    [-76, -19, 20],
    [-50, -14, 16],
    [-25, -9, 13],
    [0, -14, 13],
    [18, -19, 14],
    [38, -21, 18],
    [57, -15, 22],
  ] as number[][],
  6,
  true,
);
const SIDE_2D = SIDE.map((p) => [p[0], p[1]] as V2);

/** Half width of the brain from front to back: y, x. */
const WIDTH = smooth(
  [
    [72, 37],
    [60, 45],
    [42, 52],
    [22, 56],
    [0, 61],
    [-22, 66],
    [-42, 67],
    [-62, 63],
    [-80, 54],
    [-95, 43],
    [-106, 36],
  ] as number[][],
  6,
);

export function halfWidth(y: number): number {
  if (y >= WIDTH[0][0]) return WIDTH[0][1];
  for (let i = 0; i + 1 < WIDTH.length; i++) {
    const [y0, x0] = WIDTH[i];
    const [y1, x1] = WIDTH[i + 1];
    if (y <= y0 && y >= y1) return x0 + ((x1 - x0) * (y0 - y)) / (y0 - y1);
  }
  return WIDTH[WIDTH.length - 1][1];
}

const TEMPORAL = smooth(
  [
    [42, 15, -30, 10],
    [46, 5, -25, 14.5],
    [48.5, -13, -17, 18],
    [48.5, -34, -8, 19.5],
    [45, -54, -2, 20],
    [36, -72, -2, 14],
  ],
  14,
);
const PARAHIPPOCAMPAL = smooth(
  [
    [27, 4, -31, 8],
    [23, -10, -27, 9],
    [23, -28, -20, 9.5],
    [20, -46, -11, 9.5],
    [15, -64, -6, 9],
  ],
  14,
);

/** How deep a point lies inside the side outline, in units of the rounding radius. Looked up in a table, because it is needed millions of times. */
function depthInside(y: number, z: number): number {
  let q = Infinity;
  for (let i = 0, j = SIDE.length - 1; i < SIDE.length; j = i++) {
    const [d, t] = segment2(y, z, SIDE_2D[j], SIDE_2D[i]);
    const r = SIDE[j][2] + (SIDE[i][2] - SIDE[j][2]) * t;
    q = Math.min(q, d / r);
  }
  return inside(y, z, SIDE_2D) ? q : -q;
}
const T = { y0: -125, z0: -65, step: 1, ny: 215, nz: 165 };
const TABLE = new Float32Array(T.ny * T.nz);
for (let k = 0; k < T.nz; k++) for (let j = 0; j < T.ny; j++) TABLE[k * T.ny + j] = depthInside(T.y0 + j * T.step, T.z0 + k * T.step);

function body(x: number, y: number, z: number): number {
  const fy = clamp((y - T.y0) / T.step, 0, T.ny - 1.001);
  const fz = clamp((z - T.z0) / T.step, 0, T.nz - 1.001);
  const j = Math.floor(fy);
  const k = Math.floor(fz);
  const q = mix(mix(TABLE[k * T.ny + j], TABLE[k * T.ny + j + 1], fy - j), mix(TABLE[(k + 1) * T.ny + j], TABLE[(k + 1) * T.ny + j + 1], fy - j), fz - k);
  return Math.hypot(Math.max(0, x) / halfWidth(y), 1 - Math.min(q, 1)) - 1;
}

function parts(x: number, y: number, z: number): [number, number] {
  const e = 0.6;
  const f = body(x, y, z);
  const g = Math.hypot(body(x + e, y, z) - f, body(x, y + e, z) - f, body(x, y, z + e) - f) / e;
  const p: V3 = [x, y, z];
  return [f / Math.max(g, 0.012), smin(tube(p, TEMPORAL), tube(p, PARAHIPPOCAMPAL), 9)];
}

/** Roughly the distance to the surface of the right hemisphere in mm: negative inside. */
export function hull(x: number, y: number, z: number): number {
  const [main, temporal] = parts(x, y, z);
  // In front, the temporal lobe is a separate lobe. Further back it melts into the rest.
  const all = smin(main, temporal, mix(3, 26, clamp((-22 - y) / 40, 0, 1)));
  return smax(all, 1.1 - x, 7);
}

/** Zero in the crease between the temporal lobe and the rest: the start of the lateral fissure. */
export function crease(x: number, y: number, z: number): number {
  const [main, temporal] = parts(x, y, z);
  return Math.abs(main - temporal);
}
