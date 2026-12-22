/** Holding a cup between finger and thumb: friction, weight, and the news from the skin. Forces in newton, times in seconds. */
export type Fingers = 'normal' | 'numb';
export type Hand = 'mine' | 'auto';

/** What happens to the cup, in seconds after it was lifted */
export const POUR: [number, number] = [3, 7];
export const WET = 10;
export const DOWN = 14;
export const LIGHT = 2.2;
export const HEAVY = 5.2;
export const DRY = 0.75;
export const DAMP = 0.42;
/** A paper cup gives way here */
export const CRUSH = 10.5;
export const G_MAX = 12;

export const load = (t: number): number => (t < POUR[0] ? LIGHT : t > POUR[1] ? HEAVY : LIGHT + ((HEAVY - LIGHT) * (t - POUR[0])) / (POUR[1] - POUR[0]));
export const friction = (t: number): number => (t < WET ? DRY : DAMP);
/** The weakest grip that holds the cup. Two fingers press, so it counts twice. */
export const least = (weight: number, mu: number): number => weight / (2 * mu);

export interface Cup {
  phase: 'table' | 'air' | 'down' | 'dropped' | 'crushed';
  /** Seconds since the cup went up */
  t: number;
  /** Seconds since the start */
  clock: number;
  grip: number;
  /** Weight that hangs on the fingers */
  load: number;
  /** How far the cup has slipped through the fingers, mm */
  slip: number;
  sliding: number;
  /** The strongest news of a small slip in the last moments, 0 to 1 */
  tremble: number;
  /** Time until the hand reacts */
  reflex: number;
  touched: number;
  worst: number;
  sum: number;
  n: number;
}
export const fresh = (): Cup => ({ phase: 'table', t: 0, clock: 0, grip: 0, load: 0, slip: 0, sliding: 0, tremble: 0, reflex: -1, touched: -1, worst: 0, sum: 0, n: 0 });

/** Reaction time of the hand to a small slip. You do not decide it. */
export const REFLEX = 0.07;
const near = (x: number): number => Math.max(0, Math.min(1, x));

/** One step. `want` is the grip that you choose; the automatic hand chooses for itself. */
export function step(c: Cup, dt: number, hand: Hand, fingers: Fingers, want: number): Cup {
  const n = { ...c, clock: c.clock + dt };
  if (n.phase === 'dropped' || n.phase === 'crushed' || n.phase === 'down') {
    n.sliding = 0;
    n.tremble = Math.max(0, n.tremble - dt * 5);
    return n;
  }
  if (hand === 'mine') n.grip += (want - n.grip) * (1 - Math.exp(-dt * 14));
  else if (n.phase === 'table') n.grip = n.clock < 0.8 ? 0 : fingers === 'normal' ? Math.min(2.4, (n.clock - 0.8) * 4.6) : Math.min(7.6, (n.clock - 0.8) * 9);
  if (n.touched < 0 && n.grip > 0.15) n.touched = n.clock;
  const mu = friction(n.t);
  const weight = load(n.t);
  if (n.phase === 'table') {
    // The pull upwards grows together with the grip
    n.load = Math.min(weight, n.grip * 1.15);
    n.tremble = 0;
    if (n.grip > least(weight, mu) * 1.04) {
      n.phase = 'air';
      n.t = 0;
    }
    return n;
  }
  n.t += dt;
  n.load = weight;
  const need = least(weight, mu);
  const ratio = n.grip / need;
  n.tremble = near((1.24 - ratio) / 0.16);
  n.sliding = ratio < 1 ? 26 * (1 - ratio) + 8 : 0;
  n.slip += n.sliding * dt;
  if (hand === 'auto' && fingers === 'normal') {
    if (n.tremble > 0.35 && n.reflex < 0) n.reflex = REFLEX;
    if (n.reflex >= 0) {
      n.reflex -= dt;
      if (n.reflex < 0) n.grip = Math.max(n.grip, need * 1.42);
    }
  }
  // Without news from the skin, the hand holds much too firmly, and slowly gets tired
  if (hand === 'auto' && fingers === 'numb') n.grip = n.t < 0.8 ? Math.min(7.6, n.grip + dt * 9) : Math.max(0, n.grip - dt * 0.17);
  n.sum += ratio * dt;
  n.n += dt;
  n.worst = Math.max(n.worst, n.slip);
  if (n.slip > 45 || n.grip < 0.3) n.phase = 'dropped';
  else if (n.grip > CRUSH) n.phase = 'crushed';
  else if (n.t > DOWN) n.phase = 'down';
  return n;
}
/** Mean safety margin: 0.4 means 40 % more than needed */
export const margin = (c: Cup): number => (c.n ? c.sum / c.n - 1 : 0);

export const NEWS = [
  { id: 'touch', name: 'Touch and small slips', color: '#f0a63c' },
  { id: 'buzz', name: 'Vibration', color: '#e0705a' },
  { id: 'press', name: 'Steady pressure', color: '#6fb1e8' },
  { id: 'stretch', name: 'Stretched skin', color: '#58c3a3' },
  { id: 'muscle', name: 'Muscles and tendons', color: '#b59af2' },
  { id: 'warm', name: 'Warmth', color: '#e77fb0' },
] as const;
export type News = (typeof NEWS)[number]['id'];

/** Spikes per second in each line. The numb hand sends nothing from the skin. */
export function rates(c: Cup, fingers: Fingers): Record<News, number> {
  const contact = c.touched >= 0 ? c.clock - c.touched : -1;
  const burst = (s: number, w: number) => (s >= 0 && s < w ? 1 - s / w : 0);
  const air = c.phase === 'air';
  const skin = fingers === 'normal' && c.phase !== 'dropped' && c.phase !== 'crushed' && c.phase !== 'down' ? 1 : 0;
  const pour = air && c.t > POUR[0] && c.t < POUR[1] ? 1 : 0;
  return {
    touch: skin * (70 * burst(contact, 0.35) + 65 * c.tremble),
    buzz: skin * (90 * burst(contact, 0.12) + (air ? 80 * burst(c.t, 0.15) : 0) + 38 * pour + 45 * (c.sliding > 0 ? 1 : 0)),
    press: skin * (contact >= 0 ? c.grip * 5.5 * (1 + 0.8 * Math.exp(-contact * 2)) : 0),
    stretch: skin * c.load * 6,
    muscle: (c.phase === 'air' || c.phase === 'table' ? 1 : 0) * (4 + c.load * 5 + c.grip * 1.2),
    warm: skin * (contact > 0 ? 34 * (1 - Math.exp(-contact / 5)) : 0),
  };
}
