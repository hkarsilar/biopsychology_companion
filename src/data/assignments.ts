/**
 * The six portfolio assignments of the course, and where to practise the same skill on this site.
 *
 * The rule for this file: every practice uses OTHER content than the assignment itself. The site
 * never does an assignment, or a part of one, for a student. Instructions, deadlines and the
 * official word are on Brightspace.
 */

export interface Practice {
  /** Title shown on the card */
  what: string;
  /** Lab slug, or an address inside the site for a tool */
  lab?: string;
  path?: string;
  /** Why it helps, one sentence */
  why: string;
}

export interface Assignment {
  id: string;
  /** As it is called in the course guide */
  title: string;
  /** The class it belongs to, from src/data/schedule.ts */
  class: number;
  chapter: string;
  /** The skill, in plain words */
  skill: string;
  /** Lessons to read first */
  lessons: string[];
  practice: Practice[];
  /** How the practice differs from the assignment */
  different: string;
}

export const assignments: Assignment[] = [
  {
    id: 'cellular-automaton',
    title: 'Cellular Automaton assignment',
    class: 1,
    chapter: 'foundations',
    skill: 'Follow a rule for each cell, row after row, and see a pattern appear that no rule mentions.',
    lessons: ['1.2', '1.3'],
    practice: [
      { what: 'Row by row', lab: 'row-by-row', why: 'The same work with a pencil: draw the rows, and see the reason for every cell that is wrong.' },
      { what: 'Cellular automaton lab', lab: 'cellular-automaton', why: 'Run a rule for a hundred rows, point at any cell, and find the few rules that stay interesting.' },
      { what: 'Zoom through the levels', lab: 'level-zoom', why: 'For the part about emergence: the same event, described at eight levels.' },
    ],
    different: 'Both use other rules than the one you get, and the lab never shows the hand-drawn grid that you hand in.',
  },
  {
    id: 'neurophysiology',
    title: 'Neurophysiology Case Study',
    class: 3,
    chapter: 'neuron',
    skill: 'Read what happens to an animal or a person, and say which step of the signal is broken.',
    lessons: ['2.3', '2.4', '2.5', '2.7'],
    practice: [
      { what: 'Action potential lab', lab: 'action-potential', why: 'Block sodium or potassium channels yourself and see exactly which part of the spike disappears.' },
      { what: 'Synapse in motion', lab: 'synapse', why: 'Step through the synapse and compare each drug with the same synapse without it.' },
      { what: 'The nerve clinic', lab: 'nerve-clinic', why: 'Reasoning from a symptom back to the place that causes it, with twelve patients.' },
      { what: 'Case files', path: '/cases/', why: 'Real patients whose signals broke, each with what it teaches.' },
    ],
    different: 'The lab and the case files use other substances and other patients than your case.',
  },
  {
    id: 'network-workbook',
    title: 'Neural Network Workbook',
    class: 5,
    chapter: 'networks',
    skill: 'Work out by hand what a small network of neurons does with its weights and thresholds.',
    lessons: ['3.2', '3.3'],
    practice: [
      { what: 'Practice: work it out', lab: 'net-practice', why: 'An endless supply of small networks to calculate, with a hint that fits your mistake.' },
      { what: 'Logic with one neuron', lab: 'logic-neuron', why: 'Find weights and a threshold for AND, OR and NOT, and meet the task that one neuron cannot do.' },
      { what: 'A hidden layer', lab: 'xor', why: 'Build the network that solves it after all, and see what the hidden units stand for.' },
    ],
    different: 'Every problem is made up fresh from a number, so the networks are not the ones in your workbook.',
  },
  {
    id: 'neuroanatomy',
    title: 'Neuroanatomy assignment',
    class: 7,
    chapter: 'anatomy',
    skill: 'Find parts of the brain and say where they are, in the words of anatomy.',
    lessons: ['4.2', '4.5', '4.7'],
    practice: [
      { what: 'Slice the brain', lab: 'brain-slicer', why: 'Cut a brain in three directions and play hide and seek with fourteen parts.' },
      { what: 'Brain atlas', path: '/atlas/', why: 'Every part in three dimensions, with what it does and what it is connected to.' },
      { what: 'Flashcards', path: '/toolbox/flashcards/', why: 'Point at the part on a picture; the ones you find hard come back sooner.' },
      { what: 'Cheat sheet 4', path: '/toolbox/sheets/anatomy/', why: 'The whole map on one page, also with gaps to fill in.' },
    ],
    different: 'Other slices, other parts to find, and no answers to the questions on your sheet.',
  },
  {
    id: 'journal-article',
    title: 'Journal Article assignment',
    class: 8,
    chapter: 'methods',
    skill: 'Read a study and judge what its method and its comparison can really show.',
    lessons: ['5.4', '5.6'],
    practice: [
      { what: 'A minus B', lab: 'a-minus-b', why: 'Every brain picture is a difference: choose the two tasks and see what the picture then means.' },
      { what: 'The dead salmon', lab: 'dead-salmon', why: 'Set the rule that decides which voxels get a colour, and see how a dead fish lights up.' },
      { what: 'Which method?', path: '/toolbox/method/', why: 'Say what you want to know, and see which methods cannot tell you, with the reason.' },
      { what: 'The committee', lab: 'grant', why: 'Plan a study yourself and read what a critical reader says about it.' },
    ],
    different: 'Other studies and other questions than the article that you have to read.',
  },
  {
    id: 'functional-neuroanatomy',
    title: 'Functional Neuroanatomy assignment',
    class: 9,
    chapter: 'anatomy',
    skill: 'Go from what a person can no longer do to the place in the brain that explains it.',
    lessons: ['4.6', '4.7', '4.8', '4.9'],
    practice: [
      { what: 'Neuro detective', path: '/toolbox/detective/', why: 'Examine a patient at the bedside, cross out places, and find the damage.' },
      { what: 'Where is the lesion?', path: '/toolbox/where/', why: 'The other way round: mark what fails, and see which place would explain it.' },
      { what: 'Lesion lab', lab: 'lesion-lab', why: 'Take one deep structure away and predict which of seven tests will fail.' },
      { what: 'Case files', path: '/cases/', why: 'Thirty-two people whose damage taught us something, each with the place marked.' },
    ],
    different: 'All patients here are other people than the ones in your vignettes.',
  },
];
