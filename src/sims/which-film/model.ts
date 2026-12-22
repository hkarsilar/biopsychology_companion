/** The same second in a brain, seen by four methods. Some pairs of films look different to a method, and some do not. */
export interface Spot {
  /** Place on the side of the brain in mm: forwards, upwards */
  at: [number, number];
  /** Middle and half width in time, ms */
  t: number;
  w: number;
}
export type Pair = 'order' | 'near' | 'far';
export type Camera = 'eeg' | 'fmri' | 'pet' | 'wire';
export const LENGTH = 600;
const SIZE = 9;
const V1: [number, number] = [-96, 2];
const MT: [number, number] = [-70, 8];
const HAND: [number, number] = [-16, 46];
const FRONT: [number, number] = [42, 24];
export const FILMS: Record<Pair, { name: string; what: [string, string]; films: [Spot[], Spot[]] }> = {
  order: {
    name: 'Two orders',
    what: ['from the back to the front', 'from the front to the back'],
    films: [
      [{ at: V1, t: 100, w: 42 }, { at: MT, t: 200, w: 42 }, { at: HAND, t: 450, w: 42 }],
      [{ at: HAND, t: 100, w: 42 }, { at: MT, t: 350, w: 42 }, { at: V1, t: 450, w: 42 }],
    ],
  },
  near: {
    name: 'Two neighbours',
    what: ['the lower place', 'the upper place'],
    films: [[{ at: [-70, 6], t: 280, w: 70 }], [{ at: [-66, 30], t: 280, w: 70 }]],
  },
  far: {
    name: 'Front or top',
    what: ['the forehead', 'the top'],
    films: [[{ at: FRONT, t: 280, w: 70 }], [{ at: [-44, 60], t: 280, w: 70 }]],
  },
};
export const CAMERAS: Record<Camera, { name: string; blur: number; still: boolean; how: string }> = {
  eeg: { name: 'EEG', blur: 34, still: false, how: 'Fast, but blurred over centimetres.' },
  fmri: { name: 'fMRI', blur: 2, still: true, how: 'Sharp, but everything within a few seconds is added up.' },
  pet: { name: 'PET', blur: 6, still: true, how: 'Quite sharp, but one picture for a whole minute.' },
  wire: { name: 'One electrode', blur: 0, still: false, how: 'Exact in time and place, but it only knows its own place.' },
};
/** Where the electrode sits */
export const WIRE = MT;

/** What a camera shows at a place and a moment; 1 is the most that it ever shows */
export function seen(film: Spot[], cam: Camera, y: number, z: number, t: number, shift: [number, number] = [0, 0]): number {
  const { blur, still } = CAMERAS[cam];
  const s2 = SIZE * SIZE + blur * blur;
  let sum = 0;
  for (const p of film) {
    const time = still ? p.w / 70 : Math.exp(-(((t - p.t) / p.w) ** 2));
    sum += Math.exp(-((y - p.at[0] - shift[0]) ** 2 + (z - p.at[1] - shift[1]) ** 2) / (2 * s2)) * time;
  }
  return sum;
}
/** How different two films look to a camera: 0 the same, 1 completely different */
export function contrast(pair: Pair, cam: Camera): number {
  const [a, b] = FILMS[pair].films;
  let [diff, all] = [0, 0];
  const places: [number, number][] = [];
  if (cam === 'wire') places.push(WIRE);
  else for (let y = -104; y <= 72; y += 8) for (let z = -40; z <= 76; z += 8) places.push([y, z]);
  for (const [y, z] of places)
    for (let t = 0; t <= LENGTH; t += 30) {
      const [p, q] = [seen(a, cam, y, z, t), seen(b, cam, y, z, t)];
      diff += Math.abs(p - q);
      all += p + q;
    }
  return all < 0.02 * places.length ? 0 : diff / all;
}
/** The line between "one can tell" and "one cannot" */
export const canTell = (pair: Pair, cam: Camera): boolean => contrast(pair, cam) > 0.45;
