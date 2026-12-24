/**
 * Neuro detective: thirty places in the nervous system, what goes wrong when each of them is damaged, and twenty-two
 * tests that a doctor can do at the bedside. A sign is a short word such as "weak:arm:left". The same model serves the
 * game and the tool "Where is the lesion?".
 */
export type Side = 'left' | 'right';
/** Which side is damaged; "both" also stands for the middle and for places that exist only once */
export type Hit = Side | 'both';
export type Level = 1 | 2 | 3;
export const LEVELS: { n: Level; name: string; blurb: string }[] = [
  { n: 1, name: 'The cortex', blurb: 'Ten places on the surface and in the memory system.' },
  { n: 2, name: 'The long roads', blurb: 'Thirteen places between the skin, the eye, the muscles and the cortex.' },
  { n: 3, name: 'Everything', blurb: 'Thirty places, from the cortex to the synapse on a muscle.' },
];

export interface Place {
  id: string;
  name: string;
  /** In plain words, for the card */
  where: string;
  /** Parts of the brain atlas that show it, if there are any */
  parts: string[];
  hits: Hit[];
  levels: Level[];
  /** Signs with "same" and "other" instead of the side */
  signs: string[];
  /** What the patient or somebody else says. {same}, {other}, {he}, {his}, {him} are filled in */
  says: string[];
  /** Why it causes these signs */
  why: string;
  lesson: string;
}
const LR: Hit[] = ['left', 'right'];
const TWO: Hit[] = ['both'];
export const PLACES: Place[] = [
  {
    id: 'motor-outside', name: 'Motor cortex, outer side', where: 'The strip in front of the central sulcus, near the ear', parts: ['motor'], hits: LR, levels: [1, 2, 3],
    signs: ['weak:face:other', 'weak:arm:other'],
    says: ['“I wanted to lift my cup, and my hand did not do it.”', '“My coffee ran out of the corner of my mouth, and then I dropped the cup.”'],
    why: 'The outer side of the motor strip moves the face and the hand of the opposite side. The leg has its place on the inner side, so it is spared. The forehead gets orders from both hemispheres and still moves.',
    lesson: '4.6',
  },
  {
    id: 'motor-inside', name: 'Motor cortex, inner side', where: 'Where the strip dives between the two hemispheres', parts: ['motor'], hits: LR, levels: [1, 2, 3],
    signs: ['weak:leg:other'],
    says: ['“I tripped three times today. One foot drags over the carpet.”', '“I cannot get up the stairs any more. My arms are fine.”'],
    why: 'The leg lies on the inner side of the motor strip, where the front artery brings the blood. Face and hand lie further outside and get their blood from another artery.',
    lesson: '4.6',
  },
  {
    id: 'touch', name: 'Somatosensory cortex, outer side', where: 'The strip behind the central sulcus, near the ear', parts: ['somatosensory'], hits: LR, levels: [1, 2, 3],
    signs: ['numb:face:other', 'numb:arm:other'],
    says: ['“I cannot find my keys in my pocket any more. I feel something, but I do not know what.”', '“One hand feels as if I wore a thick glove.”'],
    why: 'The strip behind the central sulcus maps touch of the opposite side. Pain still arrives, because it goes to several other places in the brain, too.',
    lesson: '7.5',
  },
  {
    id: 'broca', name: 'Broca’s area', where: 'The lower part of the left frontal lobe', parts: ['broca'], hits: ['left'], levels: [1, 3],
    signs: ['speech:halting', 'lost:repeat'],
    says: ['A colleague says: “{He} knows exactly what {he} wants to say. It just does not come out.”', 'A friend says: “On the phone, there were only single words, with long breaks between them.”'],
    why: 'This area plans the words that are to be spoken. Understanding works at another place, and the mouth itself is not weak.',
    lesson: '4.6',
  },
  {
    id: 'wernicke', name: 'Wernicke’s area', where: 'The back of the left temporal lobe', parts: ['wernicke'], hits: ['left'], levels: [1, 3],
    signs: ['speech:empty', 'lost:understand', 'lost:repeat'],
    says: ['A neighbour says: “{He} talks and talks, and I do not understand a word of it.”', 'A daughter says: “I asked whether {he} was hungry, and got a long answer about nothing.”'],
    why: 'Here, sounds become words with a meaning. Without it, speech flows, but the words are wrong, and the patient does not notice.',
    lesson: '4.6',
  },
  {
    id: 'v1', name: 'Primary visual cortex', where: 'At the very back, one half of the brain', parts: ['v1'], hits: LR, levels: [1, 2, 3],
    signs: ['dark:left:other', 'dark:right:other'],
    says: ['“I keep bumping into people on the {other}. I think that my {other} eye is bad.”', '“When I read, half of the line is missing.”'],
    why: 'Each half of the visual cortex sees the opposite half of the world, with both eyes. Many patients believe that one eye is blind. Damage to the optic tract, on the way there, gives the same picture.',
    lesson: '6.6',
  },
  {
    id: 'parietal', name: 'Right parietal lobe', where: 'The lower parietal lobe, only the right one', parts: ['inferior-parietal'], hits: ['right'], levels: [1, 3],
    signs: ['lost:left'],
    says: ['A son says: “{He} shaves only half of {his} face, and then {he} is satisfied.”', 'A nurse says: “{He} complains that there are no potatoes. They are on the left side of the plate.”'],
    why: 'The right parietal lobe directs attention to both halves of the world. Without it, the left half does not count any more. The eyes see it, and nobody looks.',
    lesson: '6.9',
  },
  {
    id: 'fusiform', name: 'Fusiform gyrus, both sides', where: 'At the bottom of the brain, between occipital and temporal lobe', parts: ['fusiform'], hits: TWO, levels: [1, 3],
    signs: ['lost:faces'],
    says: ['“A woman hugged me at the station. Only when she spoke, I understood that it was my sister.”', '“In films, I mix up all the people as soon as they change their clothes.”'],
    why: 'Faces are recognised here. Everything else about seeing works, and so does the knowledge about the person: the voice is enough.',
    lesson: '6.9',
  },
  {
    id: 'mt', name: 'Area MT, both sides', where: 'On the outside, where three lobes meet', parts: ['mt'], hits: TWO, levels: [3],
    signs: ['lost:motion'],
    says: ['“I do not dare to cross the street. The cars are far away, and then they are here.”', '“When I pour tea, the cup is suddenly full.”'],
    why: 'The cells of area MT react to movement. Without them, the world becomes a row of still pictures.',
    lesson: '6.9',
  },
  {
    id: 'hippocampus', name: 'Hippocampus, both sides', where: 'Deep in both temporal lobes', parts: ['hippocampus'], hits: TWO, levels: [1, 3],
    signs: ['lost:episodes'],
    says: ['A partner says: “{He} has asked me five times today what day it is.”', 'A friend says: “We talked for an hour. I went to buy bread, came back, and {he} greeted me as if I had just arrived.”'],
    why: 'New events are stored with the help of the hippocampus. Old memories, language and skills lie elsewhere.',
    lesson: '4.7',
  },
  {
    id: 'prefrontal', name: 'Prefrontal cortex, both sides', where: 'The front of the frontal lobes', parts: ['prefrontal'], hits: TWO, levels: [1, 3],
    signs: ['lost:rule'],
    says: ['A colleague says: “{He} is as clever as before. But {he} begins everything and finishes nothing.”', 'A partner says: “If I say that we do it differently now, {he} says yes and goes on as before.”'],
    why: 'The prefrontal cortex keeps a goal in mind and drops a rule that no longer works. Movement, senses and memory do not need it.',
    lesson: '8.1',
  },
  {
    id: 'amygdala', name: 'Amygdala, both sides', where: 'Two almonds at the tip of the hippocampus', parts: ['amygdala'], hits: TWO, levels: [3],
    signs: ['lost:fear'],
    says: ['A sister says: “{He} walks through the park at three in the morning, and nothing worries {him}.”', 'A friend says: “I was terrified, and {he} asked me why I was making such a face.”'],
    why: 'The amygdala connects a danger with the alarm in the body, and it is needed to see fear in the face of somebody else.',
    lesson: '8.4',
  },
  {
    id: 'callosum', name: 'Corpus callosum', where: 'The bridge between the hemispheres', parts: ['corpus-callosum'], hits: TWO, levels: [3],
    signs: ['lost:name-left'],
    says: ['“In the dark, I took something out of the drawer with my left hand. I had no idea what it was, and still my hand used it correctly.”', '“Sometimes my left hand closes the shirt and my right hand opens it.”'],
    why: 'The left hand reports to the right hemisphere, and words are on the left. Without the bridge, the hand knows what it holds and the mouth cannot say it.',
    lesson: '4.9',
  },
  {
    id: 'thalamus', name: 'Thalamus', where: 'The relay station in the middle of the brain', parts: ['thalamus'], hits: LR, levels: [2, 3],
    signs: ['numb:face:other', 'numb:arm:other', 'numb:leg:other', 'pain:face:other', 'pain:arm:other', 'pain:leg:other'],
    says: ['“It is as if there were a line in the middle of my body. On one side, I feel nothing.”', '“I burnt my hand on the stove, and I only saw it.”'],
    why: 'Both roads from the skin, the one for touch and the one for pain, end in the thalamus, with the whole opposite side in a small space.',
    lesson: '4.7',
  },
  {
    id: 'capsule', name: 'Internal capsule', where: 'The narrow gate for the axons from the motor cortex', parts: [], hits: LR, levels: [2, 3],
    signs: ['weak:face:other', 'weak:arm:other', 'weak:leg:other'],
    says: ['“I woke up and fell out of bed. One side does not do what I want.”', '“I was sitting on the sofa, and half of my body went to sleep and did not wake up.”'],
    why: 'All axons from the motor strip pass through this gate, close together. A small stroke here stops face, arm and leg at once. In the cortex, it would have to be a huge one, and other things would fail, too.',
    lesson: '4.7',
  },
  {
    id: 'nigra', name: 'Substantia nigra', where: 'The dark stripe in the midbrain', parts: ['substantia-nigra'], hits: LR, levels: [3],
    signs: ['tremor:other', 'slow:other'],
    says: ['“My hand trembles when I watch television. When I take my cup, it stops.”', 'A partner says: “{He} walks so slowly, and one arm no longer swings.”'],
    why: 'The dopamine cells here help the basal ganglia to let a movement go. If they die, movements get slow and small, and a hand at rest trembles. This is how Parkinson’s disease begins, mostly on one side.',
    lesson: '4.7',
  },
  {
    id: 'subthalamic', name: 'Subthalamic nucleus', where: 'A small lens below the thalamus', parts: ['subthalamic-nucleus'], hits: LR, levels: [3],
    signs: ['fling:other'],
    says: ['“My arm throws itself around. I hit my own lamp off the table, and I did not want to.”', '“I have to sit on my hand so that it stays still.”'],
    why: 'This nucleus holds movements back. Without it, the opposite arm flies through the air without any order. This is called hemiballism.',
    lesson: '4.7',
  },
  {
    id: 'cerebellum', name: 'Cerebellum, one half', where: 'The little brain at the back, one side', parts: ['cerebellum'], hits: LR, levels: [2, 3],
    signs: ['clumsy:same', 'walk:sway'],
    says: ['“I reach for the light switch and hit the wall beside it.”', '“My soup never reaches my mouth. The nearer the spoon, the more it shakes.”'],
    why: 'The cerebellum corrects a movement on its way. It works for its own side of the body, because its paths cross twice.',
    lesson: '4.8',
  },
  {
    id: 'vermis', name: 'Cerebellum, the middle', where: 'The worm between its two halves', parts: ['cerebellum'], hits: TWO, levels: [3],
    signs: ['walk:sway'],
    says: ['“People think that I am drunk. I have not had a drop.”', '“Sitting is no problem. As soon as I stand, I need the wall.”'],
    why: 'The middle of the cerebellum keeps the trunk upright. The hands belong to its two halves and are fine.',
    lesson: '4.8',
  },
  {
    id: 'midbrain', name: 'Midbrain, one half', where: 'The top of the brainstem', parts: ['midbrain'], hits: LR, levels: [3],
    signs: ['eye:same', 'pupil:same', 'weak:face:other', 'weak:arm:other', 'weak:leg:other'],
    says: ['“I see everything twice, and one side of my body is weak.”', '“One eyelid fell down like a curtain, and then my leg gave way.”'],
    why: 'The nerve for the eye leaves the midbrain on its own side. The axons for movement run right beside it and cross only further down. So the eye fails on one side and the body on the other.',
    lesson: '4.8',
  },
  {
    id: 'pons', name: 'Pons, one half', where: 'The bulge of the brainstem', parts: ['pons'], hits: LR, levels: [3],
    signs: ['weak:face:same', 'weak:brow:same', 'weak:arm:other', 'weak:leg:other'],
    says: ['“I cannot close one eye, and the arm on the other side is weak. How can that be?”', '“My face hangs on one side, and I limp on the other.”'],
    why: 'The nerve for the face leaves the pons on its own side. The axons for arm and leg cross only below it. The face on one side and the body on the other: that is the signature of the brainstem.',
    lesson: '4.8',
  },
  {
    id: 'medulla', name: 'Medulla, outer part of one half', where: 'The lowest part of the brainstem', parts: ['medulla'], hits: LR, levels: [3],
    signs: ['pain:face:same', 'pain:arm:other', 'pain:leg:other', 'clumsy:same', 'walk:sway', 'lost:swallow'],
    says: ['“I am dizzy, I am hoarse, and the shower feels cold on one side of my body only.”', '“I choke on water. And I cut myself while shaving and felt nothing.”'],
    why: 'The road for pain from the body has already crossed here, and the one from the face has not yet. Next to them lie the cells for swallowing and the way to the cerebellum.',
    lesson: '4.8',
  },
  {
    id: 'cord-neck-half', name: 'Spinal cord in the neck, one half', where: 'One half of the cord, above the arms', parts: ['spinal-cord'], hits: LR, levels: [2, 3],
    signs: ['weak:arm:same', 'weak:leg:same', 'numb:arm:same', 'numb:leg:same', 'pain:arm:other', 'pain:leg:other'],
    says: ['“Since the accident, one side is weak. And on the other side, I do not notice when the water is too hot.”', '“One leg does not move, and in the other one, I do not feel the needle.”'],
    why: 'Movement and touch run on their own side of the cord. Pain crosses at once, as soon as it arrives. So half a cut takes movement and touch on one side and pain on the other. The face has its own nerves and is fine.',
    lesson: '7.4',
  },
  {
    id: 'cord-chest', name: 'Spinal cord in the chest, whole', where: 'The whole cord, below the arms', parts: ['spinal-cord'], hits: TWO, levels: [2, 3],
    signs: ['weak:leg:left', 'weak:leg:right', 'numb:leg:left', 'numb:leg:right', 'pain:leg:left', 'pain:leg:right'],
    says: ['“I cannot feel my legs. I cannot move them either.”', '“From my chest down, there is nothing.”'],
    why: 'Everything that goes to the legs or comes from them is interrupted, on both sides. The arms leave the cord higher up.',
    lesson: '4.8',
  },
  {
    id: 'cord-chest-half', name: 'Spinal cord in the chest, one half', where: 'One half of the cord, below the arms', parts: ['spinal-cord'], hits: LR, levels: [3],
    signs: ['weak:leg:same', 'numb:leg:same', 'pain:leg:other'],
    says: ['“One leg is weak. In the other one, I had a blister as big as a coin and did not notice it.”', '“My legs have divided the work: one does not move, and one does not feel any pain.”'],
    why: 'The same as in the neck, only lower: the arms are fine. Movement and touch fail on the side of the damage, and pain on the other side.',
    lesson: '7.4',
  },
  {
    id: 'optic', name: 'Optic nerve', where: 'The cable behind one eye', parts: ['optic'], hits: LR, levels: [2, 3],
    signs: ['dark:same:left', 'dark:same:right', 'light:same'],
    says: ['“I can no longer judge how far away a step is.”', '“I put on my contact lens, and with this eye, I could not see the mirror.”'],
    why: 'The nerve carries everything from one eye. Its light does not reach the midbrain either, so no pupil reacts to it.',
    lesson: '6.6',
  },
  {
    id: 'chiasm', name: 'Optic chiasm', where: 'The crossing of the two optic nerves', parts: ['optic', 'pituitary'], hits: TWO, levels: [2, 3],
    signs: ['dark:left:left', 'dark:right:right'],
    says: ['“When I drive, cars appear beside me from nowhere, on the left and on the right.”', '“It is as if I wore blinkers, like a horse.”'],
    why: 'Only the axons from the inner halves of the retinas cross here, and they see the outer halves of the world. A tumour of the pituitary gland, which sits right below, presses on them.',
    lesson: '6.6',
  },
  {
    id: 'facial', name: 'Facial nerve', where: 'The nerve to the muscles of one half of the face', parts: [], hits: LR, levels: [2, 3],
    signs: ['weak:face:same', 'weak:brow:same'],
    says: ['“I looked into the mirror this morning, and half of my face had fallen down.”', '“Soup runs out of my mouth, and one eye does not close. I am afraid that it is a stroke.”'],
    why: 'The nerve is the last piece of the way, so the whole half of the face fails, with the forehead. After a stroke in the cortex, the forehead still moves, because it gets orders from both hemispheres.',
    lesson: '4.3',
  },
  {
    id: 'ulnar', name: 'Nerve at the elbow', where: 'The ulnar nerve, where you hit your funny bone', parts: [], hits: LR, levels: [2, 3],
    signs: ['numb:finger:same', 'pain:finger:same'],
    says: ['“My little finger has been asleep for two weeks.”', '“I lean on my elbow all day when I work. Now two fingers feel like wood.”'],
    why: 'One nerve serves one patch of skin, with all kinds of feeling. No place in the brain would take exactly the little finger and half of its neighbour.',
    lesson: '7.4',
  },
  {
    id: 'synapse', name: 'Synapses on the muscles', where: 'Between nerve and muscle, in the whole body', parts: [], hits: TWO, levels: [3],
    signs: ['tires:all'],
    says: ['“In the morning I am fine. In the evening, I cannot hold up my own head.”', '“I begin to chew, and halfway through my dinner, I have to hold my chin.”'],
    why: 'In myasthenia gravis, the muscle has lost many of its receptors. The first signals are still strong enough. With every further one, less acetylcholine is released, and the muscle gives up.',
    lesson: '2.5',
  },
];
/** The board of suspects is sorted from top to bottom */
export const ZONES: { name: string; ids: string[] }[] = [
  { name: 'Cortex', ids: ['motor-outside', 'motor-inside', 'touch', 'broca', 'wernicke', 'v1', 'parietal', 'fusiform', 'mt', 'prefrontal'] },
  { name: 'Deep in the hemispheres', ids: ['hippocampus', 'amygdala', 'callosum', 'thalamus', 'capsule', 'subthalamic'] },
  { name: 'Brainstem and cerebellum', ids: ['midbrain', 'nigra', 'pons', 'medulla', 'cerebellum', 'vermis'] },
  { name: 'Spinal cord', ids: ['cord-neck-half', 'cord-chest', 'cord-chest-half'] },
  { name: 'Nerves and muscles', ids: ['optic', 'chiasm', 'facial', 'ulnar', 'synapse'] },
];
const BY = new Map(PLACES.map((p) => [p.id, p]));
export function placeOf(id: string): Place {
  const p = BY.get(id);
  if (!p) throw new Error(`No such place: ${id}`);
  return p;
}
export const opposite = (s: Side): Side => (s === 'left' ? 'right' : 'left');

export interface Lesion {
  place: string;
  hit: Hit;
}
export const same = (a: Lesion, b: Lesion): boolean => a.place === b.place && a.hit === b.hit;
export const lesions = (level: Level): Lesion[] => PLACES.filter((p) => p.levels.includes(level)).flatMap((p) => p.hits.map((hit) => ({ place: p.id, hit })));
/** "Left thalamus", "Broca’s area" */
export function nameOf(l: Lesion): string {
  const p = placeOf(l.place);
  return p.hits.length > 1 ? `${p.name}, on the ${l.hit}` : p.name;
}
const WHOLE: Record<string, string> = { callosum: 'in the middle', vermis: 'in the middle', chiasm: 'in the middle', 'cord-chest': 'whole cord', synapse: 'whole body' };
/** The word for one of the two sides, for a small button: "left", "both sides", "whole cord" */
export const sideWord = (l: Lesion): string => (l.hit === 'both' ? (WHOLE[l.place] ?? 'both sides') : l.hit);
export const idOf = (l: Lesion): string => `${l.place}-${l.hit}`;
/** Everything that goes wrong with this damage */
export function signsOf(l: Lesion): Set<string> {
  const s = l.hit === 'both' ? 'left' : l.hit;
  return new Set(placeOf(l.place).signs.map((x) => x.split(':').map((w) => (w === 'same' ? s : w === 'other' ? opposite(s) : w)).join(':')));
}
