/** Six invented people come to the emergency room. Which scan, and what does it show? */
import type { Scan, Spot } from '../shared/brain/head-slice';

export type Answer = 'bleeding' | 'clot' | 'tumour' | 'patches' | 'nothing';
export const ANSWERS: [Answer, string][] = [
  ['bleeding', 'A bleeding'],
  ['clot', 'A blocked artery'],
  ['tumour', 'A tumour'],
  ['patches', 'Inflamed patches'],
  ['nothing', 'Nothing serious'],
];
export const SCAN_NAME: Record<Scan, string> = { ct: 'CT', t1: 'MRI, T1', t2: 'MRI, T2', diffusion: 'MRI, diffusion' };

export interface Case {
  who: string;
  story: string;
  spots: Spot[];
  crack?: { at: [number, number]; wide: number };
  right: Answer;
  /** Every minute counts */
  urgent: boolean;
  /** Something that must not go near a magnet */
  metal?: string;
  /** What there was to see, whatever the student ordered */
  truth: string;
  /** One line for a person who took a wrong or a slow way */
  better: string;
  /** Height of the slice to begin with, in mm */
  z: number;
}

export const CASES: Case[] = [
  {
    who: 'Ria, 71',
    story: 'An hour ago she suddenly could not find her words any more. Her blood pressure has been high for years.',
    spots: [
      { tissue: 'swelling', at: [-29, -4, 12], size: [19, 23, 19], rough: 0.4, push: 4, inside: true },
      { tissue: 'blood', at: [-28, -4, 12], size: [14, 18, 15], rough: 0.5 },
    ],
    right: 'bleeding',
    urgent: true,
    truth: 'A small artery has burst deep in the left hemisphere. On CT, fresh blood is bright. A drug that dissolves clots would have been a disaster for her.',
    better: 'CT is enough here, and it takes five minutes.',
    z: 28,
  },
  {
    who: 'Samir, 66',
    story: 'An hour ago he suddenly could not find his words any more. He has an irregular heartbeat.',
    spots: [{ tissue: 'fresh', at: [-50, 2, 20], size: [21, 30, 24], rough: 0.8, inside: true }],
    right: 'clot',
    urgent: true,
    truth: 'A clot from the heart blocks an artery of the left hemisphere. In the first hours, CT shows nothing, and that is the answer you need: no blood, so you may dissolve the clot. Only the diffusion picture shows the dying tissue so early.',
    better: 'The same story as Ria, and the opposite treatment. Start with CT, because it rules out a bleeding in five minutes.',
    z: 28,
  },
  {
    who: 'Jonas, 24',
    story: 'He fell off his bicycle at midnight, without a helmet. First he was talking normally. Now he gets more and more sleepy.',
    spots: [{ tissue: 'blood', at: [77, -8, 26], size: [25, 36, 30], push: 11 }],
    crack: { at: [73, -22], wide: 1.7 },
    right: 'bleeding',
    urgent: true,
    truth: 'The bone is broken and an artery under it bleeds. The blood has the shape of a lens and pushes the whole brain to the other side. A surgeon has to open the skull now.',
    better: 'After an accident it is always CT first: it shows bone and blood, and it is quick.',
    z: 12,
  },
  {
    who: 'Lena, 29',
    story: 'Her left hand has been tingling for a week. Two years ago she saw badly with one eye for a month, and then it went away by itself.',
    spots: [
      { tissue: 'patch', at: [19, 18, 25], size: [6, 9, 6], rough: 0.4, inside: true },
      { tissue: 'patch', at: [-17, 6, 26], size: [5, 8, 6], rough: 0.4, inside: true },
      { tissue: 'patch', at: [25, -32, 22], size: [7, 7, 6], rough: 0.4, inside: true },
      { tissue: 'patch', at: [-28, -34, 28], size: [6, 9, 7], rough: 0.4, inside: true },
      { tissue: 'patch', at: [27, -10, 38], size: [6, 7, 6], rough: 0.4, inside: true },
      { tissue: 'patch', at: [-24, 12, 40], size: [6, 6, 6], rough: 0.4, inside: true },
    ],
    right: 'patches',
    urgent: false,
    truth: 'Several places in the white matter are inflamed and have lost their myelin. Together with her story, it points to multiple sclerosis.',
    better: 'This is work for MRI. On CT you do not see the patches, and she would have had the radiation for nothing.',
    z: 8,
  },
  {
    who: 'Tom, 52',
    story: 'He works with metal. Tonight he had a seizure, the first in his life. For weeks he has had headaches in the morning. His right eye is red since a splinter flew into it.',
    spots: [
      { tissue: 'swelling', at: [31, 32, 24], size: [27, 27, 25], rough: 0.9, push: 7, inside: true },
      { tissue: 'tumour', at: [32, 33, 24], size: [14, 15, 14], rough: 0.4 },
    ],
    right: 'tumour',
    urgent: false,
    metal: 'There may be a steel splinter in his eye. The magnet would pull at it. Did you ask him about metal?',
    truth: 'A tumour in the right frontal lobe, with a lot of swelling around it. The swelling is dark on CT and takes the space of healthy brain.',
    better: 'No MRI before you know that there is no metal in the eye.',
    z: 4,
  },
  {
    who: 'Aylin, 20',
    story: 'In the evening her head hurts on both sides, since the exams began. She sleeps five hours. The examination is completely normal. Her father wants a scan.',
    spots: [{ tissue: 'fluid', at: [40, 26, -14], size: [11, 13, 11], push: 3 }],
    right: 'nothing',
    urgent: false,
    truth: 'A tension headache. She needs sleep, not a scan.',
    better: '',
    z: 28,
  },
];

/** Minutes until you have the picture. The first MRI takes longer: questions about metal, and a long corridor. */
export const minutes = (scan: Scan, before: Scan[]): number => (scan === 'ct' ? 5 : (before.some((s) => s !== 'ct') ? 0 : 30) + (scan === 'diffusion' ? 3 : 8));
export const spent = (list: Scan[]): number => list.reduce((m, s, i) => m + minutes(s, list.slice(0, i)), 0);

export interface Verdict {
  ok: boolean;
  text: string;
}
export function judge(c: Case, answer: Answer, list: Scan[]): Verdict {
  const ok = answer === c.right;
  const m = spent(list);
  const parts: string[] = [];
  if (c.right === 'nothing') {
    if (!ok) parts.push('There is nothing here that explains her headache.');
    parts.push(c.truth);
    if (list.length)
      parts.push(
        list.some((s) => s !== 'ct')
          ? 'What you found is a harmless pocket of fluid. She was born with it, and it does nothing. But now she will worry about it. Around one in forty healthy people has something in their brain that nobody was looking for.'
          : 'And she got X-rays for it.',
      );
    else parts.push('You did not need a picture to know this. Well done.');
    return { ok, text: parts.join(' ') };
  }
  parts.push(c.truth);
  if (!list.length) parts.push(ok ? 'You were right, but you guessed. Would you treat somebody on a guess?' : 'You did not even look.');
  else if (!ok || (c.urgent && m > 15) || (c.right === 'patches' && list.includes('ct'))) parts.push(c.better);
  if (c.urgent && m > 15) parts.push(`You needed ${m} minutes.`);
  return { ok, text: parts.join(' ') };
}
