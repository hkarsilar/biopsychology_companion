/** Where am I in the brain, and which way is the thing that I am looking for? */
import type { BrainVolume } from '../shared/brain/volume';
import { codeOf, idOf } from '../shared/brain/regions';

export type Point = [number, number, number];

/** What the "find it" game asks for, from easy to hard. `clue` never names a direction. */
export const TARGETS: { id: string; clue: string }[] = [
  { id: 'cerebellum', clue: 'The little brain, with its own fine folds.' },
  { id: 'corpus-callosum', clue: 'The great bridge. Look for a white band that crosses from one side to the other.' },
  { id: 'v1', clue: 'Cortex for seeing. It is as far away from the eyes as it can be.' },
  { id: 'thalamus', clue: 'The hub. Two grey eggs, side by side.' },
  { id: 'pons', clue: 'The bulge of the brainstem.' },
  { id: 'lateral-ventricle', clue: 'A chamber with fluid.' },
  { id: 'motor', clue: 'Cortex that moves the body.' },
  { id: 'hippocampus', clue: 'Memory. It lies hidden in the temporal lobe.' },
  { id: 'caudate', clue: 'A grey tail that curves around the thalamus.' },
  { id: 'fourth-ventricle', clue: 'A chamber between two parts that you have found already.' },
  { id: 'medulla', clue: 'The last piece of brain before the spinal cord begins.' },
  { id: 'amygdala', clue: 'An almond, just in front of the hippocampus.' },
  { id: 'hypothalamus', clue: 'Its name says where it is: hypo means below.' },
  { id: 'accumbens', clue: 'Where the caudate nucleus and the putamen touch.' },
];

/** The closest piece of a part, on the side where you are. `distance` in mm. */
export function nearest(vol: BrainVolume, p: Point, id: string): { at: Point; distance: number } {
  const code = codeOf(id);
  const side = p[0] < 0 ? -1 : 1;
  const x = Math.abs(p[0]);
  let best = Infinity;
  let at: Point = [0, 0, 0];
  const { nx, ny, nz, step, lo } = vol;
  for (let k = 0, q = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++, q++) {
        if (vol.code[q] !== code) continue;
        const [a, b, c] = [lo[0] + i * step, lo[1] + j * step, lo[2] + k * step];
        const d = (a - x) ** 2 + (b - p[1]) ** 2 + (c - p[2]) ** 2;
        if (d < best) {
          best = d;
          at = [side * a, b, c];
        }
      }
  return { at, distance: Math.sqrt(best) };
}

/** Did you hit it? Small parts are forgiven a miss of 3 mm. */
export const hit = (vol: BrainVolume, p: Point, id: string): boolean => idOf(vol.codeAt(...p)) === id || nearest(vol, p, id).distance < 3;

export interface Way {
  word: 'medial' | 'lateral' | 'anterior' | 'posterior' | 'dorsal' | 'ventral';
  mm: number;
}
/** The way from one point to another in the words of anatomy, the longest part first. */
export function ways(from: Point, to: Point, least = 3): Way[] {
  const dx = Math.abs(to[0]) - Math.abs(from[0]);
  const dy = to[1] - from[1];
  const dz = to[2] - from[2];
  const all: Way[] = [
    { word: dx > 0 ? 'lateral' : 'medial', mm: Math.abs(dx) },
    { word: dy > 0 ? 'anterior' : 'posterior', mm: Math.abs(dy) },
    { word: dz > 0 ? 'dorsal' : 'ventral', mm: Math.abs(dz) },
  ];
  return all.filter((w) => w.mm >= least).sort((a, b) => b.mm - a.mm);
}

export function hint(from: Point, to: Point): string {
  const w = ways(from, to);
  if (!w.length) return 'You are nearly touching it.';
  const far = (mm: number) => (mm > 35 ? 'much more ' : mm > 12 ? 'more ' : 'a little more ');
  return `Go ${w.map((x) => far(x.mm) + x.word).join(', and ')}.`;
}

/** Your address: the distance from a point in the middle of the brain. */
export function address(p: Point): string {
  const x = Math.round(Math.abs(p[0]));
  const y = Math.round(p[1]);
  const z = Math.round(p[2]);
  const side = x < 2 ? 'on the midline' : `${x} mm lateral, on the ${p[0] < 0 ? 'left' : 'right'}`;
  const parts = [side];
  if (y) parts.push(`${Math.abs(y)} mm ${y > 0 ? 'anterior' : 'posterior'}`);
  if (z) parts.push(`${Math.abs(z)} mm ${z > 0 ? 'dorsal' : 'ventral'}`);
  return parts.join(' · ');
}
