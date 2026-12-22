/** Two tasks, two pictures, one difference. Tasks are made of steps, and each step needs some areas. */

export type Step = 'seeing' | 'faces' | 'places' | 'letters' | 'hearing' | 'meaning' | 'speaking' | 'searching' | 'fingers' | 'daydreaming';
export const STEP_NAME: Record<Step, string> = {
  seeing: 'seeing',
  faces: 'recognising faces',
  places: 'recognising places',
  letters: 'reading letters',
  hearing: 'hearing',
  meaning: 'understanding words',
  speaking: 'moving the mouth',
  searching: 'searching for a word',
  fingers: 'moving the fingers',
  daydreaming: 'letting the mind wander',
};
/** Extra blood flow in each area, 0 to 1. 'middle' is the inner side of the prefrontal cortex. */
export const NEEDS: Record<Step, Record<string, number>> = {
  seeing: { v1: 1, 'visual-association': 0.85, v4: 0.4 },
  faces: { fusiform: 1 },
  places: { parahippocampal: 1 },
  letters: { fusiform: 0.55, 'inferior-parietal': 0.35 },
  hearing: { auditory: 1, wernicke: 0.15 },
  meaning: { wernicke: 0.9, temporal: 0.55 },
  speaking: { motor: 0.8, somatosensory: 0.5, premotor: 0.4, sma: 0.7, broca: 0.4, cerebellum: 0.5 },
  searching: { broca: 0.75, prefrontal: 0.8, 'anterior-cingulate': 0.9 },
  fingers: { motor: 1, somatosensory: 0.8, sma: 0.75, premotor: 0.4, cerebellum: 0.7 },
  daydreaming: { 'posterior-cingulate': 1, middle: 0.8, 'inferior-parietal': 0.7 },
};

export type Task = 'cross' | 'faces' | 'houses' | 'beeps' | 'words' | 'read' | 'aloud' | 'verb' | 'tap';
export const TASKS: Record<Task, { name: string; steps: Partial<Record<Step, number>> }> = {
  cross: { name: 'Look at a small cross', steps: { daydreaming: 1 } },
  faces: { name: 'Look at photos of faces', steps: { seeing: 1, faces: 1, daydreaming: 0.2 } },
  houses: { name: 'Look at photos of houses', steps: { seeing: 1, places: 1, daydreaming: 0.2 } },
  beeps: { name: 'Listen to beeps', steps: { hearing: 1, daydreaming: 0.4 } },
  words: { name: 'Listen to words', steps: { hearing: 1, meaning: 1, daydreaming: 0.3 } },
  read: { name: 'Read words silently', steps: { seeing: 1, letters: 1, meaning: 1, daydreaming: 0.2 } },
  aloud: { name: 'Read words aloud', steps: { seeing: 1, letters: 1, meaning: 1, speaking: 1, hearing: 1, daydreaming: 0.1 } },
  verb: { name: 'Read “cake”, say “eat”', steps: { seeing: 1, letters: 1, meaning: 1, speaking: 1, hearing: 1, searching: 1 } },
  tap: { name: 'Tap with your fingers', steps: { fingers: 1, daydreaming: 0.4 } },
};

export type Flow = Record<string, number>;
export function flow(task: Task): Flow {
  const out: Flow = {};
  for (const [s, k] of Object.entries(TASKS[task].steps) as [Step, number][])
    for (const [area, v] of Object.entries(NEEDS[s])) out[area] = Math.min(1.2, (out[area] ?? 0) + v * k);
  return out;
}
export function minus(a: Task, b: Task): Flow {
  const [x, y] = [flow(a), flow(b)];
  const out: Flow = {};
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
    const d = (x[k] ?? 0) - (y[k] ?? 0);
    if (Math.abs(d) > 1e-9) out[k] = d;
  }
  return out;
}
/** What is left of the steps: in both, only in A, or only in B */
export function steps(a: Task, b: Task): { step: Step; where: 'both' | 'a' | 'b' }[] {
  const [x, y] = [TASKS[a].steps, TASKS[b].steps];
  return (Object.keys(STEP_NAME) as Step[])
    .filter((s) => (x[s] ?? 0) > 0.25 || (y[s] ?? 0) > 0.25)
    .map((step) => {
      const d = (x[step] ?? 0) - (y[step] ?? 0);
      return { step, where: Math.abs(d) < 0.25 ? 'both' : d > 0 ? 'a' : 'b' };
    });
}

export interface Mission {
  ask: string;
  /** The step that must be left over in A, alone */
  step: Step;
  done: string;
}
export const MISSIONS: Mission[] = [
  { ask: 'Which area recognises faces?', step: 'faces', done: 'Seeing is the same in both, so it is gone. The fusiform gyrus is left. (In blue, you even get the area for places as a present.)' },
  { ask: 'Which areas understand words, apart from hearing them?', step: 'meaning', done: 'Beeps are sound without meaning. What is left is Wernicke’s area and the temporal lobe.' },
  { ask: 'Which areas search for a fitting word?', step: 'searching', done: 'Reading, moving the mouth and hearing your own voice are all the same. Left over: Broca’s area, the prefrontal cortex and the anterior cingulate.' },
  { ask: 'What does a brain do that has nothing to do?', step: 'daydreaming', done: 'With the most boring task as A, a network appears that is busier at rest than at work. It was discovered by accident, because it kept showing up in blue. It is called the default mode network.' },
];
/** Is only the wanted step left over in A? */
export function solved(m: Mission, a: Task, b: Task): boolean {
  if (a === b) return false;
  const left = steps(a, b).filter((s) => s.where === 'a');
  return left.length === 1 && left[0].step === m.step;
}
