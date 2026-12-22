/** Colours for the parts of the model brain. The same part has the same colour in every lab of chapters 4 and 5. */
import { idOf, regionOf, WHITE, type Division, type Lobe } from './regions';

export const LOBE_COLOR: Record<Lobe, string> = {
  frontal: '#6fb1e8',
  parietal: '#efb950',
  temporal: '#66c295',
  occipital: '#dd84b4',
};

/** The colour of a brain without any marking. */
export const PLAIN = '#e3bdb0';
export const WHITE_MATTER = '#f1e6d6';

export const PART_COLOR: Record<string, string> = {
  'lateral-ventricle': '#4f7fd6',
  'third-ventricle': '#4f7fd6',
  aqueduct: '#4f7fd6',
  'fourth-ventricle': '#4f7fd6',
  'corpus-callosum': '#f4efe2',
  'anterior-commissure': '#f4efe2',
  fornix: '#e8d38a',
  septum: '#d9cbb8',
  accumbens: '#ff9d5c',
  caudate: '#e8743b',
  putamen: '#d9562f',
  pallidum: '#a8431f',
  amygdala: '#e2475d',
  hippocampus: '#f2d13c',
  thalamus: '#9b7be0',
  'lateral-geniculate': '#7f5fc9',
  'medial-geniculate': '#b69cf0',
  hypothalamus: '#2fb7a8',
  pituitary: '#178f87',
  pineal: '#7ed6b2',
  optic: '#f7e9a8',
  'olfactory-bulb': '#c9b458',
  'periaqueductal-grey': '#8a94a6',
  'substantia-nigra': '#3d3a4d',
  'red-nucleus': '#c04a4a',
  colliculi: '#5db3c9',
  midbrain: '#8fc7d6',
  'pontine-nuclei': '#7aa35a',
  pons: '#a6cf7c',
  olive: '#7d9e4e',
  medulla: '#d7b36a',
  'spinal-cord': '#cfa9d8',
  dentate: '#a7577d',
  cerebellum: '#c98fa8',
};

/** The colour of a part number: the lobe for cortex, its own colour for a deep part. */
export function colorOf(code: number): string | null {
  if (code === WHITE) return WHITE_MATTER;
  const id = idOf(code);
  if (!id) return null;
  const r = regionOf(id);
  return r ? LOBE_COLOR[r.lobe] : (PART_COLOR[id] ?? null);
}

/** The five divisions that grow from the neural tube, and the spinal cord. */
export const DIVISION_COLOR: Record<Division, string> = {
  telencephalon: '#efb155',
  diencephalon: '#a583ea',
  mesencephalon: '#ea5f6c',
  metencephalon: '#5fc08e',
  myelencephalon: '#4b93e6',
  'spinal cord': '#b7b3c9',
};
