import { rng } from '../shared/canvas';

/** An arm on a table, seen from above. Centimetres; the shoulder is at (0, 0), the table lies in front of it. */
export const UPPER = 31;
export const FORE = 38;
export const TABLE = { x0: -34, x1: 34, y0: 12, y1: 60 };
export const TARGETS = 5;
export interface Point {
  x: number;
  y: number;
}
export interface Sense {
  light: boolean;
  feel: boolean;
}
export const keep = (p: Point): Point => {
  const q = { x: Math.max(TABLE.x0, Math.min(TABLE.x1, p.x)), y: Math.max(TABLE.y0, Math.min(TABLE.y1, p.y)) };
  const d = Math.hypot(q.x, q.y);
  const far = UPPER + FORE - 2;
  return d > far ? { x: (q.x * far) / d, y: (q.y * far) / d } : q;
};
/** The elbow for this position of the hand (right arm, elbow to the outside) */
export function elbow(h: Point): Point {
  const d = Math.max(8, Math.hypot(h.x, h.y));
  const a = Math.acos(Math.max(-1, Math.min(1, (UPPER ** 2 + d ** 2 - FORE ** 2) / (2 * UPPER * d))));
  const b = Math.atan2(h.y, h.x) - a;
  return { x: Math.cos(b) * UPPER, y: Math.sin(b) * UPPER };
}

export interface Arm {
  /** Where the hand is */
  hand: Point;
  /** Where the orders would have brought it, if the arm did exactly as told */
  order: Point;
  time: number;
  /** This arm obeys a bit too much or too little, and pulls to one side. Nobody knows before. */
  gain: number;
  bend: number;
  pull: Point;
}
export function arm(seed: number): Arm {
  const r = rng(seed);
  const s = () => (r() < 0.5 ? -1 : 1);
  const a = r() * Math.PI * 2;
  return { hand: { x: 6, y: 26 }, order: { x: 6, y: 26 }, time: 0, gain: 1 + s() * (0.14 + 0.14 * r()), bend: s() * (0.1 + 0.12 * r()), pull: { x: Math.cos(a) * 1.25, y: Math.sin(a) * 1.25 } };
}
/** An order to move by (dx, dy). With a sense of position, the arm notices its errors at once and corrects them. */
export function move(a: Arm, dx: number, dy: number, sense: Sense): Arm {
  const order = keep({ x: a.order.x + dx, y: a.order.y + dy });
  const [ox, oy] = [order.x - a.order.x, order.y - a.order.y];
  if (sense.feel) return { ...a, order, hand: keep({ x: a.hand.x + ox, y: a.hand.y + oy }) };
  const [c, s] = [Math.cos(a.bend) * a.gain, Math.sin(a.bend) * a.gain];
  return { ...a, order, hand: keep({ x: a.hand.x + dx * c - dy * s, y: a.hand.y + dx * s + dy * c }) };
}
/** Time passes. An arm that does not feel itself sinks and wanders. */
export function wait(a: Arm, dt: number, sense: Sense): Arm {
  const time = a.time + dt;
  if (sense.feel) return { ...a, time };
  const w = 1 + 0.5 * Math.sin(time * 0.6);
  return { ...a, time, hand: keep({ x: a.hand.x + a.pull.x * w * dt, y: a.hand.y + a.pull.y * w * dt }) };
}
/** What you know about the hand: its place on the screen, or nothing. `blur` is how sure you are, in cm. */
export function known(a: Arm, sense: Sense): { at: Point; blur: number } | null {
  if (sense.light) return { at: a.hand, blur: 0 };
  if (!sense.feel) return null;
  // Feeling is a little off, and this drifts slowly
  return { at: { x: a.hand.x + 1.1 * Math.sin(a.time * 0.5), y: a.hand.y + 0.9 * Math.cos(a.time * 0.37) }, blur: 2 };
}
export const gap = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Five lights on the table, each a good way from the last */
export function lights(seed: number): Point[] {
  const r = rng(seed + 77);
  const all: Point[] = [];
  let last: Point = { x: 6, y: 26 };
  while (all.length < TARGETS) {
    const p = { x: -26 + r() * 52, y: 18 + r() * 36 };
    if (gap(p, last) < 17 || Math.hypot(p.x, p.y) > UPPER + FORE - 6) continue;
    all.push(p);
    last = p;
  }
  return all;
}
/** Somebody who sends exactly the right orders, and only them. Returns the errors in cm. */
export function perfectOrders(seed: number, sense: Sense, seconds = 2.5): number[] {
  let a = arm(seed);
  return lights(seed).map((p) => {
    const steps = 25;
    for (let i = 0; i < steps; i++) {
      const at = known(a, sense)?.at ?? a.order;
      a = move(a, (p.x - at.x) / (steps - i), (p.y - at.y) / (steps - i), sense);
      a = wait(a, seconds / steps, sense);
    }
    return gap(a.hand, p);
  });
}
