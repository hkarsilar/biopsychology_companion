/**
 * "Row by row": a cellular automaton by hand. Three kinds of exercise: the rule gives the picture, the number
 * gives the rule, and the picture gives the rule back.
 *
 * Cells outside the paper are off, as on a sheet of squared paper, and not joined into a ring as in the lab.
 */

export type Level = 'rows' | 'number' | 'back';
export const LEVELS: Record<Level, string> = {
  rows: 'From the rule to the picture',
  number: 'From the number to the rule',
  back: 'From the picture to the rule',
};

export const WIDTH = 13;
export const ROWS = 6;

/**
 * Rules that are good to draw by hand: the picture is neither empty nor boring. Rules whose picture is the well-known
 * triangle of triangles are left out on purpose, because they are used in class.
 */
export const RULES = [30, 45, 50, 54, 57, 62, 73, 75, 77, 86, 94, 99, 110, 118, 124, 131, 133, 137, 147, 149, 158, 178, 188, 190, 214, 222, 230, 246, 250];

/** The order in which books print the eight cards: from 111 to 000 */
export const CARDS = [7, 6, 5, 4, 3, 2, 1, 0];

export const bits = (pattern: number): [number, number, number] => [(pattern >> 2) & 1, (pattern >> 1) & 1, pattern & 1];
export const answer = (rule: number, pattern: number): number => (rule >> pattern) & 1;

/** What stands above a cell: left, middle and right, as a number from 0 to 7 */
export function above(row: number[], i: number): number {
  return ((row[i - 1] ?? 0) << 2) | (row[i] << 1) | (row[i + 1] ?? 0);
}
export const next = (row: number[], rule: number): number[] => row.map((_, i) => answer(rule, above(row, i)));

export interface Exercise {
  level: Level;
  rule: number;
  seed: number;
  /** The finished picture, with the first row on top */
  rows: number[][];
}

function random(seed: number): () => number {
  let a = seed * 2654435761;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function picture(first: number[], rule: number, rows = ROWS): number[][] {
  const out = [first];
  while (out.length <= rows) out.push(next(out[out.length - 1], rule));
  return out;
}

/** Which of the eight cards are used somewhere in the picture */
export function used(rows: number[][]): Set<number> {
  const s = new Set<number>();
  for (const row of rows.slice(0, -1)) row.forEach((_, i) => s.add(above(row, i)));
  return s;
}

export function make(level: Level, seed: number, rule?: number): Exercise {
  const r = random(seed);
  const pick = rule ?? RULES[Math.floor(r() * RULES.length)];
  const single = Array.from({ length: WIDTH }, (_, i) => (i === (WIDTH - 1) / 2 ? 1 : 0));
  if (level !== 'back') return { level, rule: pick, seed, rows: picture(single, pick) };
  // To find a rule, every one of its cards must have been played: begin with a mixed row
  for (let i = 0; i < 200; i++) {
    const first = Array.from({ length: WIDTH }, () => (r() < 0.5 ? 1 : 0));
    const rows = picture(first, pick, 4);
    if (used(rows).size === 8) return { level, rule: pick, seed, rows };
  }
  throw new Error(`No first row shows all cards of rule ${pick}`);
}

/** Cells of a row that are wrong */
export const mistakes = (mine: number[], right: number[]): number[] => mine.flatMap((c, i) => (c === right[i] ? [] : [i]));

const SHOW = ['white', 'black'];
/** "black, white, white" */
export const inWords = (pattern: number): string => bits(pattern).map((b) => SHOW[b]).join(', ');
/** Why a cell must have this colour */
export function reason(before: number[], i: number, rule: number): string {
  const p = above(before, i);
  const edge = i === 0 ? ' (beside the paper, everything is white)' : i === before.length - 1 ? ' (beside the paper, everything is white)' : '';
  return `Above it stand ${inWords(p)}${edge}. The card for this says ${SHOW[answer(rule, p)]}.`;
}

/** The sum behind a rule number: "16 + 8 + 4 + 2 = 30" */
export function sum(rule: number): string {
  const parts = CARDS.filter((c) => answer(rule, c)).map((c) => 1 << c);
  return parts.length > 1 ? `${parts.join(' + ')} = ${rule}` : `${rule}`;
}

/** Where a picture shows a card for the first time: row (of the answer) and cell */
export function where(rows: number[][], card: number): { row: number; cell: number } | null {
  for (let t = 0; t < rows.length - 1; t++) for (let i = 0; i < rows[t].length; i++) if (above(rows[t], i) === card) return { row: t + 1, cell: i };
  return null;
}
