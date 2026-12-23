import { fromLinear, fromOklab, type V3 } from '../shared/colour';

/** Two opponent cells: each has one resting rate and can only go up or down from it. */
export const REST = 40;
export const TOP = 95;
/** Lightness of the plane, and how far a colour can be from grey (Oklab units) */
export const LIGHT = 0.72;
export const REACH = 0.17;
/** a: green −1 … red +1, b: blue −1 … yellow +1 */
export interface Point {
  a: number;
  b: number;
}
/** Where people find pure red, yellow, green and blue: angles in Oklab. They are not exactly opposite each other. */
const HUES = [27, 98, 152, 257, 387];
export function linear(p: Point): V3 {
  const turn = ((Math.atan2(p.b, p.a) * 180) / Math.PI + 360) % 360;
  const i = Math.floor(turn / 90);
  const h = ((HUES[i] + ((HUES[i + 1] - HUES[i]) * (turn - i * 90)) / 90) * Math.PI) / 180;
  const c = Math.hypot(p.a, p.b) * REACH;
  return fromOklab([LIGHT, c * Math.cos(h), c * Math.sin(h)]);
}
export const conesOf = (p: Point): V3 => fromLinear(linear(p)).map((v) => Math.min(1.15, Math.max(0.02, v))) as V3;
export const rate = (v: number): number => Math.max(0, Math.min(TOP, REST + v * (v > 0 ? TOP - REST : REST)));

export type Wish = 'orange' | 'purple' | 'turquoise' | 'lime' | 'redgreen' | 'blueyellow';
export const WISHES: [Wish, string][] = [['orange', 'a reddish yellow'], ['purple', 'a reddish blue'], ['turquoise', 'a greenish blue'], ['lime', 'a greenish yellow'], ['redgreen', 'a reddish green'], ['blueyellow', 'a bluish yellow']];
const NEED: Record<Wish, [number, number]> = { orange: [1, 1], purple: [1, -1], turquoise: [-1, -1], lime: [-1, 1], redgreen: [0, 0], blueyellow: [0, 0] };
const ENOUGH = 0.28;
export function granted(p: Point, w: Wish): boolean {
  const [a, b] = NEED[w];
  return a !== 0 && p.a * a > ENOUGH && p.b * b > ENOUGH;
}
/** What you see, in words that need only the two cells */
export function name(p: Point): string {
  const strong = (v: number) => (Math.abs(v) > 0.6 ? 'clearly ' : Math.abs(v) > ENOUGH ? '' : Math.abs(v) > 0.1 ? 'a little ' : null);
  const a = strong(p.a);
  const b = strong(p.b);
  const x = a === null ? null : `${a}${p.a > 0 ? 'red' : 'green'}`;
  const y = b === null ? null : `${b}${p.b > 0 ? 'yellow' : 'blue'}`;
  return x && y ? `${x} and ${y}` : (x ?? y ?? 'grey');
}
