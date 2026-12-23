/** A patch of fingertip, 8 mm wide, with one of each kind of mechanoreceptor. Lengths in mm, time in s, rates in spikes per second. */

export type Kind = 'meissner' | 'merkel' | 'ruffini' | 'pacini';
export interface Receptor {
  id: Kind;
  name: string;
  color: string;
  /** Where along the skin, and how deep */
  x: number;
  deep: number;
  /** How far away one can touch and still wake it */
  reach: number;
  fast: boolean;
}
export const RECEPTORS: Receptor[] = [
  { id: 'meissner', name: 'Meissner', color: '#f0a63c', x: -0.5, deep: 0.88, reach: 1.1, fast: true },
  { id: 'merkel', name: 'Merkel', color: '#6fb1e8', x: 0.77, deep: 0.84, reach: 0.9, fast: false },
  { id: 'ruffini', name: 'Ruffini', color: '#58c3a3', x: -1.9, deep: 1.75, reach: 4, fast: false },
  { id: 'pacini', name: 'Pacinian', color: '#e77fb0', x: 1.9, deep: 2.35, reach: 6, fast: true },
];

export const DEEPEST = 1;
/** The skin follows a finger that pulls sideways, up to here. Then the finger slides. */
export const STICK = 1;

export interface Skin {
  t: number;
  /** The probe: place and depth (negative: in the air) */
  x: number;
  d: number;
  /** Speed of the indentation, and the same after a short average */
  v: number;
  vSlow: number;
  /** How far the skin is pulled sideways, and how fast the probe slides over it */
  pull: number;
  slide: number;
  /** Seconds since the skin was last moved much */
  calm: number;
  /** Vibration: frequency in Hz, amplitude in µm (0: none) */
  hz: number;
  um: number;
}
export const still = (): Skin => ({ t: 0, x: 0, d: -0.35, v: 0, vSlow: 0, pull: 0, slide: 0, calm: 9, hz: 0, um: 0 });

export interface Goal {
  x: number;
  d: number;
  hz?: number;
  um?: number;
}

/** Move the probe towards the goal, and the skin with it. */
export function step(s: Skin, g: Goal, dt: number): Skin {
  const k = 1 - Math.exp(-dt / 0.018);
  const d = s.d + (Math.min(DEEPEST, g.d) - s.d) * k;
  const x = s.x + (g.x - s.x) * k;
  const inside = Math.max(0, d);
  const v = (inside - Math.max(0, s.d)) / dt;
  let pull = 0;
  let slide = 0;
  if (inside > 0.02) {
    const most = STICK * Math.min(1, inside / 0.5);
    const want = s.pull + (x - s.x);
    pull = Math.max(-most, Math.min(most, want));
    slide = Math.abs(want - pull) / dt;
  }
  const moving = Math.abs(v) > 0.6 || slide > 0.6 || Math.abs(pull - s.pull) / dt > 0.4;
  return { t: s.t + dt, x, d, v, vSlow: s.vSlow + (v - s.vSlow) * (1 - Math.exp(-dt / 0.012)), pull, slide: s.slide + (slide - s.slide) * (1 - Math.exp(-dt / 0.03)), calm: moving ? 0 : s.calm + dt, hz: inside > 0.02 ? (g.hz ?? 0) : 0, um: g.um ?? 0 };
}

/** The smallest vibration (µm) that each fibre notices, for each frequency. */
export function threshold(kind: Kind, hz: number): number {
  if (kind === 'pacini') return 0.3 * Math.max((250 / hz) ** 2, (hz / 250) ** 2);
  if (kind === 'meissner') return 6 * Math.max(30 / hz, hz / 30);
  if (kind === 'merkel') return 25 * Math.max(1, (hz / 10) ** 1.2);
  return 160 * Math.max(1, (hz / 60) ** 1.2);
}
/** Spikes per second from vibration alone: up to one per wave, and never more than 300 */
export function hum(kind: Kind, hz: number, um: number): number {
  if (!hz || !um) return 0;
  const over = Math.log2(um / threshold(kind, hz));
  return over <= 0 ? 0 : Math.min(300, hz) * Math.min(1, 0.35 + over * 0.65);
}

export function rate(r: Receptor, s: Skin): number {
  const p = Math.max(0, s.d);
  if (p === 0 && s.v === 0) return 0;
  const near = Math.exp(-0.5 * ((s.x - r.x) / r.reach) ** 2);
  const fresh = Math.exp(-s.calm / 0.5);
  const slide = Math.min(1, s.slide / 3);
  const buzz = near * hum(r.id, s.hz, s.um);
  switch (r.id) {
    case 'merkel':
      return near * (p > 0.04 ? 42 * p ** 0.7 * (0.55 + 0.45 * fresh) + 5 * Math.max(0, s.v) + 34 * slide : 0) + buzz;
    case 'meissner':
      return near * (Math.abs(s.v) > 0.5 ? 14 * Math.abs(s.v) : 0) + near * 75 * slide + buzz;
    case 'ruffini':
      return near * (46 * Math.min(1, Math.abs(s.pull) / 0.9) ** 1.2 * (0.7 + 0.3 * fresh) + 7 * p) + buzz * 0.5;
    default: {
      const jerk = Math.abs(s.v - s.vSlow);
      return near * (jerk > 1.1 ? Math.min(220, 45 * jerk) : 0) + near * 60 * Math.min(1, s.slide / 6) + buzz;
    }
  }
}

export type Move = 'hold' | 'stroke' | 'stretch' | 'buzz';
/** How long a move takes */
export const LONG: Record<Move, number> = { hold: 3.8, stroke: 3.6, stretch: 4, buzz: 3.8 };
export function script(m: Move, t: number, hz = 250, um = 5): Goal {
  const ramp = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  if (m === 'hold') return { x: 0, d: t > 0.4 && t < 3 ? 0.8 : -0.35 };
  if (m === 'stroke') return { x: -3.4 + 6.8 * ramp(0.7, 3), d: t > 0.4 && t < 3 ? 0.35 : -0.35 };
  if (m === 'stretch') return { x: 0.9 * ramp(0.8, 1.5) * (t < 3.3 ? 1 : 0), d: t > 0.4 && t < 3.3 ? 0.55 : -0.35 };
  return { x: 0, d: t > 0.3 && t < 3.3 ? 0.18 : -0.35, hz: t > 0.8 && t < 2.8 ? hz : 0, um };
}

/** Which of them feel this vibration under the probe? */
export const feels = (hz: number, um: number): Kind[] => RECEPTORS.filter((r) => um > threshold(r.id, hz)).map((r) => r.id);
