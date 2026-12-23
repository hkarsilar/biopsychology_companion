/**
 * Everything that has a page in the atlas: the parts of the model brain, and a few small or hidden places
 * that the model has no shape for. Those are marked with one or more round spots.
 */
import { LOBE_COLOR, PART_COLOR } from '../sims/shared/brain/palette';
import { codeOf, PART_INFO, PARTS, regionOf, REGIONS, type Division, type Lobe, type Part } from '../sims/shared/brain/regions';
import type { Vec } from '../sims/shared/gl';

/** A round spot on the right side in mm; it is mirrored to the left */
export interface Spot {
  at: Vec;
  /** Half the width, depth and height */
  size: Vec;
}
export interface Place {
  id: string;
  name: string;
  job: string;
  /** For places in the cortex */
  lobe?: Lobe;
  division: Division;
  spots: Spot[];
  color: string;
  /** Only grey matter belongs to it */
  grey?: boolean;
}

export const PLACES: Place[] = [
  {
    id: 'insula',
    name: 'Insula',
    job: 'Feels the inside of your body: heartbeat, stomach, pain, disgust.',
    division: 'telencephalon',
    spots: [{ at: [36, 4, 0], size: [3.5, 18, 11] }],
    color: '#c98a4a',
  },
  {
    id: 's2',
    name: 'Secondary somatosensory cortex (S2)',
    job: 'Puts touches together: is it rough, is it round, did it happen on both sides?',
    lobe: 'parietal',
    division: 'telencephalon',
    spots: [{ at: [55, -25, 10], size: [10, 9, 4] }],
    color: '#efb950',
    grey: true,
  },
  {
    id: 'subthalamic-nucleus',
    name: 'Subthalamic nucleus',
    job: 'Part of the basal ganglia: presses the brake, so that no movement slips out.',
    division: 'diencephalon',
    spots: [{ at: [11.5, -13, -5.5], size: [4, 3, 2] }],
    color: '#c9582f',
  },
  {
    id: 'ventral-tegmental-area',
    name: 'Ventral tegmental area',
    job: 'Sends dopamine to the nucleus accumbens and the frontal lobe when something is better than expected.',
    division: 'mesencephalon',
    spots: [{ at: [2.6, -17.5, -12], size: [2.2, 2.6, 3] }],
    color: '#6f6a8c',
  },
  {
    id: 'locus-coeruleus',
    name: 'Locus coeruleus',
    job: 'Sends noradrenaline to nearly the whole brain: wake up, look out, remember this.',
    division: 'metencephalon',
    spots: [{ at: [4.6, -37.5, -26], size: [1.5, 1.5, 5] }],
    color: '#4c78c9',
  },
  {
    id: 'raphe-nuclei',
    name: 'Raphe nuclei',
    job: 'Send serotonin to nearly the whole brain and down to the spinal cord.',
    division: 'metencephalon',
    spots: [
      { at: [0, -27, -13], size: [1.4, 2, 4] },
      { at: [0, -31, -29], size: [1.4, 2.4, 5.5] },
      { at: [0, -33, -47], size: [1.4, 2, 6] },
    ],
    color: '#d06fa8',
  },
  {
    id: 'reticular-formation',
    name: 'Reticular formation',
    job: 'A net of cells through the whole brainstem. It keeps the cortex awake.',
    division: 'mesencephalon',
    spots: [
      { at: [7, -29, -14], size: [3, 3.4, 6] },
      { at: [6, -33, -31], size: [3.4, 3.4, 8] },
      { at: [4.6, -36, -50], size: [2.4, 3, 7] },
    ],
    color: '#b7a14e',
  },
  {
    id: 'suprachiasmatic-nucleus',
    name: 'Suprachiasmatic nucleus',
    job: 'The clock of the body. Light from the eyes sets it every day.',
    division: 'diencephalon',
    spots: [{ at: [2.6, 1, -11.5], size: [1.5, 1.7, 1.5] }],
    color: '#e0b63c',
  },
];
const PLACE = new Map(PLACES.map((p) => [p.id, p]));
export const placeOf = (id: string): Place | undefined => PLACE.get(id);
/** Numbers of the places when you point at them, after those of the parts */
export const placeCode = (id: string): number => 120 + PLACES.findIndex((p) => p.id === id);

/** Is this point (mm) in a place of its own? `tone` is the brightness of the tissue there. */
export function inPlace(p: Place, x: number, y: number, z: number, tone: number): boolean {
  if (p.grey && (tone > 205 || tone < 60)) return false;
  const a = Math.abs(x);
  return p.spots.some(({ at, size }) => ((a - at[0]) / size[0]) ** 2 + ((y - at[1]) / size[1]) ** 2 + ((z - at[2]) / size[2]) ** 2 <= 1);
}

export interface AtlasInfo {
  id: string;
  name: string;
  job: string;
  division: Division;
  lobe?: Lobe;
  color: string;
}
export function atlasInfo(id: string): AtlasInfo {
  const p = PLACE.get(id);
  if (p) return p;
  const r = regionOf(id);
  if (r) return { id, name: r.name, job: r.job, lobe: r.lobe, division: 'telencephalon', color: LOBE_COLOR[r.lobe] };
  const i = PART_INFO[id as Part];
  if (!i) throw new Error(`Not in the atlas: ${id}`);
  return { id, ...i, color: PART_COLOR[id] };
}
export const isCortex = (id: string): boolean => !!regionOf(id);
/** Number of a part in the pictures and cuts, or 0 for a place without a shape */
export const partCode = (id: string): number => (PLACE.has(id) ? 0 : codeOf(id));
/** Only one of the two sides counts */
export const LEFT_ONLY = ['broca', 'wernicke'];

/** The order of the atlas: from the outside in, and from top to bottom. */
export const GROUPS: { id: string; name: string; note: string; items: string[] }[] = [
  { id: 'frontal', name: 'Frontal lobe', note: 'In front of the central sulcus: planning, choosing, speaking, moving.', items: ['prefrontal', 'orbitofrontal', 'anterior-cingulate', 'broca', 'premotor', 'sma', 'motor'] },
  { id: 'parietal', name: 'Parietal lobe', note: 'Behind the central sulcus: touch, the position of your body, and where things are.', items: ['somatosensory', 's2', 'superior-parietal', 'inferior-parietal', 'posterior-cingulate'] },
  { id: 'temporal', name: 'Temporal lobe', note: 'Below the lateral fissure: hearing, words, faces, and what things are.', items: ['auditory', 'wernicke', 'temporal', 'fusiform', 'parahippocampal'] },
  { id: 'occipital', name: 'Occipital lobe', note: 'At the very back: seeing.', items: ['v1', 'visual-association', 'v4', 'mt'] },
  { id: 'hidden', name: 'Hidden cortex', note: 'You see it only when you pull the lateral fissure apart.', items: ['insula'] },
  { id: 'limbic', name: 'Memory and emotion', note: 'Older structures along the inner edge of the hemispheres, often called the limbic system.', items: ['hippocampus', 'fornix', 'septum', 'amygdala', 'olfactory-bulb'] },
  { id: 'basal', name: 'Basal ganglia', note: 'They choose which movement or habit may start.', items: ['caudate', 'putamen', 'accumbens', 'pallidum', 'subthalamic-nucleus', 'substantia-nigra', 'ventral-tegmental-area'] },
  { id: 'between', name: 'The middle of the brain', note: 'The diencephalon: the hub for the senses, and the control of the body.', items: ['thalamus', 'lateral-geniculate', 'medial-geniculate', 'hypothalamus', 'suprachiasmatic-nucleus', 'pituitary', 'pineal', 'optic'] },
  { id: 'brainstem', name: 'Brainstem', note: 'As long as your thumb, and you cannot live without it.', items: ['midbrain', 'colliculi', 'periaqueductal-grey', 'red-nucleus', 'pons', 'pontine-nuclei', 'locus-coeruleus', 'raphe-nuclei', 'reticular-formation', 'medulla', 'olive'] },
  { id: 'below', name: 'Cerebellum and spinal cord', note: 'Smooth movement, and the cable to the body.', items: ['cerebellum', 'dentate', 'spinal-cord'] },
  { id: 'bridges', name: 'Bridges between left and right', note: 'White matter: axons that cross the midline.', items: ['corpus-callosum', 'anterior-commissure'] },
  { id: 'fluid', name: 'Ventricles', note: 'Chambers and channels filled with cerebrospinal fluid.', items: ['lateral-ventricle', 'third-ventricle', 'aqueduct', 'fourth-ventricle'] },
];
export const ATLAS_IDS: string[] = GROUPS.flatMap((g) => g.items);
/** Everything the model or the list of places has; a test compares it with the groups */
export const ALL_IDS: string[] = [...REGIONS.map((r) => r.id), ...PARTS, ...PLACES.map((p) => p.id)];

/** How to look at each part first: turn and tilt in degrees, and whether the cortex is solid. */
type Look = [turn: number, tilt: number, solid?: boolean];
const OUTSIDE: Look = [78, 14, true];
const DEEP: Look = [62, 12];
const LOOKS: Record<string, Look> = {
  prefrontal: [48, 16, true],
  orbitofrontal: [38, -48, true],
  broca: [66, 8, true],
  premotor: [70, 34, true],
  motor: [80, 34, true],
  somatosensory: [98, 34, true],
  's2': [80, 12],
  'superior-parietal': [118, 40, true],
  'inferior-parietal': [112, 14, true],
  sma: [55, 48, true],
  'anterior-cingulate': [66, 14],
  'posterior-cingulate': [70, 14],
  auditory: OUTSIDE,
  wernicke: [98, 10, true],
  temporal: OUTSIDE,
  fusiform: [70, -62, true],
  parahippocampal: [60, -66, true],
  v1: [128, 10],
  'visual-association': [132, 12, true],
  v4: [118, -52, true],
  mt: [112, 6, true],
  insula: [66, 12],
  optic: [38, -30],
  'olfactory-bulb': [40, -28],
  'lateral-ventricle': [66, 14],
  cerebellum: [132, -4],
  dentate: [128, 2],
  colliculi: [130, 16],
  pineal: [118, 14],
  'spinal-cord': [90, -4],
  medulla: [96, -6],
  pons: [70, -8],
};
export const lookAt = (id: string): Look => LOOKS[id] ?? DEEP;
