/**
 * A body with two pedals: the sympathetic nervous system (gas) and the parasympathetic one (brake).
 * Heart: about 100 beats per minute by itself, faster with gas, slower with the brake. The brake is
 * quick and lets go a little with every breath in; the gas and the hormone adrenaline are slow.
 */
export interface Drive {
  /** 0 to 1 */
  gas: number;
  brake: number;
}
export type EventId = 'rest' | 'jaguar' | 'gone' | 'breathe' | 'lunch' | 'sleep' | 'exam';

export interface Situation extends Drive {
  id: EventId;
  name: string;
  /** Breaths per minute */
  breath: number;
  /** How fast gas and brake move to their new value, in seconds */
  slow: number;
  say: string;
}
export const SITUATIONS: Situation[] = [
  { id: 'rest', name: 'Rest', gas: 0.15, brake: 0.68, breath: 14, slow: 6, say: 'A quiet afternoon. Both pedals are pressed a little, and the brake is the stronger one. That is why the heart beats more slowly than it would by itself.' },
  { id: 'jaguar', name: 'A jaguar!', gas: 1, brake: 0.05, breath: 28, slow: 1.2, say: 'Off the brake within a second, and full gas. Blood goes to the muscles, and digestion has to wait. The adrenal gland sends adrenaline, so that the state will last.' },
  { id: 'gone', name: 'The jaguar leaves', gas: 0.3, brake: 0.42, breath: 18, slow: 10, say: 'The first way to calm down: the reason for the stress is gone, so the foot comes off the gas. It takes a while, because the adrenaline is still in the blood.' },
  { id: 'breathe', name: 'Breathe slowly', gas: 0.45, brake: 0.8, breath: 6, slow: 5, say: 'The second way to calm down: press the brake. Slow breathing makes the vagus nerve more active, even while the problem is still there. Watch the heart speed up and slow down with every breath.' },
  { id: 'lunch', name: 'A big lunch', gas: 0.12, brake: 0.86, breath: 13, slow: 6, say: 'Rest and digest. Saliva flows, stomach and gut are busy, and the heart is calm.' },
  { id: 'sleep', name: 'Deep sleep', gas: 0.05, brake: 0.95, breath: 11, slow: 6, say: 'Nearly only the brake. The heart is as slow as it gets, and the differences between the beats are large.' },
  { id: 'exam', name: 'An exam next week', gas: 0.55, brake: 0.3, breath: 17, slow: 5, say: 'No jaguar, but the gas is pressed half way, for days. The body does the same for a worry as for a danger. Digestion, sleep and mood suffer.' },
];

export type Drug = 'propranolol' | 'atropine';
export interface Body extends Drive {
  goal: Drive;
  slow: number;
  /** Adrenaline in the blood, 0 to 1 */
  adrenaline: number;
  sugar: number;
  /** Breaths per minute, and where we are in the breath (0 to 1) */
  breath: number;
  breathGoal: number;
  phase: number;
  /** Where we are between two heartbeats (0 to 1) */
  beat: number;
  time: number;
  /** Heart rate at this moment */
  rate: number;
  /** Moments of the last beats, in seconds */
  beats: number[];
  drugs: Set<Drug>;
}

export function body(d: Drive = SITUATIONS[0], breath = 14): Body {
  const b: Body = { gas: d.gas, brake: d.brake, goal: { gas: d.gas, brake: d.brake }, slow: 6, adrenaline: Math.max(0, d.gas - 0.3), sugar: 0, breath, breathGoal: breath, phase: 0, beat: 0, time: 0, rate: 70, beats: [], drugs: new Set() };
  b.sugar = 0.8 * b.adrenaline;
  b.rate = heart(b);
  return b;
}

export function apply(b: Body, s: Situation): void {
  b.goal = { gas: s.gas, brake: s.brake };
  b.slow = s.slow;
  b.breathGoal = s.breath;
}

/** How far the lungs are filled, 0 to 1. */
export const lungs = (b: Body): number => 0.5 - 0.5 * Math.cos(2 * Math.PI * b.phase);

/** Beats per minute. `drugs`: propranolol blocks the gas at the heart, atropine blocks the brake. */
export function heart(b: Pick<Body, 'gas' | 'brake' | 'adrenaline' | 'breath' | 'phase' | 'drugs'>): number {
  const push = b.drugs.has('propranolol') ? 0 : Math.min(1, b.gas * 0.85 + b.adrenaline * 0.3);
  const depth = 0.5 / (1 + (b.breath / 10) ** 2);
  const fill = 0.5 - 0.5 * Math.cos(2 * Math.PI * b.phase);
  const hold = b.drugs.has('atropine') ? 0 : b.brake * (1 + depth * 0.5 - depth * fill);
  return 100 * (1 + 0.85 * push) * (1 - 0.52 * hold);
}

const toward = (x: number, goal: number, dt: number, tau: number) => goal + (x - goal) * Math.exp(-dt / tau);

export function step(b: Body, dt: number): void {
  b.time += dt;
  b.gas = toward(b.gas, b.goal.gas, dt, b.slow);
  b.brake = toward(b.brake, b.goal.brake, dt, Math.min(b.slow, 1.5));
  b.adrenaline = toward(b.adrenaline, Math.max(0, (b.gas - 0.3) / 0.7), dt, b.gas > 0.6 ? 4 : 14);
  b.sugar = toward(b.sugar, 0.8 * b.adrenaline, dt, 8);
  b.breath = toward(b.breath, b.breathGoal, dt, 2);
  b.phase = (b.phase + (b.breath / 60) * dt) % 1;
  b.rate = heart(b);
  b.beat += (b.rate / 60) * dt;
  if (b.beat >= 1) {
    b.beat -= 1;
    b.beats.push(b.time - b.beat / (b.rate / 60));
    if (b.beats.length > 80) b.beats.shift();
  }
}

/** Heart rate variability: how much one gap between beats differs from the next, in thousandths of a second (RMSSD). */
export function variability(beats: number[], last = 20): number | null {
  const b = beats.slice(-last);
  if (b.length < 6) return null;
  const gaps = b.slice(1).map((t, i) => t - b[i]);
  const d = gaps.slice(1).map((g, i) => (g - gaps[i]) ** 2);
  return 1000 * Math.sqrt(d.reduce((x, y) => x + y, 0) / d.length);
}

export interface Organ {
  id: string;
  name: string;
  gas: string;
  brake: string;
  /** What it does now, 0 (all brake) to 1 (all gas) */
  level: (b: Body) => number;
  now: (b: Body) => string;
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** Between the pedals: 0 when the brake wins, 1 when the gas wins. Atropine blocks the brake in all these organs. */
const balance = (b: Body) => clamp(0.5 + 0.5 * (b.gas - (b.drugs.has('atropine') ? 0 : b.brake)));
const words = (x: number, w: string[]) => w[x < 0.18 ? 0 : x < 0.45 ? 1 : x < 0.72 ? 2 : 3];

export const pupil = (b: Body): number => 2.5 + 5 * balance(b);

export const ORGANS: Organ[] = [
  { id: 'eye', name: 'Pupils', gas: 'wide: more light', brake: 'narrow', level: balance, now: (b) => `${pupil(b).toFixed(1)} mm` },
  { id: 'saliva', name: 'Saliva', gas: 'little and thick: a dry mouth', brake: 'a lot', level: balance, now: (b) => words(balance(b), ['flowing', 'normal', 'less', 'dry']) },
  { id: 'lungs', name: 'Airways', gas: 'wide: more air', brake: 'narrow', level: balance, now: (b) => words(balance(b), ['narrow', 'normal', 'open', 'wide open']) },
  { id: 'heart', name: 'Heart', gas: 'fast and strong', brake: 'slow', level: (b) => clamp((b.rate - 50) / 130), now: (b) => `${Math.round(b.rate)} beats per minute` },
  { id: 'gut', name: 'Stomach and gut', gas: 'stop', brake: 'digest', level: balance, now: (b) => words(balance(b), ['very busy', 'working', 'slow', 'on hold']) },
  { id: 'liver', name: 'Liver', gas: 'puts sugar into the blood', brake: 'stores sugar', level: (b) => clamp(b.sugar / 0.8), now: (b) => words(clamp(b.sugar / 0.8), ['storing sugar', 'balanced', 'giving sugar', 'giving a lot']) },
  { id: 'adrenal', name: 'Adrenal gland', gas: 'adrenaline into the blood', brake: 'no connection', level: (b) => b.adrenaline, now: (b) => words(b.adrenaline, ['quiet', 'a little', 'more', 'full power']) },
  { id: 'bladder', name: 'Bladder', gas: 'relaxes: hold it', brake: 'empties', level: balance, now: (b) => words(balance(b), ['relaxed', 'normal', 'holding', 'holding tight']) },
  { id: 'hair', name: 'Hair', gas: 'stands up: goose bumps', brake: 'no connection', level: (b) => clamp((b.gas - 0.45) / 0.5), now: (b) => (b.gas > 0.7 ? 'standing up' : b.gas > 0.45 ? 'rising' : 'flat') },
];
