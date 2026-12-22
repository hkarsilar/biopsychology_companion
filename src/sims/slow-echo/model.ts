/** The BOLD signal: a slow, smooth echo of fast nerve cells. */

/** Length of one slot (s) and number of slots: two minutes */
export const SLOT = 2;
export const SLOTS = 60;
export const LENGTH = SLOT * SLOTS;
/** One scan of the brain every two seconds */
export const TR = 2;
export const NOISE = 0.55;

const gamma = (n: number): number => {
  let f = 1;
  for (let i = 2; i < n; i++) f *= i;
  return f;
};
/** What one short burst of firing does to the signal, t seconds later. The peak comes after five seconds, then it dips below the start. */
export function echo(t: number): number {
  if (t <= 0) return 0;
  return (t ** 5 * Math.exp(-t)) / gamma(6) - (t ** 15 * Math.exp(-t)) / gamma(16) / 6;
}
/** Percent of change per second of firing */
const GAIN = 2.6;

/** Is a nerve cell firing at time t? */
export const firing = (on: boolean[], t: number, late = 0): boolean => {
  const k = Math.floor((t - late) / SLOT);
  return t - late >= 0 && !!on[k] && t - late - k * SLOT < 1.6;
};
/** The signal at time t, in percent, without noise. `early`: seconds by which the vessel reacts faster than usual. */
export function bold(on: boolean[], t: number, late = 0, early = 0): number {
  let s = 0;
  for (let k = 0; k < SLOTS; k++) {
    if (!on[k]) continue;
    const dt = t - k * SLOT - late;
    if (dt <= 0) break;
    // Two halves of the slot are accurate enough
    s += (echo((dt - 0.5) * (1 + early / 5)) + echo((dt - 1.5) * (1 + early / 5))) * (SLOT / 2);
  }
  return s * GAIN;
}

/** Take out everything that is slower than half a wave per minute: the mean, and the slow drift of the machine. */
function quick(x: number[]): number[] {
  const n = x.length;
  const out = [...x];
  for (let k = 0; k <= 3; k++) {
    let [s, c] = [0, 0];
    for (let i = 0; i < n; i++) {
      const b = Math.cos((Math.PI * k * (i + 0.5)) / n);
      s += out[i] * b;
      c += b * b;
    }
    for (let i = 0; i < n; i++) out[i] -= (s / c) * Math.cos((Math.PI * k * (i + 0.5)) / n);
  }
  return out;
}
/** How far the answer stands out from the noise. Below 3 you would not trust it. */
export function clear(on: boolean[]): number {
  const x = quick(Array.from({ length: LENGTH / TR }, (_, i) => bold(on, i * TR)));
  return Math.sqrt(x.reduce((a, b) => a + b * b, 0)) / NOISE;
}

/** Noise and a slow drift, the same for every design */
export function mess(r: () => number): number[] {
  const g = () => (r() + r() + r() + r() - 2) * 1.73;
  let slow = 0;
  return Array.from({ length: LENGTH / TR }, (_, i) => {
    slow = slow * 0.6 + g() * NOISE * 0.62;
    return slow + g() * NOISE * 0.62 + 0.5 * Math.sin((i * TR) / 37 + 1);
  });
}

export const slots = (list: number[]): boolean[] => Array.from({ length: SLOTS }, (_, i) => list.includes(i));
/** Twenty pictures, spread in different ways */
export const DESIGNS: Record<'one' | 'pair' | 'even' | 'blocks' | 'random' | 'rush', number[]> = {
  one: [3],
  pair: [3, 5],
  even: Array.from({ length: 20 }, (_, i) => i * 3),
  blocks: [0, 1, 2, 3].flatMap((b) => [0, 1, 2, 3, 4].map((i) => 2 + b * 15 + i)),
  random: [1, 2, 6, 9, 10, 11, 17, 20, 21, 27, 28, 29, 30, 37, 38, 44, 48, 49, 50, 56],
  rush: Array.from({ length: 20 }, (_, i) => 2 + i),
};
