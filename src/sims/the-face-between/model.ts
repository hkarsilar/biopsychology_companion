/** Faces from nine muscle groups, and two ways to read them: six boxes, or one map with two directions. */
import { AT_REST, type Muscles } from '../shared/face';

export type Emotion = 'happiness' | 'surprise' | 'fear' | 'sadness' | 'disgust' | 'anger';
export const EMOTIONS: Emotion[] = ['happiness', 'surprise', 'fear', 'sadness', 'disgust', 'anger'];
export const FACES: Record<Emotion, Muscles> = {
  happiness: { ...AT_REST, cheeks: 0.9, corners: 1, open: 0.25 },
  surprise: { ...AT_REST, inner: 0.9, outer: 1, wide: 0.9, open: 0.95 },
  fear: { ...AT_REST, inner: 0.9, outer: 0.55, lower: 0.35, wide: 1, stretch: 0.95, open: 0.5, corners: -0.15 },
  sadness: { ...AT_REST, inner: 1, lower: 0.25, corners: -0.85 },
  disgust: { ...AT_REST, lower: 0.55, cheeks: 0.35, wrinkle: 1, corners: -0.45, open: 0.1 },
  anger: { ...AT_REST, lower: 1, wide: 0.6, corners: -0.25 },
};
/** Pleasant to the right, excited upwards, both from −1 to 1. Rough places from many rating studies. */
export const MAP: Record<Emotion, [number, number]> = {
  happiness: [0.82, 0.42],
  surprise: [0.15, 0.82],
  fear: [-0.6, 0.8],
  sadness: [-0.72, -0.5],
  disgust: [-0.7, 0.28],
  anger: [-0.56, 0.68],
};
const KEYS = Object.keys(AT_REST) as (keyof Muscles)[];

export function between(a: Muscles, b: Muscles, t: number): Muscles {
  return Object.fromEntries(KEYS.map((k) => [k, a[k] + (b[k] - a[k]) * t])) as unknown as Muscles;
}
const far = (a: Muscles, b: Muscles) => KEYS.reduce((s, k) => s + (a[k] - b[k]) ** 2, 0);

/** Share of people who would choose each word, if they must choose one of the six. The rest (`none`) sees a calm face. */
export function boxes(m: Muscles): Record<Emotion | 'none', number> {
  const w: Record<string, number> = {};
  let sum = 0;
  for (const e of EMOTIONS) sum += w[e] = Math.exp(-far(m, FACES[e]) / 0.42);
  sum += w.none = 1.1 * Math.exp(-far(m, AT_REST) / 0.3) + 0.004;
  for (const k of Object.keys(w)) w[k] /= sum;
  return w as Record<Emotion | 'none', number>;
}
/** The place on the map: moves smoothly, because every muscle adds a little */
export function place(m: Muscles): [number, number] {
  let [x, y, n] = [0, 0, 0];
  for (const e of EMOTIONS) {
    const w = 1 / (0.05 + far(m, FACES[e]));
    x += MAP[e][0] * w;
    y += MAP[e][1] * w;
    n += w;
  }
  const w0 = 1.4 / (0.05 + far(m, AT_REST));
  y -= 0.1 * w0;
  return [x / (n + w0), y / (n + w0)];
}
export function clearest(m: Muscles): Emotion | 'none' {
  const b = boxes(m);
  return (Object.keys(b) as (Emotion | 'none')[]).reduce((p, k) => (b[k] > b[p] ? k : p));
}

/** The test: which of two is it? Eleven steps from one face to the other, in a mixed order. */
export function deck(r: () => number): number[] {
  const d = [0, 0.1, 0.2, 0.3, 0.4, 0.4, 0.5, 0.5, 0.6, 0.6, 0.7, 0.8, 0.9, 1];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
