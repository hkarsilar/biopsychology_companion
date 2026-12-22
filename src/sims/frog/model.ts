/** The frog and the fly: one catch, five kinds of explanation, and what happens when you change one thing in each. */

import { rng } from '../shared/canvas';

export type LensId = 'molecules' | 'cells' | 'purpose' | 'growth' | 'evolution';

export interface Lens {
  id: LensId;
  name: string;
  /** The technical word for this kind of explanation */
  formal: string;
  /** The time span it looks at, in words */
  time: string;
  /** The same time span as log10 seconds, for the ribbon */
  span: [number, number];
  because: string;
  /** What this explanation leaves open */
  blind: string;
}

export const LENSES: Lens[] = [
  {
    id: 'molecules',
    name: 'Molecules',
    formal: 'molecular',
    time: 'thousandths of a second',
    span: [-3.5, -1.5],
    because: 'Because calcium was released in the muscles of its tongue, and myosin pulled on actin.',
    blind: 'The same molecules make a leg jump or a heart beat. They do not tell you why the tongue moved now, or why it moved towards a fly.',
  },
  {
    id: 'cells',
    name: 'Nerve cells',
    formal: 'physiological',
    time: 'tenths of a second',
    span: [-1.7, 0],
    because: 'Because cells in its eye that respond to small moving things sent spikes to its brain, and the brain sent spikes to the tongue.',
    blind: 'It does not tell you why a frog should have such cells in its eye, or what the snapping is good for.',
  },
  {
    id: 'purpose',
    name: 'Purpose',
    formal: 'functional',
    time: 'minutes to days',
    span: [2, 5.3],
    because: 'Because it was hungry, and a fly is food.',
    blind: 'It tells you what the catch is good for. It does not tell you how a frog manages to do it.',
  },
  {
    id: 'growth',
    name: 'Growing up',
    formal: 'developmental, or ontogenetic',
    time: 'weeks to years',
    span: [5.6, 7.9],
    because: 'Because it grew from a tadpole into an animal with a tongue, and with eyes that are wired to the right places in its brain.',
    blind: 'It tells you how this frog came to be able to do it. It does not tell you why tadpoles grow into this and not into something else.',
  },
  {
    id: 'evolution',
    name: 'Evolution',
    formal: 'evolutionary, or phylogenetic',
    time: 'thousands to millions of years',
    span: [10.5, 14.5],
    because: 'Because among its ancestors, those that snapped at small moving things left more offspring than those that did not.',
    blind: 'It tells you about millions of frogs. It does not tell you anything about this fly, on this afternoon.',
  },
];

// ---------- The world as the student has set it ----------

export interface World {
  lens: LensId | null;
  /** Can calcium be released in the tongue muscle? */
  calcium: boolean;
  /** Does the fly move? */
  moving: boolean;
  /** Is the frog hungry right now? */
  hungry: boolean;
  /** Age in weeks since the egg was laid */
  age: number;
  /** How strongly the frogs of this population tend to snap at small moving things, 0 to 1 */
  tendency: number;
}

export interface Outcome {
  eye: boolean;
  brain: boolean;
  motor: boolean;
  tongue: boolean;
  /** One sentence about what happened */
  verdict: string;
}

const no = { eye: false, brain: false, motor: false, tongue: false };

/** What happens when a fly passes. Only the lens that is open can break the chain. */
export function outcome(w: World): Outcome {
  switch (w.lens) {
    case 'molecules':
      if (!w.calcium) return { eye: true, brain: true, motor: true, tongue: false, verdict: 'The frog sees the fly and its brain gives the command, but without calcium the muscle cannot pull. The tongue stays in.' };
      break;
    case 'cells':
      if (!w.moving) return { ...no, verdict: 'The fly sits still. The cells that would report it stay silent, so for this frog there is no fly.' };
      break;
    case 'purpose':
      if (!w.hungry) return { eye: true, brain: false, motor: false, tongue: false, verdict: 'The frog has eaten enough. Its eye still reports the fly, but its brain lets it pass.' };
      break;
    case 'growth':
      if (w.age < LEGS) return { ...no, verdict: w.age < HATCH ? 'Still an egg. Nobody here can catch a fly yet.' : 'A tadpole has no tongue to throw. It scrapes algae off the plants and ignores the fly.' };
      if (w.age < FROG) return { ...no, verdict: 'In the middle of the change it hardly eats at all. It lives on its own shrinking tail.' };
      break;
    case 'evolution':
      if (w.tendency < 0.5) return { ...no, verdict: 'In the world of its ancestors, small moving things were dangerous. This frog was born with a brain that leaves them alone.' };
      break;
  }
  return { eye: true, brain: true, motor: true, tongue: true, verdict: 'Caught.' };
}

// ---------- Growing up ----------

export const HATCH = 2;
export const HIND = 8;
export const LEGS = 11;
export const FROG = 14;
export const MAX_AGE = 24;

export type Stage = 'egg' | 'tadpole' | 'hind-legs' | 'froglet' | 'frog';

export function stageAt(age: number): Stage {
  if (age < HATCH) return 'egg';
  if (age < HIND) return 'tadpole';
  if (age < LEGS) return 'hind-legs';
  if (age < FROG) return 'froglet';
  return 'frog';
}

// ---------- Hunger ----------

export const MEAL = 0.4;
const USE = 0.03;

/** A store of energy that runs down, a hunger that switches on when it is low and off when it is full. */
export class Hunger {
  energy = 0.42;
  hungry = true;

  live(dt: number): void {
    this.energy = Math.max(0.05, this.energy - USE * dt);
    if (this.energy < 0.5) this.hungry = true;
  }
  eat(amount = MEAL): void {
    this.energy = Math.min(1, this.energy + amount);
    if (this.energy > 0.8) this.hungry = false;
  }
}

// ---------- Evolution ----------

export type Ancestry = 'food' | 'sting';

/** Eighty frogs that inherit their tendency to snap, with small random changes. */
export class Population {
  readonly size = 80;
  traits: number[] = [];
  generation = 0;
  history: number[] = [];
  private r: () => number;

  constructor(seed = 5) {
    this.r = rng(seed);
    for (let i = 0; i < this.size; i++) this.traits.push(this.clip(0.5 + 0.11 * this.noise()));
    this.history.push(this.mean);
  }

  get mean(): number {
    return this.traits.reduce((a, b) => a + b, 0) / this.traits.length;
  }

  /** How many offspring a frog with this tendency can expect, relative to the others. */
  static fitness(trait: number, world: Ancestry): number {
    return world === 'food' ? 0.35 + trait : 1.35 - trait;
  }

  next(world: Ancestry): void {
    const f = this.traits.map((t) => Population.fitness(t, world));
    const total = f.reduce((a, b) => a + b, 0);
    this.traits = this.traits.map(() => {
      let pick = this.r() * total;
      let i = 0;
      while (i < f.length - 1 && pick > f[i]) pick -= f[i++];
      return this.clip(this.traits[i] + 0.045 * this.noise());
    });
    this.generation++;
    this.history.push(this.mean);
  }

  private noise(): number {
    return (this.r() + this.r() + this.r() + this.r() - 2) * 1.73;
  }
  private clip(x: number): number {
    return Math.min(0.98, Math.max(0.02, x));
  }
}

// ---------- One pass of the fly ----------

/** Length of one pass, in seconds on the screen. The strike itself is shown about five times slower than life. */
export const PASS = 6;
export const STRIKE = 3;
export const HIT = 3.35;
export const BACK = 3.75;

const bump = (t: number, a: number, b: number) => (t < a || t > b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 0.6);

/** When each station of the chain is active, 0 to 1. */
export function activity(t: number, o: Outcome) {
  return {
    eye: o.eye ? bump(t, 2, 3.3) : 0,
    brain: o.brain ? bump(t, 2.45, 3.2) : 0,
    motor: o.motor ? bump(t, 2.8, 3.4) : 0,
    /** Shortening of the tongue muscle */
    muscle: o.tongue ? bump(t, 2.95, 3.8) : 0,
  };
}

/** How far the tongue is out, 0 to 1. */
export function tongueAt(t: number, o: Outcome): number {
  if (!o.tongue || t < STRIKE || t > BACK) return 0;
  if (t < HIT) return 1 - (1 - (t - STRIKE) / (HIT - STRIKE)) ** 2;
  return 1 - ((t - HIT) / (BACK - HIT)) ** 1.5;
}

export interface FlyState {
  x: number;
  y: number;
  visible: boolean;
}

/** Path of the fly in scene units: it comes in from the right, hangs in front of the frog, and leaves again. */
export function flyAt(t: number, moving: boolean, caught: boolean, seat: [number, number], reach: [number, number]): FlyState {
  if (!moving) return { x: seat[0], y: seat[1], visible: true };
  if (caught && t >= HIT) return { x: reach[0], y: reach[1], visible: false };
  const wob = (k: number, a: number) => a * Math.sin(t * k);
  const inn = Math.min(1, t / 2.9);
  const ease = 1 - (1 - inn) ** 2;
  let x = 17.5 + (reach[0] - 17.5) * ease;
  let y = 1.2 + (reach[1] - 1.2) * ease;
  const calm = caught ? Math.max(0, 1 - Math.max(0, t - 2.6) / 0.5) : 1;
  x += (wob(5.1, 0.35) + wob(8.3, 0.18)) * calm;
  y += (wob(6.7, 0.32) + wob(11.9, 0.12)) * calm;
  if (t > 4) {
    const out = (t - 4) / 2;
    x -= 14 * out * out;
    y -= 3.4 * out;
  }
  return { x, y, visible: true };
}
