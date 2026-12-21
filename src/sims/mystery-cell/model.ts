/** A cell in the visual cortex with a secret: which bar of light, where, and moving which way? */

import { rng } from '../shared/canvas';

export const WIDTH = 16;
export const HEIGHT = 9;

export type Kind = 'place' | 'anywhere' | 'one-way';

export const KINDS: Record<Kind, { name: string; formal: string; story: string }> = {
  place: {
    name: 'A bar at one exact place',
    formal: 'a simple cell',
    story: 'It wants its bar at one place. A little to the side, the same bar silences it.',
  },
  anywhere: {
    name: 'A bar anywhere in an area',
    formal: 'a complex cell',
    story: 'It cares about the angle, but not about the exact place, as long as the bar is inside its area.',
  },
  'one-way': {
    name: 'A bar that moves in one direction',
    formal: 'a direction-selective cell',
    story: 'It fires when the bar moves one way, and hardly at all when the same bar moves back.',
  },
};

export interface Cell {
  kind: Kind;
  x: number;
  y: number;
  /** Preferred angle in degrees: 0 is flat, 90 is upright */
  angle: number;
  /** Preferred direction of motion along the normal of the bar */
  dir: 1 | -1;
}

export interface Bar {
  x: number;
  y: number;
  angle: number;
}

/** Difference between two bar angles, from 0 (parallel) to 90 (at right angles). */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % 180;
  return Math.min(d, 180 - d);
}

/** Unit vector across a bar. For an upright bar it points to the right. */
export function normal(angle: number): [number, number] {
  const r = (angle * Math.PI) / 180;
  return [Math.sin(r), Math.cos(r)];
}

export const MAX_RATE = 80;
export const REST_RATE = 1.5;

/** Spikes per second for this bar, moving at (vx, vy) units per second. */
export function rate(cell: Cell, bar: Bar, vx = 0, vy = 0): number {
  const tuning = Math.exp(-((angleBetween(cell.angle, bar.angle) / 20) ** 2));
  const [nx, ny] = normal(cell.angle);
  const dx = bar.x - cell.x;
  const dy = bar.y - cell.y;
  const across = dx * nx + dy * ny;
  const along = dx * ny - dy * nx;
  const r = Math.hypot(dx, dy);
  const speed = Math.min(1, Math.hypot(vx, vy) / 3);
  let drive = 0;
  if (cell.kind === 'place') {
    const centre = Math.exp(-((across / 0.5) ** 2));
    const flanks = 0.7 * Math.exp(-(((Math.abs(across) - 1.25) / 0.5) ** 2));
    drive = tuning * (centre - flanks) * Math.exp(-((along / 1.7) ** 2)) * (0.7 + 0.3 * speed);
  } else if (cell.kind === 'anywhere') {
    drive = (tuning / (1 + Math.exp((r - 2.3) / 0.2))) * (0.45 + 0.55 * speed);
  } else {
    const push = Math.min(1, Math.max(0, ((vx * nx + vy * ny) * cell.dir) / 2.5));
    drive = (tuning / (1 + Math.exp((r - 2.3) / 0.2))) * (0.06 + 0.94 * push);
  }
  return Math.max(0, REST_RATE + MAX_RATE * drive);
}

export function newCell(seed: number, kind?: Kind): Cell {
  const r = rng(seed * 7919 + 13);
  r();
  const kinds: Kind[] = ['place', 'anywhere', 'one-way'];
  return {
    kind: kind ?? kinds[Math.floor(r() * 3)],
    x: 3.6 + r() * (WIDTH - 7.2),
    y: 2.9 + r() * (HEIGHT - 5.8),
    angle: Math.floor(r() * 12) * 15,
    dir: r() < 0.5 ? 1 : -1,
  };
}

export interface Verdict {
  off: number;
  angleRight: boolean;
  kindRight: boolean;
}

export function check(cell: Cell, angle: number, kind: Kind): Verdict {
  const off = angleBetween(cell.angle, angle);
  return { off, angleRight: off <= 15, kindRight: kind === cell.kind };
}
