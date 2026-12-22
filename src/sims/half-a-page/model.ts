import { rng } from '../shared/canvas';

export type Who = 'you' | 'neglect' | 'half';
export type Job = 'lines' | 'stars' | 'clock' | 'town';
/** The sheet of paper */
export const PW = 760;
export const PH = 440;

/** How strongly something at this place calls for attention, 0 to 1. x is −1 on the far left and 1 on the far right. */
export function pull(who: Who, x: number, cue = false): number {
  if (who !== 'neglect') return 1;
  const w = 0.03 + 0.97 / (1 + Math.exp(-(x + 0.05) / 0.13));
  return cue ? w + (1 - w) * 0.72 : w;
}
const across = (px: number): number => (px / PW) * 2 - 1;

/** Lines to cut in half: left end, right end, height */
export const LINES: [number, number, number][] = [
  [180, 580, 48], [60, 330, 96], [420, 700, 144], [130, 690, 196], [330, 430, 244], [70, 420, 292], [370, 710, 340], [90, 670, 392],
];
/** Where somebody puts the middle of a line */
export function halve(who: Who, [a, b]: readonly [number, number, number], cue: boolean, r: () => number): number {
  const noise = (r() + r() - 1) * 0.012 * (b - a);
  if (who !== 'neglect') return (a + b) / 2 + noise + (who === 'half' ? -0.035 * (b - a) : -0.006 * (b - a));
  // The middle of what gets attention. The two ends pull, too.
  let [s, sx] = [0, 0];
  for (let i = 0; i <= 60; i++) {
    const x = a + ((b - a) * i) / 60;
    // Attention falls off along the thing itself, not only along the page
    const own = (i / 60) * 2 - 1;
    const w = pull(who, own * 0.62 + across(x) * 0.3 + 0.12, cue);
    s += w;
    sx += w * x;
  }
  return sx / s + noise * 2;
}
/** How far off, in percent of half the line. Plus is to the right. */
export const off = ([a, b]: readonly [number, number, number], x: number): number => ((x - (a + b) / 2) / ((b - a) / 2)) * 100;

export interface Mark {
  x: number;
  y: number;
  kind: 'star' | 'big' | 'letter';
  text?: string;
  turn: number;
}
export function sheet(): Mark[] {
  const r = rng(21);
  const all: Mark[] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 12; col++) {
      const x = 40 + col * 62 + (r() - 0.5) * 26;
      const y = 48 + row * 70 + (r() - 0.5) * 30;
      const k = (row * 5 + col * 7) % 9;
      all.push({ x, y, kind: k < 5 ? 'star' : k < 7 ? 'big' : 'letter', text: 'AEHKNRSTM'[Math.floor(r() * 9)], turn: r() * 1.2 });
    }
  return all;
}
export const SHEET = sheet();
export const STARS = SHEET.map((m, i) => (m.kind === 'star' ? i : -1)).filter((i) => i >= 0);
export const isLeft = (i: number): boolean => SHEET[i].x < PW / 2;

/** Which stars are crossed out, and in which order. A star can come twice. */
export function cross(who: Who, cue: boolean, r: () => number): number[] {
  const found = STARS.filter((i) => r() < pull(who, across(SHEET[i].x), cue) * (who === 'you' ? 0.99 : 0.98));
  // Column by column. Healthy people begin on the left, people with neglect on the right.
  const col = (i: number) => Math.floor(SHEET[i].x / 95);
  const dir = who === 'neglect' ? -1 : 1;
  found.sort((a, b) => dir * (col(a) - col(b)) || (col(a) % 2 ? -1 : 1) * (SHEET[a].y - SHEET[b].y));
  if (who === 'neglect') for (const i of found.filter((k) => across(SHEET[k].x) > 0.55).slice(0, cue ? 1 : 4)) found.push(i);
  return found;
}
export interface Missed {
  left: number;
  right: number;
}
export function missed(done: Iterable<number>): Missed {
  const s = new Set(done);
  const m = STARS.filter((i) => !s.has(i));
  return { left: m.filter(isLeft).length, right: m.filter((i) => !isLeft(i)).length };
}

/** Where the hours stand on a clock that is drawn from memory. Angle in degrees, 0 = top, clockwise. */
export function hours(who: Who, cue: boolean): { h: number; angle: number }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const h = i === 0 ? 12 : i;
    if (who !== 'neglect') return { h, angle: i * 30 };
    // Everything has to find a place in the half that exists
    return { h, angle: cue ? i * 25 : 4 + i * 15.5 };
  });
}

/** A square in a town that does not exist: 12 houses. side: −1 on the left when you stand at the church. */
export const HOUSES: { name: string; side: -1 | 1; at: number }[] = [
  { name: 'Bakery', side: -1, at: 0 }, { name: 'Library', side: -1, at: 1 }, { name: 'Pharmacy', side: -1, at: 2 }, { name: 'Cinema', side: -1, at: 3 }, { name: 'Post office', side: -1, at: 4 },
  { name: 'Bank', side: 1, at: 0 }, { name: 'Bookshop', side: 1, at: 1 }, { name: 'Hotel', side: 1, at: 2 }, { name: 'Museum', side: 1, at: 3 }, { name: 'Flower shop', side: 1, at: 4 },
];
export type Stand = 'church' | 'hall';
/** Which houses are named, from this side of the square? The nearest first. */
export function named(who: Who, stand: Stand): string[] {
  const turn = stand === 'church' ? 1 : -1;
  const order = [...HOUSES].sort((a, b) => turn * (a.at - b.at) || turn * (a.side - b.side));
  return order.filter((h) => who !== 'neglect' || h.side * turn > 0).map((h) => h.name);
}
