/** The tests that you can do at the bedside. Each one shows some of the signs of the model, and only these. */
import { lesions, opposite, placeOf, signsOf, type Lesion, type Level, type Side } from './model';

export type Group = 'Talk' | 'Eyes' | 'Face and limbs' | 'Skin' | 'Movement' | 'Thinking';
export interface Result {
  /** Equal for two patients who cannot be told apart with this test */
  key: string;
  bad: boolean;
  say: string;
}
export interface Test {
  id: string;
  name: string;
  /** Minutes at the bedside */
  min: number;
  group: Group;
  /** What it looks for, for the summary: "strength of arms and legs" */
  about: string;
  /** Tests that make sense only on some levels */
  levels: Level[];
  read: (s: Set<string>) => Result;
}
const SIDES: Side[] = ['left', 'right'];
const A: Level[] = [1, 2, 3];
/** The sides on which a sign is there */
const on = (s: Set<string>, sign: string): Side[] => SIDES.filter((x) => s.has(`${sign}:${x}`));
const both = (l: Side[]): string => (l.length > 1 ? 'both' : l[0]);
export const list = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
const fine = (say: string): Result => ({ key: 'ok', bad: false, say });
const bad = (key: string, say: string): Result => ({ key, bad: true, say });
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** "the left arm and leg", "both legs", "the left half of the face and the right arm" */
export function limbs(s: Set<string>, sign: string, parts: string[]): string {
  const say: Record<string, string> = { face: 'half of the face', arm: 'arm', leg: 'leg', finger: 'little finger and half of the ring finger' };
  const bySide = SIDES.map((x) => ({ x, l: parts.filter((p) => s.has(`${sign}:${p}:${x}`)) })).filter((b) => b.l.length);
  const twice = parts.filter((p) => SIDES.every((x) => s.has(`${sign}:${p}:${x}`)));
  if (twice.length && bySide.every((b) => b.l.length === twice.length)) return `both ${twice.map((p) => (p === 'leg' ? 'legs' : p === 'arm' ? 'arms' : 'halves of the face')).join(' and ')}`;
  return list(bySide.map((b) => `the ${b.x} ${list(b.l.map((p) => say[p]))}`));
}
const keyOf = (s: Set<string>, sign: string, parts: string[]): string => parts.flatMap((p) => on(s, `${sign}:${p}`).map((x) => `${p}-${x}`)).join('+');

export const TESTS: Test[] = [
  {
    id: 'talk', name: 'Let {him} tell about {his} last holiday', min: 1, group: 'Talk', about: 'speaking', levels: [1, 3],
    read: (s) =>
      s.has('speech:halting')
        ? bad('halting', '“Sea … er … warm. Swim … swim … good.” Single words with long breaks, and {he} knows that it is not right.')
        : s.has('speech:empty')
          ? bad('empty', '“Oh yes, we took the round ones over there and then they were all tabled.” Fast and fluent, and it makes no sense. {He} does not notice.')
          : fine('{He} tells a good story, with whole sentences.'),
  },
  {
    id: 'obey', name: '“Point at the window, then at the door”', min: 1, group: 'Talk', about: 'understanding speech', levels: [1, 3],
    read: (s) => (s.has('lost:understand') ? bad('no', '{He} smiles, nods, and points at nothing. When you show it with your own arm, {he} does the same at once.') : fine('{He} does it at once.')),
  },
  {
    id: 'repeat', name: '“Say after me: The sun is shining today”', min: 1, group: 'Talk', about: 'repeating a sentence', levels: [1, 3],
    read: (s) => (s.has('lost:repeat') ? (s.has('speech:halting') ? bad('halting', '“Sun … shine … sun.”') : bad('empty', '“The son is chaining the day”, {he} says, and looks pleased.')) : fine('Word for word.')),
  },
  {
    id: 'fields', name: 'Wiggle a finger at the edge of the view, one eye at a time', min: 3, group: 'Eyes', about: 'both halves of the view of each eye', levels: A,
    read: (s) => {
      const d = SIDES.flatMap((eye) => SIDES.filter((h) => s.has(`dark:${eye}:${h}`)).map((h) => `${eye}-${h}`));
      if (!d.length) return fine('{He} sees the finger everywhere, with each eye.');
      const key = d.join('+');
      for (const x of SIDES) {
        if (key === `${x}-left+${x}-right`) return bad(key, `With the ${x} eye, {he} sees nothing at all. With the ${opposite(x)} eye, everything is fine.`);
        if (key === `left-${x}+right-${x}`) return bad(key, `With the left eye, the ${x} half of the view is missing. With the right eye, it is the same half.`);
      }
      return bad(key, 'Each eye sees only the half towards the nose. Both outer halves are missing.');
    },
  },
  {
    id: 'light', name: 'Shine a light into each eye', min: 1, group: 'Eyes', about: 'the pupils', levels: [2, 3],
    read: (s) => {
      const [wide] = on(s, 'pupil');
      const [blind] = on(s, 'light');
      if (wide) return bad(`wide-${wide}`, `The ${wide} pupil is large and stays large, whichever eye gets the light.`);
      if (blind) return bad(`blind-${blind}`, `Light in the ${blind} eye: nothing happens. Light in the ${opposite(blind)} eye: both pupils get small.`);
      return fine('Both pupils get small, whichever eye gets the light.');
    },
  },
  {
    id: 'follow', name: '“Follow my finger with your eyes”', min: 1, group: 'Eyes', about: 'eye movements', levels: [3],
    read: (s) => {
      const [x] = on(s, 'eye');
      return x ? bad(x, `The ${x} eye looks down and outwards, and does not follow. Its lid hangs down.`) : fine('Both eyes follow the finger to all sides.');
    },
  },
  {
    id: 'smile', name: '“Smile, and now lift your eyebrows”', min: 1, group: 'Face and limbs', about: 'the muscles of the face', levels: A,
    read: (s) => {
      const [x] = on(s, 'weak:face');
      if (!x) return fine('Both halves of the face move.');
      return s.has(`weak:brow:${x}`)
        ? bad(`all-${x}`, `The ${x} corner of the mouth stays down, and the ${x} half of the forehead stays smooth. The ${x} eye does not close.`)
        : bad(`low-${x}`, `The ${x} corner of the mouth stays down. The forehead moves on both sides.`);
    },
  },
  {
    id: 'push', name: '“Push against my hand”, with arms and legs', min: 2, group: 'Face and limbs', about: 'strength of arms and legs', levels: A,
    read: (s) => {
      const key = keyOf(s, 'weak', ['arm', 'leg']);
      return key ? bad(key, `Weak: ${limbs(s, 'weak', ['arm', 'leg'])}. Everything else is strong.`) : fine('Strong in all four limbs.');
    },
  },
  {
    id: 'again', name: '“Lift your arm, thirty times”', min: 3, group: 'Face and limbs', about: 'whether strength lasts', levels: [2, 3],
    read: (s) => {
      if (s.has('tires:all')) return bad('tires', 'The first lifts are strong. At the fifteenth, the arm gets no higher than the shoulder. After a rest, it works again. The other arm does the same.');
      const weak = keyOf(s, 'weak', ['arm']);
      return weak ? bad(weak, `The ${both(on(s, 'weak:arm'))} arm is weak from the first time, and gets no weaker. The other one is fine.`) : fine('The thirtieth time is as strong as the first one.');
    },
  },
  {
    id: 'cotton', name: 'Cotton on the skin, with closed eyes', min: 2, group: 'Skin', about: 'touch', levels: A,
    read: (s) => {
      const key = keyOf(s, 'numb', ['face', 'arm', 'leg', 'finger']);
      return key ? bad(key, `{He} feels nothing on ${limbs(s, 'numb', ['face', 'arm', 'leg', 'finger'])}. Everywhere else, {he} says “now” at the right moment.`) : fine('{He} says “now” each time, on all parts of the body.');
    },
  },
  {
    id: 'pin', name: 'A pin and a cold spoon', min: 2, group: 'Skin', about: 'pain and warmth', levels: [2, 3],
    read: (s) => {
      const key = keyOf(s, 'pain', ['face', 'arm', 'leg', 'finger']);
      return key ? bad(key, `On ${limbs(s, 'pain', ['face', 'arm', 'leg', 'finger'])}, the pin is not sharp and the spoon is not cold. Everything else is normal.`) : fine('Sharp is sharp and cold is cold, everywhere.');
    },
  },
  {
    id: 'bag', name: 'A key in the left hand, with closed eyes: “What is it?”', min: 1, group: 'Skin', about: 'naming what the left hand feels', levels: [1, 3],
    read: (s) =>
      s.has('lost:name-left')
        ? bad('name', '“No idea.” But the hand turns an invisible lock with it. In the right hand, {he} names it at once.')
        : s.has('numb:arm:left')
          ? bad('numb', '“Something. I do not feel what it is.” The hand does not explore it either.')
          : s.has('speech:halting') || s.has('speech:empty')
            ? bad('words', 'The word does not come, with neither hand. But {he} shows how one opens a door.')
            : fine('“A key.”'),
  },
  {
    id: 'nose', name: '“Touch my finger, then your nose”', min: 1, group: 'Movement', about: 'aiming with the arms', levels: A,
    read: (s) => {
      const weak = on(s, 'weak:arm');
      const [x] = on(s, 'clumsy');
      const [slow] = on(s, 'slow');
      if (x) return bad(`miss-${x}`, `The ${x} hand zigzags, shakes more and more, and lands on the cheek. The ${opposite(x)} hand is precise.`);
      if (weak.length) return bad(`weak-${both(weak)}`, `The ${both(weak)} arm is too weak to get there. The other one is precise.`);
      if (slow) return bad(`slow-${slow}`, `Precise with both hands, but the ${slow} one is as slow as a snail.`);
      return fine('Quick and precise, with both hands.');
    },
  },
  {
    id: 'walk', name: 'Walk along a line', min: 1, group: 'Movement', about: 'walking', levels: A,
    read: (s) => {
      const leg = on(s, 'weak:leg');
      const [slow] = on(s, 'slow');
      if (leg.length) return bad(`weak-${both(leg)}`, leg.length > 1 ? '{He} cannot stand.' : `The ${leg[0]} leg drags behind.`);
      if (s.has('walk:sway')) return bad('sway', '{He} stands with the feet wide apart, sways, and leaves the line after two steps.');
      if (on(s, 'numb:leg').length) return bad(`numb-${both(on(s, 'numb:leg'))}`, `The ${both(on(s, 'numb:leg'))} foot stamps, and {he} looks at it all the time. With closed eyes, {he} would fall.`);
      if (slow) return bad(`slow-${slow}`, `Small steps, and the ${slow} arm does not swing.`);
      return fine('Straight as an arrow.');
    },
  },
  {
    id: 'rest', name: 'Watch the hands while they rest', min: 1, group: 'Movement', about: 'movements that nobody wants', levels: [3],
    read: (s) => {
      const [t] = on(s, 'tremor');
      const [f] = on(s, 'fling');
      if (t) return bad(`tremor-${t}`, `The ${t} hand trembles, about five times a second, as if it rolled a pill. When {he} reaches for something, it stops.`);
      if (f) return bad(`fling-${f}`, `The ${f} arm suddenly flies out, again and again. {He} tries to hold it with the other hand.`);
      return fine('They lie still.');
    },
  },
  {
    id: 'swallow', name: '“Drink a sip of water, and say aah”', min: 1, group: 'Movement', about: 'throat and voice', levels: [3],
    read: (s) => (s.has('lost:swallow') ? bad('no', 'The voice is hoarse, and {he} chokes on the water.') : fine('No problem, and the voice is clear.')),
  },
  {
    id: 'words', name: 'Remember three words for five minutes', min: 5, group: 'Thinking', about: 'new memories', levels: [1, 3],
    read: (s) => (s.has('lost:episodes') ? bad('no', '“Which words?” {He} does not remember that there were any.') : s.has('lost:understand') ? bad('words', '{He} does not understand what you want.') : fine('All three are still there.')),
  },
  {
    id: 'stars', name: 'Cross out all stars on a page', min: 2, group: 'Thinking', about: 'attention to both sides', levels: [1, 3],
    read: (s) => (s.has('lost:left') ? bad('left', 'All stars on the right half are crossed out, and none on the left. “I am finished”, {he} says.') : fine('Not a single star is left.')),
  },
  {
    id: 'faces', name: 'Photos of famous people', min: 2, group: 'Thinking', about: 'recognising faces', levels: [1, 3],
    read: (s) => (s.has('lost:faces') ? bad('no', '“A woman, about forty, friendly. No, I do not know her.” As soon as you say the name, {he} knows everything about her.') : fine('{He} knows most of them.')),
  },
  {
    id: 'fear', name: 'Photos of a happy, a sad and a frightened face', min: 2, group: 'Thinking', about: 'seeing fear in a face', levels: [3],
    read: (s) => (s.has('lost:fear') ? bad('no', 'Happy, sad, and at the third one {he} hesitates. “I do not know what this one feels. Surprised?”') : fine('All three are right.')),
  },
  {
    id: 'film', name: 'A film of a car. “Is it coming or going?”', min: 1, group: 'Thinking', about: 'seeing movement', levels: [3],
    read: (s) => (s.has('lost:motion') ? bad('no', '“It is small. Now it is large.” How it got from one to the other, {he} cannot say.') : fine('“It is coming.”')),
  },
  {
    id: 'cards', name: 'Sort cards, and the rule changes without a word', min: 4, group: 'Thinking', about: 'dropping an old rule', levels: [1, 3],
    read: (s) =>
      s.has('lost:rule') ? bad('no', '{He} finds the first rule quickly. Then it changes, and {he} goes on with the old one. “Wrong, I know”, {he} says, and does it again.') : s.has('lost:understand') ? bad('words', '{He} does not understand what you want.') : fine('After a few mistakes, {he} has found the new rule.'),
  },
];
const BY = new Map(TESTS.map((t) => [t.id, t]));
export function testOf(id: string): Test {
  const t = BY.get(id);
  if (!t) throw new Error(`No such test: ${id}`);
  return t;
}
export const testsFor = (level: Level): Test[] => TESTS.filter((t) => t.levels.includes(level));

const memo = new Map<string, Result>();
export function resultOf(test: string, l: Lesion): Result {
  const k = `${test}|${l.place}|${l.hit}`;
  let r = memo.get(k);
  if (!r) memo.set(k, (r = testOf(test).read(signsOf(l))));
  return r;
}
/** The places that explain all results so far */
export const fitting = (level: Level, real: Lesion, done: string[]): Lesion[] => lesions(level).filter((l) => done.every((t) => resultOf(t, l).key === resultOf(t, real).key));
/** The first test that speaks against a place, if there is one */
export const against = (l: Lesion, real: Lesion, done: string[]): string | undefined => done.find((t) => resultOf(t, l).key !== resultOf(t, real).key);

/** How many bits a test is worth: how well it divides the places that are still possible */
export function worth(test: string, open: Lesion[]): number {
  const n = new Map<string, number>();
  for (const l of open) {
    const k = resultOf(test, l).key;
    n.set(k, (n.get(k) ?? 0) + 1);
  }
  return [...n.values()].reduce((s, c) => s - (c / open.length) * Math.log2(c / open.length), 0);
}
/** The test that tells the most for each minute, or null when no test can help any more */
export function next(level: Level, open: Lesion[], done: string[]): string | null {
  let best: string | null = null;
  let top = 1e-9;
  for (const t of testsFor(level)) {
    if (done.includes(t.id)) continue;
    const w = worth(t.id, open) / (0.6 + t.min);
    if (w > top) [top, best] = [w, t.id];
  }
  return best;
}
/** How somebody would do it who always takes the test that tells the most and does not listen to the story */
export function shortest(level: Level, real: Lesion): string[] {
  const done: string[] = [];
  for (;;) {
    const open = fitting(level, real, done);
    if (open.length < 2) return done;
    const t = next(level, open, done);
    if (!t) return done;
    done.push(t);
  }
}
export const minutes = (tests: string[]): number => tests.reduce((s, t) => s + testOf(t).min, 0);

/** Three stars for a visit that is as short as the shortest way, one for the right answer at the end of a long day */
export function stars(level: Level, real: Lesion, done: string[], tries: number): number {
  const par = Math.max(6, minutes(shortest(level, real)));
  const used = minutes(done);
  const s = used <= par * 1.15 ? 3 : used <= par * 1.9 ? 2 : 1;
  return Math.max(1, s - (tries - 1));
}

export { cap, placeOf };
