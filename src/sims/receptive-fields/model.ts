/**
 * Receptive fields of cells in the retina and in the primary visual cortex.
 *
 * The screen is 10° wide. A cell's field is a set of weights on that screen. The drive is the
 * sum of light × weight, scaled so that the best simple stimulus gives 1.
 * Retinal ganglion cells: a difference of two Gaussians (Rodieck 1965).
 * Simple cells: a Gabor function. Complex cells: the energy of two Gabors a quarter wave apart
 * (Adelson & Bergen 1985). End-stopped cells: a complex cell minus two more at its ends.
 */
export type Kind = 'on' | 'off' | 'simple' | 'complex' | 'direction' | 'stopped';
export type Shape = 'spot' | 'ring' | 'bar' | 'edge';

export interface Cell {
  kind: Kind;
  /** Middle of the field, in degrees from the middle of the screen (y goes down) */
  x: number;
  y: number;
  /** Orientation it likes best, in degrees (0 = lying, 90 = standing) */
  angle: number;
}
export interface Stimulus {
  shape: Shape;
  x: number;
  y: number;
  /** Diameter of a spot, inner diameter of a ring, length of a bar */
  size: number;
  /** Orientation of a bar or an edge */
  angle: number;
  /** +1 brighter than the screen, −1 darker */
  sign: 1 | -1;
}

export const SCREEN = 10;
export const N = 60;
const D = SCREEN / N;
export const CENTRE = 0.5;
export const SURROUND = 1.05;
const BALANCE = 0.92;
/** Where excitation turns into inhibition, in degrees from the middle */
export const BORDER = Math.sqrt((2 * Math.log((SURROUND * SURROUND) / (BALANCE * CENTRE * CENTRE))) / (1 / CENTRE ** 2 - 1 / SURROUND ** 2));
export const BAR_WIDTH = 0.5;
const WAVE = 2.3;
export const isRetina = (k: Kind) => k === 'on' || k === 'off';
/** Impulses per second without any stimulus, and with the best one */
export const REST: Record<Kind, number> = { on: 18, off: 18, simple: 1, complex: 4, direction: 3, stopped: 3 };
export const TOP: Record<Kind, number> = { on: 100, off: 100, simple: 55, complex: 60, direction: 60, stopped: 55 };

const rad = (a: number) => (a * Math.PI) / 180;
const gauss = (r2: number, s: number) => Math.exp(-r2 / (2 * s * s)) / (2 * Math.PI * s * s);

export interface Field {
  cell: Cell;
  /** One map for a linear cell, two for an energy cell, six for an end-stopped one */
  maps: Float32Array[];
  norm: number;
}
const at = (i: number) => (i + 0.5) * D - SCREEN / 2;

function gabor(cell: Cell, phase: number, shift = 0, long = 1.35, wide = 0.75): Float32Array {
  const w = new Float32Array(N * N);
  const c = Math.cos(rad(cell.angle));
  const s = -Math.sin(rad(cell.angle));
  let mean = 0;
  let env = 0;
  const e = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const dx = at(i) - cell.x;
      const dy = at(j) - cell.y;
      const u = dx * c + dy * s - shift;
      const v = -dx * s + dy * c;
      const g = Math.exp(-(u * u) / (2 * long * long) - (v * v) / (2 * wide * wide));
      e[j * N + i] = g;
      w[j * N + i] = g * Math.cos((2 * Math.PI * v) / WAVE + phase);
      mean += w[j * N + i];
      env += g;
    }
  // Even light everywhere gives nothing
  for (let k = 0; k < w.length; k++) w[k] -= (e[k] * mean) / env;
  return w;
}

export function field(cell: Cell): Field {
  let maps: Float32Array[];
  if (isRetina(cell.kind)) {
    const w = new Float32Array(N * N);
    const sign = cell.kind === 'on' ? 1 : -1;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const r2 = (at(i) - cell.x) ** 2 + (at(j) - cell.y) ** 2;
        w[j * N + i] = sign * (gauss(r2, CENTRE) - BALANCE * gauss(r2, SURROUND));
      }
    maps = [w];
  } else if (cell.kind === 'simple') maps = [gabor(cell, 0)];
  else if (cell.kind === 'stopped') maps = [0, 2.3, -2.3].flatMap((d) => [gabor(cell, 0, d, 0.95), gabor(cell, Math.PI / 2, d, 0.95)]);
  else maps = [gabor(cell, 0, 0, 1.35, 0.95), gabor(cell, Math.PI / 2, 0, 1.35, 0.95)];
  const f: Field = { cell, maps, norm: 1 };
  f.norm = drive(f, best(cell));
  return f;
}

/** The stimulus this cell likes best */
export function best(cell: Cell): Stimulus {
  const { x, y, angle, kind } = cell;
  if (isRetina(kind)) return { shape: 'spot', x, y, size: 2 * BORDER, angle: 0, sign: kind === 'on' ? 1 : -1 };
  return { shape: 'bar', x, y, size: kind === 'stopped' ? 2.4 : 6, angle, sign: 1 };
}

/** Light of the stimulus at a point, 0 to 1, with soft edges */
export function light(s: Stimulus, px: number, py: number): number {
  const soft = (d: number) => Math.min(1, Math.max(0, 0.5 - d / D));
  const dx = px - s.x;
  const dy = py - s.y;
  if (s.shape === 'spot') return soft(Math.hypot(dx, dy) - s.size / 2);
  if (s.shape === 'ring') {
    const r = Math.hypot(dx, dy);
    return Math.min(soft(s.size / 2 - r), soft(r - s.size / 2 - 1));
  }
  const c = Math.cos(rad(s.angle));
  const n = -Math.sin(rad(s.angle));
  const v = -dx * n + dy * c;
  if (s.shape === 'edge') return soft(v);
  return Math.min(soft(Math.abs(dx * c + dy * n) - s.size / 2), soft(Math.abs(v) - BAR_WIDTH / 2));
}

const buf = new Float32Array(N * N);
/** What the stimulus adds up to. 0 = no change, 1 = the best simple stimulus. */
export function drive(f: Field, s: Stimulus | null): number {
  if (!s) return 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) buf[j * N + i] = light(s, at(i), at(j));
  const sum = f.maps.map((w) => {
    let q = 0;
    for (let k = 0; k < w.length; k++) if (buf[k]) q += buf[k] * w[k];
    return q * s.sign;
  });
  let v: number;
  if (sum.length === 1) v = sum[0];
  else if (sum.length === 2) v = Math.hypot(sum[0], sum[1]);
  else v = Math.max(0, Math.hypot(sum[0], sum[1]) - 0.85 * (Math.hypot(sum[2], sum[3]) + Math.hypot(sum[4], sum[5])));
  return v / f.norm;
}

/** How much a direction cell cares: `move` is the velocity in degrees per second */
export function direction(cell: Cell, move: [number, number]): number {
  const speed = Math.hypot(...move);
  if (cell.kind !== 'direction') return 1;
  if (speed < 0.3) return 0.12;
  // It likes the direction at right angles to its bar
  const [px, py] = likes(cell);
  const cos = (move[0] * px + move[1] * py) / speed;
  return 0.12 + 0.88 * Math.max(0, cos);
}
/** The direction this cell likes, as a vector on the screen */
export const likes = (cell: Cell): [number, number] => [-Math.sin(rad(cell.angle)), -Math.cos(rad(cell.angle))];

/** Firing rate for a drive. Inhibition works on the resting rate, so a weak one is enough to be heard. */
export function rate(cell: Cell, d: number): number {
  const rest = REST[cell.kind];
  return d > 0 ? rest + (TOP[cell.kind] - rest) * Math.min(1.25, d) : Math.max(0, rest * (1 + 5 * d));
}

/** Fast and slow copies of the drive: a cell answers to a change more than to what stays */
export interface Memory {
  fast: number;
  slow: number;
}
export function follow(m: Memory, d: number, dt: number): Memory {
  const a = 1 - Math.exp(-dt / 0.025);
  const b = 1 - Math.exp(-dt / 0.35);
  return { fast: m.fast + (d - m.fast) * a, slow: m.slow + (d - m.slow) * b };
}
/** 60 % of the answer stays, 40 % is for what has just changed */
export const heard = (m: Memory) => 0.6 * m.fast + 0.4 * (m.fast - m.slow);

export function newCell(kind: Kind, r: () => number): Cell {
  const step = 15;
  return { kind, x: Math.round((r() * 4 - 2) * 4) / 4, y: Math.round((r() * 4 - 2) * 4) / 4, angle: Math.floor((r() * 180) / step) * step };
}
