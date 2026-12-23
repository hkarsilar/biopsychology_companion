/**
 * One hundred people with a depression, and eight treatments.
 *
 * Everybody has the loop of lesson 9.4 (../spiral/model), with arrows of a slightly different strength. A treatment
 * makes some arrows weaker, or empties a part directly. It needs time to build up, and what it does fades with its
 * own speed when it stops. Nobody knows beforehand how much a treatment will do for one person.
 */
import { rng } from '../shared/canvas';
import { INDEX, MOOD, type Part, PARTS, pull, type State, step, target } from '../spiral/model';

export interface Treatment {
  id: string;
  name: string;
  colour: string;
  /** Arrows that become weaker: index in ARROWS, and by how much at most */
  arrows: Record<number, number>;
  /** Parts that are emptied directly */
  ease: Partial<Record<Part, number>>;
  /** Days to build up; days to fade once it has stopped; what stays for good */
  up: number;
  down: number;
  keep: number;
  /** Where it gets in, how fast, and what happens afterwards */
  where: string;
  time: string;
  end: string;
}
export const TREATMENTS: Treatment[] = [
  {
    id: 'tablets', name: 'SSRI tablets', colour: '#5b8def', arrows: { 0: 0.55, 1: 0.35, 2: 0.45, 10: 0.5 }, ease: { hippo: 0.12, mood: 0.03 }, up: 12, down: 22, keep: 0,
    where: 'They make the amygdala calmer and help the hippocampus to grow back.',
    time: 'The tablets change the synapses within hours. The mood follows after two to six weeks.',
    end: 'When they stop, their effect is gone within weeks. So people go on with them for at least half a year after they are well.',
  },
  {
    id: 'thoughts', name: 'Cognitive therapy', colour: '#e07a3f', arrows: { 6: 0.42, 7: 0.5, 8: 0.35 }, ease: { worry: 0.06 }, up: 19, down: 400, keep: 0.65,
    where: 'It weakens the way from low mood to rumination, and the way back.',
    time: 'It is learned in about 12 to 20 meetings, so it also needs weeks.',
    end: 'What one has learned stays for a large part. After therapy, fewer people fall ill again than after stopping tablets.',
  },
  {
    id: 'doing', name: 'Behavioural activation', colour: '#2fa58a', arrows: { 11: 0.42, 12: 0.45, 13: 0.4 }, ease: { less: 0.06 }, up: 17, down: 400, keep: 0.6,
    where: 'It weakens the way from low mood to doing less, and the way back.',
    time: 'Small steps from the first week on. The mood follows the doing, after some weeks.',
    end: 'A habit can stay, and with it the effect.',
  },
  {
    id: 'exercise', name: 'Exercise', colour: '#c9a227', arrows: { 2: 0.4, 4: 0.4, 11: 0.12 }, ease: { hippo: 0.1, sleep: 0.05, mood: 0.02 }, up: 15, down: 30, keep: 0,
    where: 'It helps the hippocampus and the sleep, and it is also a way of doing something.',
    time: 'Three times a week, for weeks. The first step is the hardest one, because everything costs energy.',
    end: 'It works for as long as one goes on with it.',
  },
  {
    id: 'sleep', name: 'Sleep therapy', colour: '#7a6ff0', arrows: { 8: 0.55, 4: 0.35, 9: 0.5, 10: 0.5 }, ease: { sleep: 0.2 }, up: 10, down: 400, keep: 0.6,
    where: 'It empties one part, bad sleep, with fixed times and less time awake in bed.',
    time: 'The sleep gets better within weeks. The mood follows in some people.',
    end: 'What one has learned stays for a large part.',
  },
  {
    id: 'coil', name: 'Magnet pulses (rTMS)', colour: '#3aa3c9', arrows: { 6: 0.4, 7: 0.3, 1: 0.35, 10: 0.3 }, ease: { mood: 0.05 }, up: 9, down: 130, keep: 0.1,
    where: 'It drives the left prefrontal cortex, which can hold back the amygdala and the rumination.',
    time: 'Every working day for four to six weeks.',
    end: 'The effect lasts for some months. Many people need it again later.',
  },
  {
    id: 'ketamine', name: 'Ketamine', colour: '#b45fc4', arrows: { 5: 0.5, 9: 0.4 }, ease: { mood: 0.42, hippo: 0.1 }, up: 0.6, down: 5, keep: 0,
    where: 'It lifts the mood directly, through the synapses for glutamate.',
    time: 'It works within hours. No other drug does this.',
    end: 'After one dose, the effect is over in about a week. So it is given again and again, in a clinic.',
  },
  {
    id: 'ect', name: 'ECT', colour: '#d95468', arrows: { 5: 0.3, 7: 0.35 }, ease: { mood: 0.3, hippo: 0.2, worry: 0.2, sleep: 0.15, alarm: 0.15 }, up: 4.5, down: 60, keep: 0,
    where: 'A short seizure, under anaesthesia. It changes many parts at once, and nobody knows which of them matters most.',
    time: 'Two or three times a week. Many people are better within two or three weeks.',
    end: 'Without another treatment afterwards, many people fall ill again within half a year.',
  },
];
export const AT = Object.fromEntries(TREATMENTS.map((t, i) => [t.id, i])) as Record<string, number>;
export const PEOPLE = 100;
export const YEAR = 364;

export interface Person {
  x: State;
  level: number;
  own: number[];
  /** How much each treatment does for this person */
  fits: number[];
  /** Is the person getting it, and how much of its effect is there now? */
  gets: boolean[];
  has: number[];
  /** Life outside the loop gets easier, sooner or later */
  luck: number;
  /** ... and how fast */
  pace: number;
  /** An episode leaves a person thin-skinned for some months: 1 = in the middle of it */
  raw: number;
  turn: number;
  left: number;
  hard: number;
  wobble: number;
  ill: boolean;
  /** Was well, and fell ill again */
  again: boolean;
}

/** Fitted by hand to what trials and long studies find: see model.test.ts */
const LEVEL = [0.6, 8.5];
const WELL = 0.4;
/** How thin-skinned people are while ill, and in the months after */
const [ILL, AFTER] = [0.09, 0.22];
const bell = (r: () => number) => r() + r() + r() + r() - 2;

export class Town {
  people: Person[] = [];
  on = TREATMENTS.map(() => false);
  day = 0;
  /** How many were well, day by day */
  well: number[] = [];
  constructor(private random: () => number) {
    const r = random;
    for (let i = 0; i < PEOPLE; i++) {
      const level = LEVEL[0] + LEVEL[1] * r();
      const own = Array.from({ length: 14 }, () => 1 + 0.16 * bell(r));
      let x = PARTS.map(() => 0.95);
      for (let d = 0; d < 90; d += 3) x = step(x, { pull: pull(level), cut: none, gain: own }, 0.12, 3);
      this.people.push({
        x, level, own,
        fits: TREATMENTS.map(() => 0.8 * (r() < 0.36 ? 0.3 * r() : 0.2 + 1.35 * r())),
        gets: TREATMENTS.map(() => false),
        has: TREATMENTS.map(() => 0),
        luck: Math.max(0, 0.33 + 0.2 * bell(r)), pace: 18 + 290 * r(), raw: 1,
        turn: 0, left: 0, hard: 0, wobble: 0, ill: true, again: false,
      });
    }
    this.well.push(0);
  }
  /** From now on, everybody who is ill gets it; switched off, it stops for everybody */
  set(k: number, on: boolean) {
    this.on[k] = on;
    if (!on) for (const p of this.people) p.gets[k] = false;
  }
  next() {
    const r = this.random;
    for (const p of this.people) {
      const { gain, ease } = this.help(p);
      p.wobble = 0.85 * p.wobble + 0.035 * (r() + r() - 1);
      // Life goes on: in most months something happens, mostly small things
      const [chance, how, long] = [r(), r(), r()];
      if (p.left > 0) p.left--;
      else if (chance < 1 / 115) [p.hard, p.left] = [0.28 + 0.45 * how * how, 7 + Math.floor(28 * long)];
      const s = { pull: pull(p.level + 0.65 * p.raw), cut: none, gain, ease };
      const push = (p.left > 0 ? p.hard : 0) + (p.ill ? ILL : AFTER) * p.raw - p.turn + p.wobble;
      p.x = step(p.x, s, push, 1);
      // Ketamine does not wait for the rest of the loop: the mood itself follows within a day
      const quick = Math.min(1, p.has[AT.ketamine] * p.fits[AT.ketamine]);
      if (quick > 0.02) p.x[MOOD] += (target(p.x, s, push)[MOOD] - p.x[MOOD]) * 0.8 * quick;
      p.raw += ((p.ill ? 1 : 0) - p.raw) / (p.ill ? 40 : 350);
      p.turn += ((p.ill ? p.luck : 0) - p.turn) / (p.ill ? p.pace : 90);
      TREATMENTS.forEach((t, k) => {
        if (this.on[k] && p.ill) p.gets[k] = true;
        p.has[k] = fade(p.has[k], p.gets[k], t);
      });
      const m = p.x[MOOD];
      if (p.ill && m < WELL) p.ill = false;
      else if (!p.ill && m > 0.6) [p.ill, p.again] = [true, true];
    }
    this.day++;
    this.well.push(this.people.filter((p) => !p.ill).length);
  }
  /** What is left of a person's arrows, and what is emptied */
  help(p: Person): { gain: number[]; ease: number[] } {
    const gain = [...p.own];
    const ease = PARTS.map(() => 0);
    // Two treatments together do more than one, but less than the sum of both
    const both = 1 / (1 + 0.15 * Math.max(0, p.has.reduce((q, v) => q + v, 0) - 1));
    TREATMENTS.forEach((t, k) => {
      const u = both * p.has[k] * p.fits[k];
      if (u < 0.003) return;
      for (const a of Object.keys(t.arrows)) gain[+a] *= Math.max(0, 1 - t.arrows[+a] * u);
      for (const q of Object.keys(t.ease) as Part[]) ease[INDEX[q]] += t.ease[q]! * u;
    });
    return { gain, ease };
  }
}
const none = new Set<number>();
/** One day of building up or fading. What has been learned stays, up to its highest point. */
export function fade(has: number, gets: boolean, t: Treatment): number {
  if (gets) return has + (1 - has) / Math.max(1.05, t.up);
  const rest = Math.min(has, t.keep);
  return rest + (has - rest) * Math.exp(-1 / t.down);
}

/** Things that happen by themselves in a prepared run: [week, treatment, on or off] */
export type Plan = [number, string, boolean][];
export function run(seed: number, plan: Plan, weeks: number): Town {
  const t = new Town(rng(seed));
  for (let w = 0; w < weeks; w++) {
    for (const [at, id, on] of plan) if (at === w) t.set(AT[id], on);
    for (let d = 0; d < 7; d++) t.next();
  }
  return t;
}
