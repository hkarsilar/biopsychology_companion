/** Three theories of emotion, and four tests in which they say different things. */
export type Theory = 'james' | 'cannon' | 'schachter';
export type Test = 'snake' | 'clock' | 'cut' | 'needle' | 'bridge';
export const THEORIES: [Theory, string][] = [
  ['james', 'James and Lange'],
  ['cannon', 'Cannon and Bard'],
  ['schachter', 'Schachter and Singer'],
];
export const TESTS: [Test, string][] = [
  ['snake', 'A snake in the grass'],
  ['clock', 'The snake and a stopwatch'],
  ['cut', 'The snake, but no news from the body'],
  ['needle', 'An injection of adrenaline, no snake'],
  ['bridge', 'A shaky bridge and an attractive stranger'],
];
export type Node = 'event' | 'brain' | 'body' | 'thought' | 'feeling';
/** Which wires each theory has */
export const WIRES: Record<Theory, [Node, Node][]> = {
  james: [['event', 'brain'], ['brain', 'body'], ['body', 'feeling']],
  cannon: [['event', 'brain'], ['brain', 'body'], ['brain', 'feeling']],
  schachter: [['event', 'brain'], ['brain', 'body'], ['brain', 'thought'], ['body', 'feeling'], ['thought', 'feeling']],
};
/** Seconds: a message inside the brain is fast, and organs are slow */
const SEEN = 0.2;
const FAST = 0.12;
const HEART = 1.3;
const BACK = 0.3;
const THINK = 0.9;

export interface Pulse {
  from: Node;
  to: Node;
  /** Start and end, in seconds */
  t0: number;
  t1: number;
  /** Stopped halfway: the way is cut */
  stopped?: boolean;
}
export interface Film {
  pulses: Pulse[];
  /** When each part begins, in seconds. Missing: never */
  start: Partial<Record<'body' | 'thought' | 'feeling', number>>;
  /** How strong the feeling is, 0 to 1 */
  strength: number;
  word: string;
  thought: string;
  end: number;
}

export function film(theory: Theory, test: Test): Film {
  const cut = test === 'cut';
  const needle = test === 'needle';
  const bridge = test === 'bridge';
  const pulses: Pulse[] = [];
  const start: Film['start'] = {};
  let body = 0;
  if (needle) {
    // The needle works on the body directly
    pulses.push({ from: 'event', to: 'body', t0: 0, t1: HEART });
    body = HEART;
  } else {
    pulses.push({ from: 'event', to: 'brain', t0: 0, t1: SEEN }, { from: 'brain', to: 'body', t0: SEEN, t1: SEEN + HEART });
    body = SEEN + HEART;
  }
  start.body = body;
  let strength = 0;
  let word = 'nothing';
  let thought = '';
  if (theory === 'james') {
    pulses.push({ from: 'body', to: 'feeling', t0: body, t1: body + BACK, stopped: cut });
    if (!cut) {
      start.feeling = body + BACK;
      strength = 1;
      word = 'fear';
    }
  } else if (theory === 'cannon') {
    if (!needle) {
      pulses.push({ from: 'brain', to: 'feeling', t0: SEEN, t1: SEEN + FAST });
      start.feeling = SEEN + FAST;
      strength = 1;
      word = 'fear';
    }
  } else {
    const t0 = needle ? body + BACK : SEEN;
    pulses.push({ from: 'brain', to: 'thought', t0, t1: t0 + THINK });
    start.thought = t0 + THINK;
    thought = needle ? 'My heart races. Why?' : bridge ? 'What a lovely person!' : 'A snake! Dangerous!';
    const both = Math.max(body, t0 + THINK);
    pulses.push({ from: 'body', to: 'feeling', t0: both, t1: both + BACK, stopped: cut });
    pulses.push({ from: 'thought', to: 'feeling', t0: both, t1: both + BACK });
    start.feeling = both + BACK;
    strength = cut ? 0.2 : needle ? 0.12 : 1;
    word = needle ? 'restless' : bridge ? 'love?' : 'fear';
  }
  return { pulses, start, strength, word, thought, end: Math.max(...pulses.map((p) => p.t1)) + 0.5 };
}

export type Mark = 'yes' | 'half' | 'no';
/** What experiments have found, and how well each theory did */
export const FOUND: Record<Exclude<Test, 'snake'>, { text: string; marks: Record<Theory, Mark> }> = {
  clock: {
    text: 'You are startled within a few tenths of a second. The heart and the skin need one or two seconds to answer.',
    marks: { james: 'no', cannon: 'yes', schachter: 'no' },
  },
  cut: {
    text: 'People with a high injury of the spinal cord still feel fear, anger and joy. Some say that strong feelings have become a little weaker.',
    marks: { james: 'half', cannon: 'yes', schachter: 'half' },
  },
  needle: {
    text: 'In 1924, most people said: “I feel as if I were afraid.” As if! They noticed the racing heart, and it was not a real emotion.',
    marks: { james: 'no', cannon: 'yes', schachter: 'yes' },
  },
  bridge: {
    text: 'In 1974, men were interviewed by a woman on a high, shaky bridge. Later, more of them called her than men from a safe bridge. It seems that they had taken a part of the fear for attraction.',
    marks: { james: 'no', cannon: 'no', schachter: 'yes' },
  },
};
