/**
 * "What does it take to...?": everyday tasks as a walk through the brain. The arrows follow the story,
 * not every axon. `off` tells what happens when this part does not work.
 */
export interface Step {
  part: string;
  say: string;
  off: string;
  /** The step (counted from 0) that this one follows; the one before it when left out */
  after?: number;
}
export interface Task {
  id: string;
  /** Completes "What does it take to" */
  name: string;
  /** Lesson where it comes back */
  lesson?: string;
  steps: Step[];
}

export const TASKS: Task[] = [
  {
    id: 'friend',
    name: 'recognise a friend',
    lesson: '6.8',
    steps: [
      { part: 'v1', say: 'Edges, light and dark, one small piece of the picture at a time.', off: 'You see nothing in the opposite half of your view, although your eyes are fine.' },
      { part: 'visual-association', say: 'The pieces become lines, surfaces and shapes.', off: 'You see something, but the pieces do not come together.' },
      { part: 'fusiform', say: 'It is a face, and you know it.', off: 'You see two eyes, a nose and a mouth, but not whose they are. You wait for the voice.' },
      { part: 'temporal', say: 'Who it is: the name, the dog, the trip last summer.', off: 'The face looks familiar, but you know nothing about the person any more.' },
      { part: 'amygdala', say: 'This person matters to you. Your body notices it before you have found the name.', off: 'You know exactly who it is, but your body reacts less than it did.', after: 2 },
    ],
  },
  {
    id: 'ball',
    name: 'catch a ball',
    lesson: '6.8',
    steps: [
      { part: 'v1', say: 'A round spot, a little larger every moment.', off: 'You see nothing in the opposite half of your view. A ball from that side hits you.' },
      { part: 'mt', say: 'How fast is it, and where is it going?', off: 'The ball hangs in the air, and then it is suddenly somewhere else.' },
      { part: 'superior-parietal', say: 'Where will it be, seen from your hand?', off: 'You see the ball well, but your hand goes next to it.' },
      { part: 'premotor', say: 'Prepare the arm, and open the hand as wide as a ball.', off: 'The hand arrives, but in the wrong shape.' },
      { part: 'motor', say: 'Go. The command runs down to the spinal cord.', off: 'The opposite hand is weak, and the fingers do not obey one by one.' },
      { part: 'cerebellum', say: 'Small corrections on the way, too fast for you to notice.', off: 'The hand comes too late, goes too far, and shakes just before the ball.' },
    ],
  },
  {
    id: 'read',
    name: 'read a word aloud',
    lesson: '4.6',
    steps: [
      { part: 'v1', say: 'Lines and curves, in the sharp middle of your view.', off: 'You lose half of the line, and often also the place where you were.' },
      { part: 'fusiform', say: 'On the left side, this area has learned to see whole words at once.', off: 'Letters are only drawings now. You can still write, but you cannot read what you wrote.' },
      { part: 'wernicke', say: 'What the word means.', off: 'The word makes no sense to you, and what you say makes little sense to others.' },
      { part: 'broca', say: 'Put the sounds in the right order.', off: 'You know what you want to say, but it comes out slowly, with a lot of effort, or not at all.' },
      { part: 'motor', say: 'Lips, tongue and larynx move.', off: 'The words are the right ones, but they sound slurred.' },
    ],
  },
  {
    id: 'stove',
    name: 'pull your hand off a hot stove',
    lesson: '7.7',
    steps: [
      { part: 'spinal-cord', say: 'The reflex. Your hand is already moving, and the brain does not know why yet.', off: 'If only the cord above is cut, the hand still pulls back, but you never feel why. If these cells are lost, it stays where it is.' },
      { part: 'thalamus', say: 'A moment later the news arrives, and is sent on to several places at once.', off: 'The opposite side of the body feels numb.' },
      { part: 'somatosensory', say: 'Where? At the tip of the right index finger.', off: 'It hurts, but you cannot say exactly where.' },
      { part: 'anterior-cingulate', say: 'This is bad. Do something!', off: 'You still feel the pain, but it bothers you less.', after: 1 },
      { part: 'motor', say: 'Now on purpose: hold the hand under cool water.', off: 'You know what to do, but the hand is too weak to open the tap.' },
    ],
  },
  {
    id: 'spider',
    name: 'jump at a spider',
    lesson: '8.4',
    steps: [
      { part: 'thalamus', say: 'A quick, rough picture: something small, with legs.', off: 'Hardly anything that you see or hear gets any further.' },
      { part: 'amygdala', say: 'Danger? Better a false alarm than none.', off: 'You see it and stay calm, also when it is dangerous.' },
      { part: 'periaqueductal-grey', say: 'Freeze, or jump.', off: 'The alarm rings, but nobody freezes or runs. This is known from animals.' },
      { part: 'hypothalamus', say: 'Heart faster, hands wet, adrenaline into the blood.', off: 'The heart and the glands do not get the message.', after: 1 },
      { part: 'v1', say: 'Meanwhile, the slow and exact picture.', off: 'You jump, and cannot say what you saw.', after: 0 },
      { part: 'prefrontal', say: 'It is the green end of a tomato. Calm down.', off: 'The alarm goes on, although you know better.' },
    ],
  },
  {
    id: 'parked',
    name: 'remember where you parked',
    lesson: '4.7',
    steps: [
      { part: 'prefrontal', say: 'The question: where did I leave the car this morning? Not yesterday.', off: 'You do not search well, or you mix up yesterday and today.' },
      { part: 'hippocampus', say: 'The moment comes back: the rain, the yellow van, the tree.', off: 'The moment was never stored. You remember your first car, but not this morning.' },
      { part: 'parahippocampal', say: 'What the place looked like.', off: 'You know streets and houses when you see them, but no place looks familiar.' },
      { part: 'posterior-cingulate', say: 'From the map in your head to left and right from here.', off: 'You recognise every building, but you cannot say which way to turn there.' },
    ],
  },
  {
    id: 'asleep',
    name: 'fall asleep',
    steps: [
      { part: 'suprachiasmatic-nucleus', say: 'It is late, says the clock.', off: 'You sleep about as much as before, but in pieces, all over day and night.' },
      { part: 'pineal', say: 'Melatonin into the blood: it is night.', off: 'Most people sleep nearly as before. Melatonin tells the time, it does not switch you off.' },
      { part: 'hypothalamus', say: 'A small group of cells switches off the cells that keep you awake.', off: 'You are tired, and you cannot fall asleep.', after: 0 },
      { part: 'reticular-formation', say: 'The cells that keep the cortex awake go quiet.', off: 'Damage here does the opposite: nobody can wake you up.' },
      { part: 'thalamus', say: 'The gate closes. The street outside no longer reaches the cortex.', off: 'After damage on both sides, people are sleepy all day long.' },
    ],
  },
  {
    id: 'cake',
    name: 'say no to a second piece of cake',
    lesson: '8.5',
    steps: [
      { part: 'ventral-tegmental-area', say: 'Cake! Dopamine: this could be good.', off: 'Nothing seems worth an effort.' },
      { part: 'accumbens', say: 'Wanting. Your hand is already on its way.', off: 'You still like cake, but you do not get up for it.' },
      { part: 'orbitofrontal', say: 'How good is it now, when you are already full?', off: 'It stays just as attractive, although you are full.' },
      { part: 'prefrontal', say: 'The plan was one piece.', off: 'You can repeat the plan word for word, while you eat.' },
      { part: 'subthalamic-nucleus', say: 'Stop. Hold the hand back.', off: 'The brake is gone. After a small stroke here, the opposite arm flies about on its own.' },
    ],
  },
  {
    id: 'music',
    name: 'enjoy a song',
    steps: [
      { part: 'medial-geniculate', say: 'The last stop before the cortex for everything that you hear.', off: 'After damage on one side you still hear with both ears. The way is double.' },
      { part: 'auditory', say: 'Tones, one after another, high and low.', off: 'After damage on both sides you notice that there is a sound, but not what it is.' },
      { part: 'temporal', say: 'You know this song.', off: 'You hear every tone, and do not recognise the song.' },
      { part: 'putamen', say: 'The beat. Your foot wants to move.', off: 'The beat is harder to feel, and to keep.', after: 1 },
      { part: 'accumbens', say: 'Goose bumps when the best part comes.', off: 'You hear that it is good music, but it leaves you cold.', after: 2 },
    ],
  },
  {
    id: 'bicycle',
    name: 'ride a bicycle and think of something else',
    lesson: '4.8',
    steps: [
      { part: 'medulla', say: 'News from the inner ear: you are tipping to the left.', off: 'The world turns, and you fall to one side.' },
      { part: 'cerebellum', say: 'A tiny turn of the handlebar, before you notice anything.', off: 'Every correction is too large or too late.' },
      { part: 'putamen', say: 'Pedal, pedal, pedal. The routine runs on its own.', off: 'The routine is gone. You have to think about every movement, as on your first day.' },
      { part: 'motor', say: 'Commands for legs and hands.', off: 'The opposite leg is weak and slips off the pedal.' },
      { part: 'prefrontal', say: 'Free for other things: what shall I cook tonight?', off: 'You ride as well as before, but forget where you were going.', after: 2 },
    ],
  },
  {
    id: 'coffee',
    name: 'wake up to the smell of coffee',
    steps: [
      { part: 'olfactory-bulb', say: 'A pattern of molecules from the nose. No detour through the thalamus.', off: 'No smell at all. Most of the taste of food is gone too.' },
      { part: 'amygdala', say: 'Nice, or not nice?', off: 'Smells are still smells, but they touch you less.' },
      { part: 'orbitofrontal', say: 'Coffee, and a good one.', off: 'You smell something, but you cannot tell coffee from petrol.', after: 0 },
      { part: 'hippocampus', say: 'Sundays at your grandmother’s.', off: 'It smells of coffee, and no memory comes with it.', after: 0 },
      { part: 'motor', say: 'Out of bed.', off: 'You want to get up, but half of your body does not follow.', after: 2 },
    ],
  },
  {
    id: 'heat',
    name: 'cool down on a hot day',
    lesson: '4.7',
    steps: [
      { part: 'hypothalamus', say: 'The blood is half a degree too warm.', off: 'The temperature of your body goes up and down with the room.' },
      { part: 'medulla', say: 'Open the blood vessels in the skin, start to sweat.', off: 'The orders do not arrive. Without this part you would not breathe either.' },
      { part: 'spinal-cord', say: 'The last stop on the way to the sweat glands.', off: 'Below the injury you do not sweat, and a hot day becomes dangerous.' },
      { part: 'insula', say: 'You feel hot and sticky.', off: 'You feel less of the heat, and stay in the sun.', after: 0 },
      { part: 'prefrontal', say: 'Shade. And then ice cream.', off: 'You stay where you are, until somebody takes you inside.' },
    ],
  },
];
/** The step before step `i`, or -1 */
export const before = (t: Task, i: number): number => t.steps[i].after ?? i - 1;
/** Everything that no longer gets its news when step `i` fails: the step itself and all that follow from it */
export function lost(t: Task, i: number): Set<number> {
  const out = new Set([i]);
  t.steps.forEach((_, k) => {
    if (k > i && out.has(before(t, k))) out.add(k);
  });
  return out;
}
