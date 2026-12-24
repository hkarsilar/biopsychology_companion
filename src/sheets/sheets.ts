import { chapters } from '../data/chapters';

/** The cheat sheets: one printable A4 page for each chapter of the course. The pages themselves are drawn in src/sheets/pages. */
export interface Sheet {
  n: number;
  /** The chapter that it belongs to, and the address of the sheet */
  slug: string;
  title: string;
  /** The one thing to take away */
  idea: string;
  colour: string;
  /** What is on it, for the overview */
  has: string;
  /** No capybara: chapter 9 stays calm */
  calm?: boolean;
}

export const SHEETS: Sheet[] = [
  {
    n: 1,
    slug: 'foundations',
    title: 'Five answers and simple rules',
    idea: 'One behaviour has five true explanations. And many simple parts can do together what none of them can do alone.',
    colour: '#1f7050',
    has: 'the five kinds of explanation, eight levels, emergence, how a rule gets its number, and how spots and stripes are made',
  },
  {
    n: 2,
    slug: 'neuron',
    title: 'From a nudge to a spike to the next cell',
    idea: 'Ions run down their gradients through doors that open and close. Everything else in this chapter follows from that.',
    colour: '#5f3dc4',
    has: 'the action potential in six steps, the ions at rest, myelin, the synapse step by step, summation, and where drugs work',
  },
  {
    n: 3,
    slug: 'networks',
    title: 'Neurons as voters',
    idea: 'Add up the inputs and compare them with a threshold. Enough of these units, well trained, can read.',
    colour: '#0f6a86',
    has: 'a neuron as a sum with a threshold, AND, OR, NOT and XOR, the learning rule with an example, codes, and Marr’s three levels',
  },
  {
    n: 4,
    slug: 'anatomy',
    title: 'A map of the nervous system',
    idea: 'Know the words for directions, the five divisions and the places where cables cross, and you can find any damage.',
    colour: '#9c3f2a',
    has: 'directions and cuts, the five divisions, lobes and deep structures, the two pedals of the body, blood, the cables of the cord, and aphasias',
  },
  {
    n: 5,
    slug: 'methods',
    title: 'How we know',
    idea: 'No method sees everything. First the question, then the method, and always a good comparison.',
    colour: '#3f5385',
    has: 'the map of time and size, all eight methods in one table, subtraction, false alarms, and which method can show a cause',
  },
  {
    n: 6,
    slug: 'vision',
    title: 'From light to faces',
    idea: 'The eye does not send a picture. It sends differences, and the brain asks what they mean and what to do.',
    colour: '#8a5200',
    has: 'the visual pathway with every cut, rods and cones, one photon step by step, receptive fields, colour, and the two streams',
  },
  {
    n: 7,
    slug: 'touch',
    title: 'From the skin to the map',
    idea: 'Four receptors, two ways up, one map of the body that never stops changing.',
    colour: '#a3325f',
    has: 'the four receptors, nerve fibres and their speed, the two pathways with a guide to the damage, S1 and S2, maps that change, and pain',
  },
  {
    n: 8,
    slug: 'emotion',
    title: 'Body, alarm and choice',
    idea: 'An emotion has a body. The body has two alarms, and without feelings it is hard to choose even a lunch.',
    colour: '#b4430f',
    has: 'three theories of emotion, the two alarms, the HPA loop with its brake, how a fear is learned, and why decisions need feelings',
  },
  {
    n: 9,
    slug: 'depression',
    title: 'Depression: many roads, one loop',
    idea: 'There is no single cause. The parts push each other, so there are many places to get in and help.',
    colour: '#33658a',
    has: 'the counting rule, the courses over the years, the loop with its eight parts, what each treatment does, and how to read a trial',
    calm: true,
  },
];

/** The address of a lesson, from its number */
export function lessonPath(n: string): string {
  for (const c of chapters) for (const l of c.lessons) if (l.n === n) return `/chapters/${c.slug}/${l.slug}/`;
  throw new Error(`There is no lesson ${n}`);
}
