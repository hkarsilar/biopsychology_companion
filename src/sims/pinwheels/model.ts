import { rng } from '../shared/canvas';

/** A piece of V1: at each place, the favourite line of the cells and the eye they listen to. Millimetres, angles in degrees (0 = upright). */
export const WIDE = 3.2;
export const BACK = 2;
/** Thickness of the cortex */
export const DEEP = 2;
/** After this distance the favourite line has turned around once, on average */
export const TURN = 0.75;
const EYES = 0.9;

const r = rng(1599638);
const waves = Array.from({ length: 14 }, (_, i) => {
  const a = ((i + r() * 0.6) / 14) * Math.PI;
  const s = r() < 0.5 ? 1 : -1;
  const k = (2 * Math.PI) / TURN;
  return { x: Math.cos(a) * k * s, y: Math.sin(a) * k * s, p: r() * 2 * Math.PI };
});
const stripes = Array.from({ length: 5 }, () => {
  const a = (r() - 0.5) * 0.9;
  const k = ((2 * Math.PI) / EYES) * (0.9 + r() * 0.2);
  return { x: Math.cos(a) * k, y: Math.sin(a) * k, p: r() * 2 * Math.PI };
});

/** −90 to 90 */
export function angle(x: number, y: number): number {
  let [a, b] = [0, 0];
  for (const w of waves) {
    const t = w.x * x + w.y * y + w.p;
    a += Math.cos(t);
    b += Math.sin(t);
  }
  return (Math.atan2(b, a) * 90) / Math.PI;
}
export function eye(x: number, y: number): 'L' | 'R' {
  return stripes.reduce((s, w) => s + Math.cos(w.x * x + w.y * y + w.p), 0) > 0 ? 'L' : 'R';
}

export interface Unit {
  /** Distance along the track, mm */
  d: number;
  x: number;
  z: number;
  angle: number;
  /** The same angle, but without jumps from 90 to −90 */
  turned: number;
  eye: 'L' | 'R';
}
export const STEP = 0.06;
/** Push an electrode in at `x`, leaning by `lean` degrees (0 = straight down), along the front of the block */
export function track(x: number, lean: number): Unit[] {
  const a = (lean * Math.PI) / 180;
  const [dx, dz] = [Math.sin(a), Math.cos(a)];
  const out: Unit[] = [];
  const noise = rng(3);
  for (let d = STEP; ; d += STEP) {
    const [px, pz] = [x + dx * d, dz * d];
    if (px > WIDE - 0.02 || px < 0.02 || pz > DEEP - 0.04) break;
    const v = angle(px, 0) + (noise() - 0.5) * 8;
    const last = out[out.length - 1]?.turned ?? v;
    const turned = last + ((((v - last) % 180) + 270) % 180) - 90;
    out.push({ d, x: px, z: pz, angle: v, turned, eye: eye(px, 0) });
  }
  return out;
}
/** Size of the turn between the first and any later cell */
export const turned = (t: Unit[]): number => (t.length ? Math.max(...t.map((u) => u.turned)) - Math.min(...t.map((u) => u.turned)) : 0);
