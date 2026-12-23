/**
 * The HPA axis as four numbers: CRH, ACTH and cortisol, each 1 on a quiet afternoon, and a tablet that looks
 * like cortisol to the brain. Time in minutes.
 *
 * drive -> CRH -> ACTH -> (the gland needs a few minutes) -> cortisol, and cortisol holds back the first two.
 */
export interface Axis {
  crh: number;
  acth: number;
  /** ACTH as the adrenal cortex has answered to it so far */
  made: number;
  cortisol: number;
  /** What is in the blood from a tablet; the brain hears it, the cortisol test does not */
  pill: number;
}
export interface Body {
  /** How well the brain and the pituitary hear cortisol, 1 = healthy */
  ears: number;
  /** How well the hypothalamus works, and so on */
  hypothalamus: number;
  pituitary: number;
  adrenal: number;
  /** Tissue that makes the hormone by itself, without being asked */
  wildPituitary: number;
  wildAdrenal: number;
  /** A steady dose of cortisone-like medicine */
  medicine: number;
}
export const HEALTHY: Body = { ears: 1, hypothalamus: 1, pituitary: 1, adrenal: 1, wildPituitary: 0, wildAdrenal: 0, medicine: 0 };
export const QUIET: Axis = { crh: 1, acth: 1, made: 1, cortisol: 1, pill: 0 };
/** nmol per litre of blood for cortisol 1, and picogram per millilitre for ACTH 1 */
export const CORTISOL = 250;
export const ACTH = 25;
/** How fast each number follows, in minutes */
export const SPEED = { crh: 4, acth: 10, made: 6, cortisol: 55, pill: 2400 };

/** What the brake leaves over: 1 at a normal level, 2 without any cortisol, close to 0 with a lot of it */
export const brake = (heard: number) => 2 / (1 + heard * heard);

export function step(s: Axis, drive: number, b: Body, dt: number): Axis {
  const heard = b.ears * (s.cortisol + s.pill + b.medicine);
  const h = brake(heard);
  // The tumour of the pituitary is hard of hearing, but not deaf
  const wild = b.wildPituitary * brake(heard * 0.22);
  const go = (now: number, aim: number, t: number) => now + (aim - now) * (1 - Math.exp(-dt / t));
  return {
    crh: go(s.crh, drive * h * b.hypothalamus, SPEED.crh),
    acth: go(s.acth, s.crh * h * b.pituitary + wild, SPEED.acth),
    made: go(s.made, s.acth, SPEED.made),
    cortisol: go(s.cortisol, s.made * b.adrenal + b.wildAdrenal, SPEED.cortisol),
    pill: s.pill * Math.exp(-dt / SPEED.pill),
  };
}
/** The clock in the brain: how hard it pushes the hypothalamus at a time of day, hour 0 to 24. A quiet afternoon is about 1. */
export function clock(hour: number): number {
  const hill = (at: number, before: number, after: number, high: number) => {
    const d = ((hour - at + 36) % 24) - 12;
    return high * Math.exp(-((d / (d < 0 ? before : after)) ** 2));
  };
  return 0.02 + hill(6.6, 2.6, 5.5, 6) + hill(13.2, 1.6, 4, 0.55);
}
/** Let it run for `minutes` and give back the end. `drive` may depend on the minute. */
export function run(s: Axis, minutes: number, drive: (m: number) => number, b: Body = HEALTHY, dt = 1): Axis {
  for (let m = 0; m < minutes; m += dt) s = step(s, drive(m), b, dt);
  return s;
}
