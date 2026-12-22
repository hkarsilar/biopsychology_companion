/**
 * A flat, round head. Sources inside are little batteries (dipoles). The potential on its edge follows from the
 * equations for a conducting disc; the skull damps fine detail. The way back, from the edge to the source, is not unique.
 */
export interface Source {
  /** Position: x to the right, y to the front, middle of the head is 0, scalp is 1 */
  x: number;
  y: number;
  /** Direction in radians, and strength */
  a: number;
  s: number;
}
export const SENSORS = 32;
const HARMONICS = 14;
/** The brain ends here */
export const BRAIN = 0.8;
/** What is left of a pattern with m plus-minus pairs around the head after it has passed the skull */
export const skull = (m: number) => Math.exp(-0.32 * (m - 1));

/** Potential at an angle on the scalp */
export function potential(list: Source[], angle: number): number {
  let v = 0;
  for (const q of list) {
    const r = Math.hypot(q.x, q.y);
    const w = Math.atan2(q.y, q.x);
    for (let m = 1; m <= HARMONICS; m++) v += q.s * skull(m) * r ** (m - 1) * Math.cos(q.a + (m - 1) * w - m * angle);
  }
  return v;
}
export const angleOf = (i: number) => Math.PI / 2 - (i / SENSORS) * 2 * Math.PI;
export function scalpOf(list: Source[]): number[] {
  return Array.from({ length: SENSORS }, (_, i) => potential(list, angleOf(i)));
}
/** Share of the pattern `goal` that `mine` explains, 0 to 1 */
export function match(goal: number[], mine: number[]): number {
  let [e, g] = [0, 0];
  for (let i = 0; i < goal.length; i++) {
    e += (goal[i] - mine[i]) ** 2;
    g += goal[i] ** 2;
  }
  return g ? Math.max(0, 1 - e / g) : 0;
}
/** The best strength for a source at this place and direction */
export function tuned(goal: number[], q: Source): Source {
  const one = scalpOf([{ ...q, s: 1 }]);
  let [a, b] = [0, 0];
  for (let i = 0; i < goal.length; i++) {
    a += goal[i] * one[i];
    b += one[i] ** 2;
  }
  return { ...q, s: Math.max(0.05, b ? a / b : 0.05) };
}
const deg = Math.PI / 180;
const at = (r: number, w: number, a: number, s: number): Source => ({ x: r * Math.cos(w * deg), y: r * Math.sin(w * deg), a: a * deg, s });
export interface Riddle {
  sources: Source[];
  title: string;
  text: string;
}
export const RIDDLES: Riddle[] = [
  { sources: [at(0.55, 150, 150, 1)], title: 'One source.', text: 'You can find it, because you knew that there was only one.' },
  {
    sources: [-32, -16, 0, 16, 32].map((d) => at(0.74, 30 + d, 30 + d, 0.27)),
    title: 'A whole strip of cortex.',
    text: 'Five sources near the surface were active together. From outside they look like one source deep inside. Your single source fits very well, and it is in the wrong place.',
  },
  { sources: [at(0.62, 160, 90, 1), at(0.62, 20, 90, 1)], title: 'Two sources.', text: 'One on each side, for example the two auditory cortices. A single source in the middle of the head explains the scalp nearly as well, and nothing happens there.' },
];
