import { hex, oklab, seenBy, type Eyes, type V3 } from '../shared/colour';

/** A bush on which only the hue tells ripe from unripe: brightness is mixed at random. */
export const RIPE = 12;
export const BERRIES = 38;
export interface Berry {
  x: number;
  y: number;
  r: number;
  ripe: boolean;
  colour: V3;
}
export interface Leaf {
  x: number;
  y: number;
  size: number;
  turn: number;
  colour: V3;
}
const RED = ['#d23a2c', '#c8432f', '#d94a34'].map(hex);
const GREEN = ['#6f8a26', '#7a8f2a', '#668a2e'].map(hex);
const LEAF = ['#4b7a2c', '#5b8433', '#6d8c33', '#3f6f2d', '#557a24'].map(hex);
const shade = (c: V3, k: number): V3 => c.map((v) => v * k) as V3;
const any = <T>(a: T[], r: () => number): T => a[Math.floor(r() * a.length)];

/** x from 0 to 1.6, y from 0 to 1 */
export function bush(r: () => number): { berries: Berry[]; leaves: Leaf[] } {
  const inside = (x: number, y: number) => ((x - 0.8) / 0.74) ** 2 + ((y - 0.5) / 0.44) ** 2 < 1;
  const berries: Berry[] = [];
  for (let tries = 0; berries.length < BERRIES && tries < 9000; tries++) {
    const x = r() * 1.6;
    const y = r();
    if (!inside(x, y) || berries.some((b) => Math.hypot(b.x - x, b.y - y) < 0.115)) continue;
    const ripe = berries.length < RIPE;
    berries.push({ x, y, r: 0.032 + r() * 0.008, ripe, colour: shade(any(ripe ? RED : GREEN, r), 0.55 + r() * 0.75) });
  }
  const leaves: Leaf[] = Array.from({ length: 330 }, () => {
    let x = 0;
    let y = 0;
    do {
      x = r() * 1.6;
      y = r();
    } while (!inside(x, y));
    return { x, y, size: 0.07 + r() * 0.05, turn: r() * 6.3, colour: shade(any(LEAF, r), 0.45 + r() * 0.85) };
  });
  return { berries, leaves };
}

/** What this person can see of a colour: how red (or green), and how light */
export function cues(c: V3, eyes: Eyes): { red: number; light: number } {
  const [L, a] = oklab(seenBy(c, eyes).map((v) => Math.max(0, v)) as V3);
  return { red: a, light: L };
}

/** Which berries somebody with these eyes would pick, with a little noise in the cells */
export function picks(berries: Berry[], eyes: Eyes, r: () => number): number[] {
  const noise = () => (r() + r() + r() - 1.5) * 0.05;
  return berries
    .map((b, i) => ({ i, v: cues(b.colour, eyes).red + noise() }))
    .sort((p, q) => q.v - p.v)
    .slice(0, RIPE)
    .map((p) => p.i);
}

export interface Dot {
  x: number;
  y: number;
  r: number;
  colour: V3;
}
/** Dots in a circle (−1 … 1). `inShape` says where the hidden thing is. */
export function plate(inShape: (x: number, y: number) => boolean, r: () => number): Dot[] {
  const dots: Dot[] = [];
  const RED2 = ['#d8713e', '#cf5f45', '#dd8248'].map(hex);
  const GREEN2 = ['#8a9a3a', '#7d9a45', '#9aa53f'].map(hex);
  for (const size of [0.043, 0.034, 0.026, 0.019, 0.014])
    for (let i = 0; i < 3000; i++) {
      const a = r() * 6.2832;
      const d = Math.sqrt(r()) * (0.98 - size);
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      if (dots.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + size + 0.006)) continue;
      dots.push({ x, y, r: size, colour: shade(any(inShape(x, y) ? RED2 : GREEN2, r), 0.6 + r() * 0.75) });
    }
  return dots;
}
