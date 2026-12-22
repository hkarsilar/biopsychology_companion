import { cones, lamp, LACKS, mix, NM, solve3, through, type Eyes, type Spectrum, type V3 } from '../shared/colour';

/** Match a light with three lamps. A match means that all cones of this person say the same to both. */
export type Target = 'street' | 'lemon' | 'sun' | 'plum' | 'sea';
const step = (l: number, at: number, w = 9) => 1 / (1 + Math.exp(-(l - at) / w));
/** Lights as they arrive at the eye, between 0 and about 1 */
export const TARGETS: Record<Target, { name: string; what: string; light: Spectrum }> = {
  street: { name: 'A yellow street lamp', what: 'a single wavelength, 589 nm', light: lamp(589, 6).map((v) => v * 3.6) },
  lemon: { name: 'Sunlight on a lemon', what: 'everything except blue', light: NM.map((l) => 0.05 + 0.64 * step(l, 511)) },
  sun: { name: 'Sunlight on paper', what: 'every wavelength, about the same of each', light: NM.map(() => 0.66) },
  plum: { name: 'Sunlight on a plum', what: 'the two ends, and little in between', light: NM.map((l) => 0.09 + 0.34 * step(l, 612, 12) + 0.34 * (1 - step(l, 452, 12))) },
  sea: { name: 'A pure blue-green', what: 'a single wavelength, 500 nm', light: lamp(500, 6).map((v) => v * 6) },
};
/** Three lamps, as strong at 100 as they need to be */
export const LAMPS: { name: string; nm: number; light: Spectrum }[] = [
  { name: 'Red', nm: 625, light: lamp(625).map((v) => v * 6) },
  { name: 'Green', nm: 545, light: lamp(545, 7).map((v) => v * 5) },
  { name: 'Blue', nm: 460, light: lamp(460).map((v) => v * 3.6) },
];
const LAMP_CONES = LAMPS.map((l) => cones(l.light)) as [V3, V3, V3];
export const mixed = (k: V3): Spectrum => mix(...LAMPS.map((l, i) => [l.light, k[i] / 100] as [Spectrum, number]));
export const say = (k: V3): V3 => [0, 1, 2].map((c) => LAMP_CONES.reduce((a, l, i) => a + (l[c] * k[i]) / 100, 0)) as V3;

/** The largest difference between two lights for a cone that this person has, 0 to 1 */
export function off(a: V3, b: V3, eyes: Eyes): number {
  return Math.max(...a.map((v, i) => (i === LACKS[eyes] ? 0 : Math.abs(v - b[i]) / (Math.max(v, b[i]) + 0.15))));
}
export const MATCH = 0.045;

/** The right setting of the lamps. Values below 0 mean that this lamp would have to shine on the other side. */
export function answer(t: Target, eyes: Eyes = 'all'): V3 {
  const c = through(cones(TARGETS[t].light), eyes);
  if (eyes === 'all') return solve3(LAMP_CONES, c).map((v) => v * 100) as V3;
  // Two cones, so two lamps are enough
  const [i, j] = [0, 1, 2].filter((k) => k !== LACKS[eyes]);
  const [p, q] = eyes === 'noS' ? [0, 1] : eyes === 'noM' ? [0, 2] : [1, 2];
  const A = LAMP_CONES[p];
  const B = LAMP_CONES[q];
  const D = A[i] * B[j] - B[i] * A[j];
  const r: V3 = [0, 0, 0];
  r[p] = (100 * (c[i] * B[j] - B[i] * c[j])) / D;
  r[q] = (100 * (A[i] * c[j] - c[i] * A[j])) / D;
  return r;
}
