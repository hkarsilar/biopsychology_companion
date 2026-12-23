/** Things in a bag, felt with the fingertips. All lengths in millimetres, the middle of the bag is (0, 0). */
export const BAG = { w: 100, h: 66 };
export const TIP = 5.6;

export type Ask = 'rub' | 'squeeze' | 'hold' | 'lift';
export type Damage = 'none' | 'a3b' | 'a1' | 'a2' | 's2';
export interface Thing {
  id: string;
  name: string;
  /** Height of the thing at one point: 0 is nothing */
  high: (x: number, y: number) => number;
  feels: Record<Ask, string>;
}

const soft = (d: number, edge = 0.7) => Math.max(0, Math.min(1, 0.5 - d / edge));
const disc = (x: number, y: number, cx: number, cy: number, r: number) => Math.hypot(x - cx, y - cy) - r;
const box = (x: number, y: number, cx: number, cy: number, a: number, b: number) => Math.max(Math.abs(x - cx) - a, Math.abs(y - cy) - b);
function bar(x: number, y: number, x1: number, y1: number, x2: number, y2: number, r1: number, r2 = r1): number {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - x1 - dx * t, y - y1 - dy * t) - (r1 + (r2 - r1) * t);
}
const hoop = (x: number, y: number, cx: number, cy: number, r: number, wide: number) => Math.abs(Math.hypot(x - cx, y - cy) - r) - wide;
const turn = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) + y * Math.sin(a), y * Math.cos(a) - x * Math.sin(a)];

const COLD = 'Cold. It takes the warmth out of your hand, as metal does.';
const MILD = 'Neither cold nor warm. Not a metal.';
export const THINGS: Thing[] = [
  {
    id: 'key',
    name: 'A key',
    high: (x, y) => soft(Math.min(hoop(x, y, -22, 0, 8.5, 3.6), bar(x, y, -11, 0, 30, 0, 2.4), box(x, y, 19, 5, 1.7, 4), box(x, y, 25.5, 6, 2, 5))),
    feels: { rub: 'Smooth, with a few small and sharp corners.', squeeze: 'Very hard.', hold: COLD, lift: 'Light, about ten grams.' },
  },
  {
    id: 'spoon',
    name: 'A spoon',
    high: (x, y) => {
      const e = Math.hypot((x + 27) / 14, y / 9.6);
      const bowl = soft((e - 1) * 10) * (0.55 + 0.45 * Math.min(1, e ** 4));
      return Math.max(bowl, soft(bar(x, y, -14, 0, 38, 0, 1.9, 4.2)));
    },
    feels: { rub: 'Smooth everywhere.', squeeze: 'Very hard.', hold: COLD, lift: 'Light, but heavier than it looks.' },
  },
  {
    id: 'comb',
    name: 'A comb',
    high: (x, y) => soft(Math.min(box(x, y, 0, -9.5, 35, 4), Math.max(box(x, y, 0, 3, 35, 10), Math.abs((((x + 35) % 3.6) + 3.6) % 3.6 - 1.8) - 0.95)), 0.5),
    feels: { rub: 'Many fine ridges, one after the other. It hums.', squeeze: 'Hard, but it gives a little.', hold: MILD, lift: 'You hardly notice it.' },
  },
  {
    id: 'coin',
    name: 'A coin',
    high: (x, y) => soft(disc(x, y, 0, 0, 12)) * (0.8 + 0.2 * soft(hoop(x, y, 0, 0, 11, 0.8))),
    feels: { rub: 'Flat, with a fine relief.', squeeze: 'Very hard.', hold: COLD, lift: 'Light, a few grams.' },
  },
  {
    id: 'scissors',
    name: 'Scissors',
    high: (x, y) => soft(Math.min(hoop(x, y, -27, -10, 7, 2.6), hoop(x, y, -27, 10, 7, 2.6), bar(x, y, -21, -7, 36, 6, 3, 1), bar(x, y, -21, 7, 36, -6, 3, 1))),
    feels: { rub: 'Smooth, and in two places dangerously sharp.', squeeze: 'Very hard, and something moves.', hold: COLD, lift: 'The heaviest thing in this bag.' },
  },
  {
    id: 'cone',
    name: 'A pine cone',
    high: (x, y) => {
      const e = Math.hypot(x / 23, y / 14) + x * 0.004;
      const [u, v] = [(x + y) / 6.4, (x - y) / 6.4];
      const scale = 0.45 + 0.55 * Math.max(0, Math.cos(u * Math.PI) * Math.cos(v * Math.PI)) ** 0.7;
      return soft((e - 1) * 12) * scale;
    },
    feels: { rub: 'Very rough, with scales like roof tiles.', squeeze: 'Woody. It cracks a little.', hold: MILD, lift: 'You hardly notice it.' },
  },
  {
    id: 'sponge',
    name: 'A sponge',
    high: (x, y) => soft(box(x, y, 0, 0, 24, 15), 3) * (0.72 + 0.14 * Math.sin(x * 1.9 + Math.sin(y * 1.3) * 2) * Math.sin(y * 2.1 + Math.sin(x * 0.9))),
    feels: { rub: 'A little rough, with many small holes.', squeeze: 'Soft! It comes back slowly.', hold: MILD, lift: 'You hardly notice it.' },
  },
  {
    id: 'ring',
    name: 'A ring',
    high: (x, y) => soft(hoop(x, y, 0, 0, 10, 1.5)),
    feels: { rub: 'Smooth and round.', squeeze: 'Very hard.', hold: COLD, lift: 'Light, a few grams.' },
  },
];

/** What does the hand find out with each movement, after damage in different places? */
export function answers(t: Thing, a: Ask, d: Damage): string {
  if (a === 'hold') return t.feels.hold;
  if (a === 'lift') return t.feels.lift;
  if (d === 'a3b') return 'Nothing that you could describe.';
  if (d === 'a1' && a === 'rub') return 'Something is there. But rough or smooth? You cannot say.';
  return t.feels[a];
}
/** How sharp is the picture (in cells of blur), and does it stay? */
export const PICTURE: Record<Damage, { seen: number; blur: number; stays: boolean }> = {
  none: { seen: 1, blur: 1, stays: true },
  a3b: { seen: 0, blur: 1, stays: false },
  a1: { seen: 1, blur: 1, stays: true },
  a2: { seen: 1, blur: 9, stays: true },
  s2: { seen: 1, blur: 1, stays: false },
};

/** The heights on a grid of cells, turned by an angle */
export function field(t: Thing, angle: number, cols: number, rows: number): Float32Array {
  const f = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const [x, y] = turn(((i + 0.5) / cols - 0.5) * BAG.w, ((j + 0.5) / rows - 0.5) * BAG.h, angle);
      f[j * cols + i] = t.high(x, y);
    }
  return f;
}
/** Fingertips around the hand, for one finger or five */
export const TIPS: Record<'one' | 'five', [number, number][]> = {
  one: [[0, 0]],
  five: [[-19, 12], [-10.5, -8], [0, -12], [10.5, -9], [19.5, -1]],
};
export interface Under {
  /** Part of the fingertips that touch something */
  share: number;
  /** Is there an edge under one of them? */
  edge: boolean;
}
export function under(f: Float32Array, cols: number, rows: number, tips: [number, number][], x: number, y: number): Under {
  let n = 0;
  let hit = 0;
  let edge = false;
  const r = (TIP / BAG.w) * cols;
  for (const [dx, dy] of tips) {
    const cx = ((x + dx) / BAG.w + 0.5) * cols;
    const cy = ((y + dy) / BAG.h + 0.5) * rows;
    let k = 0;
    let m = 0;
    for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(rows - 1, cy + r); j++)
      for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(cols - 1, cx + r); i++)
        if (Math.hypot(i - cx, j - cy) <= r) {
          m++;
          if (f[j * cols + i] > 0.3) k++;
        }
    n += m;
    hit += k;
    if (k > m * 0.05 && k < m * 0.95) edge = true;
  }
  return { share: n ? hit / n : 0, edge };
}
