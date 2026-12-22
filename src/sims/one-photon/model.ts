/**
 * The light response of one rod. Everything is relative to complete darkness (1 = as in the dark).
 * Photons switch on rhodopsin R; R switches on PDE (through transducin) E; E breaks cGMP G;
 * G holds channels open, J = G³; the current sets the voltage; calcium comes in with the current and speeds up recovery.
 */
export type What = 'normal' | 'vitamin' | 'brake' | 'pill';
export interface Rod {
  t: number;
  R: number;
  E: number;
  G: number;
  Ca: number;
}
export const dark = (): Rod => ({ t: 0, R: 0, E: 0, G: 1, Ca: 1 });

const TAU_E = 0.2;
/** cGMP is made and broken all the time, also in the dark (per second) */
const TURN = 1.4;
const GAIN = 1.6;

export function open(s: Rod): number {
  return Math.min(1.35, s.G ** 3);
}
/** Membrane potential in mV: −40 in the dark, down to −70 */
export const volt = (s: Rod): number => -70 + 30 * Math.min(1.15, open(s));
/** Glutamate release, 1 in the dark */
export function glutamate(s: Rod): number {
  const f = (v: number) => 1 / (1 + Math.exp(-(v + 47) / 3));
  return f(volt(s)) / f(-40);
}
/** The two kinds of bipolar cells, from −65 (silent) to −35 mV (active) */
export const offCell = (s: Rod): number => -65 + 30 * Math.min(1, glutamate(s));
export const onCell = (s: Rod): number => -35 - 30 * Math.min(1, glutamate(s));

/** Absorbed photons: a flash of n */
export const flash = (s: Rod, n: number, what: What = 'normal'): Rod => ({ ...s, R: s.R + (what === 'vitamin' ? n * 0.04 : n) });

/** `light` is steady light, in absorbed photons per second */
export function step(s: Rod, dt: number, light: number, what: What = 'normal'): Rod {
  const catches = what === 'vitamin' ? 0.04 : 1;
  const tauR = what === 'brake' ? 4 : 0.09;
  const pde = what === 'pill' ? 0.35 : 1;
  const n = Math.max(1, Math.ceil(dt / 0.002));
  const h = dt / n;
  let { R, E, G, Ca } = s;
  for (let i = 0; i < n; i++) {
    R += h * (light * catches - R / tauR);
    E += h * (GAIN * R - E / TAU_E);
    const make = (TURN * 2) / (1 + Ca * Ca);
    G += h * (make * (what === 'pill' ? 0.8 : 1) - pde * (TURN + E) * G);
    G = Math.max(0, Math.min(1.12, G));
    Ca += (h * (G ** 3 - Ca)) / 0.12;
  }
  return { t: s.t + dt, R, E, G, Ca };
}

/** Largest change after a flash, as a share of the dark current */
export function peak(n: number, what: What = 'normal'): { size: number; at: number } {
  let s = flash(dark(), n, what);
  let best = { size: 0, at: 0 };
  for (let i = 0; i < 1500; i++) {
    s = step(s, 0.002, 0, what);
    const d = 1 - open(s);
    if (d > best.size) best = { size: d, at: s.t };
  }
  return best;
}

/** Textbook numbers for one photon */
export const CASCADE = [
  { n: '1', what: 'photon' },
  { n: '1', what: 'rhodopsin' },
  { n: '800', what: 'transducins' },
  { n: '800', what: 'PDE enzymes' },
  { n: '5,000', what: 'cGMP broken' },
  { n: '200', what: 'channels shut' },
] as const;
