/** Two eyes on a head, seen from above. Directions in degrees: 0 is straight ahead, positive is to the right. */
export interface Head {
  /** How far each eye points away from straight ahead, 0–90° */
  angle: number;
  /** How wide one eye sees, in degrees */
  width: number;
}

export interface Animal extends Head {
  name: string;
  about: string;
}
/** Approximate values from the literature on visual fields */
export const ANIMALS: Record<string, Animal> = {
  human: { name: 'Human', angle: 20, width: 160, about: 'About 200° in all, and 120° with both eyes. We come from animals that jumped from branch to branch and picked fruit.' },
  cat: { name: 'Cat', angle: 15, width: 170, about: 'About 200° in all, and 140° with both eyes. A cat must land on the mouse, not next to it.' },
  owl: { name: 'Owl', angle: 10, width: 90, about: 'Only about 110° in all. An owl cannot even move its eyes. So it turns its head instead, up to 270°.' },
  horse: { name: 'Horse', angle: 71, width: 207, about: 'About 350° in all. It sees nearly everything, except what is right behind it. So never walk up to a horse from behind.' },
  rabbit: { name: 'Rabbit', angle: 83, width: 194, about: 'The full 360°, even above its head. But only about 30° with both eyes.' },
};

/** Smallest angle between two directions */
export const turn = (a: number, b: number): number => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
/** Which eyes see something in this direction? */
export const seenBy = (h: Head, dir: number): { left: boolean; right: boolean } => ({ left: turn(dir, -h.angle) <= h.width / 2, right: turn(dir, h.angle) <= h.width / 2 });

export const total = (h: Head): number => Math.min(360, h.width + Math.min(2 * h.angle, h.width));
/** The part straight ahead that both eyes see */
export const overlap = (h: Head): number => Math.max(0, h.width - 2 * h.angle);
export const blind = (h: Head): number => 360 - total(h);

/**
 * How wrong the guess of a distance is (metres).
 * Two eyes: grows with the square of the distance; a difference of 5 arc minutes can still be seen, with 6 cm between the eyes.
 * One eye: only size and movement are left, about 22 % wrong.
 */
export const DISPARITY = (5 / 60) * (Math.PI / 180);
export const BASE = 0.06;
export function distanceError(h: Head, dir: number, d: number): number {
  const s = seenBy(h, dir);
  const one = 0.22 * d;
  return s.left && s.right ? Math.min(one, (d * d * DISPARITY) / BASE) : one;
}
/** A leap lands if it is less than this wrong (metres) */
export const REACH = 0.3;

const gauss = (r: () => number): number => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

export interface Attack {
  dir: number;
  seen: boolean;
}
/** Something creeps up from anywhere */
export const attack = (h: Head, r: () => number): Attack => {
  const dir = r() * 360 - 180;
  const s = seenBy(h, dir);
  return { dir, seen: s.left || s.right };
};

export interface Leap {
  dir: number;
  d: number;
  /** Too short (negative) or too far, in metres */
  miss: number;
  both: boolean;
  hit: boolean;
}
/** Dinner appears somewhere in front */
export const leap = (h: Head, r: () => number): Leap => {
  const dir = r() * 90 - 45;
  const d = 1.5 + r() * 2;
  const miss = gauss(r) * distanceError(h, dir, d);
  const s = seenBy(h, dir);
  return { dir, d, miss, both: s.left && s.right, hit: Math.abs(miss) < REACH };
};
