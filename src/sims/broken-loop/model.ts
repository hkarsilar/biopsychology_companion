import { ACTH, clock, CORTISOL, HEALTHY, QUIET, run, type Body } from '../shared/hpa';
import { rng } from '../shared/canvas';

/** What can be wrong with the loop, and what a blood test then shows */
export type Fault = 'none' | 'pituitary-much' | 'adrenal-much' | 'medicine' | 'adrenal-little' | 'pituitary-little';
export const FAULTS: [Fault, string][] = [
  ['none', 'The loop is healthy'],
  ['pituitary-much', 'The pituitary gland makes too much ACTH'],
  ['adrenal-much', 'An adrenal gland makes cortisol by itself'],
  ['medicine', 'Medicine from outside acts like cortisol'],
  ['adrenal-little', 'The adrenal glands are destroyed'],
  ['pituitary-little', 'The pituitary gland is silent'],
];
export type Exam = 'acth' | 'morning' | 'midnight' | 'tablet';
export const EXAMS: [Exam, string, string, [number, number]][] = [
  ['morning', 'Cortisol at 8 in the morning', 'nmol/l', [200, 700]],
  ['acth', 'ACTH at 8 in the morning', 'pg/ml', [10, 65]],
  ['midnight', 'Cortisol at midnight', 'nmol/l', [0, 100]],
  ['tablet', 'Cortisol in the morning after a tablet', 'nmol/l', [0, 60]],
];
export interface Patient {
  name: string;
  fault: Fault;
  story: string;
  /** What the answer looks like, in words */
  because: string;
  /** Extra push from a stressful life */
  strain?: number;
  body?: Partial<Body>;
}
const BODIES: Record<Fault, Partial<Body>> = {
  none: {},
  'pituitary-much': { wildPituitary: 2 },
  'adrenal-much': { wildAdrenal: 2.5 },
  medicine: { medicine: 3.2 },
  'adrenal-little': { adrenal: 0.025 },
  'pituitary-little': { pituitary: 0.015 },
};
export const PATIENTS: Patient[] = [
  {
    name: 'Mrs Jansen, 58',
    fault: 'adrenal-little',
    story: 'She has been tired for months, has lost six kilos, and could eat salt with a spoon. Her skin has become brown, in the middle of winter.',
    because: 'There is hardly any cortisol, so nobody pulls the brake, and the pituitary gland shouts as loudly as it can. ACTH also acts on the skin: that explains the brown colour. This is Addison’s disease.',
  },
  {
    name: 'Mr Okafor, 41',
    fault: 'pituitary-much',
    story: 'His face has become round, his belly big and his arms thin. He sleeps badly, and his blood pressure is too high.',
    because: 'Lots of cortisol should silence the pituitary gland. But ACTH is not low, so somebody up there is not listening: a small tumour, usually smaller than a pea. This is Cushing’s disease.',
  },
  {
    name: 'Sanne, 22',
    fault: 'none',
    story: 'It is exam week. She sleeps five hours, lives on coffee, and has read on the internet that her cortisol must be “through the roof”.',
    because: 'The morning is at the upper end, but midnight is low, and the tablet silences the loop. A busy week moves the numbers. It does not break the loop.',
    strain: 1.45,
  },
  {
    name: 'Mr de Wit, 66',
    fault: 'medicine',
    story: 'He has taken strong tablets against an inflammation for two years. His face is round, his skin is thin, and he gets blue spots all the time.',
    because: 'He looks like somebody with much too much cortisol, and in his blood there is nearly none. The brain hears the medicine, and has switched off the whole loop. So he must never stop these tablets from one day to the next.',
  },
  {
    name: 'Mrs Yılmaz, 35',
    fault: 'pituitary-little',
    story: 'She lost a lot of blood when her child was born. Since then she has no strength, is always cold, and feels faint in the morning. Her skin is rather pale.',
    because: 'Little cortisol should make the pituitary gland shout. But ACTH is low too: the voice itself is missing. The adrenal glands are fine, they are only waiting.',
  },
  {
    name: 'Mr Lindqvist, 50',
    fault: 'adrenal-much',
    story: 'He gains weight at the belly, bruises easily, and his muscles are so weak that he can hardly climb the stairs.',
    because: 'Lots of cortisol, and ACTH is nearly gone. So brain and pituitary gland do hear it and are pulling the brake with all their strength. But the cortisol comes from a lump in the adrenal gland, and this lump takes no orders.',
  },
];

const cache = new Map<number, Record<Exam, number>>();
/** The four blood values of a patient, from the model of the loop, with a little personal difference */
export function values(i: number): Record<Exam, number> {
  const old = cache.get(i);
  if (old) return old;
  const p = PATIENTS[i];
  const b: Body = { ...HEALTHY, ...BODIES[p.fault], ...p.body };
  const day = (m: number) => clock((m / 60) % 24) * (p.strain ?? 1);
  // Three days, then from midnight to midnight
  const start = run({ ...QUIET }, 4320, day, b);
  const eight = run(start, 480, day, b);
  // The tablet is taken at 11 in the evening
  const eve = run(eight, 900, (m) => day(m + 480), b);
  const next = run({ ...eve, pill: eve.pill + 5 }, 540, (m) => day(m + 1380), b);
  const r = rng(i * 77 + 5);
  const own = () => 0.92 + 0.16 * r();
  const v = { morning: eight.cortisol * CORTISOL * own(), acth: eight.acth * ACTH * own(), midnight: start.cortisol * CORTISOL * own(), tablet: next.cortisol * CORTISOL * own() };
  cache.set(i, v);
  return v;
}
export const verdict = (e: Exam, v: number): 'low' | 'normal' | 'high' => {
  const [lo, hi] = EXAMS.find((q) => q[0] === e)![3];
  return v < lo ? 'low' : v > hi ? 'high' : 'normal';
};
