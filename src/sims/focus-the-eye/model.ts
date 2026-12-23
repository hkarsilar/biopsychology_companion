/** The optics of one eye, as simple as an optician would calculate it. Powers in dioptres, lengths in mm, distances in metres. */
export interface Eye {
  /** From the cornea to the retina */
  length: number;
  age: number;
  pupil: number;
  glasses: number;
}
export const NORMAL = 24;
/** Refractive index of the inside of the eye, times 1000 (so that mm go in and dioptres come out) */
const INSIDE = 1336;
/** The cornea and the lens act as if they sat here, behind the front of the cornea */
export const PLANE = 1.7;
/** Cornea and relaxed lens together */
export const REST = INSIDE / (NORMAL - PLANE);
export const CORNEA = 43;

/** How much stronger the lens can become. It stiffens with age (after Hofstetter). */
export const reserve = (age: number): number => Math.max(0.6, 18.5 - 0.3 * age);
/** The power that puts a thing at this distance exactly on the retina */
export const needed = (length: number, distance: number): number => INSIDE / (length - PLANE) + 1 / distance;
/** What the lens does when it looks at something: as much as needed, as much as it can */
export function adjust(e: Eye, distance: number): number {
  return Math.min(reserve(e.age), Math.max(0, needed(e.length, distance) - REST - e.glasses));
}
/** Dioptres too strong (picture in front of the retina) or too weak (behind it) */
export const defocus = (e: Eye, lens: number, distance: number): number => REST + e.glasses + lens - needed(e.length, distance);
/** Where the rays meet, in mm behind the front of the cornea */
export function meeting(e: Eye, lens: number, distance: number): number {
  return PLANE + INSIDE / Math.max(20, REST + e.glasses + lens - 1 / distance);
}
/** Width of the blurred spot on the retina, in degrees of the visual field */
export const spot = (e: Eye, d: number): number => ((e.pupil / 1000) * Math.abs(d) * 180) / Math.PI;
/** Below about six minutes of arc, nobody complains */
export const SHARP = 0.1;
export const sharp = (e: Eye, lens: number, distance: number): boolean => spot(e, defocus(e, lens, distance)) <= SHARP;

export const FAR = 1e6;
export const FRIEND = 2;
export type Target = 'far' | 'friend' | 'phone';

export interface Visitor {
  who: string;
  length: number;
  age: number;
  ask: string;
}
export const VISITORS: Record<string, Visitor> = {
  you: { who: 'All is well', length: 24, age: 21, ask: 'Nothing to complain about. Watch what the lens does when this eye looks at the phone.' },
  long: { who: '“The tower is a blur”', length: 25.3, age: 21, ask: 'The phone is sharp, but the tower is not. Which glasses help?' },
  short: { who: '“Reading gives me a headache”', length: 22.9, age: 21, ask: 'Everything looks sharp. So why the headache? Watch the lens, even when this eye looks at the tower.' },
  old: { who: '“My arms are too short”', length: 24, age: 62, ask: 'The tower is sharp, the phone is not. Can one pair of glasses make both sharp?' },
};
