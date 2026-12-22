/** What you can choose in the brain explorer, and the questions of its quiz. */
import { PART_INFO, REGIONS, type Division, type Lobe, type Part } from '../shared/brain/regions';

export interface Choice {
  /** A part of the model, or 'lobe:…', 'division:…' or a region of the cortex */
  id: string;
  name: string;
  job: string;
}
const LOBES: Record<Lobe, [string, string]> = {
  frontal: ['Frontal lobe', 'In front of the central sulcus: planning, choosing, speaking and moving.'],
  parietal: ['Parietal lobe', 'Behind the central sulcus: touch, the position of your body, and where things are.'],
  temporal: ['Temporal lobe', 'Below the lateral fissure: hearing, words, faces and what things are.'],
  occipital: ['Occipital lobe', 'At the back: seeing.'],
};
const DIVISIONS: Record<Division, [string, string]> = {
  telencephalon: ['Telencephalon', 'The end brain: cortex, white matter, basal ganglia, hippocampus and amygdala, around the lateral ventricles.'],
  diencephalon: ['Diencephalon', 'The between brain: thalamus and hypothalamus, around the third ventricle.'],
  mesencephalon: ['Mesencephalon', 'The midbrain, around the cerebral aqueduct.'],
  metencephalon: ['Metencephalon', 'Pons and cerebellum, in front of and behind the fourth ventricle.'],
  myelencephalon: ['Myelencephalon', 'The medulla, around the lower end of the fourth ventricle.'],
  'spinal cord': ['Spinal cord', 'Not a part of the brain, but it continues the same tube.'],
};

const part = (id: Part): Choice => ({ id, name: PART_INFO[id].name, job: PART_INFO[id].job });
export const GROUPS: { name: string; items: Choice[] }[] = [
  { name: 'Divisions', items: (Object.keys(DIVISIONS) as Division[]).map((d) => ({ id: `division:${d}`, name: DIVISIONS[d][0], job: DIVISIONS[d][1] })) },
  { name: 'Lobes of the cortex', items: (Object.keys(LOBES) as Lobe[]).map((l) => ({ id: `lobe:${l}`, name: LOBES[l][0], job: LOBES[l][1] })) },
  { name: 'Deep in the hemispheres', items: (['corpus-callosum', 'caudate', 'putamen', 'pallidum', 'accumbens', 'hippocampus', 'fornix', 'amygdala', 'olfactory-bulb'] as Part[]).map(part) },
  { name: 'Between the hemispheres', items: (['thalamus', 'hypothalamus', 'pituitary', 'pineal', 'optic'] as Part[]).map(part) },
  { name: 'Brainstem and cerebellum', items: (['midbrain', 'colliculi', 'substantia-nigra', 'red-nucleus', 'pons', 'medulla', 'cerebellum', 'spinal-cord'] as Part[]).map(part) },
  { name: 'Ventricles', items: (['lateral-ventricle', 'third-ventricle', 'aqueduct', 'fourth-ventricle'] as Part[]).map(part) },
];
export const CHOICES = new Map(GROUPS.flatMap((g) => g.items).map((c) => [c.id, c]));

/** Does a part of the model (or a region of the cortex) belong to a choice? */
export function belongs(choice: string, meshId: string, region: number | null): boolean {
  if (choice.startsWith('lobe:')) return meshId === 'cortex' && region !== null && REGIONS[region - 1]?.lobe === choice.slice(5);
  if (choice.startsWith('division:')) return divisionOf(meshId) === choice.slice(9);
  return choice === meshId || (meshId === 'cortex' && region !== null && REGIONS[region - 1]?.id === choice);
}
export const divisionOf = (meshId: string): Division => (meshId === 'cortex' ? 'telencephalon' : PART_INFO[meshId as Part].division);

/** Quiz: from easy to hard */
export const QUESTS = [
  'cerebellum', 'lobe:frontal', 'lobe:occipital', 'corpus-callosum', 'hippocampus', 'thalamus', 'lobe:temporal', 'pons', 'amygdala', 'medulla',
  'lobe:parietal', 'hypothalamus', 'caudate', 'pituitary', 'midbrain', 'putamen', 'fornix', 'optic', 'olfactory-bulb', 'accumbens',
];
