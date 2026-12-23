/** Three kinds of fibres start at the same moment. Lengths in m, speeds in m/s, times in s. */
export type Fibre = 'ab' | 'ad' | 'c';
export interface Kind {
  id: Fibre;
  name: string;
  feels: string;
  /** Speed in the nerve, and then in the cord and the brain */
  nerve: number;
  up: number;
}
export const KINDS: Kind[] = [
  { id: 'ab', name: 'Aβ', feels: 'touch', nerve: 60, up: 50 },
  { id: 'ad', name: 'Aδ', feels: 'sharp pain', nerve: 15, up: 15 },
  { id: 'c', name: 'C', feels: 'dull, burning pain', nerve: 1, up: 8 },
];
export type Thing = 'feather' | 'brick' | 'sand';
export const WAKES: Record<Thing, Fibre[]> = { feather: ['ab'], brick: ['ab', 'ad', 'c'], sand: ['ad', 'c'] };
export type From = 'foot' | 'hand' | 'face';
/** Shares of the body length: from the skin to the cord, and from there to the cortex */
export const WAY: Record<From, [number, number]> = { foot: [0.55, 0.4], hand: [0.43, 0.16], face: [0.05, 0.08] };
const SYNAPSE = 0.001;

/** When does the message pass the cord, and when does it arrive in the cortex? */
export function times(k: Kind, from: From, body: number): { cord: number; cortex: number } {
  const [a, b] = WAY[from];
  const cord = (a * body) / k.nerve;
  return { cord, cortex: cord + (b * body) / k.up + 2 * SYNAPSE };
}
/** The foot goes up without asking the brain: Aδ to the cord, two synapses, and a fast motor fibre back. */
export function reflex(from: From, body: number): number {
  const ad = KINDS[1];
  const [a] = WAY[from];
  return (a * body) / ad.nerve + 3 * SYNAPSE + (a * body) / 60 + 0.01;
}
export const SIZES: { m: number; name: string }[] = [
  { m: 0.12, name: 'a mouse' },
  { m: 0.9, name: 'a small child' },
  { m: 1.75, name: 'you' },
  { m: 5, name: 'a giraffe' },
  { m: 27, name: 'a blue whale' },
];
export const nearest = (m: number): string => [...SIZES].sort((a, b) => Math.abs(Math.log(a.m / m)) - Math.abs(Math.log(b.m / m)))[0].name;
export const show = (s: number): string => (s < 0.995 ? `${Math.round(s * 1000)} ms` : `${s < 10 ? s.toFixed(1) : Math.round(s)} s`);
