/**
 * Diffusion imaging in one coronal slice of the model brain. Real bundles of axons are drawn first.
 * From them follows how far water gets in every direction, and from that the scanner has to guess the bundles again.
 * x: right side positive, z: up, both in mm. Diffusion in µm² per ms.
 */

export type P2 = [number, number];
export type Dir = 'side' | 'up' | 'front';

/** Slice position (mm, front to back) and the grid of the scanner */
export const Y = -18;
export const VOX = 5;
export const GX = 30;
export const GZ = 28;
export const X0 = -75;
export const Z1 = 82;
export const centreOf = (i: number, k: number): P2 => [X0 + (i + 0.5) * VOX, Z1 - (k + 0.5) * VOX];

export const FREE = 3;
export const ALONG = 1.7;
export const ACROSS = 0.3;
const GREY = 0.8;

/** A smooth curve through the points */
export function curve(p: P2[], step = 1): P2[] {
  const out: P2[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    const n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let q = 0; q < n; q++) {
      const t = q / n;
      const f = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
const mixP = (list: P2[][], u: number): P2[] => {
  const f = u * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(f));
  const t = f - i;
  return list[i].map((p, k) => [p[0] + (list[i + 1][k][0] - p[0]) * t, p[1] + (list[i + 1][k][1] - p[1]) * t] as P2);
};

/** From the motor cortex down to the brainstem: leg, trunk, hand, face */
const DOWN: P2[][] = [
  [[14, 68], [19.5, 54], [21.5, 30], [23, 6], [17, -12], [8, -34], [5, -60]],
  [[25, 62], [23, 46], [23.5, 30], [24, 6], [17.5, -12], [8.5, -34], [5.5, -60]],
  [[41, 54], [32, 43], [28.5, 28], [25.5, 6], [18, -12], [9, -34], [6, -60]],
  [[55, 41], [44, 37], [34, 24], [27, 5], [18.5, -12], [9.5, -34], [6.5, -60]],
];
/** From one hemisphere to the other: few from the top, many from the sides, hardly any from the hand area */
const BRIDGE: { n: number; lines: P2[][] }[] = [
  {
    n: 12,
    lines: [
      [[12, 67], [17, 52], [11, 35], [0, 30.5]],
      [[15, 66], [18.5, 49], [13, 34], [0, 29.5]],
    ],
  },
  {
    n: 52,
    lines: [
      [[60, 28], [46, 32], [24, 32.5], [0, 29.5]],
      [[60, 10], [47, 24], [24, 27.5], [0, 25]],
    ],
  },
];
/** Bundles that run from front to back: they only show as a disc here. Middle, radius. */
const FRONT: { at: P2; r: number }[] = [
  { at: [40, 33], r: 6 },
  { at: [7, 39], r: 4 },
  { at: [42, -8], r: 6 },
];

export interface Fibre {
  kind: 'down' | 'bridge';
  side: 1 | -1;
  path: P2[];
}
/** How much one line of the way down counts, compared to one line of the bridge */
const STRONG = 2.8;
export const FIBRES: Fibre[] = [];
for (const side of [1, -1] as const)
  for (let q = 0; q < 48; q++) {
    const m = mixP(DOWN, (q / 47) ** 1.1).map(([x, z]) => [x * side, z] as P2);
    FIBRES.push({ kind: 'down', side, path: curve(m) });
  }
for (const g of BRIDGE)
  for (let q = 0; q < g.n; q++) {
    const half = mixP(g.lines, q / (g.n - 1));
    const whole = [...half, ...half.slice(0, -1).reverse().map(([x, z]) => [-x, z] as P2)];
    FIBRES.push({ kind: 'bridge', side: 1, path: curve(whole) });
  }

/** Water in one box: a symmetric tensor (in the plane: xx, zz, xz; through it: yy), and the bundles that are really there */
export interface Box {
  xx: number;
  zz: number;
  xz: number;
  yy: number;
  tissue: 'none' | 'fluid' | 'grey' | 'white';
  /** The bundles in the box: direction in the plane, or null for front to back, and their share */
  peaks: { d: P2 | null; share: number }[];
}
export type Tone = (x: number, z: number) => number;

export function buildField(tone: Tone, chamber: (x: number, z: number) => boolean = () => false): Box[] {
  const n = GX * GZ;
  const acc = [0, 1].map(() => ({ w: new Float64Array(n), xx: new Float64Array(n), zz: new Float64Array(n), xz: new Float64Array(n) }));
  for (const f of FIBRES) {
    const a = acc[f.kind === 'down' ? 0 : 1];
    const strong = f.kind === 'down' ? STRONG : 1;
    for (let q = 0; q + 1 < f.path.length; q++) {
      const [p, r] = [f.path[q], f.path[q + 1]];
      const i = Math.floor((p[0] - X0) / VOX);
      const k = Math.floor((Z1 - p[1]) / VOX);
      if (i < 0 || k < 0 || i >= GX || k >= GZ) continue;
      const [dx, dz] = [r[0] - p[0], r[1] - p[1]];
      const l = Math.hypot(dx, dz) || 1;
      const at = k * GX + i;
      a.w[at] += strong * l;
      a.xx[at] += (strong * dx * dx) / l;
      a.zz[at] += (strong * dz * dz) / l;
      a.xz[at] += (strong * dx * dz) / l;
    }
  }
  const out: Box[] = [];
  for (let k = 0; k < GZ; k++)
    for (let i = 0; i < GX; i++) {
      const at = k * GX + i;
      const [cx, cz] = centreOf(i, k);
      let t = 0;
      for (let q = 0; q < 9; q++) t += tone(cx + ((q % 3) - 1) * 1.6, cz + (Math.floor(q / 3) - 1) * 1.6) / 9;
      // A thick bundle is white matter, also where the model brain shows it a little too grey
      const thick = Math.min(0.9, (acc[0].w[at] + acc[1].w[at]) / 60);
      const white = Math.max(thick, Math.min(1, Math.max(0, (t - 130) / 105)));
      const fluid = Math.min(1 - thick, Math.max(0, 1 - t / 130));
      const box: Box = { xx: 0, zz: 0, xz: 0, yy: 0, tissue: t < 12 && !chamber(cx, cz) ? 'none' : fluid > 0.55 ? 'fluid' : white > 0.45 ? 'white' : 'grey', peaks: [] };
      const add = (s: number, xx: number, zz: number, xz: number, yy: number) => {
        box.xx += s * xx;
        box.zz += s * zz;
        box.xz += s * xz;
        box.yy += s * yy;
      };
      add(fluid, FREE, FREE, 0, FREE);
      add(1 - fluid - white * (1 - fluid), GREY, GREY, 0, GREY);
      const room = white * (1 - fluid);
      if (room > 0) {
        const parts: { s: number; d: P2 | null }[] = [];
        for (const a of acc) {
          if (a.w[at] < 1) continue;
          const th = 0.5 * Math.atan2(2 * a.xz[at], a.xx[at] - a.zz[at]);
          parts.push({ s: a.w[at], d: [Math.cos(th), Math.sin(th)] });
        }
        for (const f of FRONT) {
          const r = Math.hypot(Math.abs(cx) - f.at[0], cz - f.at[1]);
          if (r < f.r) parts.push({ s: 16, d: null });
        }
        // Short fibres in all directions fill the rest
        const loose = Math.max(0, 14 - parts.reduce((a, p) => a + p.s, 0));
        const sum = parts.reduce((a, p) => a + p.s, loose);
        const even = (ALONG + 2 * ACROSS) / 3;
        add((room * loose) / sum, even, even, 0, even);
        for (const p of parts) {
          const s = (room * p.s) / sum;
          const g = ALONG - ACROSS;
          if (p.d) add(s, ACROSS + g * p.d[0] ** 2, ACROSS + g * p.d[1] ** 2, g * p.d[0] * p.d[1], ACROSS);
          else add(s, ACROSS, ACROSS, 0, ALONG);
          if (p.s / sum > 0.12) box.peaks.push({ d: p.d, share: p.s / sum });
        }
      }
      out.push(box);
    }
  return out;
}

export interface Shape {
  /** Longest direction in the plane, and the two sizes in the plane */
  angle: number;
  l1: number;
  l2: number;
  /** Fractional anisotropy: 0 the same in all directions, 1 only one direction */
  fa: number;
  /** How clearly one direction wins against the second: 0 not at all */
  win: number;
  /** Is the longest direction front to back? */
  through: boolean;
  mean: number;
}
export function shapeOf(b: { xx: number; zz: number; xz: number; yy: number }): Shape {
  const m = (b.xx + b.zz) / 2;
  const d = Math.hypot((b.xx - b.zz) / 2, b.xz);
  const [l1, l2] = [m + d, m - d];
  const mean = (l1 + l2 + b.yy) / 3;
  const v = (l1 - mean) ** 2 + (l2 - mean) ** 2 + (b.yy - mean) ** 2;
  const s = l1 * l1 + l2 * l2 + b.yy * b.yy;
  const top = [l1, l2, b.yy].sort((p, q) => q - p);
  return { angle: 0.5 * Math.atan2(2 * b.xz, b.xx - b.zz), l1, l2, win: top[0] ? (top[0] - top[1]) / top[0] : 0, fa: s ? Math.sqrt((1.5 * v) / s) : 0, through: b.yy > l1, mean };
}
/** Red: left to right. Blue: up and down. Green: front to back. Pale when no direction wins. */
export function colorOf(s: Shape): [number, number, number] {
  const v = s.through ? [0, 1, 0] : [Math.abs(Math.cos(s.angle)), 0, Math.abs(Math.sin(s.angle))];
  const k = Math.min(1, s.win * 1.5);
  const base = [235, 70, 60].map((_, c) => 60 + 195 * v[c]);
  return [0, 1, 2].map((c) => Math.round(150 + (base[c] - 150) * k)) as [number, number, number];
}

const boxAt = (field: Box[], i: number, k: number): Box | null => (i < 0 || k < 0 || i >= GX || k >= GZ ? null : field[k * GX + i]);

export interface Track {
  path: P2[];
  end: 'brainstem' | 'other side' | 'cortex' | 'lost';
}
/** Below this, no direction wins and the path ends */
export const LEAST = 0.15;

/** Follow the longest direction from box to box. With `two`, a box may have two directions and you go on in the one that fits. */
export function follow(field: Box[], seed: P2, first: P2 | null, two: boolean): P2[] {
  const path: P2[] = [seed];
  let [x, z] = seed;
  let head = first;
  for (let step = 0; step < 400; step++) {
    const fi = (x - X0) / VOX - 0.5;
    const fk = (Z1 - z) / VOX - 0.5;
    const [i0, k0] = [Math.floor(fi), Math.floor(fk)];
    let [xx, zz, xz, yy, vx, vz, any] = [0, 0, 0, 0, 0, 0, 0];
    for (let q = 0; q < 4; q++) {
      const b = boxAt(field, i0 + (q & 1), k0 + (q >> 1));
      const w = (q & 1 ? fi - i0 : 1 - fi + i0) * (q >> 1 ? fk - k0 : 1 - fk + k0);
      if (!b || b.tissue === 'none') continue;
      xx += w * b.xx;
      zz += w * b.zz;
      xz += w * b.xz;
      yy += w * b.yy;
      if (two && head) {
        let best: P2 | null = null;
        let c = 0;
        for (const p of b.peaks) {
          if (!p.d) continue;
          const dot = p.d[0] * head[0] + p.d[1] * head[1];
          if (Math.abs(dot) > Math.abs(c)) {
            c = dot;
            best = [p.d[0] * Math.sign(dot), p.d[1] * Math.sign(dot)];
          }
        }
        if (best && Math.abs(c) > 0.62) {
          vx += w * best[0];
          vz += w * best[1];
          any += w;
        }
      }
    }
    const s = shapeOf({ xx, zz, xz, yy });
    let d: P2;
    if (two && head) {
      if (any < 0.35) break;
      const l = Math.hypot(vx, vz) || 1;
      d = [vx / l, vz / l];
    } else {
      if (s.through || s.win < LEAST || !Number.isFinite(s.angle)) break;
      d = [Math.cos(s.angle), Math.sin(s.angle)];
      if (head && d[0] * head[0] + d[1] * head[1] < 0) d = [-d[0], -d[1]];
    }
    // A turn that is too sharp cannot be an axon
    if (head && d[0] * head[0] + d[1] * head[1] < 0.6) break;
    head = d;
    x += d[0];
    z += d[1];
    path.push([x, z]);
  }
  return path;
}

/** Both ways from a point */
export function track(field: Box[], seed: P2, two: boolean): Track {
  const i = Math.floor((seed[0] - X0) / VOX);
  const k = Math.floor((Z1 - seed[1]) / VOX);
  const b = boxAt(field, i, k);
  if (!b) return { path: [seed], end: 'lost' };
  const s = shapeOf(b);
  let d: P2 = [Math.cos(s.angle), Math.sin(s.angle)];
  const flat = b.peaks.filter((p) => p.d);
  if (two && flat.length) {
    // Begin with the bundle that goes down, if there is one
    const best = flat.reduce((a, p) => (Math.abs(p.d![1]) > Math.abs(a.d![1]) ? p : a));
    d = best.d!;
  } else if (s.win < LEAST || s.through) return { path: [seed], end: 'lost' };
  const a = follow(field, seed, d, two);
  const c = follow(field, seed, [-d[0], -d[1]], two);
  const path = [...c.reverse(), ...a.slice(1)];
  const ends = [path[0], path[path.length - 1]];
  const side = Math.sign(seed[0]) || 1;
  const low = ends.some((e) => e[1] < -28);
  const over = ends.some((e) => e[0] * side < -12);
  return { path, end: low ? 'brainstem' : over ? 'other side' : path.length > 30 ? 'cortex' : 'lost' };
}

/** Water molecules that all start in the middle of one box. Positions in µm. */
export class Drop {
  readonly x: Float64Array;
  readonly z: Float64Array;
  readonly y: Float64Array;
  private kind: Int8Array;
  /** Milliseconds */
  t = 0;
  constructor(
    readonly box: Box,
    readonly n: number,
    private r: () => number,
  ) {
    this.x = new Float64Array(n);
    this.z = new Float64Array(n);
    this.y = new Float64Array(n);
    this.kind = new Int8Array(n).fill(-1);
    // Which bundle does each molecule sit in? −1: in none
    for (let q = 0; q < n; q++) {
      let u = (q + 0.5) / n;
      box.peaks.forEach((p, i) => {
        if (this.kind[q] < 0 && u < p.share && u >= 0) this.kind[q] = i;
        u -= p.share;
      });
    }
  }
  private gauss(): number {
    return Math.sqrt(-2 * Math.log(1 - this.r() * 0.999999)) * Math.cos(2 * Math.PI * this.r());
  }
  step(dt: number): void {
    this.t += dt;
    const free = this.box.tissue === 'fluid' ? FREE : GREY;
    for (let q = 0; q < this.n; q++) {
      const p = this.kind[q] < 0 ? null : this.box.peaks[this.kind[q]];
      const s = Math.sqrt(2 * (p ? ALONG : free) * dt);
      let [dx, dy, dz] = [this.gauss() * s, this.gauss() * s, this.gauss() * s];
      if (p) {
        // Inside a bundle: free along the axons, walls on both sides
        const d = p.d;
        const along = d ? dx * d[0] + dz * d[1] : dy;
        const pos = d ? -this.x[q] * d[1] + this.z[q] * d[0] : this.x[q];
        const off = d ? -dx * d[1] + dz * d[0] : dx;
        let next = pos + off;
        if (next > WALL) next = 2 * WALL - next;
        if (next < -WALL) next = -2 * WALL - next;
        const m = Math.max(-WALL, Math.min(WALL, next)) - pos;
        if (d) {
          dx = along * d[0] - m * d[1];
          dz = along * d[1] + m * d[0];
          dy *= 0.4;
        } else {
          dx = m;
          dz = Math.abs(this.z[q] + dz) > WALL ? 0 : dz;
        }
      }
      this.x[q] += dx;
      this.y[q] += dy;
      this.z[q] += dz;
    }
  }
  /** The shape of the cloud in the plane: half axes (µm) and angle */
  cloud(): { a: number; b: number; angle: number } {
    let [xx, zz, xz] = [0, 0, 0];
    for (let q = 0; q < this.n; q++) {
      xx += this.x[q] ** 2 / this.n;
      zz += this.z[q] ** 2 / this.n;
      xz += (this.x[q] * this.z[q]) / this.n;
    }
    const m = (xx + zz) / 2;
    const d = Math.hypot((xx - zz) / 2, xz);
    return { a: Math.sqrt(m + d), b: Math.sqrt(Math.max(0, m - d)), angle: 0.5 * Math.atan2(2 * xz, xx - zz) };
  }
}
/** Distance from the middle of a bundle's lane to its wall, in µm */
export const WALL = 5;
export const TIME = 60;
