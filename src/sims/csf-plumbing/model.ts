/**
 * Cerebrospinal fluid as plumbing: it is made at a steady rate in the ventricles, flows through narrow
 * passages, bathes brain and spinal cord, and is taken up into the blood. Volumes in ml, pressures in mmHg,
 * time in minutes. The skull is a closed box, so every extra millilitre raises the pressure, slowly at
 * first and then steeply.
 */
export type Room = 'right' | 'left' | 'third' | 'fourth' | 'outside';
export const ROOMS: Room[] = ['right', 'left', 'third', 'fourth', 'outside'];
export const START: Record<Room, number> = { right: 9.5, left: 9.5, third: 3, fourth: 3, outside: 125 };

export type Block = 'monro' | 'aqueduct' | 'exits' | 'uptake';
export const BLOCKS: { id: Block; name: string; short: string }[] = [
  { id: 'monro', name: 'Passage from the right lateral ventricle', short: 'right passage' },
  { id: 'aqueduct', name: 'Cerebral aqueduct', short: 'aqueduct' },
  { id: 'exits', name: 'Exits of the fourth ventricle', short: 'exits' },
  { id: 'uptake', name: 'Uptake into the blood', short: 'uptake' },
];

/** Where the fluid is made, in ml per minute: 0.35 altogether, half a litre per day. */
export const MADE: Record<Room, number> = { right: 0.13, left: 0.13, third: 0.03, fourth: 0.06, outside: 0 };
/** How hard the walls push back when a room gets larger, in mmHg per ml */
const STIFF: Record<Room, number> = { right: 0.2, left: 0.2, third: 3, fourth: 2.2, outside: 0 };
const LEAST_OUTSIDE = 18;
export const NORMAL = 10;

export interface Csf {
  v: Record<Room, number>;
  blocked: Set<Block>;
  shunt: boolean;
  /** ml per minute that goes through each door at the moment */
  flow: { monroR: number; monroL: number; aqueduct: number; exits: number; uptake: number; shunt: number };
  /** Minutes */
  time: number;
  over: boolean;
}

export const fresh = (): Csf => ({ v: { ...START }, blocked: new Set(), shunt: false, flow: { monroR: 0.13, monroL: 0.13, aqueduct: 0.29, exits: 0.35, uptake: 0.35, shunt: 0 }, time: 0, over: false });

export const total = (c: Csf): number => ROOMS.reduce((s, r) => s + c.v[r], 0);
/** The pressure in the skull. 40 ml too much nearly triples it. */
export const pressure = (c: Csf): number => Math.min(80, NORMAL * Math.exp((total(c) - 150) / 40));

function minute(c: Csf, dt: number): void {
  const p = pressure(c);
  // A stretched wall gives way more easily than a collapsed room can be emptied.
  const push = (r: Room) => (c.v[r] > START[r] ? STIFF[r] : 3) * (c.v[r] - START[r]);
  const at = (r: Room) => p + (r === 'outside' ? 0 : push(r));
  const G = 0.5;
  const door = (from: Room, to: Room, shut: boolean) => (shut ? 0 : G * (at(from) - at(to)));
  // At rest the doors must carry the fluid that is made behind them.
  const steady = { monroR: 0.13, monroL: 0.13, aqueduct: 0.29, exits: 0.35 };
  const f = c.flow;
  f.monroR = c.blocked.has('monro') ? 0 : steady.monroR + door('right', 'third', false);
  f.monroL = steady.monroL + door('left', 'third', false);
  f.aqueduct = c.blocked.has('aqueduct') ? 0 : steady.aqueduct + door('third', 'fourth', false);
  f.exits = c.blocked.has('exits') ? 0 : steady.exits + door('fourth', 'outside', false);
  const left = Math.max(0, (c.v.outside - LEAST_OUTSIDE) / 75);
  f.uptake = c.blocked.has('uptake') ? 0 : Math.max(0, (0.35 * (p - 5)) / 5) * Math.min(1, left);
  f.shunt = c.shunt ? Math.max(0, 0.5 * (at('right') - 8)) * Math.min(1, c.v.right / 6) : 0;
  c.v.right += (MADE.right - f.monroR - f.shunt) * dt;
  c.v.left += (MADE.left - f.monroL) * dt;
  c.v.third += (MADE.third + f.monroR + f.monroL - f.aqueduct) * dt;
  c.v.fourth += (MADE.fourth + f.aqueduct - f.exits) * dt;
  c.v.outside += (f.exits - f.uptake) * dt;
  for (const r of ROOMS) c.v[r] = Math.max(r === 'outside' ? 5 : 1, c.v[r]);
  c.time += dt;
}

/** Let `minutes` pass. Stops at the point where the brainstem is pushed out of the skull. */
export function pass(c: Csf, minutes: number): void {
  for (let left = minutes; left > 1e-6; left -= 0.1) {
    if (c.over) return;
    minute(c, Math.min(0.1, left));
    if (pressure(c) >= 60) c.over = true;
  }
}

export interface State {
  level: 0 | 1 | 2 | 3;
  name: string;
  signs: string;
}
export function state(c: Csf): State {
  const p = pressure(c);
  if (c.over) return { level: 3, name: 'Emergency', signs: 'The brainstem is pushed down into the opening of the skull. Breathing stops.' };
  if (p < 16) return { level: 0, name: 'Normal', signs: 'No complaints.' };
  if (p < 26) return { level: 1, name: 'Too high', signs: 'Headache, worse when lying down. Feeling sick.' };
  if (p < 42) return { level: 2, name: 'Dangerous', signs: 'Vomiting, double vision, very sleepy.' };
  return { level: 3, name: 'Critical', signs: 'Cannot be woken. Blood hardly gets into the skull any more.' };
}

/** How much wider a room looks when its volume has grown. */
export const swell = (c: Csf, r: Room): number => Math.sqrt(Math.max(0.35, c.v[r] / START[r]));

export function clock(minutes: number): string {
  const m = Math.round(minutes);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}
