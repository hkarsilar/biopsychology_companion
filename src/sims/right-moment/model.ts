/** One pulse at one moment after a picture: when is an area needed, and for what? */

export type Site = 'v1' | 'mt' | 'top';
export type Job = 'letters' | 'motion';
export const SITES: Record<Site, { name: string; short: string; color: string; at: [number, number] }> = {
  v1: { name: 'Back of the head: V1', short: 'V1', color: '#ff8a5c', at: [0.955, 0.52] },
  mt: { name: 'Side: MT', short: 'MT', color: '#5cc8ff', at: [0.79, 0.485] },
  top: { name: 'Top of the head', short: 'top', color: '#b9b6c6', at: [0.55, 0.045] },
};
export const JOBS: Record<Job, { name: string; guess: number; best: number }> = {
  letters: { name: 'Name the letter', guess: 5, best: 94 },
  motion: { name: 'Do the dots move left or right?', guess: 50, best: 95 },
};
/** When the pulse hurts: middle and half width in ms, and the share of the skill that is lost */
const HOLES: { site: Site; job: Job; t: number; w: number; deep: number }[] = [
  { site: 'v1', job: 'letters', t: 100, w: 30, deep: 0.9 },
  { site: 'v1', job: 'motion', t: 90, w: 28, deep: 0.8 },
  { site: 'mt', job: 'motion', t: 135, w: 28, deep: 0.85 },
];
export const MAX = 260;
export const TRIALS = 20;

/** Percent right that one would get with endlessly many trials */
export function chance(site: Site, job: Job, t: number): number {
  const { guess, best } = JOBS[job];
  let skill = 1;
  for (const h of HOLES) if (h.site === site && h.job === job) skill *= 1 - h.deep * Math.exp(-(((t - h.t) / h.w) ** 2));
  return guess + (best - guess) * skill;
}
export function block(site: Site, job: Job, t: number, luck: () => number): number {
  const p = chance(site, job, t) / 100;
  let n = 0;
  for (let i = 0; i < TRIALS; i++) if (luck() < p) n++;
  return (100 * n) / TRIALS;
}
/** How busy an area is, t ms after the picture: 0 to 1 */
export function busy(site: Site, t: number): number {
  const at = site === 'v1' ? 95 : site === 'mt' ? 135 : -999;
  return Math.exp(-(((t - at) / 34) ** 2));
}
export interface Point {
  site: Site;
  job: Job;
  t: number;
  right: number;
}
const mean = (p: Point[]) => p.reduce((a, x) => a + x.right, 0) / p.length;
const pick = (all: Point[], site: Site, job: Job, lo: number, hi: number) => all.filter((p) => p.site === site && p.job === job && p.t >= lo && p.t <= hi);
/** What the points can prove so far */
export function proofs(all: Point[]): boolean[] {
  const inHole = pick(all, 'v1', 'letters', 80, 120);
  const late = pick(all, 'v1', 'letters', 170, MAX);
  const top = pick(all, 'top', 'letters', 80, 120);
  const mtMotion = pick(all, 'mt', 'motion', 115, 155);
  const mtLetters = pick(all, 'mt', 'letters', 115, 155);
  return [inHole.length > 0 && late.length > 0 && mean(late) - mean(inHole) > 25, inHole.length > 0 && top.length > 0 && mean(top) - mean(inHole) > 25, mtMotion.length > 0 && mtLetters.length > 0 && mean(mtMotion) < 80 && mean(mtLetters) > 80];
}
