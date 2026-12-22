/**
 * How the eye gets used to the dark. Thresholds in log units above the dimmest light that a rested eye can see.
 * Two processes: the cones are ready after a few minutes, but they never get very far. The rods need half an hour.
 */
export type Lamp = 'none' | 'white' | 'red' | 'room';
export interface Eye {
  /** Minutes in the dark */
  t: number;
  /** Extra threshold of the cones and of the rods */
  cones: number;
  rods: number;
}
export const CONE_FLOOR = 3;
const TAU_CONES = 1.8;
const TAU_RODS = 8;

/** Where each kind of light drives the two systems, and how fast (per minute) */
const LIGHTS: Record<Exclude<Lamp, 'none'>, { cones: number; rods: number; speed: number }> = {
  room: { cones: 3, rods: 8, speed: 6 },
  white: { cones: 2.2, rods: 4.2, speed: 12 },
  red: { cones: 1.8, rods: 0.7, speed: 9 },
};

export const bright = (): Eye => ({ t: 0, cones: 3, rods: 8 });
export const rested = (): Eye => ({ t: 60, cones: 0, rods: 0 });

export function wait(e: Eye, minutes: number, lamp: Lamp = 'none'): Eye {
  if (lamp === 'none') return { t: e.t + minutes, cones: e.cones * Math.exp(-minutes / TAU_CONES), rods: e.rods * Math.exp(-minutes / TAU_RODS) };
  const l = LIGHTS[lamp];
  const k = 1 - Math.exp(-minutes * l.speed);
  return { t: e.t + minutes, cones: Math.max(e.cones, e.cones + (l.cones - e.cones) * k), rods: Math.max(e.rods, e.rods + (l.rods - e.rods) * k) };
}
export const coneLimit = (e: Eye): number => CONE_FLOOR + e.cones;
export const rodLimit = (e: Eye): number => e.rods;
/** The better of the two decides */
export const limit = (e: Eye): number => Math.min(coneLimit(e), rodLimit(e));

/** The faintest star that you can see. (Astronomers count backwards: the larger the number, the fainter the star.) */
export const faintest = (e: Eye): number => 6.4 - limit(e);

export interface Star {
  x: number;
  y: number;
  m: number;
  hue: number;
}
/** About three times as many stars for each step in magnitude, as in the real sky */
export function sky(n: number, r: () => number): Star[] {
  return Array.from({ length: n }, () => ({ x: r(), y: r(), m: 6.4 + Math.log(1 - r() * 0.9985) / 1.1, hue: r() })).map((s) => ({ ...s, m: Math.max(0.3, s.m) }));
}
/** The Great Bear's brightest stars, the Plough: place and real magnitude */
export const PLOUGH: Star[] = [
  [0.1, 0.32, 1.9], [0.27, 0.21, 2.2], [0.38, 0.27, 1.8], [0.52, 0.33, 3.3], [0.58, 0.53, 2.4], [0.84, 0.5, 2.3], [0.88, 0.24, 1.8],
].map(([x, y, m]) => ({ x, y, m, hue: 0.4 }));

/** Minutes until something with this threshold becomes visible */
export function until(level: number, from: Eye, lamp: Lamp = 'none'): number {
  let e = from;
  for (let t = 0; t <= 60; t += 0.1) {
    if (limit(e) <= level) return t;
    e = wait(e, 0.1, lamp);
  }
  return Infinity;
}
