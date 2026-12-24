/**
 * What each class of UCG1SS05 is about, written for the student who is about to
 * walk into it. The schedule itself (numbers, weeks, lessons, assignments) lives
 * in src/data/schedule.ts; this file only adds the words.
 */

export interface ClassNotes {
  /** What the class is about, in two or three plain sentences */
  about: string;
  /** The one thing that people get wrong about this class */
  watch: string;
  /** Short questions to answer out loud afterwards. One or two sentences each is a full answer. */
  ask: string[];
}

export const classNotes: Record<number, ClassNotes> = {
  1: {
    about:
      'The course opens with one frog and one fly, and five good answers to the question why. Then it stacks the levels: the same moment is a friendship, a spike and a molecule, and each of those is a fair description of it.',
    watch:
      'It is tempting to pick one answer and call the others wrong. All five explanations can be true about the same behaviour at the same time, which is why none of them competes with the others.',
    ask: [
      'Give five explanations for why you had breakfast this morning.',
      'What is the difference between a cause that acts right now and one that acted long before you were born?',
      'Name something that only exists at the level above its parts.',
    ],
  },
  2: {
    about:
      'A row of cells, one small rule, and a pattern that nobody designed. This is where the course shows that complicated behaviour does not need a complicated plan, and that one local rule can make leopard spots, zebra stripes and the stripes in your own visual cortex.',
    watch:
      'A rule says what one cell does next, given itself and its neighbours. It says nothing at all about the pattern as a whole, and the pattern is still the thing you have to explain.',
    ask: [
      'Write a rule for one cell and draw three rows by hand from it.',
      'What is the difference between a rule and the pattern that the rule makes?',
      'Which half of "help your neighbours, hold back the ones further away" makes an edge stand out?',
    ],
  },
  3: {
    about:
      'Four lessons that carry one signal from a synapse on a dendrite to a muscle at the far end: the cells and the glia that look after them, the voltage a resting neuron holds, the spike it fires, and how fast that spike travels.',
    watch:
      'The resting potential and the action potential come out of the same few channels and the same two forces. Learn them as two separate stories and the numbers stop adding up.',
    ask: [
      'Why is the inside of a resting neuron negative? Answer in two forces, some leaky channels and one pump.',
      'What makes every spike the same size, however hard you push the cell?',
      'Two axons, one thick and myelinated, one thin and bare: which is faster, and why?',
    ],
  },
  4: {
    about:
      'The signal reaches the end of the axon and has to cross a gap. Chemistry takes over: a transmitter, a receptor, a voltage change in the next cell, thousands of those added up at once, and every drug you have heard of working on one of those steps.',
    watch:
      'Excitation and inhibition are not properties of the transmitter. The same transmitter can do either, because what happens depends on the receptor it meets and the channel that opens.',
    ask: [
      'Name the steps of synaptic transmission in order, from spike to cleared cleft.',
      'Two inputs arrive at the same spot one millisecond apart. What is that called, and what does it do?',
      'Pick any drug and say which step it changes, and in which direction.',
    ],
  },
  5: {
    about:
      'One neuron with weights and a threshold is already a detector, and a few of them compute AND, OR and NOT, which is enough for any calculation. Then comes the famous wall: one neuron cannot do "one, but not both", and a hidden layer walks around it.',
    watch:
      'A hidden layer is not extra brute force. It describes the problem again in better terms, so that what no straight line could separate becomes separable.',
    ask: [
      'Set the two weights and the threshold of one neuron so that it computes OR.',
      'Why can no single neuron compute "one, but not both"?',
      'What does each hidden unit in an XOR network stand for?',
    ],
  },
  6: {
    about:
      'Nobody sets the weights in your brain by hand, so a network has to find them itself, one mistake at a time. From there the course steps up a level: templates, features and learned features for reading a letter, and three questions that fit any system that does anything.',
    watch:
      "Marr's three levels are not three parts of a machine. They are three questions about one machine, and answering one of them does not answer the other two.",
    ask: [
      'State the learning rule in one sentence: what changes, by how much, and when?',
      'Why do features beat templates for reading handwriting?',
      'Give the computational, the algorithmic and the implementation answer for a cash machine.',
    ],
  },
  7: {
    about:
      'Five lessons of groundwork: why an animal that moves needs a nervous system at all, the handful of words that let you say where anything is, the nerves and the autonomic system outside the brain, the layers and the fluid that keep the brain safe, and the five divisions the brain grows into.',
    watch:
      'Anterior and superior stop agreeing with each other as soon as the neuraxis bends. Learn the directions from the tube, not from your own standing body.',
    ask: [
      'Name the five divisions of the brain in the order the tube makes them.',
      'Which way is dorsal in the spinal cord, and which way in the forebrain?',
      'What does the sympathetic branch do to the heart, the gut and the pupil?',
    ],
  },
  8: {
    about:
      'Self-study, and the one class that is not on the midterm. Six methods, each with a question it answers well and a question it cannot answer at all: lesions, EEG and ERP, CT, MRI and DTI, PET and fMRI, and TMS.',
    watch:
      'Resolution in time and resolution in space are separate things. A method can be excellent at when and hopeless at where, which is exactly why real studies pair two of them up.',
    ask: [
      'Which methods can show that an area is necessary, and not merely busy?',
      'What does the subtraction method assume, and when does that assumption break?',
      'Put EEG, fMRI and TMS on a map of time and size.',
    ],
  },
  9: {
    about:
      'Now the parts with names that you will be asked for: the cortex with its lobes and its maps, the structures below it, the brainstem, cerebellum and cord, and what each half of a split brain can answer for itself.',
    watch:
      'The map of the body in the cortex is not a picture of the body. Its proportions follow how finely a part is sensed, not how large the part is.',
    ask: [
      'Which structure is the station that almost every sense passes through?',
      'What can the right hemisphere of a split-brain patient do that it cannot say?',
      'One cut across the brainstem: what is lost, and what keeps working?',
    ],
  },
  10: {
    about:
      'Vision starts outside the head: light that is mostly invisible to you, an eye built to focus it, a retina wired back to front, and a receptor that answers light by going quiet.',
    watch:
      'Rods and cones are not two grades of the same part. They differ in number, in where they sit, in what they connect to and in what they are for, and the blind spot follows from that wiring.',
    ask: [
      'Why does a rod release less transmitter in the light than in the dark?',
      'Why is your sharpest vision limited to one small spot?',
      'Why does it take half an hour in the dark before you see the faintest stars?',
    ],
  },
  11: {
    about:
      'Three lessons about what the eye sends on: receptive fields and lateral inhibition, which turn light into edges; colour, from three kinds of cone and two opponent pairs; and the way from both eyes through one crossing to the back of the head.',
    watch:
      'A cut in the visual pathway does not take away one eye. Where the cut lies decides which half of the world goes missing, in both eyes at once.',
    ask: [
      'Why does the light side of an edge look brighter than it really is?',
      'Why is there no such colour as a reddish green?',
      'A patient has lost the right half of the field in both eyes. Where is the damage?',
    ],
  },
  12: {
    about:
      'Into the cortex: cells in V1 that want a line at one particular angle, two streams that carry seeing for knowing and seeing for doing, and the strange losses that follow when one piece of all this goes.',
    watch:
      'A patient who cannot describe a slot but posts a card straight through it is not confused. Knowing and doing run on different streams, and either one can carry on without the other.',
    ask: [
      'What does a simple cell in V1 answer to best?',
      'Name the two streams, where each one goes, and what it is for.',
      'Which loss would you expect from damage to V4, and which from damage to V5?',
    ],
  },
  13: {
    about:
      'Six kinds of news arrive at once when you pick up a cup. This class follows them: four kinds of mechanoreceptor, how finely skin can tell two points apart, two routes to the brain that cross at different heights, the body map in S1, and the fact that the map never stops changing.',
    watch:
      'Touch and pain cross the midline at different heights. That single fact is what lets a doctor work out the level of a spinal injury from which side has lost what.',
    ask: [
      'Four receptors under one patch of skin: which one answers a slow stroke, and which one a vibration?',
      'Why can a fingertip tell two points apart at two millimetres, and your back only at forty?',
      'A patient has lost touch on the left leg and pain on the right. Where is the damage?',
    ],
  },
  14: {
    about:
      'An iron rod, three old theories, two alarms in the body, a brain that learns what is dangerous, and a man with a perfect IQ who cannot choose a restaurant. Emotion turns out to be a part of thinking rather than its opposite.',
    watch:
      'The three classic theories are not three guesses at one answer. They disagree about the order of the body, the brain and the feeling, so each one predicts something different that you can test.',
    ask: [
      "Which theory predicts that blocking the body's response blunts the feeling?",
      'Which alarm takes seconds, which takes half an hour, and which one switches itself off?',
      'Why is a fear that has been extinguished not deleted?',
    ],
  },
  15: {
    about:
      'The last class brings the whole course to bear on one disorder: what a depression is and is not, what weeks of stress do to a hippocampus, where the chemical imbalance idea came from and why it is too simple, the loop that keeps a low mood going, and where each treatment gets into that loop.',
    watch:
      'A slightly smaller hippocampus in depressed people does not tell you which came first. Only studies that measure before the depression starts can answer that, and they change the picture.',
    ask: [
      'Why can two people with the same diagnosis have almost nothing in common?',
      'What speaks against the simple chemical imbalance story?',
      'Which treatments work in days rather than weeks, and what does that suggest about the cause?',
    ],
  },
};
