/** Requests in a kitchen, and the road through the brain that each of them needs. */
export type Road = 'lower' | 'upper';
export type Stop = 'lgn' | 'v1' | 'v2' | 'v4' | 'loc' | 'ffa' | 'memory' | 'mt' | 'v3a' | 'reach' | 'grasp' | 'premotor' | 'motor';

/** Places in the brain (x, y, z in mm, right hemisphere), and the time when the news arrives there, ms */
export const STOPS: Record<Stop, { at: [number, number, number]; name: string; ms: number; road?: Road; side?: 1 | -1 }> = {
  lgn: { at: [22, -26, -3], name: 'Thalamus', ms: 40 },
  v1: { at: [10, -100, 2], name: 'V1', ms: 60 },
  v2: { at: [30, -90, -2], name: 'V2', ms: 70 },
  v4: { at: [33, -76, -18], name: 'V4', ms: 95, road: 'lower' },
  loc: { at: [46, -62, -14], name: 'LOC', ms: 130, road: 'lower' },
  ffa: { at: [40, -46, -26], name: 'FFA', ms: 160, road: 'lower' },
  memory: { at: [54, -8, -26], name: 'Front of the temporal lobe', ms: 210, road: 'lower' },
  mt: { at: [56, -66, 4], name: 'MT', ms: 80, road: 'upper' },
  v3a: { at: [28, -84, 28], name: 'V3A', ms: 80, road: 'upper' },
  reach: { at: [28, -62, 58], name: 'Where to reach', ms: 100, road: 'upper' },
  grasp: { at: [42, -44, 48], name: 'How to grasp', ms: 110, road: 'upper' },
  premotor: { at: [36, 1, 57], name: 'Premotor', ms: 130, road: 'upper' },
  motor: { at: [40, -17, 58], name: 'Hand area', ms: 150, road: 'upper' },
};
export type Thing = 'mug' | 'friend' | 'ball' | 'bowls' | 'cat' | 'spoon' | 'light';

export interface Request {
  id: string;
  ask: string;
  thing: Thing;
  road: Road;
  path: Stop[];
  /** With this road open */
  good: string;
  /** With this road blocked */
  bad: string;
  why: string;
  /** Is the answer a movement of the hand? */
  hand: boolean;
}
const EYE: Stop[] = ['lgn', 'v1', 'v2'];
export const REQUESTS: Request[] = [
  { id: 'what', ask: 'What is this?', thing: 'mug', road: 'lower', path: [...EYE, 'v4', 'loc', 'memory'], hand: false, good: '“A mug. The one with the crack.”', bad: '“Something red. I do not know what. Can I touch it?”', why: 'To name a thing, you have to put its parts together to a shape and compare it with things that you know.' },
  { id: 'pick', ask: 'Pick it up.', thing: 'mug', road: 'upper', path: [...EYE, 'v3a', 'reach', 'grasp', 'premotor', 'motor'], hand: true, good: 'The hand opens to the right width on the way and closes around the mug.', bad: 'The hand is wide open and lands beside the mug. It has to search for it.', why: 'The hand must know the place, the width and the angle at this moment, and as seen from your own body. It does not need to know that it is a mug.' },
  { id: 'who', ask: 'Who is at the window?', thing: 'friend', road: 'lower', path: [...EYE, 'v4', 'loc', 'ffa', 'memory'], hand: false, good: '“Jonas! Let him in.”', bad: '“I hear somebody knocking. Is it a person?”', why: 'Faces have their own area on this road, the fusiform face area (FFA).' },
  { id: 'catch', ask: 'Catch the ball!', thing: 'ball', road: 'upper', path: ['lgn', 'v1', 'mt', 'reach', 'premotor', 'motor'], hand: true, good: 'Got it. The hand was there before the ball.', bad: 'The hand closes too late, at a place where the ball is not.', why: 'Movement goes through the area MT. Where the ball will be is worth more than what it is.' },
  { id: 'colour', ask: 'Which spoon is the green one?', thing: 'spoon', road: 'lower', path: [...EYE, 'v4', 'memory'], hand: false, good: '“The one on the left.”', bad: '“The two shine a little differently. But which one is a spoon?”', why: 'Colour is important for knowing things apart. V4 and its neighbours do this. (D.F. could still see colours quite well, because this part was not damaged.)' },
  { id: 'larger', ask: 'Which bowl is larger?', thing: 'bowls', road: 'lower', path: [...EYE, 'loc', 'memory'], hand: false, good: '“The right one.”', bad: '“I cannot say. Are there two?”', why: 'This is a question about size, but the answer is a judgement and not a movement. So it takes the lower road.' },
  { id: 'step', ask: 'Do not step on the cat.', thing: 'cat', road: 'upper', path: [...EYE, 'v3a', 'reach', 'premotor', 'motor'], hand: false, good: 'The foot goes up just as high as it has to, without any thinking.', bad: 'The foot goes up much too high, and then comes down on the tail.', why: 'D.F. walked over obstacles without any problem, and could not say how high they were.' },
  { id: 'later', ask: 'Close your eyes, count to two, and pick up the mug.', thing: 'mug', road: 'lower', path: [...EYE, 'loc', 'memory', 'premotor', 'motor'], hand: true, good: 'A little clumsy, but it works. You remember where the mug was, and how wide.', bad: 'After two seconds, the hand knows nothing any more. It opens as for any thing.', why: 'A surprise? The upper road lives in the present. It forgets within a second or two. Whoever acts from memory needs the lower road. This is exactly where D.F. failed.' },
];
export type Open = 'both' | Road;
export const works = (q: Request, open: Open): boolean => open === 'both' || open === q.road;
/** When has the news reached this stop? */
export const arrival = (q: Request, i: number): number => (i === 0 ? STOPS[q.path[0]].ms : Math.max(STOPS[q.path[i]].ms, arrival(q, i - 1) + 10));
/** The first stop of the road that is blocked, or −1 */
export function blockedAt(q: Request, open: Open): number {
  return works(q, open) ? -1 : q.path.findIndex((s) => STOPS[s].road === q.road);
}
