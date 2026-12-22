/**
 * New neurons in the dentate gyrus of a mouse: born, sorted out, connected, grown up.
 *
 * Each cell is followed on its own. Both boxes use the same random numbers, so a difference between them
 * always comes from what is done to the mice.
 */
import { rng } from '../shared/canvas';

export interface Box {
  stress: boolean;
  wheel: boolean;
  tablets: boolean;
  xray: boolean;
}
export const CALM: Box = { stress: false, wheel: false, tablets: false, xray: false };
export const LAST = 56;
/** Days before the start that are needed for a nursery in balance */
const BEFORE = 70;
/** Cells that could be born per day, and how many are in a normal mouse */
const SEATS = 8;
const NORMAL = 3.6;
export const [LINKED, GROWN] = [14, 42];

export interface Cell {
  id: number;
  /** Age in days that it feels like: tablets make cells grow up faster */
  age: number;
  /** Where it was born, 0 to 1 along the layer */
  x: number;
  /** Random height at the end, 0 to 1 */
  up: number;
  /** Days since it died, or -1 */
  gone: number;
}
interface Seed {
  born: number;
  x: number;
  up: number;
  lot: number;
  luck: number;
  end: number;
}
const SEEDS: Seed[] = (() => {
  const r = rng(4711);
  const out: Seed[] = [];
  for (let d = -BEFORE; d < LAST; d++) for (let k = 0; k < SEATS; k++) out.push({ born: d + r(), x: r(), up: r(), lot: (k + r()) / SEATS, luck: r(), end: 3 + 9 * r() });
  return out;
})();

export const births = (b: Box): number => (b.stress ? 0.55 : 1) * (b.wheel ? 1.6 : 1) * (b.tablets ? 1.65 : 1) * (b.xray ? 0.08 : 1);
export const survive = (b: Box): number => Math.min(0.85, 0.5 * (b.stress ? 0.85 : 1) * (b.wheel ? 1.25 : 1));
/** Tablets let a cell grow up faster: it gains up to three days */
const feels = (b: Box, days: number) => days + (b.tablets ? Math.min(3, 0.2 * days) : 0);

/** All cells on one day. Before day 0, every box is a calm one. */
export function cells(box: Box, day: number): Cell[] {
  const out: Cell[] = [];
  SEEDS.forEach((s, id) => {
    if (s.born > day) return;
    const now = s.born < 0 ? CALM : box;
    // Lots are spread evenly over a day, so the share is exact on average
    if (s.lot * SEATS > NORMAL * births(now)) return;
    // The X-rays on day 0 also hit cells that are just dividing
    if (box.xray && s.born < 0 && s.born > -4) return;
    const age = s.born < 0 ? -s.born + feels(box, day) : feels(box, day - s.born);
    const real = day - s.born;
    const dies = s.luck > survive(s.born + s.end < 0 ? CALM : box);
    const gone = dies && real > s.end ? real - s.end : -1;
    if (gone > 2.5) return;
    out.push({ id, age, x: s.x, up: s.up, gone });
  });
  return out;
}
const ramp = (a: number, lo: number, hi: number) => Math.max(0, Math.min(1, (a - lo) / (hi - lo)));
/** Young neurons that are already connected, compared with a calm box (1 = as many) */
export function young(box: Box, day: number): number {
  let sum = 0;
  for (let born = -BEFORE; born < day; born++) {
    const now = born < 0 ? CALM : box;
    let n = births(now);
    if (box.xray && born < 0 && born > -4) n = 0;
    const age = born < 0 ? -born + feels(box, day) : feels(box, day - born);
    // Most cells that die do so around day 8
    n *= survive(born + 8 < 0 ? CALM : box) / 0.5;
    sum += n * ramp(age, LINKED - 3, LINKED + 3) * (1 - ramp(age, GROWN - 4, GROWN + 4));
  }
  return sum / (GROWN - LINKED);
}

/** The test: seconds until a hungry mouse dares to eat in the middle of a bright, open space */
export const LIMIT = 480;
export const MICE = 12;
export function dares(box: Box, day: number): number {
  // What counts are the neurons that would not be there without tablets or a wheel
  const more = Math.max(0, Math.min(1.2, young(box, day) - young({ ...box, tablets: false, wheel: false }, day)));
  const stress = box.stress ? 1 + 0.35 * Math.min(1, day / 14) : 1;
  return 255 * stress * (1 - 0.8 * (more / (more + 0.35)));
}
export function test(box: Box, day: number, seed: number): number[] {
  const mean = dares(box, day);
  const r = rng(seed);
  const out = Array.from({ length: MICE }, (_, i) => {
    const u = (i + 0.2 + 0.6 * r()) / MICE;
    // A long tail to the right: a few mice need very long
    return Math.min(LIMIT, Math.max(12, mean * Math.exp(0.24 * Math.log(u / (1 - u)) - 0.09)));
  });
  // Mix the order, so that the brave ones do not all sit in one corner
  for (let i = MICE - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const average = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
/** Is the difference larger than chance would give with twelve mice in each box? */
export function clear(a: number[], b: number[]): boolean {
  const [ma, mb] = [average(a), average(b)];
  const va = a.reduce((s, x) => s + (x - ma) ** 2, 0) / (a.length - 1);
  const vb = b.reduce((s, x) => s + (x - mb) ** 2, 0) / (b.length - 1);
  return Math.abs(ma - mb) > 2 * Math.sqrt(va / a.length + vb / b.length);
}
