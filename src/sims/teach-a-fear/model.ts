/**
 * Fear learning by prediction error (Rescorla and Wagner), with a second memory for "it is over".
 * The first memory sits in the amygdala. The second one is held by the ventromedial prefrontal cortex,
 * belongs to one room, and is partly lost after a night.
 */
export type Step = 'B+' | 'B' | 'Y+' | 'Y' | 'BY+' | 'night' | 'room';
export const STEPS: [Step, string][] = [
  ['B+', 'blue + horn'],
  ['B', 'blue alone'],
  ['Y+', 'yellow + horn'],
  ['Y', 'yellow alone'],
  ['BY+', 'both + horn'],
  ['night', 'a night'],
  ['room', 'the other room'],
];
export type Who = 'healthy' | 'amygdala' | 'vmpfc' | 'hippocampus';
export const PEOPLE: [Who, string][] = [
  ['healthy', 'A healthy brain'],
  ['amygdala', 'Without amygdalas'],
  ['vmpfc', 'Damage to the vmPFC'],
  ['hippocampus', 'Without hippocampi'],
];
export const MOST = 26;
type Cue = 'b' | 'y';
type Two = [number, number];
export interface Mind {
  /** Picture and horn belong together: 0 to 1 */
  fear: Record<Cue, number>;
  /** "It is over", for each room: what stays, and what is only from today */
  safe: Record<Cue, { kept: Two; today: Two }>;
  room: 0 | 1;
  /** What this person could tell you: pictures with a horn, and without, in a row */
  heard: Record<Cue, number>;
  quiet: Record<Cue, number>;
}
export const FRESH = (): Mind => ({
  fear: { b: 0, y: 0 },
  safe: { b: { kept: [0, 0], today: [0, 0] }, y: { kept: [0, 0], today: [0, 0] } },
  room: 0,
  heard: { b: 0, y: 0 },
  quiet: { b: 0, y: 0 },
});
/** How fast fear and safety are learned, and how much of the safety still holds in the other room */
const [FAST, SAFE, LEAK] = [0.42, 0.42, 0.12];

export const cues = (s: Step): Cue[] => (s === 'BY+' ? ['b', 'y'] : s[0] === 'B' ? ['b'] : s[0] === 'Y' ? ['y'] : []);
/** The brake that works in this room */
export function brake(m: Mind, c: Cue, who: Who): number {
  const s = m.safe[c];
  const here = s.kept[m.room] + s.today[m.room];
  const there = s.kept[1 - m.room] + s.today[1 - m.room];
  return who === 'hippocampus' ? Math.min(1, here + there) : here + LEAK * there;
}
/** How much this person sweats when the picture comes, 0 to 1 */
export function sweat(m: Mind, list: Cue[], who: Who): number {
  return Math.min(1, Math.max(0, list.reduce((a, c) => a + m.fear[c] - brake(m, c, who), 0)));
}
export interface Shown {
  step: Step;
  room: 0 | 1;
  /** Sweat before the horn; null for a night or a change of room */
  sweat: number | null;
  mind: Mind;
}
const copy = (m: Mind): Mind => JSON.parse(JSON.stringify(m));

export function next(old: Mind, step: Step, who: Who): Shown {
  const m = copy(old);
  if (step === 'room') m.room = m.room ? 0 : 1;
  else if (step === 'night') {
    for (const c of ['b', 'y'] as const)
      for (const r of [0, 1] as const) {
        const s = m.safe[c];
        s.kept[r] += (who === 'vmpfc' ? 0.06 : 0.45) * s.today[r];
        s.today[r] = 0;
      }
  } else {
    const list = cues(step);
    const horn = step.endsWith('+');
    const net = list.reduce((a, c) => a + m.fear[c] - brake(m, c, who), 0);
    const out = sweat(m, list, who);
    for (const c of list) {
      if (horn) {
        if (who !== 'amygdala') m.fear[c] = Math.min(1.05, m.fear[c] + FAST * Math.max(0, 1 - net));
        m.safe[c].today[m.room] *= 0.6;
        m.heard[c]++;
        m.quiet[c] = 0;
      } else {
        m.safe[c].today[m.room] += (SAFE * out) / list.length;
        m.quiet[c]++;
      }
    }
    return { step, room: m.room, sweat: out, mind: m };
  }
  return { step, room: m.room, sweat: null, mind: m };
}
export function play(plan: Step[], who: Who): Shown[] {
  let m = FRESH();
  return plan.map((s) => {
    const o = next(m, s, who);
    m = o.mind;
    return o;
  });
}
const many = (s: Step, n: number): Step[] => Array.from({ length: n }, () => s);
export const PLANS: Record<string, { plan: Step[]; who?: Who }> = {
  start: { plan: many('B+', 5) },
  over: { plan: [...many('B+', 5), ...many('B', 7)] },
  night: { plan: [...many('B+', 5), ...many('B', 7), 'night', 'B'] },
  room: { plan: [...many('B+', 5), 'room', ...many('B', 7), 'room', 'B'] },
  block: { plan: [...many('B+', 6), ...many('BY+', 6), 'Y'] },
  amygdala: { plan: [...many('B+', 6), 'B'], who: 'amygdala' },
  vmpfc: { plan: [...many('B+', 5), ...many('B', 7), 'night', 'B'], who: 'vmpfc' },
  hippocampus: { plan: [...many('B+', 5), 'room', ...many('B', 7), 'room', 'B'], who: 'hippocampus' },
};
