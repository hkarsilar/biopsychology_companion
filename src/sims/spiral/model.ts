/**
 * Eight parts of a life and a brain that push each other, as in a loop. 0 = fine, 1 = as bad as it gets.
 *
 * Each part follows the sum of its arrows with its own speed. With a weak pull, the system has one resting
 * place. With a stronger one, it has two, and a push can take it from the first to the second.
 */
export type Part = 'trouble' | 'alarm' | 'cortisol' | 'hippo' | 'mood' | 'worry' | 'sleep' | 'less';
export const PARTS: { id: Part; name: string; short: string; days: number }[] = [
  { id: 'trouble', name: 'trouble in daily life', short: 'trouble', days: 12 },
  { id: 'alarm', name: 'an alert amygdala', short: 'amygdala', days: 3 },
  { id: 'cortisol', name: 'cortisol', short: 'cortisol', days: 2 },
  { id: 'hippo', name: 'a worn hippocampus', short: 'hippocampus', days: 24 },
  { id: 'mood', name: 'low mood', short: 'low mood', days: 7 },
  { id: 'worry', name: 'rumination', short: 'rumination', days: 4 },
  { id: 'sleep', name: 'bad sleep', short: 'bad sleep', days: 3 },
  { id: 'less', name: 'doing less', short: 'doing less', days: 9 },
];
export interface Arrow {
  from: Part;
  to: Part;
  w: number;
  /** What one can say about it in everyday words, and where it comes from */
  say: string;
  why: string;
}
export const ARROWS: Arrow[] = [
  { from: 'trouble', to: 'alarm', w: 0.7, say: '“Every time the phone rings, I think that something is wrong.”', why: 'Weeks of stress make the amygdala more excitable (lesson 9.2).' },
  { from: 'alarm', to: 'cortisol', w: 0.68, say: '“My body is always ready to run.”', why: 'The amygdala switches on the HPA axis (lesson 8.3).' },
  { from: 'cortisol', to: 'hippo', w: 1, say: '“I read the page three times, and nothing stays.”', why: 'With much cortisol for weeks, dendrites in the hippocampus shrink and fewer neurons are born.' },
  { from: 'hippo', to: 'cortisol', w: 0.32, say: '“I cannot calm down any more.”', why: 'The hippocampus is a part of the brake on cortisol. A worn one brakes less.' },
  { from: 'cortisol', to: 'sleep', w: 0.42, say: '“At four in the morning, I am wide awake.”', why: 'Cortisol should be low in the first half of the night. If it is high, the sleep is light and short.' },
  { from: 'hippo', to: 'mood', w: 0.2, say: '“I cannot remember one good day.”', why: 'In depression, memories of single good events are harder to find. The hippocampus is needed for them.' },
  { from: 'mood', to: 'worry', w: 1, say: '“Why am I like this? What did I do wrong?”', why: 'A low mood brings up sad memories and thoughts, and they go round in circles.' },
  { from: 'worry', to: 'mood', w: 0.34, say: '“The more I think about it, the darker it gets.”', why: 'In experiments, people with a low mood feel worse after eight minutes of going over it, and better after eight minutes of something else.' },
  { from: 'worry', to: 'sleep', w: 0.58, say: '“As soon as the light is off, it begins.”', why: 'Going over a problem keeps the body awake. It is one of the best-known reasons for lying awake.' },
  { from: 'sleep', to: 'mood', w: 0.2, say: '“After such a night, everything is too much.”', why: 'In long studies, people with bad sleep have about twice the risk of becoming depressed later.' },
  { from: 'sleep', to: 'alarm', w: 0.3, say: '“I burst into tears about nothing.”', why: 'After a night without sleep, the amygdala reacts much more strongly to sad pictures.' },
  { from: 'mood', to: 'less', w: 1, say: '“I do not feel like seeing anybody.”', why: 'Nothing gives pleasure, and everything costs energy. So one stays at home.' },
  { from: 'less', to: 'mood', w: 0.26, say: '“Nothing nice has happened for weeks.”', why: 'Somebody who meets nobody and does nothing also has nothing that lifts the mood.' },
  { from: 'less', to: 'trouble', w: 1, say: '“I have not opened my post since May.”', why: 'Bills, deadlines and friends that one does not answer turn into new problems.' },
];
export const INDEX = Object.fromEntries(PARTS.map((p, i) => [p.id, i])) as Record<Part, number>;
const [FROM, TO] = [ARROWS.map((a) => INDEX[a.from]), ARROWS.map((a) => INDEX[a.to])];
/** Below this sum, a part goes down again; above it, it goes up */
const HALF = 0.5;
const squash = (u: number) => 1 / (1 + Math.exp(-5 * u));

export type State = number[];
export interface Setting {
  /** How strongly the parts pull on each other */
  pull: number;
  cut: ReadonlySet<number>;
  /** Strength of each arrow and relief for each part, for people and treatments that differ */
  gain?: number[];
  ease?: number[];
}
/** The slider goes from 0 to 10; one resting place at the left end, a deep second one at the right end */
export const pull = (level: number): number => 0.86 + 0.0262 * level;
export const MOOD = INDEX.mood;

/** Where each part wants to go. A push from outside makes trouble and hurts by itself; help does the opposite. */
export function target(x: State, s: Setting, push: number): State {
  const sum = PARTS.map(() => -HALF);
  sum[0] += push;
  sum[MOOD] += 0.6 * push;
  for (let k = 0; k < ARROWS.length; k++) if (!s.cut.has(k)) sum[TO[k]] += s.pull * ARROWS[k].w * (s.gain?.[k] ?? 1) * x[FROM[k]];
  if (s.ease) for (let i = 0; i < sum.length; i++) sum[i] -= s.ease[i];
  return sum.map(squash);
}
export function step(x: State, s: Setting, push: number, days: number): State {
  const t = target(x, s, push);
  return x.map((v, i) => v + (t[i] - v) * (1 - Math.exp(-days / PARTS[i].days)));
}
/** Let everything settle */
export function settle(x: State, s: Setting, push = 0, days = 900): State {
  let y = x;
  for (let d = 0; d < days; d += 3) y = step(y, s, push, 3);
  return y;
}
export const calm = (s: Setting): State => settle(PARTS.map(() => 0.05), s);
/** Is there a second resting place, down below? */
export const trap = (s: Setting): boolean => settle(PARTS.map(() => 0.95), s)[MOOD] > 0.55;

/** What happens to a life: how hard, and for how many days */
export const EVENTS: { id: string; name: string; hard: number; days: number }[] = [
  { id: 'week', name: 'a bad week', hard: 0.22, days: 7 },
  { id: 'month', name: 'a hard month', hard: 0.34, days: 28 },
  { id: 'loss', name: 'a great loss', hard: 0.5, days: 50 },
];

/** One life, day by day */
export class Life {
  x: State;
  day = 0;
  /** Days that are left of an event, and how hard it is */
  left = 0;
  hard = 0;
  /** Life outside the loop also changes: other people help, problems are solved. It takes months. */
  turn = 0;
  /** What each past episode has left behind, in steps of the slider */
  trace = 0;
  mood: number[] = [];
  events: [number, number][] = [];
  ill = false;
  private began = 0;
  episodes = 0;
  private wobble = 0;
  constructor(
    public level: number,
    public cut: Set<number>,
    public scars: boolean,
    private random: () => number,
  ) {
    this.x = calm(this.setting);
    this.mood.push(this.x[MOOD]);
  }
  get setting(): Setting {
    return { pull: pull(Math.min(10, this.level + this.trace)), cut: this.cut };
  }
  get push(): number {
    return (this.left > 0 ? this.hard : 0) - this.turn;
  }
  happen(e: { hard: number; days: number }) {
    this.hard = e.hard;
    this.left = e.days;
    this.events.push([this.day, e.days]);
  }
  /** One day later */
  next() {
    this.wobble = 0.82 * this.wobble + 0.034 * (this.random() + this.random() - 1);
    const y = step(this.x, this.setting, this.push + this.wobble, 1);
    this.x = y;
    const low = y[MOOD] > 0.6;
    this.turn += ((low ? 0.29 : 0) - this.turn) / (low ? 240 : 60);
    if (low && !this.ill) {
      this.ill = true;
      this.began = this.day;
    } else if (this.ill && y[MOOD] < 0.35) {
      this.ill = false;
      // A few bad weeks after a loss are grief, not an episode
      if (this.day - this.began > 70) {
        this.episodes++;
        if (this.scars) this.trace += 2;
      }
    }
    if (this.left > 0) this.left--;
    this.day++;
    this.mood.push(y[MOOD]);
  }
}

/**
 * The landscape: hold the mood at one value, let all the other parts settle, and see where the mood would go.
 * The height is the sum of these pushes, so the ball always rolls downhill.
 */
export function landscape(s: Setting, push = 0, n = 33): number[] {
  const out = [0];
  let x = PARTS.map(() => 0.05);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const m = i / (n - 1);
    for (let k = 0; k < 36; k++) {
      x[MOOD] = m;
      x = step(x, s, push, 12);
    }
    x[MOOD] = m;
    const drive = target(x, s, push)[MOOD] - m;
    if (i) out.push(out[i - 1] - ((drive + last) / 2) * (1 / (n - 1)));
    last = drive;
  }
  return out;
}
