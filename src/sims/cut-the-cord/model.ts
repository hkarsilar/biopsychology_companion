/**
 * The spinal cord as three pairs of cables. Damage is painted on a cross section at one level; the model works out
 * what is lost where in the body: movement and fine touch on the same side, pain and temperature on the other side.
 */
export type Side = 'left' | 'right';
export type Sense = 'move' | 'touch' | 'pain';
export const SENSES: Sense[] = ['move', 'touch', 'pain'];

/** Levels from 1 (C1) to 30 (S5). 0 stands for the face, which does not use the cord. */
export const LEVELS = 30;
export function levelName(n: number): string {
  return n <= 0 ? 'face' : n <= 8 ? `C${n}` : n <= 20 ? `T${n - 8}` : n <= 25 ? `L${n - 20}` : `S${n - 25}`;
}
export function levelOf(name: string): number {
  const m = name.match(/^([CTLS])(\d+)$/);
  if (!m) return NaN;
  return { C: 0, T: 8, L: 20, S: 25 }[m[1] as 'C']! + Number(m[2]);
}

/** Size of the grid on which damage is painted. x runs from the patient's right to left, y from back to front. */
export const W = 72;
export const H = 56;
export type TractId = 'gracile' | 'cuneate' | 'motor' | 'pain' | 'frontHorn' | 'backHorn' | 'crossing';
export interface Tract {
  id: TractId;
  name: string;
  job: string;
}
export const TRACTS: Tract[] = [
  { id: 'gracile', name: 'Dorsal column, inner part', job: 'fine touch from the legs, same side' },
  { id: 'cuneate', name: 'Dorsal column, outer part', job: 'fine touch from the arms, same side' },
  { id: 'motor', name: 'Corticospinal tract', job: 'commands to the muscles, same side' },
  { id: 'pain', name: 'Spinothalamic tract', job: 'pain and temperature from the other side' },
  { id: 'frontHorn', name: 'Ventral horn', job: 'motor neurons of this level' },
  { id: 'backHorn', name: 'Dorsal horn', job: 'entrance for signals of this level' },
  { id: 'crossing', name: 'Commissure', job: 'here the pain axons of this level cross' },
];

const inside = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, turn = 0) => {
  const [dx, dy] = [x - cx, y - cy];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return ((dx * c + dy * s) / rx) ** 2 + ((-dx * s + dy * c) / ry) ** 2 <= 1;
};
/** The outline of the cord; x from -1 to 1, y from -0.78 (back) to 0.78 (front). */
export const inCord = (x: number, y: number) => (x / 0.97) ** 2 + (y / 0.76) ** 2 <= 1 && !(Math.abs(x) < 0.045 && y > 0.36) && !(Math.abs(x) < 0.02 && y < -0.5);
/** The grey butterfly */
export function inGrey(x: number, y: number): boolean {
  const a = Math.abs(x);
  return inside(a, y, 0.3, 0.22, 0.2, 0.26) || inside(a, y, 0.33, -0.27, 0.075, 0.36, 0.28) || (a < 0.36 && Math.abs(y - 0.02) < 0.095) || inside(a, y, 0.24, -0.02, 0.17, 0.2);
}
export function tractAt(x: number, y: number): TractId | null {
  if (!inCord(x, y)) return null;
  const a = Math.abs(x);
  if (inGrey(x, y)) return a < 0.13 ? 'crossing' : y > 0.05 ? 'frontHorn' : 'backHorn';
  if (y < 0 && a < 0.27 + Math.max(0, -y - 0.25) * 0.35) return a < 0.14 + Math.max(0, -y - 0.2) * 0.12 ? 'gracile' : 'cuneate';
  if (inside(a, y, 0.61, -0.2, 0.16, 0.2)) return 'motor';
  if (inside(a, y, 0.66, 0.24, 0.17, 0.19, -0.5)) return 'pain';
  return null;
}
export const toX = (i: number) => ((i + 0.5) / W) * 2 - 1;
export const toY = (j: number) => (((j + 0.5) / H) * 2 - 1) * (H / W);

export type Loss = Record<TractId, Record<Side, number>>;
/** The cells of every tract, once */
const CELLS = (() => {
  const m = new Map<string, number[]>();
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const t = tractAt(toX(i), toY(j));
      if (!t) continue;
      const k = `${t}|${toX(i) < 0 ? 'right' : 'left'}`;
      m.set(k, [...(m.get(k) ?? []), j * W + i]);
    }
  return m;
})();
/** Share of every tract that is destroyed */
export function lossOf(mask: Uint8Array): Loss {
  const out = {} as Loss;
  for (const t of TRACTS) {
    out[t.id] = { left: 0, right: 0 };
    for (const s of ['left', 'right'] as const) {
      const cells = CELLS.get(`${t.id}|${s}`) ?? [];
      out[t.id][s] = cells.length ? cells.filter((c) => mask[c]).length / cells.length : 0;
    }
  }
  return out;
}

const T6 = 14;
/** What is lost at a place of the body (level and side) when the cord is damaged at level `at`. 0 is fine, 1 is gone. */
export function lostAt(level: number, side: Side, at: number, loss: Loss): Record<Sense, number> {
  if (level <= 0) return { move: 0, touch: 0, pain: 0 };
  const other: Side = side === 'left' ? 'right' : 'left';
  const below = level > at;
  const here = Math.abs(level - at) <= (level > at ? 1 : 0);
  let [move, touch, pain] = [0, 0, 0];
  if (level >= at) move = loss.motor[side];
  if (here) {
    move = Math.max(move, loss.frontHorn[side]);
    touch = Math.max(touch, loss.backHorn[side]);
    pain = Math.max(pain, loss.backHorn[side], loss.crossing.left, loss.crossing.right);
  }
  if (level >= at) {
    // Below the middle of the back there is only the inner part, and it fills the whole space
    const column = at > T6 ? (loss.gracile[side] + loss.cuneate[side]) / 2 : level > T6 ? loss.gracile[side] : loss.cuneate[side];
    touch = Math.max(touch, column);
  }
  // Pain axons climb one level before they are on the other side
  if (below && level > at + 1) pain = Math.max(pain, loss.pain[other]);
  return { move, touch, pain };
}
/** The diaphragm is moved from C3 to C5. */
export function breathing(at: number, loss: Loss): 'fine' | 'weak' | 'gone' {
  const both = (loss.motor.left + loss.motor.right) / 2;
  const cells = (loss.frontHorn.left + loss.frontHorn.right) / 2;
  if (at <= 3 && both > 0.8) return 'gone';
  if ((at <= 5 && both > 0.3) || (at >= 3 && at <= 5 && cells > 0.5)) return 'weak';
  return 'fine';
}

/** Ready-made injuries as functions of the place in the section */
export const INJURIES: Record<string, (x: number, y: number) => boolean> = {
  none: () => false,
  all: () => true,
  half: (x) => x > 0,
  centre: (x, y) => (x / 0.27) ** 2 + ((y - 0.02) / 0.2) ** 2 < 1,
  back: (x, y) => y < -0.05 && Math.abs(x) < 0.27 + Math.max(0, -y - 0.25) * 0.4 && !(Math.abs(x) > 0.2 && inGrey(x, y)),
  front: (x, y) => y > -0.42 && !INJURIES.back(x, y),
};
export function injure(name: string): Uint8Array {
  const f = INJURIES[name] ?? INJURIES.none;
  const m = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (f(toX(i), toY(j))) m[j * W + i] = 1;
  return m;
}

/**
 * The body from the front, with the palms forwards: which level of the cord looks after this place? x from -0.5 to 0.5,
 * y from 0 (top of the head) to 1 (soles). Null outside the body. The patient's right is at negative x.
 */
export function bodyLevel(x: number, y: number): number | null {
  const a = Math.abs(x);
  if (inside(x, y, 0, 0.068, 0.047, 0.066)) return 0;
  if (a < 0.028 && y > 0.12 && y < 0.18) return 3;
  // Arms: from the shoulder down and a little outwards
  const u = (y - 0.19) / 0.31;
  if (u > 0 && u < 1.0) {
    const mid = 0.118 + u * 0.085;
    const half = u < 0.8 ? 0.031 - u * 0.012 : 0.026 - Math.max(0, u - 0.9) * 0.12;
    const v = (a - mid) / half;
    if (Math.abs(v) < 1 && a > 0.1) {
      if (u > 0.8) return v > 0.3 ? 6 : v > -0.4 ? 7 : 8;
      if (u > 0.42) return v > 0 ? 6 : u > 0.62 ? 8 : 9;
      return v > -0.1 ? 5 : 10;
    }
  }
  if (inside(a, y, 0.095, 0.2, 0.06, 0.032)) return a > 0.12 ? 5 : 4;
  // Trunk
  if (y > 0.168 && y < 0.5) {
    const half = y < 0.36 ? 0.108 - (y - 0.168) * 0.14 : 0.081 + (y - 0.36) * 0.17;
    if (a < Math.min(half, 0.035 + (y - 0.165) * 3)) return y < 0.2 ? 4 : y > 0.475 ? 21 : 10 + Math.min(10, Math.floor(((y - 0.2) / 0.275) * 11));
  }
  // Legs
  const l = (y - 0.485) / 0.465;
  if (l > 0 && l < 1) {
    const mid = 0.055 - l * 0.004;
    const half = l < 0.45 ? 0.051 - l * 0.048 : l < 0.65 ? 0.03 + 0.012 * Math.sin(((l - 0.45) / 0.2) * Math.PI * 0.5) : 0.042 - (l - 0.65) * 0.066;
    if (Math.abs(a - mid) < half) return l < 0.16 ? 22 : l < 0.36 ? 23 : l < 0.52 ? 24 : a > mid ? 25 : 24;
  }
  if (y >= 0.94 && y < 0.995 && inside(a, y, 0.06, 0.968, 0.036, 0.028)) return a > 0.075 ? 26 : 25;
  return null;
}

/** Is this point damaged? Smooths the steps of the grid. */
export function damaged(mask: Uint8Array, x: number, y: number): boolean {
  const u = ((x + 1) / 2) * W - 0.5;
  const v = ((y / (H / W) + 1) / 2) * H - 0.5;
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const at = (a: number, b: number) => mask[Math.min(H - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))];
  const [p, q] = [u - i, v - j];
  return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q > 0.5;
}
