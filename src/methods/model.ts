/**
 * "Which method?": what somebody wants to know, and which of ten methods can tell them.
 * The eight methods of the lab "Convince the committee" (src/sims/grant) have the same facts and prices here.
 */
import { TOOLS, type Tool } from '../sims/grant/model';

export type Id = Tool | 'meg' | 'cell';
/** What a method must be able to do. Two methods can share this work. */
export const WANTS = ['activity', 'tissue', 'bundles', 'chemistry', 'cause', 'fast', 'place', 'deep', 'single'] as const;
/** What the people allow. Every method in a study must respect this. */
export const LIMITS = ['healthy', 'move', 'now', 'metal', 'cheap'] as const;
export type Want = (typeof WANTS)[number];
export type Limit = (typeof LIMITS)[number];
export type Need = Want | Limit;
const NEEDS: readonly string[] = [...WANTS, ...LIMITS];
export const isNeed = (x: string): x is Need => NEEDS.includes(x);

export interface Method {
  id: Id;
  name: string;
  lesson: string;
  /** Euros for one person, roughly. null = nobody does it only for a study */
  price: number | null;
  can: readonly Want[];
  allows: readonly Limit[];
  /** What you hold in your hands afterwards */
  gives: string;
  mind: string;
}
const same = (id: Tool): Pick<Method, 'id' | 'price'> => ({ id, price: TOOLS[id].price });
export const METHODS: Method[] = [
  { ...same('eeg'), name: 'EEG and ERP', lesson: '5.2', can: ['activity', 'fast'], allows: ['healthy', 'move', 'metal', 'cheap'], gives: 'a wave for every electrode, with the exact moment at which the brain answers', mind: 'Where the answer comes from is only a guess.' },
  { id: 'meg', name: 'MEG', lesson: '5.2', price: 600, can: ['activity', 'fast'], allows: ['healthy'], gives: 'waves as fast as in the EEG, and a somewhat better guess of the place', mind: 'There are few of these machines, and any metal disturbs them.' },
  { ...same('fmri'), name: 'fMRI', lesson: '5.4', can: ['activity', 'place', 'deep'], allows: ['healthy'], gives: 'a map of the whole brain with the places that needed more oxygen in one task than in another', mind: 'The blood comes seconds late, and active does not mean needed.' },
  { ...same('pet'), name: 'PET', lesson: '5.4', can: ['activity', 'chemistry', 'place', 'deep'], allows: ['metal'], gives: 'a map of where a tracer has collected: sugar, a receptor, or a protein that should not be there', mind: 'One picture takes minutes, and the tracer is slightly radioactive.' },
  { ...same('ct'), name: 'CT', lesson: '5.3', can: ['tissue', 'place', 'deep'], allows: ['now', 'metal'], gives: 'slices of the head in which bone and fresh blood are white', mind: 'X-rays, and grey and white matter look nearly the same.' },
  { ...same('mri'), name: 'MRI', lesson: '5.3', can: ['tissue', 'place', 'deep'], allows: ['healthy'], gives: 'slices as sharp as a drawing, with grey matter, white matter and fluid', mind: 'It shows how the brain is built, and not what it is doing.' },
  { ...same('dti'), name: 'DTI', lesson: '5.3', can: ['bundles', 'place', 'deep'], allows: ['healthy'], gives: 'the course of the large bundles of axons, reconstructed from the movement of water', mind: 'It gets lost where bundles cross, and it cannot tell in which direction a bundle sends.' },
  { ...same('tms'), name: 'TMS', lesson: '5.5', can: ['cause', 'fast', 'place'], allows: ['healthy', 'move'], gives: 'what gets worse, slower or twitches when you disturb a place for a moment', mind: 'Only at the surface, and never with epilepsy.' },
  { ...same('lesion'), name: 'Patients with lesions', lesson: '5.1', can: ['cause', 'place', 'deep'], allows: ['move', 'metal'], gives: 'what somebody cannot do any more without a place, and what still works', mind: 'Nobody chooses the place, and the brain has had time to adapt.' },
  { id: 'cell', name: 'Electrode at one cell', lesson: '5.2', price: null, can: ['activity', 'fast', 'place', 'deep', 'single'], allows: [], gives: 'every single action potential of a few neurons', mind: 'The skull has to be open. In people, it is only done when an operation is needed anyway, for example for epilepsy.' },
];
export const methodOf = (id: Id): Method => METHODS.find((m) => m.id === id)!;

/** Why a method is out */
const NO: Record<Need, string> = {
  activity: 'It does not show the brain at work.',
  tissue: 'It does not show how the tissue looks.',
  bundles: 'It does not show the bundles of axons.',
  chemistry: 'It knows nothing about single substances.',
  cause: 'It only watches. So it cannot show that a place is needed.',
  fast: 'It is too slow for a fraction of a second.',
  place: 'It can only guess the place.',
  deep: 'It does not reach deep places well.',
  single: 'It hears or sees thousands of cells at once.',
  healthy: 'You cannot do this to a healthy person only for a study.',
  move: 'One has to lie or sit still.',
  now: 'It takes too long, or it is not ready at night.',
  metal: 'Metal or a pacemaker makes it dangerous, or spoils the picture.',
  cheap: 'It costs more than 100 euros for each person.',
};
/** Exceptions with a better reason */
const WHY: Partial<Record<Id, Partial<Record<Need, string>>>> = {
  fmri: { fast: 'The blood comes seconds late.' },
  pet: { fast: 'One picture takes minutes.', healthy: 'The tracer is radioactive. For healthy people, there must be a very good reason.' },
  ct: { healthy: 'X-rays are not for curiosity.', activity: 'It shows tissue, and a dead brain looks much like a living one.' },
  mri: { activity: 'It shows how the brain is built. For the activity, the same machine works as fMRI.' },
  tms: { deep: 'The magnetic field fades after two or three centimetres.', metal: 'The pulse can heat or move metal, and it disturbs a pacemaker.', activity: 'It changes the activity instead of showing it.' },
  lesion: { fast: 'A lesion is there all the time. It cannot say when a place is needed.', healthy: 'These people are ill. You cannot plan a lesion.', activity: 'It shows what is missing, not what is active.', cheap: 'The search for the right patients takes months.' },
  cell: { healthy: 'Nobody opens a healthy skull for a study.', now: 'It needs an operation.', cheap: 'It needs an operation.', move: 'It needs an operation.', cause: 'It listens. Only if you send a current back, you change something.' },
};
export const why = (id: Id, need: Need): string => WHY[id]?.[need] ?? NO[need];

const has = (m: Method, n: Need): boolean => (m.can as readonly string[]).includes(n) || (m.allows as readonly string[]).includes(n);
export interface Verdict {
  method: Method;
  /** Needs that it does not meet, in the order in which they were asked */
  out: Need[];
}
/** All methods, the ones that fit first, and among the others those that miss least */
export function judge(needs: readonly Need[]): Verdict[] {
  return METHODS.map((method, i) => ({ method, i, out: needs.filter((n) => !has(method, n)) }))
    .sort((a, b) => a.out.length - b.out.length || a.i - b.i)
    .map(({ method, out }) => ({ method, out }));
}
export interface Team {
  two: [Method, Method];
  /** What each of the two is there for */
  jobs: [Want[], Want[]];
}
/** What is wanted, who is allowed with these people, and whether a method does a part of the work */
function sort(needs: readonly Need[]) {
  const wants = needs.filter((n): n is Want => (WANTS as readonly string[]).includes(n));
  const limits = needs.filter((n) => !wants.includes(n as Want));
  const whats = wants.filter((w) => WHAT.includes(w));
  const free = METHODS.filter((m) => limits.every((l) => has(m, l)));
  const does = (m: Method, w: Want) => has(m, w) && (!whats.length || whats.some((x) => has(m, x)));
  return { wants, free, does };
}
/** A wish that nobody can fulfil together with the others, however many methods share the work */
export function obstacle(needs: readonly Need[]): Want | null {
  const { wants, free, does } = sort(needs);
  return wants.find((w) => !free.some((m) => does(m, w))) ?? null;
}
const WHAT: readonly Want[] = ['activity', 'tissue', 'bundles', 'chemistry', 'cause'];
/**
 * Two methods that together do what no single one can. Both must be allowed with these people. The cheapest pair.
 * A place or a moment only counts when it belongs to something that was asked for: a coil hits a place exactly, but
 * this does not say which place is active.
 */
export function team(needs: readonly Need[]): Team | null {
  const { wants, free, does } = sort(needs);
  let best: Team | null = null;
  let low = Infinity;
  for (const [i, a] of free.entries())
    for (const b of free.slice(i + 1)) {
      if (!wants.every((w) => does(a, w) || does(b, w))) continue;
      const cost = (a.price ?? 9000) + (b.price ?? 9000);
      if (cost >= low) continue;
      low = cost;
      best = { two: [a, b], jobs: [wants.filter((w) => does(a, w) && !does(b, w)), wants.filter((w) => does(b, w) && !does(a, w))] };
    }
  return best;
}

export const GROUPS: { ask: string; list: { id: Need; name: string; hint: string }[] }[] = [
  {
    ask: 'What do you want to know?',
    list: [
      { id: 'activity', name: 'What is the brain doing?', hint: 'activity during a task' },
      { id: 'tissue', name: 'What does it look like?', hint: 'size, bleeding, a tumour' },
      { id: 'bundles', name: 'What is connected?', hint: 'bundles of axons' },
      { id: 'chemistry', name: 'Where is a certain substance?', hint: 'dopamine receptors, amyloid' },
      { id: 'cause', name: 'Is a place really needed?', hint: 'cause, not only together' },
    ],
  },
  {
    ask: 'How exactly?',
    list: [
      { id: 'fast', name: 'To a fraction of a second', hint: 'what comes first?' },
      { id: 'place', name: 'To a few millimetres or centimetres', hint: 'where?' },
      { id: 'deep', name: 'Also deep in the brain', hint: 'hippocampus, amygdala' },
      { id: 'single', name: 'Single cells', hint: 'every action potential' },
    ],
  },
  {
    ask: 'With whom, and with what money?',
    list: [
      { id: 'healthy', name: 'Healthy volunteers', hint: 'no radiation, no operation' },
      { id: 'move', name: 'People who cannot lie still', hint: 'babies, sport' },
      { id: 'now', name: 'An emergency', hint: 'an answer in minutes' },
      { id: 'metal', name: 'Somebody with a pacemaker', hint: 'or metal in the body' },
      { id: 'cheap', name: 'Hardly any money', hint: 'under 100 euros each' },
    ],
  },
];
export const nameOf = (n: Need): string => GROUPS.flatMap((g) => g.list).find((x) => x.id === n)!.name;
/** A job in a sentence: "EEG for the time" */
export const JOB: Record<Want, string> = {
  activity: 'the activity', tissue: 'the shape', bundles: 'the connections', chemistry: 'the substance', cause: 'the question whether it is needed', fast: 'the time', place: 'the place', deep: 'the depth', single: 'the single cells',
};

/** Real questions to start with */
export const EXAMPLES: { ask: string; needs: Need[]; note: string }[] = [
  { ask: 'When does the brain notice that a word does not fit?', needs: ['activity', 'fast', 'healthy'], note: 'After about 400 milliseconds. This is the N400, and it was found with EEG in 1980.' },
  { ask: 'Which area answers to faces, and when?', needs: ['activity', 'fast', 'place', 'healthy'], note: 'Two questions in one. fMRI found the place, the fusiform face area. EEG and MEG found the time, 170 milliseconds.' },
  { ask: 'Is Broca’s area needed for finding a word?', needs: ['cause', 'place'], note: 'Broca had only patients. Today, one can also disturb the place for a moment with a magnetic coil.' },
  { ask: 'A man with a pacemaker had a fall. Is there blood in his head?', needs: ['tissue', 'metal', 'now'], note: 'Every hospital does this with a CT, day and night.' },
  { ask: 'Do heavy smokers have fewer free dopamine receptors?', needs: ['chemistry', 'deep'], note: 'You need a tracer that sits on these receptors.' },
  { ask: 'Does one cell answer to one famous face?', needs: ['activity', 'single'], note: 'Such cells were found in 2005, in patients who had electrodes in the brain because of their epilepsy.' },
  { ask: 'Does a baby hear the difference between “ba” and “pa”?', needs: ['activity', 'move', 'healthy'], note: 'Newborns do. It takes a cap with electrodes, a loudspeaker and a lap.' },
];
