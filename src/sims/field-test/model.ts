import { inField, nameOf, sees, toPupils, type Side, type Site } from '../cut-the-pathway/model';

/** Invented patients for the field test. Each has at most one lesion. */
export interface Patient {
  id: string;
  who: string;
  says: string;
  site: Site | null;
  why: string;
}
export const PATIENTS: Patient[] = [
  {
    id: 'door',
    who: 'Ruud, 44, drives a lorry',
    says: 'I hit the gatepost twice this month. Once on the left and once on the right. And my wedding ring does not fit any more.',
    site: 'chiasm',
    why: 'Under the chiasm sits the pituitary gland. A tumour there grows upwards and presses on the crossing fibres first. It can also make too much growth hormone, and then the fingers get thicker. With both eyes open, Ruud hardly noticed anything, because only the far sides were gone.',
  },
  {
    id: 'left-eye',
    who: 'Mrs. de Wit, 71',
    says: 'My left eye has been bad since Sunday. I have covered it, but I still see only half of every face.',
    site: 'v1R',
    why: 'Many people say “my left eye” when they mean “everything on my left”. The trick is to test each eye alone. The same half is missing in both, so it must be behind the chiasm, on the right side. The very centre is spared and the pupils react, so it is the cortex: a stroke.',
  },
  {
    id: 'one-eye',
    who: 'Noor, 26',
    says: 'My right eye hurts when I move it. Since yesterday, there is only fog in it.',
    site: 'nerveR',
    why: 'Only one eye is affected, so the problem lies before the chiasm. An inflamed optic nerve hurts when the eye moves. It often gets better within weeks. But it can be the first sign of multiple sclerosis, so Noor needs a brain scan.',
  },
  {
    id: 'cupboard',
    who: 'Tomas, 33',
    says: 'Since my epilepsy operation I have no more seizures. But I keep hitting my head on open cupboards. Always on the right.',
    site: 'meyerL',
    why: 'To stop the seizures, a part of the left temporal lobe was taken out. The fibres for the upper half of the view make a loop through this lobe before they turn back. Surgeons know this, and they try to go around it.',
  },
  {
    id: 'dog',
    who: 'Mr. Okafor, 66',
    says: 'I trip over my own dog. She is a good dog. She always walks on my left.',
    site: 'parietalR',
    why: 'The lower left quarter is missing in both eyes. The fibres for the lower half of the view run straight back through the parietal lobe, here on the right side.',
  },
  {
    id: 'reading',
    who: 'Ilse, 58, a teacher',
    says: 'I can read every word. But then I cannot find the next one.',
    site: 'tractL',
    why: 'We read from left to right, so the next word is always in the right half. It is missing in both eyes, and right up to the centre. The pupils do not react to light from this side either. So the fibres are cut before the thalamus, in the left optic tract.',
  },
  {
    id: 'hole',
    who: 'Lena, 19, first-year student',
    says: 'There is a hole in my left eye! I read about it yesterday, and then I looked for it, and it is really there!',
    site: null,
    why: 'There is a hole, about 15 degrees to the left of the centre. It is the blind spot, and everybody has one in each eye. Lena is fine. This happens to many students in their first year.',
  },
];

/** Places that the machine tests in one eye */
export function grid(eye: Side): [number, number][] {
  const m = eye === 'R' ? 1 : -1;
  const p: [number, number][] = [];
  for (const [r, n] of [[3, 4], [13, 8], [27, 12], [45, 12], [68, 12]])
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
      if (inField(eye, x * 1.06, y * 1.06)) p.push([x, y]);
    }
  p.push([15.5 * m, -1.5]);
  return p;
}
export const answers = (p: Patient, eye: Side, x: number, y: number): boolean => sees(eye, x, y, new Set(p.site ? [p.site] : []));

/** Do the pupils react to light from the left and from the right? */
export function pupils(p: Patient): { left: boolean; right: boolean } {
  const cuts = new Set(p.site ? [p.site] : []);
  const f = (x: number) => (['L', 'R'] as Side[]).some((e) => toPupils(e, x, 12, cuts) && toPupils(e, x, -12, cuts));
  return { left: f(-25), right: f(25) };
}
export type Verdict = 'right' | 'close' | 'wrong';
/** `close`: the same part of the field would be missing, but the place is another one */
export function judge(p: Patient, answer: Site | null): Verdict {
  if (answer === p.site) return 'right';
  const base = (s: Site | null) => nameOf(new Set(s ? [s] : [])).word.replace(' with macular sparing', '');
  return base(answer) === base(p.site) && (p.site === null || !p.site.startsWith('nerve')) ? 'close' : 'wrong';
}
