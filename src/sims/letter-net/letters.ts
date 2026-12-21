/** Drawings of ten letters: strokes in a box from 0 to 1, varied like handwriting, then turned into 16 × 16 pixels. */

export const LETTERS = ['A', 'C', 'E', 'H', 'K', 'L', 'O', 'T', 'V', 'X'] as const;
export type Letter = (typeof LETTERS)[number];

export type Point = [number, number];
/** One stroke: a chain of points in pad coordinates, 0 to 1 from left to right and from top to bottom */
export type Stroke = Point[];

export const SIZE = 16;
export const PIXELS = SIZE * SIZE;

const arc = (from: number, to: number, n: number): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)];
  });

const FORMS: Record<Letter, Stroke[]> = {
  A: [
    [[0, 1], [0.5, 0], [1, 1]],
    [[0.2, 0.62], [0.8, 0.62]],
  ],
  C: [arc(-48, -312, 12)],
  E: [
    [[1, 0], [0, 0], [0, 1], [1, 1]],
    [[0, 0.5], [0.8, 0.5]],
  ],
  H: [
    [[0, 0], [0, 1]],
    [[1, 0], [1, 1]],
    [[0, 0.5], [1, 0.5]],
  ],
  K: [
    [[0, 0], [0, 1]],
    [[1, 0], [0, 0.55]],
    [[0.25, 0.42], [1, 1]],
  ],
  L: [[[0, 0], [0, 1], [1, 1]]],
  O: [arc(-90, 270, 16)],
  T: [
    [[0, 0], [1, 0]],
    [[0.5, 0], [0.5, 1]],
  ],
  V: [[[0, 0], [0.5, 1], [1, 0]]],
  X: [
    [[0, 0], [1, 1]],
    [[1, 0], [0, 1]],
  ],
};

export interface Move {
  /** Shift in pad widths */
  dx: number;
  dy: number;
  /** Turn in degrees */
  turn: number;
  size: number;
}

export const STILL: Move = { dx: 0, dy: 0, turn: 0, size: 1 };

/** Move, turn and scale strokes around the middle of the pad. */
export function transform(strokes: Stroke[], m: Move): Stroke[] {
  const c = Math.cos((m.turn * Math.PI) / 180) * m.size;
  const s = Math.sin((m.turn * Math.PI) / 180) * m.size;
  return strokes.map((st) => st.map(([x, y]) => [0.5 + m.dx + (x - 0.5) * c - (y - 0.5) * s, 0.5 + m.dy + (x - 0.5) * s + (y - 0.5) * c] as Point));
}

/** A letter as somebody might draw it. `wild` is how different it may be from a neat one: 0 is neat, 1 is ordinary handwriting. */
export function drawLetter(letter: Letter, r: () => number, wild = 1): Stroke[] {
  const n = (span: number) => (r() * 2 - 1) * span * wild;
  const high = 0.62 + n(0.12);
  const wide = high * (0.78 + n(0.16));
  const slant = n(0.14);
  const bent = FORMS[letter].map((st) => {
    // Corners wobble; a curve moves as a whole so that it stays round
    const curve = st.length > 6;
    const ox = n(0.03);
    const oy = n(0.03);
    return st.map(([x, y]) => {
      const px = x + (curve ? ox : n(0.07));
      const py = y + (curve ? oy : n(0.07));
      return [0.5 + (px - 0.5) * wide - (py - 0.5) * high * slant, 0.5 + (py - 0.5) * high] as Point;
    });
  });
  return transform(bent, { dx: n(0.075), dy: n(0.075), turn: n(11), size: 1 });
}

/** Ink in every pixel, 0 to 1. `pen` is the width of the line in pixels. */
export function rasterise(strokes: Stroke[], pen = 1.5): Float32Array {
  const out = new Float32Array(PIXELS);
  const half = pen / 2;
  for (const st of strokes) {
    for (let k = 0; k < Math.max(1, st.length - 1); k++) {
      const [ax, ay] = st[k].map((v) => v * SIZE);
      const [bx, by] = (st[k + 1] ?? st[k]).map((v) => v * SIZE);
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const pad = half + 1;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - pad));
      const x1 = Math.min(SIZE - 1, Math.ceil(Math.max(ax, bx) + pad));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - pad));
      const y1 = Math.min(SIZE - 1, Math.ceil(Math.max(ay, by) + pad));
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const u = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
          const d = Math.hypot(px - ax - u * dx, py - ay - u * dy);
          const ink = Math.max(0, Math.min(1, half + 0.5 - d));
          const i = y * SIZE + x;
          if (ink > out[i]) out[i] = ink;
        }
    }
  }
  return out;
}
