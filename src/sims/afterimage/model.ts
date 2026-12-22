import { fromOklab, oklab, type V3 } from '../shared/colour';

/** Opponent channels that get used to what they see. Each channel is −1 … +1 around its resting rate. */
export const TAU_IN = 9;
export const TAU_OUT = 6;
export const STRENGTH = 0.55;
/** How far a channel has moved its zero after `t` seconds of looking at x, starting from a0 */
export const adapt = (a0: number, x: number, t: number): number => {
  const goal = x * STRENGTH;
  return goal + (a0 - goal) * Math.exp(-t / (Math.abs(goal) > Math.abs(a0) ? TAU_IN : TAU_OUT));
};

/** The picture to stare at (opposite colours) and the grey one that follows, both from one picture in linear light */
export function opposite(c: V3, more = 1.5): V3 {
  const [L, a, b] = oklab(c);
  return fromOklab([L * 0.75 + 0.2, -a * more, -b * more]);
}
export function grey(c: V3): V3 {
  const [L] = oklab(c);
  return fromOklab([L * 0.75 + 0.2, 0, 0]);
}
/** What the grey picture looks like after staring for a while: k = 0 not at all, 1 fully adapted (below 0: `c` is the picture that was there before) */
export function seen(c: V3, k: number): V3 {
  const [L, a, b] = oklab(c);
  return fromOklab([k < 0 ? 0.72 : L * 0.75 + 0.2, a * k * 0.9, b * k * 0.9]);
}
