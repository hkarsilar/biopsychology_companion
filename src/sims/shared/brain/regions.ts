/**
 * The parts of the model brain: names, groups and one plain sentence about each.
 * scripts/brain/build.ts uses the same list, so the numbers in the picture files match it.
 * New entries go at the end.
 */

export type Lobe = 'frontal' | 'parietal' | 'temporal' | 'occipital';

export interface Region {
  id: string;
  name: string;
  lobe: Lobe;
  /** What it is for, in one line */
  job: string;
  /** Points on the surface of the right hemisphere (x, y, z in mm) from which the area grows until it meets its neighbours */
  seeds: [number, number, number][];
}

export const REGIONS: Region[] = [
  {
    id: 'prefrontal',
    name: 'Prefrontal cortex',
    lobe: 'frontal',
    job: 'Planning, holding things in mind, choosing what to do and what not to do.',
    seeds: [[44, 42, 16], [34, 56, 6], [26, 52, 28], [20, 38, 48], [48, 32, 24], [38, 24, 44], [12, 66, 8], [4, 62, 14], [4, 52, 34], [4, 38, 48], [22, 22, 58], [4, 24, 56]],
  },
  { id: 'orbitofrontal', name: 'Orbitofrontal cortex', lobe: 'frontal', job: 'What is this worth to me? Reward, disappointment, taste and smell.', seeds: [[26, 40, -19], [10, 42, -20], [40, 30, -16], [16, 28, -18], [4, 44, -12]] },
  { id: 'premotor', name: 'Premotor cortex', lobe: 'frontal', job: 'Prepares movements, especially those guided by what you see.', seeds: [[36, 1, 57], [52, 4, 40], [22, 0, 66], [46, 8, 46]] },
  { id: 'sma', name: 'Supplementary motor area', lobe: 'frontal', job: 'Puts movements in order and starts those that come from yourself.', seeds: [[3, -4, 62], [3, 8, 60], [10, 2, 72]] },
  { id: 'motor', name: 'Primary motor cortex', lobe: 'frontal', job: 'Sends commands to the muscles of the opposite side of the body.', seeds: [[60, 0, 20], [57, -5, 32], [50, -10, 44], [40, -17, 56], [28, -22, 66], [12, -26, 75], [3, -22, 66]] },
  { id: 'broca', name: 'Broca’s area', lobe: 'frontal', job: 'Speaking: putting sounds and words in order. In most people only on the left.', seeds: [[56, 16, 10], [54, 24, 6], [57, 11, 16], [57, 8, 2]] },
  { id: 'anterior-cingulate', name: 'Anterior cingulate cortex', lobe: 'frontal', job: 'Notices conflict, mistakes and pain, and calls for more effort.', seeds: [[3, 38, 8], [3, 34, 22], [3, 18, 35], [3, 2, 39]] },
  { id: 'somatosensory', name: 'Primary somatosensory cortex', lobe: 'parietal', job: 'Receives touch and body position from the opposite side of the body.', seeds: [[60, -18, 26], [57, -24, 38], [48, -31, 51], [38, -37, 60], [26, -41, 68], [12, -44, 75], [3, -38, 66]] },
  { id: 'superior-parietal', name: 'Superior parietal cortex', lobe: 'parietal', job: 'Knows where things are and where your hands are, for reaching and for attention.', seeds: [[28, -62, 56], [16, -70, 56], [36, -54, 54], [14, -58, 68], [3, -64, 48], [3, -56, 60]] },
  { id: 'inferior-parietal', name: 'Inferior parietal cortex', lobe: 'parietal', job: 'Brings seeing, hearing and touch together: tools, numbers, reading, attention.', seeds: [[60, -38, 32], [55, -54, 36], [50, -68, 30], [58, -48, 26]] },
  { id: 'posterior-cingulate', name: 'Posterior cingulate cortex', lobe: 'parietal', job: 'Active when the mind wanders and when you remember your own past.', seeds: [[3, -20, 39], [3, -38, 34], [3, -50, 20]] },
  { id: 'auditory', name: 'Primary auditory cortex', lobe: 'temporal', job: 'The first cortical station for sound. Most of it is hidden inside the lateral fissure.', seeds: [[65, -20, -4], [65, -27, -1]] },
  { id: 'wernicke', name: 'Wernicke’s area', lobe: 'temporal', job: 'Understanding words. In most people only on the left.', seeds: [[63, -42, 14], [60, -52, 18]] },
  { id: 'temporal', name: 'Temporal association cortex', lobe: 'temporal', job: 'What is it, and what is it called? Knowledge about objects, people and words.', seeds: [[58, 2, -16], [60, -6, -12], [64, -30, -10], [62, -12, -18], [60, -48, -2], [56, -28, -24], [52, -8, -34], [42, 17, -32], [54, -50, -14]] },
  { id: 'fusiform', name: 'Fusiform gyrus', lobe: 'temporal', job: 'Recognising faces and other things that you are an expert in.', seeds: [[39, -34, -26], [38, -50, -20], [38, -18, -34]] },
  { id: 'parahippocampal', name: 'Parahippocampal cortex', lobe: 'temporal', job: 'Places and scenes, and the way into the hippocampus.', seeds: [[23, -22, -30], [24, -6, -37], [20, -40, -20], [16, -14, -28]] },
  { id: 'v1', name: 'Primary visual cortex (V1)', lobe: 'occipital', job: 'The first cortical station for seeing. It works on small pieces of the opposite half of the view.', seeds: [[3, -72, 9], [3, -84, 6], [3, -84, -3], [3, -95, 3], [10, -102, 0]] },
  { id: 'visual-association', name: 'Visual association cortex', lobe: 'occipital', job: 'Puts the small pieces of V1 together into lines, shapes and surfaces.', seeds: [[30, -94, 12], [38, -84, 18], [18, -92, 28], [3, -86, 28], [4, -78, -13], [3, -60, -8], [3, -70, 20], [44, -82, -2], [30, -92, -8]] },
  { id: 'v4', name: 'V4', lobe: 'occipital', job: 'Colour, and shapes of medium difficulty.', seeds: [[28, -76, -18], [33, -80, -16]] },
  { id: 'mt', name: 'Area MT (V5)', lobe: 'occipital', job: 'Movement in the picture: which way, and how fast.', seeds: [[56, -66, 4]] },
];

export type Part =
  | 'lateral-ventricle' | 'third-ventricle' | 'aqueduct' | 'fourth-ventricle' | 'fornix' | 'corpus-callosum' | 'septum'
  | 'accumbens' | 'caudate' | 'putamen' | 'pallidum' | 'amygdala' | 'hippocampus' | 'lateral-geniculate' | 'medial-geniculate'
  | 'thalamus' | 'hypothalamus' | 'pituitary' | 'pineal' | 'optic' | 'olfactory-bulb' | 'anterior-commissure'
  | 'periaqueductal-grey' | 'substantia-nigra' | 'red-nucleus' | 'colliculi' | 'midbrain' | 'pontine-nuclei' | 'pons' | 'olive'
  | 'medulla' | 'spinal-cord' | 'dentate' | 'cerebellum';

/** Numbers used in the picture and volume files: 0 nothing, 1 to 63 cortex, 64 and up everything else. */
export const PARTS: Part[] = [
  'lateral-ventricle', 'third-ventricle', 'aqueduct', 'fourth-ventricle', 'fornix', 'corpus-callosum', 'septum',
  'accumbens', 'caudate', 'putamen', 'pallidum', 'amygdala', 'hippocampus', 'lateral-geniculate', 'medial-geniculate',
  'thalamus', 'hypothalamus', 'pituitary', 'pineal', 'optic', 'olfactory-bulb', 'anterior-commissure',
  'periaqueductal-grey', 'substantia-nigra', 'red-nucleus', 'colliculi', 'midbrain', 'pontine-nuclei', 'pons', 'olive',
  'medulla', 'spinal-cord', 'dentate', 'cerebellum',
];

/** The five divisions of the brain, front to back, and the spinal cord behind them. */
export type Division = 'telencephalon' | 'diencephalon' | 'mesencephalon' | 'metencephalon' | 'myelencephalon' | 'spinal cord';

export interface PartInfo {
  name: string;
  division: Division;
  /** What it is for, in one line */
  job: string;
}
export const PART_INFO: Record<Part, PartInfo> = {
  'lateral-ventricle': { name: 'Lateral ventricle', division: 'telencephalon', job: 'A chamber filled with cerebrospinal fluid. There is one in each hemisphere.' },
  'third-ventricle': { name: 'Third ventricle', division: 'diencephalon', job: 'A thin chamber with fluid, between the left and the right thalamus.' },
  aqueduct: { name: 'Cerebral aqueduct', division: 'mesencephalon', job: 'The narrow channel that carries fluid through the midbrain. It is easily blocked.' },
  'fourth-ventricle': { name: 'Fourth ventricle', division: 'metencephalon', job: 'The chamber between brainstem and cerebellum. From here the fluid flows around the brain.' },
  fornix: { name: 'Fornix', division: 'telencephalon', job: 'The bundle that leads out of the hippocampus.' },
  'corpus-callosum': { name: 'Corpus callosum', division: 'telencephalon', job: 'About 200 million axons that connect the left and the right hemisphere.' },
  septum: { name: 'Septum', division: 'telencephalon', job: 'The thin wall between the two lateral ventricles, with a few nuclei at its base.' },
  accumbens: { name: 'Nucleus accumbens', division: 'telencephalon', job: 'Wanting: it helps to turn a possible reward into effort.' },
  caudate: { name: 'Caudate nucleus', division: 'telencephalon', job: 'Part of the basal ganglia: helps to choose what to do next, and to learn habits.' },
  putamen: { name: 'Putamen', division: 'telencephalon', job: 'Part of the basal ganglia: helps to start the movement you want and to hold back the others.' },
  pallidum: { name: 'Globus pallidus', division: 'telencephalon', job: 'The exit of the basal ganglia: it holds movements back until they are allowed.' },
  amygdala: { name: 'Amygdala', division: 'telencephalon', job: 'Notices what matters, above all danger, and learns to be afraid of it.' },
  hippocampus: { name: 'Hippocampus', division: 'telencephalon', job: 'Makes new memories of facts and events, and knows your way around.' },
  'lateral-geniculate': { name: 'Lateral geniculate nucleus', division: 'diencephalon', job: 'The part of the thalamus that passes on what the eyes see.' },
  'medial-geniculate': { name: 'Medial geniculate nucleus', division: 'diencephalon', job: 'The part of the thalamus that passes on what the ears hear.' },
  thalamus: { name: 'Thalamus', division: 'diencephalon', job: 'The hub: nearly everything that goes to the cortex passes through here.' },
  hypothalamus: { name: 'Hypothalamus', division: 'diencephalon', job: 'Keeps the body in balance: temperature, hunger, thirst, sleep, stress and hormones.' },
  pituitary: { name: 'Pituitary gland', division: 'diencephalon', job: 'A gland the size of a pea. On orders of the hypothalamus it sends hormones into the blood.' },
  pineal: { name: 'Pineal gland', division: 'diencephalon', job: 'Makes melatonin at night. Descartes thought that the soul meets the body here.' },
  optic: { name: 'Optic nerve and chiasm', division: 'diencephalon', job: 'The axons from the eyes. Half of them cross to the other side.' },
  'olfactory-bulb': { name: 'Olfactory bulb', division: 'telencephalon', job: 'The first stop for smells.' },
  'anterior-commissure': { name: 'Anterior commissure', division: 'telencephalon', job: 'A small second bridge between the hemispheres.' },
  'periaqueductal-grey': { name: 'Periaqueductal grey', division: 'mesencephalon', job: 'Turns pain down, and starts freezing or flight.' },
  'substantia-nigra': { name: 'Substantia nigra', division: 'mesencephalon', job: 'Makes dopamine for the basal ganglia. In Parkinson’s disease its cells die.' },
  'red-nucleus': { name: 'Red nucleus', division: 'mesencephalon', job: 'Helps the cerebellum to steer the limbs.' },
  colliculi: { name: 'Superior and inferior colliculi', division: 'mesencephalon', job: 'Four small hills. The upper two turn your eyes to what is new, the lower two are part of hearing.' },
  midbrain: { name: 'Midbrain', division: 'mesencephalon', job: 'The top of the brainstem: turning eyes and head, being awake, moving.' },
  'pontine-nuclei': { name: 'Nuclei of the pons', division: 'metencephalon', job: 'Pass on the plans of the cortex to the cerebellum.' },
  pons: { name: 'Pons', division: 'metencephalon', job: 'The bridge between cortex and cerebellum. It also takes part in sleep, breathing and facial expression.' },
  olive: { name: 'Olive', division: 'myelencephalon', job: 'Tells the cerebellum about mistakes.' },
  medulla: { name: 'Medulla', division: 'myelencephalon', job: 'Heartbeat, breathing, blood pressure, swallowing, vomiting. Without it, life stops.' },
  'spinal-cord': { name: 'Spinal cord', division: 'spinal cord', job: 'Carries messages between brain and body, and has reflexes of its own.' },
  dentate: { name: 'Dentate nucleus', division: 'metencephalon', job: 'Deep inside the cerebellum: the exit for most of its answers.' },
  cerebellum: { name: 'Cerebellum', division: 'metencephalon', job: 'Smooth, well-timed movement and balance, and learning from small mistakes.' },
};

export const WHITE = 63;
export const codeOf = (id: string): number => {
  if (id === 'white') return WHITE;
  const r = REGIONS.findIndex((x) => x.id === id);
  if (r >= 0) return r + 1;
  const p = PARTS.indexOf(id as Part);
  if (p >= 0) return 64 + p;
  throw new Error(`Unknown brain part: ${id}`);
};
export const idOf = (code: number): string | null => (code >= 64 ? (PARTS[code - 64] ?? null) : (REGIONS[code - 1]?.id ?? null));
export const regionOf = (id: string): Region | undefined => REGIONS.find((r) => r.id === id);

/** Name and job of whatever has this number. */
export function infoOf(code: number): { id: string; name: string; job: string } | null {
  if (code === WHITE) return { id: 'white', name: 'White matter', job: 'Bundles of axons with myelin: the cables between the parts.' };
  const id = idOf(code);
  if (!id) return null;
  const r = regionOf(id);
  const i = r ?? PART_INFO[id as Part];
  return { id, name: i.name, job: i.job };
}

export type Artery = 'anterior' | 'middle' | 'posterior';
export const ARTERIES: Artery[] = ['anterior', 'middle', 'posterior'];
