/**
 * The simulation lab: every simulation that has its own page at /lab/<slug>/.
 * A simulation with status "ready" gets a page; "coming" ones are listed so students can see what is on the way.
 */

export interface SimInfo {
  slug: string;
  title: string;
  blurb: string;
  /** Lesson numbers that use this simulation */
  lessons: string[];
  chapter: string;
  status: 'ready' | 'coming';
  /** URL parameters the lab page passes on to the element as attributes */
  params?: string[];
  /** What the simulation lets you do, for the lab page */
  youCan?: string[];
}

export const sims: SimInfo[] = [
  {
    slug: 'cell-explorer',
    title: 'Meet the cells',
    blurb: 'Click your way around a neuron and the glial cells that look after it, then follow a signal from dendrite to muscle.',
    lessons: ['2.1'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'part', 'view'],
    youCan: [
      'Click any part of the neuron to see its job in the signal’s journey.',
      'Meet the four kinds of glia: astrocytes, oligodendrocytes, Schwann cells and microglia.',
      'Follow a signal from a synapse on a dendrite all the way to a muscle.',
      'Compare multipolar, bipolar and pseudo-unipolar neurons.',
    ],
  },
  {
    slug: 'action-potential',
    title: 'Action potential lab',
    blurb: 'Zap a patch of squid axon and watch sodium and potassium channels open, close and lock. Add pufferfish poison and see what breaks.',
    lessons: ['2.3'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'strength', 'gap', 'hold', 'drugs', 'speed', 'predict'],
    youCan: [
      'Find the threshold by zapping with smaller and bigger currents.',
      'Zap twice and discover the refractory period.',
      'Hold a steady current and turn stimulus strength into firing rate.',
      'Block channels with TTX, TEA or sea anemone toxin.',
      'Slow time down to a quarter of a millisecond per second.',
    ],
  },
  {
    slug: 'resting-builder',
    title: 'Resting potential builder',
    blurb: 'Open and close leak channels for potassium, sodium and chloride, and watch the membrane settle where their pulls balance.',
    lessons: ['2.2'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'pk', 'pna', 'pcl', 'kout', 'temp', 'pump'],
    youCan: [
      'Make the membrane leak only potassium, only sodium, or a mix.',
      'Raise the potassium outside the cell and watch the neuron depolarise.',
      'Turn the sodium-potassium pump off and fast-forward the hours.',
      'Try the squid giant axon values that Hodgkin and Katz measured.',
    ],
  },
  {
    slug: 'conduction',
    title: 'Conduction race',
    blurb: 'Race spikes down thin, thick and myelinated axons, then strip the myelin off and see what multiple sclerosis does.',
    lessons: ['2.4'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'lanes', 'damage', 'stim', 'speed', 'predict'],
    youCan: [
      'Race three axons of your choice over one centimetre.',
      'Watch the spike jump from node to node in slow motion.',
      'Damage the myelin on one axon and find the point where conduction fails.',
      'Zap the middle of an axon and watch the spike travel both ways.',
    ],
  },
  {
    slug: 'lateral-inhibition',
    title: 'Lateral inhibition lab',
    blurb: 'Neighbouring cells quiet each other. Draw your own light pattern and watch edges get sharper and illusions appear.',
    lessons: ['6.4'],
    chapter: 'vision',
    status: 'ready',
    params: ['preset', 'mode', 'pattern', 'strength', 'spread', 'feedforward', 'gaze', 'profile', 'electrode', 'predict'],
    youCan: [
      'Shine light on a row of receptors and record from any cell.',
      'Turn inhibition up and down and watch Mach bands appear at edges.',
      'Draw your own light pattern.',
      'Move your gaze over the Hermann grid and see why the grey spots vanish where you look.',
    ],
  },
  {
    slug: 'resting-potential',
    title: 'Ion tug-of-war',
    blurb: 'Diffusion pushes, voltage pulls. Let potassium leak out of a cell and watch the voltage build until the two forces balance.',
    lessons: ['2.2'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'ion', 'cin', 'cout', 'temp', 'predict'],
    youCan: [
      'Open potassium channels and watch the voltage build up, ion by ion.',
      'See the concentration push and the electrical pull balance at the Nernst potential.',
      'Swap potassium for sodium or chloride and predict where each one settles.',
      'Change the concentrations and the temperature.',
    ],
  },
  {
    slug: 'synapse',
    title: 'Synapse in motion',
    blurb: 'Follow one spike across a synapse, step by step, then add drugs and compare with the same synapse without them.',
    lessons: ['2.5', '2.7'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'transmitter', 'drug', 'speed', 'predict'],
    youCan: [
      'Step through transmission one event at a time, from calcium entry to recycling.',
      'Switch between excitatory (glutamate, acetylcholine) and inhibitory (GABA) synapses.',
      'Compare a fast ionotropic receptor with a slow metabotropic one (serotonin).',
      'Add an agonist, a receptor blocker, a reuptake or enzyme blocker, or change release.',
      'See every drug against a dashed control trace of the same synapse without it.',
    ],
  },
  {
    slug: 'summation',
    title: 'Summation board',
    blurb: 'Place excitatory and inhibitory synapses on a neuron and fire them. Will the axon hillock reach threshold?',
    lessons: ['2.6'],
    chapter: 'neuron',
    status: 'ready',
    params: ['preset', 'sites', 'repeats', 'gap', 'tau', 'lambda', 'speed', 'predict'],
    youCan: [
      'Fire several synapses at once and watch spatial summation.',
      'Fire one synapse again and again and watch temporal summation.',
      'Move synapses closer to the cell body or further out along a dendrite.',
      'Place an inhibitory synapse near the cell body and veto distant excitation.',
      'Change the membrane time constant and length constant.',
    ],
  },
  {
    slug: 'brain-explorer',
    title: 'Brain explorer',
    blurb: 'Turn, slice and label a 3D brain, one structure at a time.',
    lessons: ['4.5', '4.6', '4.7'],
    chapter: 'anatomy',
    status: 'coming',
  },
  {
    slug: 'receptive-fields',
    title: 'Receptive field mapper',
    blurb: 'Record from a cell in the visual system and map what makes it fire, like Hubel and Wiesel.',
    lessons: ['6.4', '6.7'],
    chapter: 'vision',
    status: 'coming',
  },
  {
    slug: 'two-point',
    title: 'Two-point touch',
    blurb: 'Why your fingertip can tell two pins apart when your back cannot.',
    lessons: ['7.3'],
    chapter: 'touch',
    status: 'coming',
  },
  {
    slug: 'cellular-automaton',
    title: 'Cellular automaton lab',
    blurb: 'Give a row of cells one tiny rule and watch triangles, traffic jams or chaos appear. Then switch to the Game of Life.',
    lessons: ['1.3'],
    chapter: 'foundations',
    status: 'ready',
    params: ['preset', 'mode', 'rule', 'start', 'density', 'width', 'twin', 'law', 'pattern', 'speed'],
    youCan: [
      'Point at any cell and see exactly why it is on or off.',
      'Flip one of the eight rule cards and watch the whole picture change.',
      'Browse all 256 rules and find the few that stay interesting.',
      'Change one single cell and see how far the difference spreads.',
      'Release gliders, build oscillators and rewrite the laws of the Game of Life.',
    ],
  },
  {
    slug: 'coat-patterns',
    title: 'Coat pattern lab',
    blurb: 'Leopard spots, zebra stripes and a fish that grows new stripes, all from skin cells that only know their neighbours.',
    lessons: ['1.4'],
    chapter: 'foundations',
    status: 'ready',
    params: ['preset', 'surface', 'k', 'near', 'far', 'stripes', 'coat'],
    youCan: [
      'Turn one slider and move from plain fur to stripes to spots.',
      'Point at the skin and see what a single cell feels from near and from far.',
      'Wipe a hole in a finished pattern and watch it heal.',
      'Grow a fish and watch new stripes squeeze in between the old ones.',
      'Compare the body and the tail of a big cat.',
    ],
  },
  {
    slug: 'ocular-dominance',
    title: 'Ocular dominance lab',
    blurb: 'Cover one eye of a growing kitten and watch the other eye take over its visual cortex, but only at the right age.',
    lessons: ['1.4'],
    chapter: 'foundations',
    status: 'ready',
    params: ['preset'],
    youCan: [
      'Watch the connections of two eyes sort themselves into stripes.',
      'Cover one eye early or late and compare the damage.',
      'Swap the patch to the other eye while the critical period is open.',
      'Give the kitten a squint and see what happens to cells that listen to both eyes.',
    ],
  },
  {
    slug: 'level-zoom',
    title: 'Zoom through the levels',
    blurb: 'One wave to a friend, seen at eight levels: from a whole society down to a single molecule, and back.',
    lessons: ['1.2'],
    chapter: 'foundations',
    status: 'ready',
    params: ['preset', 'level', 'ripple'],
    youCan: [
      'Zoom from a town to an ion channel without a cut.',
      'Read what each level adds that its parts do not have.',
      'Follow a cup of coffee from the molecule up to society.',
      'Follow a new law from society down to the synapse.',
    ],
  },
  {
    slug: 'flocking',
    title: 'Flocking lab',
    blurb: 'Two hundred birds follow three habits and nobody leads. Take a habit away, or release a hawk, and see what happens to the flock.',
    lessons: ['1.2'],
    chapter: 'foundations',
    status: 'ready',
    params: ['preset', 'sight', 'separate', 'align', 'cohere', 'view'],
    youCan: [
      'Switch off one habit at a time and see which one makes the flock.',
      'Follow one bird and see how little it knows.',
      'Switch your view from the birds to the flock as a whole.',
      'Steer a hawk through the flock with your pointer.',
    ],
  },
  {
    slug: 'frog',
    title: 'The frog and the fly',
    blurb: 'A frog catches a fly. Ask why in five different ways, from the molecules of its tongue to millions of years of evolution, and find out how each answer can break the catch.',
    lessons: ['1.1'],
    chapter: 'foundations',
    status: 'ready',
    params: ['preset', 'lens'],
    youCan: [
      'Watch a strike in slow motion and see the spikes that cause it.',
      'Take away the calcium, the movement, the hunger or the tongue.',
      'Feed the frog until it lets flies pass.',
      'Let frogs evolve in a world where small moving things sting.',
    ],
  },
  {
    slug: 'detector',
    title: 'Build a detector',
    blurb: 'Paint the weights of one neuron, set its threshold, and see which of ten pictures make it fire.',
    lessons: ['3.1'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'weights', 'threshold', 'goal', 'picture'],
    youCan: [
      'Build a neuron that fires for an upright bar and for nothing else.',
      'See why a detector needs inhibition as well as excitation.',
      'Raise or lower the threshold and make the neuron picky or careless.',
      'Draw your own pictures with light.',
    ],
  },
  {
    slug: 'mystery-cell',
    title: 'Mystery cell',
    blurb: 'Record from a cell in the visual cortex. Move and turn a bar of light, listen to the spikes, and find out what the cell is looking for.',
    lessons: ['3.1'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'seed', 'kind'],
    youCan: [
      'Search for the angle that a cell likes best.',
      'Tell simple, complex and direction-selective cells apart.',
      'Turn on the sound and work as Hubel and Wiesel did.',
      'Get a new cell as often as you like.',
    ],
  },
  {
    slug: 'logic-neuron',
    title: 'Logic with one neuron',
    blurb: 'Two inputs, two weights and a threshold. Turn one neuron into AND, OR, NOT and more, and find the one task it cannot do.',
    lessons: ['3.2'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'task', 'wa', 'wb', 'threshold'],
    youCan: [
      'Solve six logic tasks by setting two weights and a threshold.',
      'See each decision as a straight line on a map of the inputs.',
      'Make a neuron that fires when its input is silent.',
      'Let the computer try every setting for the task that no single neuron can do.',
    ],
  },
  {
    slug: 'xor',
    title: 'A hidden layer',
    blurb: 'Add two hidden neurons and solve what one neuron cannot. Watch the hidden layer move the points until one straight line is enough.',
    lessons: ['3.3'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'task', 'net'],
    youCan: [
      'Set nine numbers and solve “one, but not both” yourself.',
      'Compare three different networks that all give the right answer.',
      'See the same four situations before and after the hidden layer.',
      'Try the opposite task: both the same.',
    ],
  },
  {
    slug: 'net-practice',
    title: 'Practice: work it out',
    blurb: 'An endless supply of small networks to calculate by hand, with checking and worked solutions.',
    lessons: ['3.3'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'level', 'seed'],
    youCan: [
      'Practise with one neuron, three inputs or a hidden layer.',
      'Get a hint that fits your mistake.',
      'See the full calculation when you are stuck.',
      'Share a problem with a friend through its link.',
    ],
  },
  {
    slug: 'perceptron',
    title: 'Berry school',
    blurb: 'One neuron learns from its own mistakes which berries are good to eat.',
    lessons: ['3.4'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'set', 'seed', 'rate', 'berries'],
    youCan: [
      'Show the neuron one berry at a time and see how a mistake changes its weights.',
      'Let it practise for many rounds and watch the border settle, or not.',
      'Put your own berries on the map and try to make it fail.',
    ],
  },
  {
    slug: 'teacher',
    title: 'Teach a detector',
    blurb: 'Train one neuron with small pictures, and find out whether it learned what you meant.',
    lessons: ['3.4'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'course', 'mark', 'seed'],
    youCan: [
      'Show a neuron pictures of letters and watch its weights turn into a picture of the difference.',
      'Test it with new pictures, and discover a neuron that cheats.',
      'Draw your own picture and see whether the neuron fires.',
    ],
  },
  {
    slug: 'letter-net',
    title: 'The letter reader',
    blurb: 'Draw a letter and look inside a small network that learned to read, next to a machine that only compares.',
    lessons: ['3.5'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'letter', 'seed', 'dx', 'dy', 'turn', 'size', 'lost'],
    youCan: [
      'Draw a letter and see what 24 hidden neurons make of it.',
      'Move, turn or shrink the drawing until one of the two machines gives up.',
      'Destroy neurons and compare how the two machines lose their ability to read.',
    ],
  },
  {
    slug: 'pandemonium',
    title: 'Pandemonium',
    blurb: 'A crowd of demons reads a letter: some count lines and corners, others shout, and the loudest wins.',
    lessons: ['3.5'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'lines', 'context'],
    youCan: [
      'Build a figure line by line and hear which letter demon shouts loudest.',
      'Find figures that fool the demons, because all the numbers are right.',
      'Put an unclear letter in front of a word and watch the word decide.',
    ],
  },
  {
    slug: 'black-boxes',
    title: 'Three closed boxes',
    blurb: 'Three machines give the same answers in different ways. Find out how, with a stopwatch.',
    lessons: ['3.6'],
    chapter: 'networks',
    status: 'ready',
    params: ['preset', 'seed', 'material', 'hurry', 'open'],
    youCan: [
      'Ask three machines sums, measure how long they need, and guess what they do inside.',
      'Put them under time pressure and learn from their mistakes.',
      'Rebuild them from marbles or a computer chip and see what stays the same.',
    ],
  },
  {
    slug: 'wire-an-animal',
    title: 'Wire an animal',
    blurb: 'One body, four nervous systems: none, a net, a chain of ganglia, and a brain. Touch it, feed it, let it grow, cut it in two.',
    lessons: ['4.1'],
    chapter: 'anatomy',
    status: 'ready',
    params: ['preset', 'plan', 'size', 'myelin', 'cut'],
    youCan: [
      'Touch the animal anywhere and see who answers',
      'Let its body grow from a tenth of a millimetre to ten metres',
      'Cut it in two and find out which half still works',
      'Drop food and see which animal can find it',
    ],
  },
  {
    slug: 'brain-sizes',
    title: 'Whose brain is biggest?',
    blurb: 'Thirteen animals and five ways to compare their brains. Every way has a different winner.',
    lessons: ['4.1'],
    chapter: 'anatomy',
    status: 'ready',
    params: ['preset', 'by'],
    youCan: [
      'Guess who is on top before you look',
      'Compare weight, share of the body, and numbers of neurons',
      'See why a raven is cleverer than its 14 grams suggest',
    ],
  },
];

/** Lesson numbers in course order: "2.10" comes after "2.9". */
function lessonKey(s: SimInfo): number {
  const [c, l] = (s.lessons[0] ?? '99.99').split('.').map(Number);
  return c * 100 + l;
}

export const readySims = sims.filter((s) => s.status === 'ready').sort((a, b) => lessonKey(a) - lessonKey(b));
export const comingSims = sims.filter((s) => s.status === 'coming');

export function simBySlug(slug: string): SimInfo | undefined {
  return sims.find((s) => s.slug === slug);
}
