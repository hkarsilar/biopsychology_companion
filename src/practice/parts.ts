/**
 * The brain parts that students practise with pictures: which picture shows each part best,
 * and where it lies there in words (for readers who cannot see the picture; it never gives the name away).
 */
import type { View } from '../sims/shared/brain/views';
import type { Plane } from '../sims/shared/brain/volume';

export type Shot = { view: View } | { plane: Plane; at: number };

export interface PracticePart {
  /** Id in shared/brain/regions.ts */
  id: string;
  /** Lesson that teaches it best */
  lesson: string;
  shot: Shot;
  where: string;
}

const outside: Shot = { view: 'lateral' };
const midline: Shot = { view: 'medial' };
const below: Shot = { view: 'bottom' };

export const PRACTICE_PARTS: PracticePart[] = [
  { id: 'prefrontal', lesson: '4.6', shot: outside, where: 'The large area at the very front of the frontal lobe, behind the forehead.' },
  { id: 'motor', lesson: '4.6', shot: outside, where: 'A long strip that runs from the top to the lateral fissure, just in front of the central sulcus.' },
  { id: 'somatosensory', lesson: '4.6', shot: outside, where: 'A long strip that runs from the top to the lateral fissure, just behind the central sulcus.' },
  { id: 'broca', lesson: '4.6', shot: outside, where: 'A small area low at the back of the frontal lobe, just above the lateral fissure.' },
  { id: 'wernicke', lesson: '4.6', shot: outside, where: 'A small area at the back of the upper temporal lobe, near the end of the lateral fissure.' },
  { id: 'auditory', lesson: '4.6', shot: outside, where: 'A narrow area on the upper edge of the temporal lobe, right under the lateral fissure.' },
  { id: 'temporal', lesson: '4.6', shot: outside, where: 'Most of the side and the tip of the temporal lobe.' },
  { id: 'premotor', lesson: '7.6', shot: outside, where: 'A strip in the frontal lobe, one step in front of the strip that sends commands to the muscles.' },
  { id: 'superior-parietal', lesson: '6.8', shot: outside, where: 'The upper part of the parietal lobe, high at the back of the brain.' },
  { id: 'inferior-parietal', lesson: '4.6', shot: outside, where: 'The lower part of the parietal lobe, above the back end of the temporal lobe.' },
  { id: 'mt', lesson: '6.8', shot: outside, where: 'A small area low on the side, where the occipital, parietal and temporal lobes meet.' },
  { id: 'cerebellum', lesson: '4.8', shot: outside, where: 'The part with fine folds under the back of the brain.' },
  { id: 'v1', lesson: '6.7', shot: midline, where: 'Seen from the midline: the banks of a deep groove at the very back of the brain.' },
  { id: 'anterior-cingulate', lesson: '7.7', shot: midline, where: 'Seen from the midline: a band of cortex that bends around the front half of the great bridge.' },
  { id: 'posterior-cingulate', lesson: '4.6', shot: midline, where: 'Seen from the midline: a band of cortex above the back half of the great bridge.' },
  { id: 'corpus-callosum', lesson: '4.9', shot: midline, where: 'Seen from the midline: the thick, curved white band in the middle, cut through.' },
  { id: 'thalamus', lesson: '4.7', shot: midline, where: 'Seen from the midline: the egg-shaped mass in the middle of the brain, on top of the brainstem.' },
  { id: 'hypothalamus', lesson: '4.7', shot: midline, where: 'Seen from the midline: a small area below and in front of the egg-shaped hub.' },
  { id: 'pituitary', lesson: '8.3', shot: midline, where: 'Seen from the midline: a small ball that hangs on a stalk under the brain.' },
  { id: 'midbrain', lesson: '4.8', shot: midline, where: 'Seen from the midline: the short, top piece of the brainstem.' },
  { id: 'pons', lesson: '4.8', shot: midline, where: 'Seen from the midline: the bulge of the brainstem.' },
  { id: 'medulla', lesson: '4.8', shot: midline, where: 'Seen from the midline: the lowest piece of the brainstem, below the bulge.' },
  { id: 'spinal-cord', lesson: '4.8', shot: midline, where: 'Seen from the midline: the thin cord that leaves the picture at the bottom.' },
  { id: 'fourth-ventricle', lesson: '4.4', shot: midline, where: 'Seen from the midline: a dark, tent-shaped space between the brainstem and the folded little brain.' },
  { id: 'orbitofrontal', lesson: '8.5', shot: below, where: 'Seen from below: the underside of the frontal lobes, right above the eyes.' },
  { id: 'fusiform', lesson: '6.8', shot: below, where: 'Seen from below: a long fold in the underside of the temporal lobe.' },
  { id: 'parahippocampal', lesson: '6.8', shot: below, where: 'Seen from below: the fold of the temporal lobe that lies closest to the midline.' },
  { id: 'optic', lesson: '6.6', shot: below, where: 'Seen from below: two cables that meet in the shape of an X.' },
  { id: 'olfactory-bulb', lesson: '4.7', shot: below, where: 'Seen from below: two thin stalks under the frontal lobes, each with a thicker end.' },
  { id: 'lateral-ventricle', lesson: '4.4', shot: { plane: 'horizontal', at: 18 }, where: 'In a horizontal cut: two long dark spaces, one in each hemisphere.' },
  { id: 'caudate', lesson: '4.7', shot: { plane: 'coronal', at: 14 }, where: 'In a coronal cut through the front of the brain: a grey mass on each side that bulges into the space filled with fluid.' },
  { id: 'putamen', lesson: '4.7', shot: { plane: 'coronal', at: 4 }, where: 'In a coronal cut: a grey mass on each side, deep under the cortex of the insula.' },
  { id: 'pallidum', lesson: '4.7', shot: { plane: 'coronal', at: -2 }, where: 'In a coronal cut: a pale mass on each side, on the inner side of a larger grey one.' },
  { id: 'accumbens', lesson: '4.7', shot: { plane: 'coronal', at: 12 }, where: 'In a coronal cut through the front of the brain: a small grey spot low on each side, where two larger grey masses touch.' },
  { id: 'amygdala', lesson: '8.4', shot: { plane: 'coronal', at: -4 }, where: 'In a coronal cut: an almond-shaped spot in the inner part of each temporal lobe.' },
  { id: 'hippocampus', lesson: '9.2', shot: { plane: 'sagittal', at: 28 }, where: 'In a cut parallel to the midline: a long, curved shape inside the temporal lobe.' },
  { id: 'lateral-geniculate', lesson: '6.6', shot: { plane: 'coronal', at: -24 }, where: 'In a coronal cut: a very small spot at the lower outer edge of each egg-shaped hub.' },
  { id: 'substantia-nigra', lesson: '4.7', shot: { plane: 'coronal', at: -18 }, where: 'In a coronal cut: a thin dark stripe on each side at the top of the brainstem.' },
  { id: 'periaqueductal-grey', lesson: '7.7', shot: { plane: 'coronal', at: -32 }, where: 'In a coronal cut through the top of the brainstem: the grey ring around a tiny channel.' },
  { id: 'colliculi', lesson: '4.8', shot: { plane: 'coronal', at: -36 }, where: 'In a coronal cut: small hills on the back of the top piece of the brainstem.' },
];

export const practicePart = (id: string): PracticePart => {
  const p = PRACTICE_PARTS.find((x) => x.id === id);
  if (!p) throw new Error(`No practice picture for: ${id}`);
  return p;
};
export const shotKey = (s: Shot): string => ('view' in s ? s.view : `${s.plane}@${s.at}`);
