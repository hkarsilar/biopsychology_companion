/** Eight levels at which the same moment can be described, from the largest to the smallest. */

export interface Level {
  id: string;
  name: string;
  size: string;
  /** log10 of the size in metres */
  log: number;
  /** One moment, "you spot a friend and wave", told at this level */
  story: string;
  /** What exists here that the parts one level down do not have */
  fresh: string;
  /** Who works here, and what they ask */
  asks: string;
}

export const LEVELS: Level[] = [
  {
    id: 'society',
    name: 'Society',
    size: '10 km',
    log: 4,
    story: 'In this part of the world, a raised hand means hello. Everybody here learned that as a child.',
    fresh: 'customs, laws and languages',
    asks: 'Anthropologists ask why people greet with a wave here and with a bow elsewhere.',
  },
  {
    id: 'group',
    name: 'Group',
    size: '10 m',
    log: 1,
    story: 'Two friends notice each other across a busy square. One waves, and the other waves back.',
    fresh: 'friendship, rank and conversation',
    asks: 'Social psychologists ask when people greet each other, and when they look away.',
  },
  {
    id: 'individual',
    name: 'Individual',
    size: '1 m',
    log: 0,
    story: 'You see a familiar face, feel glad, and lift your arm.',
    fresh: 'seeing, wanting, feeling and doing',
    asks: 'Psychologists ask how fast you recognise a friend, and how your mood changes that.',
  },
  {
    id: 'brain',
    name: 'Brain',
    size: '10 cm',
    log: -1,
    story: 'Activity spreads from visual areas at the back to areas for faces, memory and movement.',
    fresh: 'a division of labour between areas',
    asks: 'Neuropsychologists ask what goes missing when one of these areas is damaged.',
  },
  {
    id: 'circuit',
    name: 'Circuit',
    size: '1 mm',
    log: -3,
    story: 'Thousands of neurons compete and cooperate, until the ones that stand for this face win.',
    fresh: 'detecting, comparing and remembering a pattern',
    asks: 'Network modellers ask which connections let a group of cells tell one face from another.',
  },
  {
    id: 'neuron',
    name: 'Neuron',
    size: '100 µm',
    log: -4,
    story: 'One cell adds up its inputs, reaches threshold and fires.',
    fresh: 'the all-or-none spike',
    asks: 'Physiologists ask how much input a cell needs before it fires.',
  },
  {
    id: 'synapse',
    name: 'Synapse',
    size: '1 µm',
    log: -6,
    story: 'A spike arrives. Vesicles release glutamate into the gap, and the next cell responds.',
    fresh: 'a message from one cell to another, which can grow stronger or weaker',
    asks: 'Pharmacologists ask which step of this a drug changes.',
  },
  {
    id: 'molecule',
    name: 'Molecule',
    size: '10 nm',
    log: -8,
    story: 'Glutamate fits into a receptor. The channel opens and sodium ions flow in.',
    fresh: 'a gate that opens for one key and lets some ions through',
    asks: 'Biophysicists ask what shape the protein takes when it opens.',
  },
];

export interface Ripple {
  id: string;
  title: string;
  /** Level at which the change is made */
  start: number;
  /** One consequence per level, in the order of LEVELS */
  effects: string[];
}

/** Changes made at one level, followed through all the others. */
export const RIPPLES: Ripple[] = [
  {
    id: 'coffee',
    title: 'You drink a coffee',
    start: 7,
    effects: [
      'Coffee houses and coffee breaks shape the working day.',
      'The conversation at the table goes on for another hour.',
      'You feel awake and react faster.',
      'Brain activity looks more like alertness and less like drowsiness.',
      'Circuits that keep you awake become more active.',
      'Many neurons fire more easily.',
      'A brake on transmitter release is taken off.',
      'Caffeine sits in adenosine receptors without switching them on.',
    ],
  },
  {
    id: 'piano',
    title: 'You practise the piano every day',
    start: 2,
    effects: [
      'Music lessons keep a tradition alive.',
      'You can now play in a band.',
      'You practise. Pieces that were hard become easy.',
      'The areas for your fingers and for hearing change measurably.',
      'Cells that fire together during practice become linked more strongly.',
      'Neurons grow new spines on their dendrites.',
      'Synapses that are used a lot get stronger.',
      'More receptors are built into the membranes at those synapses.',
    ],
  },
  {
    id: 'school',
    title: 'A country lets its schools start an hour later',
    start: 0,
    effects: [
      'A new law moves the first lesson.',
      'Fewer pupils arrive late or doze off in class.',
      'Teenagers sleep longer and feel less tired.',
      'Their brains get more time in the later stages of sleep.',
      'Circuits replay and sort what was learned that day for longer.',
      'Neurons get a longer rest from the day’s high firing rates.',
      'Synapses have more time to reset their strength.',
      'More of the day’s adenosine, which makes us sleepy, is cleared away.',
    ],
  },
];
