/**
 * A stroke against the clock. When an artery shuts, its whole territory falls silent at once.
 * It dies slowly: first the cells far from any neighbouring artery, last the cells at the border,
 * which get a little blood through side roads. Opening the artery wakes up what is not yet dead.
 */
import { codeOf } from '../shared/brain/regions';
import { ARTERIES, type Artery } from '../shared/brain/regions';
import type { BrainPicture } from '../shared/brain/picture';

export type Hemi = 'left' | 'right';
export type Roads = 'few' | 'some' | 'many';

/** Hours until (nearly) the whole territory is dead when nothing is done. People differ this much, and more. */
export const LIFETIME: Record<Roads, number> = { few: 5, some: 10, many: 20 };
/** A typical stroke of a large artery costs 1.2 billion neurons in ten hours (Saver, 2006). Smaller territories, fewer neurons. */
export const NEURONS: Record<Artery, number> = { anterior: 0.55e9, middle: 1.2e9, posterior: 0.55e9 };
/** Neurons that a healthy brain loses in a year of getting older, from the same paper */
export const PER_YEAR = 1.2e9 / 36;
/** Hours in which the silent cells wake up after the artery opens */
const WAKE = 1.5;
export const LAST = 24;

export interface Stroke {
  artery: Artery;
  side: Hemi;
  roads: Roads;
  /** Hours since the clot */
  hours: number;
  /** When the artery was opened, or null */
  opened: number | null;
}
export const fresh = (): Stroke => ({ artery: 'middle', side: 'left', roads: 'some', hours: 0, opened: null });

/** Part of the territory that is dead after some hours without blood: a straight line that bends at the end. */
export function grown(hours: number, roads: Roads): number {
  const x = Math.max(0, hours) / LIFETIME[roads];
  return x / Math.pow(1 + Math.pow(x, 6), 1 / 6);
}
export const dead = (s: Stroke, at = s.hours): number => grown(Math.min(at, s.opened ?? Infinity), s.roads);
/** Part of the living territory that works: 0 while the artery is shut, 1 some time after it opened */
export const awake = (s: Stroke, at = s.hours): number => (s.opened === null || at <= s.opened ? 0 : Math.min(1, (at - s.opened) / WAKE));
export const neurons = (s: Stroke): number => dead(s) * NEURONS[s.artery];
export const years = (s: Stroke): number => neurons(s) / PER_YEAR;

/** For every point of a picture: when it dies (0 first, 1 last), or 2 outside all territories */
export type Order = Float32Array;

/** Distance in pixels to the nearest point of another territory, for every point of the brain. */
function toBorder(p: Pick<BrainPicture, 'w' | 'h' | 'arteries'>): Float32Array {
  const { w, h, arteries: a } = p;
  const d = new Float32Array(w * h).fill(1e6);
  for (let q = 0; q < d.length; q++) {
    if (!a[q]) continue;
    const other = (r: number) => a[r] && a[r] !== a[q];
    if ((q % w && other(q - 1)) || (q % w < w - 1 && other(q + 1)) || (q >= w && other(q - w)) || (q < w * (h - 1) && other(q + w))) d[q] = 0;
  }
  const relax = (q: number, r: number, c: number) => {
    if (d[r] + c < d[q]) d[q] = d[r] + c;
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 1; y < h; y++)
      for (let x = 1; x < w - 1; x++) {
        const q = y * w + x;
        relax(q, q - 1, 1), relax(q, q - w, 1), relax(q, q - w - 1, 1.414), relax(q, q - w + 1, 1.414);
      }
    for (let y = h - 2; y >= 0; y--)
      for (let x = w - 2; x > 0; x--) {
        const q = y * w + x;
        relax(q, q + 1, 1), relax(q, q + w, 1), relax(q, q + w + 1, 1.414), relax(q, q + w - 1, 1.414);
      }
  }
  return d;
}

/** Soft, fixed bumps, so that the front of the damage looks grown and not drawn with a compass. */
const bumps = (x: number, y: number) => Math.sin(x * 0.11 + 1.3 * Math.sin(y * 0.07)) + Math.sin(y * 0.13 + 1.7 * Math.sin(x * 0.05 + 2)) + 0.6 * Math.sin((x + y) * 0.23);

type Pic = Pick<BrainPicture, 'w' | 'h' | 'arteries' | 'codes'>;
/** Rank all points of each territory over the pictures together, so that "a third is dead" is a third of the points. */
export function orders(pics: Pic[]): Order[] {
  const out = pics.map((p) => new Float32Array(p.w * p.h).fill(2));
  const far = pics.map(toBorder);
  for (let a = 1; a <= ARTERIES.length; a++) {
    const all: [number, number, number][] = [];
    pics.forEach((p, i) => {
      for (let q = 0; q < p.arteries.length; q++) if (p.arteries[q] === a && p.codes[q]) all.push([-(Math.min(far[i][q], 400) + 5 * bumps(q % p.w, Math.floor(q / p.w))), i, q]);
    });
    all.sort((x, y) => x[0] - y[0]);
    all.forEach(([, i, q], k) => (out[i][q] = (k + 0.5) / all.length));
  }
  return out;
}

export interface Job {
  id: string;
  name: string;
  /** Words for no, some and much trouble */
  words: [string, string, string];
  /** Only in this hemisphere, in most people */
  only?: Hemi;
  view: 'lateral' | 'medial';
  codes: number[];
  /** Height in mm, for the strip of the body on the motor cortex */
  z?: [number, number];
}
/** What the surface of the brain does, as far as a doctor can test it at the bedside. {s} is the opposite side of the body. */
export const JOBS: Job[] = [
  { id: 'face', name: 'Face, {s} side', words: ['moves well', 'droops a little', 'droops'], view: 'lateral', codes: [codeOf('motor')], z: [-80, 36] },
  { id: 'arm', name: '{S} arm', words: ['strong', 'weak', 'cannot be lifted'], view: 'lateral', codes: [codeOf('motor')], z: [36, 90] },
  { id: 'leg', name: '{S} leg', words: ['strong', 'weak', 'cannot be lifted'], view: 'medial', codes: [codeOf('motor'), codeOf('sma')] },
  { id: 'touch', name: 'Feeling, {s} face and arm', words: ['normal', 'dull', 'almost none'], view: 'lateral', codes: [codeOf('somatosensory')] },
  { id: 'speak', name: 'Finding words', words: ['fluent', 'halting', 'single words'], only: 'left', view: 'lateral', codes: [codeOf('broca')] },
  { id: 'understand', name: 'Understanding speech', words: ['normal', 'loses the thread', 'very poor'], only: 'left', view: 'lateral', codes: [codeOf('wernicke')] },
  { id: 'notice', name: 'Noticing the {s} side', words: ['normal', 'misses things', 'ignores it'], only: 'right', view: 'lateral', codes: [codeOf('inferior-parietal')] },
  { id: 'see', name: 'Seeing the {s} half', words: ['normal', 'has gaps', 'blind there'], view: 'medial', codes: [codeOf('v1')] },
  { id: 'start', name: 'Starting things', words: ['normal', 'slow', 'hardly speaks or moves'], view: 'medial', codes: [codeOf('prefrontal'), codeOf('anterior-cingulate')] },
];
export const jobsOf = (side: Hemi): Job[] => JOBS.filter((j) => !j.only || j.only === side);

/** For each job: the moments at which its points die, sorted, and how many of its points the artery does not feed. */
export interface Share {
  dies: Float32Array;
  safe: number;
}
export function shares(pics: Record<'lateral' | 'medial', Pic>, order: Record<'lateral' | 'medial', Order>): Record<Artery, Record<string, Share>> {
  const res = {} as Record<Artery, Record<string, Share>>;
  ARTERIES.forEach((artery, a) => {
    res[artery] = {};
    for (const j of JOBS) {
      const p = pics[j.view];
      const mine: number[] = [];
      let safe = 0;
      for (let q = 0; q < p.codes.length; q++) {
        if (!j.codes.includes(p.codes[q])) continue;
        if (j.z) {
          const z = 84 - ((Math.floor(q / p.w) + 0.5) / p.h) * 160;
          if (z < j.z[0] || z >= j.z[1]) continue;
        }
        if (p.arteries[q] === a + 1) mine.push(order[j.view][q]);
        else safe++;
      }
      res[artery][j.id] = { dies: Float32Array.from(mine).sort(), safe };
    }
  });
  return res;
}

export interface Loss {
  /** Dead for good */
  gone: number;
  /** Alive, but silent */
  silent: number;
}
export function loss(share: Share, s: Stroke, at = s.hours): Loss {
  const n = share.dies.length + share.safe;
  if (!n) return { gone: 0, silent: 0 };
  const limit = dead(s, at);
  let k = 0;
  while (k < share.dies.length && share.dies[k] < limit) k++;
  return { gone: k / n, silent: ((share.dies.length - k) / n) * (1 - awake(s, at)) };
}
/** 0 fine, 1 some trouble, 2 much trouble */
export const trouble = (l: Loss): 0 | 1 | 2 => {
  const x = l.gone + l.silent;
  return x < 0.22 ? 0 : x < 0.62 ? 1 : 2;
};
export const nameOf = (j: Job, side: Hemi): string => {
  const other = side === 'left' ? 'right' : 'left';
  return j.name.replace('{s}', other).replace('{S}', other[0].toUpperCase() + other.slice(1));
};
export function clock(hours: number): string {
  const m = Math.round(hours * 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}
