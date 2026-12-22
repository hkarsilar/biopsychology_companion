/**
 * Everything below the cortex: nuclei, fluid-filled spaces, brainstem, cerebellum.
 * All shapes are made of ellipsoids and tubes, placed by hand at the textbook position.
 * Every function takes x >= 0 (one side); the other side is its mirror image.
 */
import { ellipsoid, inside, polygon, smax, smin, smooth, tilted, tube, type V2, type V3 } from './math.ts';

export type Tissue = 'csf' | 'grey' | 'white';
export interface Structure {
  id: string;
  tissue: Tissue;
  sdf: (p: V3) => number;
}

const t = (pts: number[][], per = 4) => {
  const s = smooth(pts, per);
  return (p: V3) => tube(p, s);
};
const union =
  (k: number, ...f: ((p: V3) => number)[]) =>
  (p: V3) =>
    f.reduce((d, g) => smin(d, g(p), k), 1e3);

const CALLOSUM = smooth(
  [
    [12, -4, 1.6],
    [22, -2, 2.6],
    [30, 6, 5],
    [27, 16, 4.6],
    [14, 23.5, 3.4],
    [-4, 27, 3],
    [-20, 26, 3],
    [-33, 20.5, 4.2],
    [-39, 13, 5.4],
    [-36, 7.5, 3.6],
  ],
  8,
);
/** The outline of the middle, where the two halves are joined and there is no cortex. */
export const HOLE: V2[] = smooth(
  [
    [22, -7],
    [34, 1],
    [35, 14],
    [23, 24],
    [4, 30],
    [-20, 30],
    [-37, 25],
    [-45, 14],
    [-42, 3],
    [-34, -8],
    [-28, -22],
    [-6, -22],
    [1, -14],
    [10, -8],
  ] as V2[],
  6,
  true,
);
export const inHole = (y: number, z: number) => inside(y, z, HOLE);

const lateralVentricle = union(
  2,
  t([[10, 33, 4, 2.6], [9.5, 25, 9, 5], [8, 8, 17.5, 4.6], [10, -12, 21, 4], [15, -28, 19, 4.8], [23, -40, 12, 6.4], [29, -36, 0, 3.8], [33, -24, -10, 2.8], [32, -12, -17, 2.8], [29, -5, -20, 2]]),
  t([[23, -40, 12, 6], [25, -54, 9, 4], [23, -70, 7, 1.8]]),
);
const foramen = t([[0.5, 1, 9, 1.4], [4, 3, 11, 1.4], [8, 6, 15, 1.6]]);
const THIRD: V2[] = smooth([[4, 6], [-3, 10.5], [-16, 11], [-26, 6], [-28, -1], [-20, -4], [-11, -10], [-3, -14], [2, -12], [4.5, -4]] as V2[], 5, true);
const thirdVentricle = (p: V3) => smax(polygon(p[1], p[2], THIRD), p[0] - 2.1, 1.5);
const aqueduct = t([[0, -27, -2, 1.3], [0, -32, -7, 1.1], [0, -35.5, -14, 1.1], [0, -38, -21, 1.6]]);
const fourthVentricle = (p: V3) => smin(tilted(p, [0, -44, -31], [9.5, 5, 13], -8), ellipsoid(p, [0, -50, -30], [4, 6, 4]), 3);

const thalamus = (p: V3) => smax(smin(tilted(p, [11.5, -17, 7.5], [9.5, 15.5, 8.6], -8), ellipsoid(p, [15, -27, 7], [7.5, 7, 7]), 5), 2.3 - p[0], 1.5);
const caudate = union(3, t([[12, 21, 1, 7], [13, 15, 9, 7], [15, 3, 17, 5], [18.5, -14, 21, 3.4], [23, -29, 19, 2.9], [30, -39, 9, 2.4], [35, -33, -3, 2], [35, -21, -10, 2]]));
const putamen = (p: V3) => smax(tilted([p[0] - 0.12 * Math.abs(p[1] - 2), p[1], p[2]], [25.5, 1, 1], [5.4, 17.5, 10], 0), -Infinity, 1);
const pallidum = (p: V3) => tilted([p[0] + 0.25 * (p[1] + 3), p[1], p[2]], [18.3, -4, -0.5], [4.2, 9.5, 6.6], 0);
const accumbens = (p: V3) => ellipsoid(p, [10.5, 12, -7], [5.4, 5.6, 4.6]);
const amygdala = (p: V3) => ellipsoid(p, [22.5, -4, -19], [7, 7.2, 6.6]);
const hippocampus = t([[23, -10.5, -22, 5.4], [27, -18, -19, 5.4], [30, -27, -13, 4.7], [28, -36, -4, 4], [20, -41, 5, 3]]);
const fornix = t([[19, -40, 7, 1.6], [12, -37, 16, 1.7], [4.5, -25, 21.5, 1.8], [2.6, -8, 19.5, 1.9], [2.6, 1, 12, 1.9], [3, -1.5, 3, 1.5], [3, -8, -11, 1.4]]);
const hypothalamus = (p: V3) => smax(union(3, (q) => ellipsoid(q, [4.5, -2.5, -8], [4.4, 7, 7]), (q) => ellipsoid(q, [2.6, -9.5, -14], [2.5, 2.5, 2.5]))(p), 1.9 - p[0], 1);
const stalk = t([[0, -1, -14, 2.2], [0, 1, -20, 1.3], [0, 3, -25, 1.4]]);
const pituitary = (p: V3) => ellipsoid(p, [0, 4, -28.5], [6.6, 5.2, 4.4]);
const pineal = (p: V3) => ellipsoid(p, [0, -34, 1], [2.8, 4, 2.7]);
const septum = (p: V3) => smax(polygon(p[1], p[2], SEPTUM), p[0] - 0.8, 0.5);
const SEPTUM: V2[] = smooth([[25, 6], [21, 16], [10, 22], [-6, 24.5], [-20, 23.5], [-8, 20.5], [1, 15], [5, 8], [10, 1], [18, 1]] as V2[], 5, true);
const opticNerve = union(1, t([[0, 4, -15, 2.6], [6, 12, -18, 2.3], [15, 32, -25, 2.2]]), t([[0, 4, -15, 2.4], [9, -4, -14, 2], [17, -14, -10, 1.9], [22, -22, -6, 1.8]]));
const lateralGeniculate = (p: V3) => ellipsoid(p, [23, -24.5, -4.5], [4, 3.4, 2.8]);
const medialGeniculate = (p: V3) => ellipsoid(p, [16.5, -26.5, -4.5], [3, 3, 2.8]);
const olfactory = union(1.5, (p) => ellipsoid(p, [6.5, 47, -22.5], [2.7, 6.5, 2.2]), t([[6.5, 42, -22.5, 1.3], [8, 26, -21.5, 1.2], [11, 12, -18.5, 1.2]]));
const anteriorCommissure = t([[0, 2, -4, 1.7], [9, 3, -5, 1.6], [20, -1, -8, 1.6]]);

const colliculi = union(1.5, (p) => ellipsoid(p, [5.2, -35.5, -4.5], [4.6, 4, 3.6]), (p) => ellipsoid(p, [5.4, -39.5, -12], [4.2, 3.6, 3.4]));
const midbrain = union(4, t([[0, -27, -4, 9], [0, -29, -11, 9.5], [0, -31, -19, 10]]), t([[13, -14, -3, 5.5], [11, -15.5, -11, 6.2], [8, -19, -20, 6.5]]), (p) => ellipsoid(p, [9, -27, -8], [8, 9, 9]));
const pons = union(6, (p) => ellipsoid(p, [0, -24, -32], [17.5, 12, 13]), (p) => ellipsoid(p, [0, -33, -29], [13, 8, 14]), t([[13, -28, -32, 7], [22, -40, -35, 7.5], [27, -52, -38, 6]]));
const medulla = union(4, t([[0, -32, -44, 9.5], [0, -37, -53, 8.6], [0, -42, -62, 7]]), t([[4.5, -27.5, -46, 4], [4, -32, -56, 3.4]]));
const cord = t([[0, -42, -61, 6.8], [0, -46, -70, 6], [0, -48, -80, 5.6]]);
const nigra = (p: V3) => tilted([p[0], p[1] - 0.45 * (p[0] - 9), p[2]], [9.5, -18.5, -12], [6, 1.8, 5], -20);
const redNucleus = (p: V3) => ellipsoid(p, [4.6, -22.5, -8], [2.9, 2.9, 3.4]);
const aroundAqueduct = (p: V3) => smax(smin(tube(p, [[0, -28.5, -5, 4], [0, -33, -11, 4.2], [0, -35, -18, 3.8]]), 1e3, 1), -1e3, 1);
const nucleiPontis = (p: V3) => ellipsoid(p, [6, -21, -32], [8, 6, 9]);
const olive = (p: V3) => ellipsoid(p, [5.6, -31.5, -49], [2.6, 3, 5]);

export const cerebellumHull = (p: V3) =>
  smin(
    smin(ellipsoid(p, [25, -64, -42], [27.5, 27, 17.5]), ellipsoid(p, [21, -55, -33], [22, 20, 14]), 8),
    smin(ellipsoid(p, [0, -63, -32], [12, 25, 21.5]), ellipsoid(p, [9, -50, -51], [7, 9, 7]), 5),
    7,
  );
/** The deep nuclei in the middle of the cerebellar white matter. */
const dentate = (p: V3) => ellipsoid(p, [13, -54, -35], [5.5, 7, 4]);

/** Angle around the root of the cerebellum: its thin leaves all point towards this line. */
export const leaf = (y: number, z: number) => Math.atan2(z + 35, -(y + 40));

export const STRUCTURES: Structure[] = [
  { id: 'lateral-ventricle', tissue: 'csf', sdf: (p) => Math.max(lateralVentricle(p), 1.1 - p[0]) },
  { id: 'third-ventricle', tissue: 'csf', sdf: (p) => Math.min(thirdVentricle(p), foramen(p)) },
  { id: 'aqueduct', tissue: 'csf', sdf: aqueduct },
  { id: 'fourth-ventricle', tissue: 'csf', sdf: fourthVentricle },
  { id: 'fornix', tissue: 'white', sdf: fornix },
  { id: 'corpus-callosum', tissue: 'white', sdf: (p) => smax(callosum(p), p[0] - 15, 6) },
  { id: 'septum', tissue: 'white', sdf: septum },
  { id: 'accumbens', tissue: 'grey', sdf: accumbens },
  { id: 'caudate', tissue: 'grey', sdf: caudate },
  { id: 'putamen', tissue: 'grey', sdf: putamen },
  { id: 'pallidum', tissue: 'grey', sdf: pallidum },
  { id: 'amygdala', tissue: 'grey', sdf: amygdala },
  { id: 'hippocampus', tissue: 'grey', sdf: hippocampus },
  { id: 'lateral-geniculate', tissue: 'grey', sdf: lateralGeniculate },
  { id: 'medial-geniculate', tissue: 'grey', sdf: medialGeniculate },
  { id: 'thalamus', tissue: 'grey', sdf: thalamus },
  { id: 'hypothalamus', tissue: 'grey', sdf: hypothalamus },
  { id: 'pituitary', tissue: 'grey', sdf: (p) => Math.min(pituitary(p), stalk(p)) },
  { id: 'pineal', tissue: 'grey', sdf: pineal },
  { id: 'optic', tissue: 'white', sdf: opticNerve },
  { id: 'olfactory-bulb', tissue: 'grey', sdf: olfactory },
  { id: 'anterior-commissure', tissue: 'white', sdf: anteriorCommissure },
  { id: 'periaqueductal-grey', tissue: 'grey', sdf: aroundAqueduct },
  { id: 'substantia-nigra', tissue: 'grey', sdf: nigra },
  { id: 'red-nucleus', tissue: 'grey', sdf: redNucleus },
  { id: 'colliculi', tissue: 'grey', sdf: colliculi },
  { id: 'midbrain', tissue: 'white', sdf: midbrain },
  { id: 'pontine-nuclei', tissue: 'grey', sdf: nucleiPontis },
  { id: 'pons', tissue: 'white', sdf: pons },
  { id: 'olive', tissue: 'grey', sdf: olive },
  { id: 'medulla', tissue: 'white', sdf: medulla },
  { id: 'spinal-cord', tissue: 'white', sdf: cord },
  { id: 'dentate', tissue: 'grey', sdf: dentate },
  { id: 'cerebellum', tissue: 'white', sdf: cerebellumHull },
];
export const structure = (id: string) => STRUCTURES.find((s) => s.id === id)!;

export function callosum(p: V3): number {
  let d = Infinity;
  // The band rises a little on its way to the side.
  const z = p[2] - 0.006 * p[0] * p[0];
  for (let i = 0; i + 1 < CALLOSUM.length; i++) d = Math.min(d, tube([0, p[1], z], [[0, ...CALLOSUM[i]], [0, ...CALLOSUM[i + 1]]]));
  return d;
}
