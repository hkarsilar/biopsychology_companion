/** The signal of a spin-echo MRI: two waiting times decide which tissue is bright. Times in milliseconds. */

export type Part = 'fluid' | 'grey' | 'white' | 'patch' | 'fat';
export interface Clock {
  /** How much hydrogen there is, 0 to 1 */
  pd: number;
  /** Time constant of getting ready again */
  t1: number;
  /** Time constant of falling out of step */
  t2: number;
}
/** Typical values at 1.5 to 3 tesla, rounded */
export const CLOCKS: Record<Part, Clock> = {
  fluid: { pd: 1, t1: 4000, t2: 1800 },
  grey: { pd: 0.82, t1: 1200, t2: 100 },
  white: { pd: 0.7, t1: 700, t2: 75 },
  patch: { pd: 0.88, t1: 1400, t2: 190 },
  fat: { pd: 0.95, t1: 300, t2: 80 },
};
export const TR = { lo: 100, hi: 9000 };
export const TE = { lo: 5, hi: 400 };

/** Share of the protons that is ready for the next push after waiting `t`. */
export const ready = (c: Clock, t: number): number => 1 - Math.exp(-t / c.t1);
/** Share that is still in step `t` after the push. */
export const inStep = (c: Clock, t: number): number => Math.exp(-t / c.t2);

/** The waiting time after an extra push upside down at which the fluid gives nothing at all. */
export const quietTime = (tr: number, c = CLOCKS.fluid): number => c.t1 * (Math.log(2) - Math.log(1 + Math.exp(-tr / c.t1)));

/** Signal just after the push */
export function start(part: Part, tr: number, quiet = false): number {
  const c = CLOCKS[part];
  if (!quiet) return c.pd * ready(c, tr);
  return c.pd * Math.abs(1 - 2 * Math.exp(-quietTime(tr) / c.t1) + Math.exp(-tr / c.t1));
}
export const signal = (part: Part, tr: number, te: number, quiet = false): number => start(part, tr, quiet) * inStep(CLOCKS[part], te);

export interface Goal {
  id: 't1' | 't2' | 'flair';
  label: string;
  done: (s: Record<Part, number>) => boolean;
}
/** Brightness here is relative to the brightest of fluid, grey and white matter. */
export const GOALS: Goal[] = [
  { id: 't1', label: 'White matter white, fluid black', done: (s) => s.white >= 0.12 && s.white >= s.grey * 1.2 && s.fluid <= s.white * 0.45 },
  { id: 't2', label: 'Fluid white, white matter dark', done: (s) => s.fluid >= 0.25 && s.fluid >= s.grey * 2 && s.grey >= s.white * 1.25 },
  { id: 'flair', label: 'Patches white, everything else dark', done: (s) => s.patch >= s.grey * 1.35 && s.patch >= s.white * 1.5 && s.patch >= s.fluid * 1.8 },
];
export const all = (tr: number, te: number, quiet: boolean): Record<Part, number> => ({
  fluid: signal('fluid', tr, te, quiet),
  grey: signal('grey', tr, te, quiet),
  white: signal('white', tr, te, quiet),
  patch: signal('patch', tr, te, quiet),
  fat: signal('fat', tr, te, quiet),
});
