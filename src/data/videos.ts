/**
 * Videos picked for the course, grouped by chapter.
 *
 * Nothing here is hosted by this site and nothing is loaded until a reader presses Play:
 * src/video/player.ts only then builds an iframe, and it points at youtube-nocookie.com.
 *
 * `source` says where a video comes from. 'lecture' means the link is in Hakan's own
 * lecture slides; 'picked' means it was chosen for this site to fill a gap.
 */

export interface Video {
  /** The YouTube id, the eleven characters after watch?v= */
  id: string;
  /** What the video shows, in the language of the site */
  title: string;
  /** Who made it, where that is worth knowing */
  by?: string;
  /** Chapter slug, as in src/data/chapters.ts */
  chapter: string;
  /** Lesson numbers this video belongs under. A chapter video with no lesson has an empty list. */
  lessons: string[];
  /** One line: why this is worth the minutes */
  why: string;
  source: 'lecture' | 'picked';
  /** A YouTube Short, which is taller than it is wide */
  short?: boolean;
}

export const videos: Video[] = [
  // Chapter 1: Foundations
  {
    id: '16W7c0mb-rE',
    title: 'Emergence: how stupid things become smart together',
    by: 'Kurzgesagt',
    chapter: 'foundations',
    lessons: ['1.2'],
    why: 'Ants, cells and cities: what appears at the level above the parts, and why it is not magic.',
    source: 'picked',
  },
  {
    id: 'C2vgICfQawE',
    title: 'The Game of Life',
    chapter: 'foundations',
    lessons: ['1.3'],
    why: 'Four rules on a grid, and shapes that move, breed and build.',
    source: 'lecture',
  },
  {
    id: 'xP5-iIeKXE8',
    title: 'Cellular automata and the patterns they make',
    chapter: 'foundations',
    lessons: ['1.4'],
    why: 'One rule per cell, run thousands of times, and a pattern nobody designed.',
    source: 'lecture',
  },

  // Chapter 2: The neuron
  {
    id: 'AwES6R1_9PM',
    title: 'Glial cells in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'neuron',
    lessons: ['2.1'],
    why: 'The cells that are not neurons, and the job each of them does.',
    source: 'picked',
  },
  {
    id: 'tIzF2tWy6KI',
    title: 'The membrane potential in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'neuron',
    lessons: ['2.2'],
    why: 'Where the resting voltage comes from, said quickly and in order.',
    source: 'picked',
  },
  {
    id: 'W2hHt_PXe5o',
    title: 'The action potential in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'neuron',
    lessons: ['2.3'],
    why: 'The spike itself: which gate opens when, and what the voltage does meanwhile.',
    source: 'picked',
  },
  {
    id: '5V7RZwDpmXE',
    title: 'Myelin in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'neuron',
    lessons: ['2.4'],
    why: 'Why a coated axon carries a spike faster than a bare one of the same width.',
    source: 'picked',
  },
  {
    id: 'WhowH0kb7n0',
    title: 'Synaptic transmission in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'neuron',
    lessons: ['2.5'],
    why: 'The gap crossed step by step, from the arriving spike to the receptor.',
    source: 'picked',
  },
  {
    id: '8qK0hxuXOC8',
    title: 'How do drugs affect the brain?',
    by: 'TED-Ed, Sara Garofalo',
    chapter: 'neuron',
    lessons: ['2.7'],
    why: 'Agonists, antagonists and reuptake, with examples you have heard of.',
    source: 'picked',
  },

  // Chapter 3: Neural networks
  {
    id: 'aircAruvnKk',
    title: 'But what is a neural network?',
    by: '3Blue1Brown',
    chapter: 'networks',
    lessons: ['3.1', '3.5'],
    why: 'On Hakan\u2019s must-watch list: what the layers of a network are actually doing.',
    source: 'lecture',
  },
  {
    id: 'lNuPy-r1GuQ',
    title: 'A computer made of dominoes',
    chapter: 'networks',
    lessons: ['3.2', '3.3'],
    why: 'Logic gates you can watch fall over. The exclusive-or starts around 3:40.',
    source: 'lecture',
  },
  {
    id: 'l-9ALe3U-Fg',
    title: 'From perceptrons to ChatGPT',
    chapter: 'networks',
    lessons: ['3.4', '3.6'],
    why: 'How the small unit of lesson 3.4 scales into the models in the news.',
    source: 'lecture',
  },
  {
    id: 'iqVhUX4Vel8',
    title: 'What AI does to the person using it',
    chapter: 'networks',
    lessons: ['3.6'],
    why: 'A different question from how networks work, and one worth arguing about in class.',
    source: 'lecture',
  },

  // Chapter 4: Neuroanatomy
  {
    id: 'ze8VVtBgK7A',
    title: 'The nervous system from top to bottom',
    chapter: 'anatomy',
    lessons: ['4.1'],
    why: 'A tour of the whole system before the names start arriving.',
    source: 'lecture',
  },
  {
    id: 'IP8hkopObvs',
    title: "Broca's aphasia in conversation",
    chapter: 'anatomy',
    lessons: ['4.6'],
    why: 'Speech that is slow and effortful, with the meaning plainly intact behind it.',
    source: 'lecture',
  },
  {
    id: 'JWC-cVQmEmY',
    title: "Broca's aphasia, a second patient",
    chapter: 'anatomy',
    lessons: ['4.6'],
    why: 'The same diagnosis in another person, so you hear what the two have in common.',
    source: 'lecture',
  },
  {
    id: '3oef68YabD0',
    title: "Wernicke's aphasia in conversation",
    chapter: 'anatomy',
    lessons: ['4.6'],
    why: 'Fluent, well-formed speech that carries almost no meaning.',
    source: 'lecture',
  },
  {
    id: 'r_Uqx2M0YLY',
    title: 'Disorders of the basal ganglia',
    chapter: 'anatomy',
    lessons: ['4.7'],
    why: 'What movement looks like when the deep loops are damaged.',
    source: 'lecture',
  },
  {
    id: 'VtSbEWda2lg',
    title: "Parkinson's disease in a minute",
    chapter: 'anatomy',
    lessons: ['4.7'],
    why: 'A short clip of the tremor and the slowness.',
    source: 'lecture',
    short: true,
  },
  {
    id: 'wZZ4Vf3HinA',
    title: "Parkinson's disease, a second short",
    chapter: 'anatomy',
    lessons: ['4.7'],
    why: 'The same disease in another patient, in under a minute.',
    source: 'lecture',
    short: true,
  },
  {
    id: 'bmBwgNnr1Ws',
    title: 'The cerebellum',
    chapter: 'anatomy',
    lessons: ['4.8'],
    why: 'A tenth of the volume, most of the neurons, and what they are all for.',
    source: 'lecture',
  },
  {
    id: 'wfYbgdo8e-8',
    title: 'You are two',
    by: 'CGP Grey',
    chapter: 'anatomy',
    lessons: ['4.9'],
    why: 'What the split-brain operations suggest about who is doing the talking.',
    source: 'lecture',
  },

  // Chapter 5: Methods
  {
    id: 'tZcKT4l_JZk',
    title: 'EEG in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'methods',
    lessons: ['5.2'],
    why: 'What the electrodes pick up, and why it has to be thousands of cells at once.',
    source: 'picked',
  },
  {
    id: 'FvOezMIL9BU',
    title: 'How does an MRI work?',
    chapter: 'methods',
    lessons: ['5.3'],
    why: 'The magnet, the radio pulse and the signal, without the equations.',
    source: 'picked',
  },
  {
    id: 'drP8Nk67l1s',
    title: 'fMRI and the BOLD signal',
    chapter: 'methods',
    lessons: ['5.4'],
    why: 'Why an image of blood counts as a measure of thinking, and what that costs you.',
    source: 'picked',
  },
  {
    id: 'gp8KnAHkwdo',
    title: 'A magnetic coil on speech and on movement',
    by: 'Royal Institution Christmas Lectures',
    chapter: 'methods',
    lessons: ['5.5'],
    why: 'A volunteer is stopped mid-sentence, and then their hand moves without them.',
    source: 'picked',
  },

  // Chapter 6: Vision
  {
    id: 'fZDAwXh54is',
    title: 'The retina in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'vision',
    lessons: ['6.2'],
    why: 'The layers in order, and which way the light actually travels through them.',
    source: 'picked',
  },
  {
    id: 'l8_fZPHasdo',
    title: 'How we see colour',
    by: 'TED-Ed, Colm Kelleher',
    chapter: 'vision',
    lessons: ['6.5'],
    why: 'Three kinds of cone, and why that is enough for every colour you have seen.',
    source: 'picked',
  },
  {
    id: 'Yoo4GWiAx94',
    title: 'Hubel and Wiesel find the bar',
    chapter: 'vision',
    lessons: ['6.7'],
    why: 'The recording where a cell answers to a line at one angle and ignores the rest.',
    source: 'lecture',
  },
  {
    id: 'A4QcyW-qTUg',
    title: 'A depth illusion from the vision lecture',
    chapter: 'vision',
    lessons: [],
    why: 'What the eye reports, and what you end up seeing instead.',
    source: 'lecture',
  },
  {
    id: 'emCqqyKb8kk',
    title: 'Blindsight',
    chapter: 'vision',
    lessons: ['6.8', '6.9'],
    why: 'A patient who reports seeing nothing and still answers what is in front of them.',
    source: 'lecture',
  },
  {
    id: 'nFJvXNGJsws',
    title: 'Intact visual navigation in a patient with blindsight',
    chapter: 'vision',
    lessons: ['6.8', '6.9'],
    why: 'The corridor walk: around every obstacle, with no conscious sight of them.',
    source: 'lecture',
  },
  {
    id: 'dxqsBk7Wn-Y',
    title: 'Prosopagnosia',
    chapter: 'vision',
    lessons: ['6.9'],
    why: 'Faces that cannot be told apart, with the rest of seeing untouched.',
    source: 'lecture',
  },

  // Chapter 7: Touch
  {
    id: 'fbzrPX_Urb4',
    title: 'The mirror box and the phantom limb',
    chapter: 'touch',
    lessons: ['7.6'],
    why: 'A mirror, a hand that is not there, and a map that rearranges itself.',
    source: 'picked',
  },

  // Chapter 8: Emotion
  {
    id: 'QAeBKRaNri0',
    title: 'The HPA axis in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'emotion',
    lessons: ['8.3'],
    why: 'The slow hormonal arm of the stress response, from hypothalamus to cortisol.',
    source: 'picked',
  },
  {
    id: 'JVvMSwsOXPw',
    title: 'The amygdala in two minutes',
    by: '2-Minute Neuroscience',
    chapter: 'emotion',
    lessons: ['8.4'],
    why: 'What goes in, what comes out, and why fear is only part of the job.',
    source: 'picked',
  },

  // Chapter 9: Depression
  {
    id: 'z-IR48Mb3W0',
    title: 'What is depression?',
    by: 'TED-Ed, Helen M. Farrell',
    chapter: 'depression',
    lessons: ['9.1'],
    why: 'What the diagnosis means, what it is not, and why it is treated the way it is.',
    source: 'picked',
  },

  // Extension: Hearing
  {
    id: 'PeTriGTENoc',
    title: 'Auditory transduction',
    chapter: 'hearing',
    lessons: ['H.2', 'H.3'],
    why: 'One animation that travels from the ear canal to the hair cells and onwards.',
    source: 'picked',
  },

  // Extension: The predictive brain
  {
    id: 'a54QHJYC8lM',
    title: 'Your brain hallucinates your conscious reality',
    by: 'TED, Anil Seth',
    chapter: 'prediction',
    lessons: ['P.1'],
    why: 'The talk the course reading points at: perception as a controlled hallucination.',
    source: 'picked',
  },
];

/** The videos for one lesson, e.g. "6.9" */
export const videosFor = (lesson: string): Video[] => videos.filter((v) => v.lessons.includes(lesson));

/** Every video of one chapter, lesson by lesson */
export const videosIn = (chapterSlug: string): Video[] => videos.filter((v) => v.chapter === chapterSlug);
