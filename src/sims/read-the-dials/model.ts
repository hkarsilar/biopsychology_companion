/** Six states of the same kind of body, as five numbers. Averages are roughly those of the big reviews; people differ a lot around them. */
export type State = 'anger' | 'fear' | 'joy' | 'sadness' | 'disgust' | 'stairs';
export const STATES: [State, string][] = [
  ['anger', 'Anger'],
  ['fear', 'Fear'],
  ['joy', 'Joy'],
  ['sadness', 'Sadness'],
  ['disgust', 'Disgust'],
  ['stairs', 'Only climbed the stairs'],
];
export type Dial = 'heart' | 'breath' | 'finger' | 'sweat' | 'pupil';
export const DIALS: Dial[] = ['heart', 'breath', 'finger', 'sweat', 'pupil'];
export type Body = Record<Dial, number>;

/** At rest: beats and breaths per minute, °C at the fingertip, skin conductance (µS), pupil in mm */
export const REST: Body = { heart: 70, breath: 14, finger: 32.6, sweat: 3.2, pupil: 3.6 };
const REST_SD: Body = { heart: 7, breath: 1.6, finger: 0.9, sweat: 0.8, pupil: 0.35 };
/** Average change in each state */
export const CHANGE: Record<State, Body> = {
  anger: { heart: 13, breath: 3.4, finger: 0.4, sweat: 2.2, pupil: 0.6 },
  fear: { heart: 13, breath: 4.4, finger: -0.5, sweat: 2.5, pupil: 0.8 },
  joy: { heart: 7, breath: 3, finger: 0.2, sweat: 1.5, pupil: 0.5 },
  sadness: { heart: 3, breath: -0.6, finger: -0.4, sweat: 0.5, pupil: 0.1 },
  disgust: { heart: 0, breath: -0.8, finger: -0.3, sweat: 1.9, pupil: 0 },
  stairs: { heart: 25, breath: 7.5, finger: 0.2, sweat: 2, pupil: 0.3 },
};
/** How much people differ in this change */
export const SPREAD: Body = { heart: 10, breath: 3.4, finger: 0.75, sweat: 1.5, pupil: 0.55 };

export interface Person {
  state: State;
  rest: Body;
  now: Body;
  scene: number;
}
/** What has just happened, two stories for each state */
export const SCENES: Record<State, [string, string]> = {
  anger: ['Somebody has just taken the parking space that this person had waited for.', 'A stranger has pushed in front of this person at the counter, and grinned.'],
  fear: ['This person is alone in the lift. It has stopped with a jerk, and the light is out.', 'The plane has just dropped some metres, and somebody has screamed.'],
  joy: ['The letter says: accepted.', 'An old friend has just walked in, after three years abroad.'],
  sadness: ['The dog of the family has died this morning.', 'The best friend is moving to the other side of the world, and the train has just left.'],
  disgust: ['The milk came out of the carton in lumps, and it was already in the mouth.', 'Under the shoe, something soft gives way. It smells.'],
  stairs: ['Nothing has happened. The lift is broken, and the office is on the fourth floor.', 'Nothing has happened. This person has just carried a crate upstairs.'],
};

const bell = (r: () => number) => {
  let s = 0;
  for (let i = 0; i < 6; i++) s += r();
  return (s - 3) / Math.sqrt(0.5);
};
export function someone(r: () => number, state?: State): Person {
  const st = state ?? STATES[Math.floor(r() * STATES.length)][0];
  const rest = {} as Body;
  const now = {} as Body;
  for (const d of DIALS) {
    rest[d] = REST[d] + REST_SD[d] * bell(r);
    now[d] = rest[d] + CHANGE[st][d] + SPREAD[d] * bell(r);
  }
  now.heart = Math.max(48, now.heart);
  now.sweat = Math.max(0.6, now.sweat);
  now.breath = Math.max(7, now.breath);
  return { state: st, rest, now, scene: r() < 0.5 ? 0 : 1 };
}

/** The best possible guess from the five changes alone: the state whose average is nearest, in units of the spread. */
export function guess(p: Person): State {
  let best: State = 'anger';
  let far = Infinity;
  for (const [s] of STATES) {
    let d = 0;
    for (const k of DIALS) d += ((p.now[k] - p.rest[k] - CHANGE[s][k]) / SPREAD[k]) ** 2;
    if (d < far) [far, best] = [d, s];
  }
  return best;
}
/** Rows: what it was. Columns: what the computer said. Shares from 0 to 1. */
export function table(r: () => number, each = 100): { grid: number[][]; right: number } {
  const ids = STATES.map((s) => s[0]);
  let right = 0;
  const grid = ids.map((s) => {
    const n = ids.map(() => 0);
    for (let i = 0; i < each; i++) {
      const g = guess(someone(r, s));
      n[ids.indexOf(g)] += 1 / each;
      if (g === s) right++;
    }
    return n;
  });
  return { grid, right: right / (each * ids.length) };
}
