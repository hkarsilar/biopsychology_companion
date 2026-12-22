/**
 * The gate in the dorsal horn, after Melzack and Wall (1965): a small cell holds the messenger back.
 * Pain fibres weaken this small cell, touch fibres and the brain wake it up. All rates between 0 and 1.
 */
export interface Inputs {
  rub: boolean;
  brain: boolean;
  morphine: boolean;
}
/** Pain fibres after a hit: a sharp first part and a long dull one */
export function painFibres(since: number): { fast: number; slow: number } {
  if (since < 0) return { fast: 0, slow: 0 };
  const fast = since < 0.7 ? 0.9 * Math.exp(-((since / 0.35) ** 2)) : 0;
  const slow = since < 0.6 ? 0 : 0.95 * Math.exp(-(since - 0.6) / 14) * Math.min(1, (since - 0.6) / 0.5);
  return { fast, slow };
}
export interface Rates {
  fast: number;
  slow: number;
  touch: number;
  brain: number;
  /** The small cell that closes the gate */
  guard: number;
  /** The cell that sends the message up */
  up: number;
}
const cut = (x: number) => Math.max(0, Math.min(1, x));
export function rates(since: number, i: Inputs): Rates {
  const { fast, slow } = painFibres(since);
  const touch = i.rub ? 0.85 : 0;
  const brain = i.brain ? 0.9 : 0;
  const pain = Math.max(fast, slow);
  const guard = cut(0.18 + 0.95 * touch + 0.85 * brain - 0.3 * pain);
  const enter = (fast + slow) * (i.morphine ? 0.4 : 1);
  return { fast, slow, touch, brain, guard, up: cut(enter + 0.12 * touch - 0.72 * guard) };
}
