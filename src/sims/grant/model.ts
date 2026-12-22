/** Plan a study: a method and a comparison. The committee knows what each method can do, and says what is missing. */
export type Tool = 'eeg' | 'fmri' | 'pet' | 'ct' | 'mri' | 'dti' | 'tms' | 'lesion';
interface ToolInfo {
  name: string;
  /** Price of one person, in euros */
  price: number;
  fast?: boolean;
  place?: boolean;
  deep?: boolean;
  cause?: boolean;
  activity?: boolean;
  chemistry?: boolean;
  tissue?: boolean;
  bundles?: boolean;
  /** Works in minutes, also at night */
  now?: boolean;
  /** Works with people who do not lie still */
  move?: boolean;
  rays?: boolean;
}
export const TOOLS: Record<Tool, ToolInfo> = {
  eeg: { name: 'EEG', price: 50, fast: true, activity: true, move: true },
  fmri: { name: 'fMRI', price: 500, place: true, deep: true, activity: true },
  pet: { name: 'PET', price: 2000, place: true, deep: true, activity: true, chemistry: true, rays: true },
  ct: { name: 'CT', price: 200, place: true, deep: true, tissue: true, now: true, rays: true },
  mri: { name: 'MRI', price: 400, place: true, deep: true, tissue: true },
  dti: { name: 'DTI', price: 400, place: true, deep: true, bundles: true },
  tms: { name: 'TMS', price: 150, fast: true, place: true, cause: true, move: true },
  lesion: { name: 'Patients with lesions', price: 300, place: true, deep: true, cause: true, move: true },
};

export type Need = 'fast' | 'place' | 'deep' | 'cause' | 'activity' | 'chemistry' | 'tissue' | 'bundles' | 'now' | 'move' | 'noRays';
/** What the committee says when a need is not met */
const MISSING: Record<Need, (t: string) => string> = {
  fast: (t) => `You ask about fractions of a second. ${t} is far too slow for that.`,
  place: (t) => `You ask where, and ${t} can only guess the place.`,
  deep: (t) => `The area lies deep in the brain. ${t} does not get there.`,
  cause: (t) => `${t} shows that an area is active or looks different. You ask whether it is needed. For that, something has to be switched off.`,
  activity: (t) => `You want to see the brain at work. ${t} does not show activity.`,
  chemistry: (t) => `${t} knows nothing about dopamine. You need something that sticks to its receptors.`,
  tissue: (t) => `You want to know whether something is there that should not be there. ${t} does not show this.`,
  bundles: (t) => `${t} does not show where the bundles of axons run.`,
  now: (t) => `${t} takes much too long. This person may be dying.`,
  move: (t) => `They have to lie still in a tube for half an hour. Have you ever met one of them? ${t} will not work.`,
  noRays: (t) => `${t} uses radiation. You cannot do this to them just for a study.`,
};

export interface Question {
  who: string;
  ask: string;
  needs: Need[];
  /** Three ways to compare; the first is the good one, the element mixes them */
  compare: { text: string; ok: boolean; why: string }[];
  win: string;
}
export const QUESTIONS: Question[] = [
  {
    who: 'A baby lab',
    ask: 'Do babies of six months notice within half a second when a familiar melody goes wrong?',
    needs: ['fast', 'activity', 'move', 'noRays'],
    compare: [
      { text: 'The same last note, once after the right melody and once after another one', ok: true, why: 'The sound itself is the same. Only what the baby expects is different.' },
      { text: 'Melody against silence', ok: false, why: 'Then you only show that babies can hear.' },
      { text: 'Babies against their parents', ok: false, why: 'They differ in everything: skull, age, patience.' },
    ],
    win: 'A cap with electrodes, a loudspeaker, and a mother’s lap. This is how much of what we know about babies was found.',
  },
  {
    who: 'A company',
    ask: 'Does our new tablet reach the dopamine receptors in the striatum?',
    needs: ['chemistry', 'deep'],
    compare: [
      { text: 'The same people, once with the tablet and once with an empty one', ok: true, why: 'Each person is their own comparison.' },
      { text: 'Before the tablet and one year later', ok: false, why: 'In a year, a lot of other things happen too.' },
      { text: 'Patients with the tablet, healthy people without', ok: false, why: 'Then you do not know whether you see the tablet or the disease.' },
    ],
    win: 'Where the tablet sits, the tracer cannot sit. So the bright striatum gets darker, and you can count the occupied receptors.',
  },
  {
    who: 'The emergency room',
    ask: 'A woman fell from her horse an hour ago and is getting sleepy. Is she bleeding inside the skull?',
    needs: ['tissue', 'now'],
    compare: [
      { text: 'The left half of her brain with the right half', ok: true, why: 'Both halves should look alike. This is how doctors read such a picture.' },
      { text: 'Forty riders who did not fall', ok: false, why: 'It is one patient, and it is urgent.' },
      { text: 'A second scan next month', ok: false, why: 'Next month is too late.' },
    ],
    win: 'Two minutes, and you know. For a patient in danger, the radiation is a small price.',
  },
  {
    who: 'A sports scientist',
    ask: 'Is area MT needed to catch a ball, or does it only watch?',
    needs: ['cause'],
    compare: [
      { text: 'A pulse or damage in MT against one in another place', ok: true, why: 'Only then do you know that it is this place, and not the click or being ill.' },
      { text: 'Good players against bad players', ok: false, why: 'A correlation. Perhaps MT is different because they play so much.' },
      { text: 'Catching a ball against sitting still', ok: false, why: 'This shows which areas are busy, again.' },
    ],
    win: 'MT lies at the surface, so a coil can reach it. People with damage in this place are rare, but they would tell you the same.',
  },
  {
    who: 'A nutrition lab',
    ask: 'Which places in the brain, down to the deepest, respond more to photos of food when people are hungry?',
    needs: ['place', 'deep', 'activity', 'noRays'],
    compare: [
      { text: 'Food and other objects, once hungry and once after lunch', ok: true, why: 'The difference between two differences: what hunger adds, only for food.' },
      { text: 'Food against a black screen', ok: false, why: 'Then you find the visual cortex. We know where that is.' },
      { text: 'Slim people against heavy people', ok: false, why: 'That is a different question.' },
    ],
    win: 'Millimetres, all of the brain, no radiation, and the same people can come twice.',
  },
  {
    who: 'A circus school',
    ask: 'Do the connections between seeing and moving change when people learn to juggle for three months?',
    needs: ['bundles', 'noRays'],
    compare: [
      { text: 'Before and after, in a group that learns and in a group that waits', ok: true, why: 'Brains change anyway, and scanners do too. The group that waits shows you how much.' },
      { text: 'Before and after, only in the group that learns', ok: false, why: 'Perhaps they would have changed without juggling.' },
      { text: 'Jugglers from the circus against other people', ok: false, why: 'Perhaps they became jugglers because of their brains.' },
    ],
    win: 'It has been done, and the white matter did change a little, no matter how good people became.',
  },
  {
    who: 'A memory clinic',
    ask: 'Do people need the hippocampus to find their way in a town that they have known since childhood?',
    needs: ['cause', 'deep'],
    compare: [
      { text: 'Patients without a hippocampus, others with damage elsewhere, and healthy people', ok: true, why: 'Now you can say that it is this damage, and not just any damage.' },
      { text: 'Taxi drivers against bus drivers', ok: false, why: 'Interesting, but it does not show what is needed.' },
      { text: 'One patient, one afternoon', ok: false, why: 'Perhaps this person never found the way, even before.' },
    ],
    win: 'Such patients often find their way in the old town, and get lost in a new one. Only a lesion could show this.',
  },
];

export interface Review {
  method: string[];
  design: { ok: boolean; why: string };
  /** A cheaper method that would do as well */
  cheaper: Tool | null;
  ok: boolean;
}
export function missing(q: Question, tool: Tool): Need[] {
  const t = TOOLS[tool];
  return q.needs.filter((n) => (n === 'noRays' ? t.rays : !t[n]));
}
export const fine = (q: Question): Tool[] => (Object.keys(TOOLS) as Tool[]).filter((t) => !missing(q, t).length);
export function review(q: Question, tool: Tool, compare: number): Review {
  const gaps = missing(q, tool);
  const { ok, why } = q.compare[compare];
  const others = fine(q).filter((t) => TOOLS[t].price < TOOLS[tool].price * 0.6);
  return { method: gaps.map((n) => MISSING[n](tool === 'lesion' ? 'A lesion' : TOOLS[tool].name)), design: { ok, why }, cheaper: gaps.length ? null : (others[0] ?? null), ok: ok && !gaps.length };
}
