/**
 * A magnetic coil on the left side of the head. All places in mm, as in the model brain: x to the right, y forwards, z up.
 * A changing current in the coil induces an electric field that runs the other way round, and it fades quickly with distance.
 */
import type { BrainVolume } from '../shared/brain/volume';
import { codeOf } from '../shared/brain/regions';

export type V3 = [number, number, number];
export type Shape = 'eight' | 'round';

/** The scalp, as an egg around the model brain */
export const MID: V3 = [0, -20, 2];
export const RADII: V3 = [81, 102, 91];
/** Radius of the windings, and how far they lie above the scalp */
const RING = { eight: 33, round: 42 };
const LIFT = 6;
const SEG = 28;
/** One large ring gets more turns of wire, so that both coils reach the hand */
const POWER = { eight: 1, round: 1.6 };

const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export interface Coil {
  shape: Shape;
  /** The middle of the coil, on the scalp */
  at: V3;
  /** Straight out of the head */
  out: V3;
  /** Along the handle, away from the coil */
  handle: V3;
  rings: V3[][];
}

/** The place on the scalp that you see at (y, z) when you look at the left side of the head. */
export function scalpAt(y: number, z: number): V3 {
  let [v, w] = [(y - MID[1]) / RADII[1], (z - MID[2]) / RADII[2]];
  const r = Math.hypot(v, w);
  if (r > 0.985) [v, w] = [(v / r) * 0.985, (w / r) * 0.985];
  return [MID[0] - RADII[0] * Math.sqrt(1 - v * v - w * w), MID[1] + v * RADII[1], MID[2] + w * RADII[2]];
}

export function coilAt(y: number, z: number, shape: Shape = 'eight'): Coil {
  const at = scalpAt(y, z);
  const out = unit([(at[0] - MID[0]) / RADII[0] ** 2, (at[1] - MID[1]) / RADII[1] ** 2, (at[2] - MID[2]) / RADII[2] ** 2]);
  // The handle points backwards and down, as people hold it
  const want: V3 = [0, -1, -0.8];
  const handle = unit(plus(want, out, -dot(want, out)));
  const side = cross(out, handle);
  const c = plus(at, out, LIFT);
  const ring = (mid: V3, turn: number) =>
    Array.from({ length: SEG }, (_, i) => {
      const a = (turn * i * 2 * Math.PI) / SEG;
      return plus(plus(mid, handle, RING[shape] * Math.sin(a)), side, RING[shape] * Math.cos(a));
    });
  const rings = shape === 'eight' ? [ring(plus(c, side, RING.eight + 3), 1), ring(plus(c, side, -RING.eight - 3), -1)] : [ring(c, 1)];
  return { shape, at, out, handle, rings };
}

/** Strength of the induced field at a point, in units of our own */
export function fieldAt(coil: Coil, p: V3): number {
  let [x, y, z] = [0, 0, 0];
  for (const ring of coil.rings)
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const d = Math.hypot((a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1], (a[2] + b[2]) / 2 - p[2]) + 2;
      x += (b[0] - a[0]) / d;
      y += (b[1] - a[1]) / d;
      z += (b[2] - a[2]) / d;
    }
  return Math.hypot(x, y, z) * POWER[coil.shape];
}

export type Target = 'hand' | 'face' | 'leg' | 'speech' | 'v1' | 'prefrontal' | 'hippocampus';
export type Targets = Record<Target, V3[]>;

/** The surface of the left hemisphere as seen from the side: for each place the x of the first tissue, or 0 */
export interface Surface {
  cols: number;
  rows: number;
  step: number;
  /** y of the first column (front) and z of the first row (top) */
  y0: number;
  z0: number;
  x: Float32Array;
}
export function surfaceOf(vol: BrainVolume, step = 2): Surface {
  const [y0, z0] = [80, 84];
  const [cols, rows] = [Math.round(192 / step), Math.round(160 / step)];
  const x = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const [y, z] = [y0 - (c + 0.5) * step, z0 - (r + 0.5) * step];
      for (let a = 72; a > 1; a -= 1)
        if (vol.toneAt(-a, y, z) > 70) {
          x[r * cols + c] = -a;
          break;
        }
    }
  return { cols, rows, step, y0, z0, x };
}

/** Where the cells are that can answer, in the left hemisphere */
export function targetsOf(vol: BrainVolume): Targets {
  const t: Targets = { hand: [], face: [], leg: [], speech: [], v1: [], prefrontal: [], hippocampus: [] };
  const [motor, broca, v1, pre, hip, near] = ['motor', 'broca', 'v1', 'prefrontal', 'hippocampus', 'visual-association'].map(codeOf);
  for (let x = -70; x < -2; x += 3)
    for (let y = -104; y < 74; y += 3)
      for (let z = -50; z < 80; z += 3) {
        const c = vol.codeAt(x, y, z);
        if (c !== motor && c !== broca && c !== v1 && c !== pre && c !== hip && c !== near) continue;
        if (c !== hip && vol.toneAt(x, y, z) > 200) continue;
        const p: V3 = [x, y, z];
        if (c === motor) {
          if (x > -14) t.leg.push(p);
          else if (z >= 38 && z < 52) t.hand.push(p);
          else if (z < 30) t.face.push(p);
        } else if (c === broca) t.speech.push(p);
        // The areas around V1 can make flashes too
        else if (c === v1 || (c === near && y < -84)) t.v1.push(p);
        else if (c === pre && y > 18 && y < 52 && z > 22 && x < -20) t.prefrontal.push(p);
        else if (c === hip) t.hippocampus.push(p);
      }
  return t;
}
/** The strongest field in a group of cells: the mean of its three best places */
export function reach(coil: Coil, cells: V3[]): number {
  const best = cells.map((p) => fieldAt(coil, p)).sort((a, b) => b - a);
  return (best[0] + best[1] + best[2]) / 3;
}

/** The field that is needed to make cells fire: about half of the machine's power, right above the hand */
export const FIRE = 1.38;
/** How far above (or below) the point of firing a group of cells is; output in percent of the machine's maximum */
export const push = (coil: Coil, cells: V3[], output: number): number => (reach(coil, cells) * output) / 100 / FIRE;

/** Size of the answer of the thumb muscle in millivolt; pushes of the same strength never give the same answer twice */
export function twitch(strength: number, luck: number): number {
  const e = strength * (1 + 0.06 * luck);
  return 3.4 / (1 + Math.exp(-(e - 1.36) / 0.087));
}
/** From here on, doctors count it as an answer */
export const COUNTS = 0.05;

/** The way over the scalp from one coil position to another, in mm: how far to the front, and how far in all */
export function way(from: Coil, to: Coil): { front: number; all: number } {
  return { front: to.at[1] - from.at[1], all: Math.hypot(...plus(to.at, from.at, -1)) };
}
/** The old rule of the doctors: six centimetres in front of the hand spot */
export const isDoctorsSpot = (hand: Coil, c: Coil): boolean => {
  const w = way(hand, c);
  return w.all > 50 && w.all < 70 && w.front > 38 && c.at[2] > 22;
};
