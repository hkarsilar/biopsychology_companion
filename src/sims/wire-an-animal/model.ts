/**
 * A worm-like animal with a ring of skin and muscle, and four ways to connect them.
 * Everything is calculated from the length of the body: how long a signal needs, who moves, and how much wire it costs.
 */

export type Plan = 'none' | 'net' | 'cord' | 'brain';
export type Side = 0 | 1; // 0 = the animal's left, 1 = its right
export const SEG = 14;
export const CUT = 7; // the cut lies in front of this segment

export const PLANS: Record<Plan, { name: string; like: string; text: string }> = {
  none: { name: 'No nerve cells', like: 'like a sponge', text: 'Skin cells hand a chemical signal on to their neighbours.' },
  net: { name: 'Nerve net', like: 'like a hydra or a jellyfish', text: 'Nerve cells are spread out evenly. Each one talks to its neighbours.' },
  cord: { name: 'Cords and ganglia', like: 'like the body of a leech', text: 'Nerve cells sit together in small groups, one in every segment, joined by two cords.' },
  brain: { name: 'A brain in front', like: 'like a flatworm or an insect', text: 'As before, but the group in the head has grown. It hears from every segment and sends commands to all of them.' },
};

/** How far a small molecule wanders, in square metres per second, inside tissue. */
const DIFFUSION = 5e-10;
const SPEED = 0.5; // m/s in a thin wire
const SPEED_MYELIN = 50;
const SYNAPSE = 0.002; // s
const NET_CELL = 0.002; // one nerve cell of the net bridges 2 mm

export interface Setup {
  plan: Plan;
  /** Body length in metres */
  length: number;
  myelin: boolean;
  cut: boolean;
}

export interface Touch {
  seg: number;
  side: Side;
}

export interface Answer {
  /** Seconds until the muscle of [side][segment] is told to move; Infinity = never */
  arrive: [number[], number[]];
  /** How strongly it pulls together, 0 to 1 */
  pull: [number[], number[]];
  /** Seconds until the brain knows, Infinity without one */
  brain: number;
  /** The animal turns away and swims */
  escapes: boolean;
}

const sameHalf = (s: Setup, a: number, b: number) => !s.cut || a < CUT === b < CUT;

/** Time in seconds for a signal to run along the body for a given distance (m). */
export function travel(s: Setup, d: number): number {
  if (s.plan === 'none') return (d * d) / (2 * DIFFUSION);
  if (s.plan === 'net') return d / SPEED + Math.ceil(d / NET_CELL + 1e-9) * SYNAPSE;
  return d / (s.myelin ? SPEED_MYELIN : SPEED);
}

export function answer(s: Setup, t: Touch): Answer {
  const arrive: [number[], number[]] = [Array(SEG).fill(Infinity), Array(SEG).fill(Infinity)];
  const pull: [number[], number[]] = [Array(SEG).fill(0), Array(SEG).fill(0)];
  const step = s.length / SEG;
  const width = s.length / 9;
  let brain = Infinity;
  const hasHead = s.plan === 'brain' && sameHalf(s, t.seg, 0);
  if (hasHead) brain = width / 2 / SPEED + (t.seg + 0.5) * (step / (s.myelin ? SPEED_MYELIN : SPEED)) + 2 * SYNAPSE;
  for (const side of [0, 1] as const)
    for (let i = 0; i < SEG; i++) {
      if (!sameHalf(s, i, t.seg)) continue;
      const along = Math.abs(i - t.seg) * step;
      const across = side === t.side ? 0 : width;
      if (s.plan === 'none') {
        arrive[side][i] = travel(s, Math.hypot(along, across));
        pull[side][i] = 0.55 * Math.exp(-Math.hypot(i - t.seg, side === t.side ? 0 : 1.5) / 3.5);
      } else if (s.plan === 'net') {
        arrive[side][i] = SYNAPSE + travel(s, Math.hypot(along, across));
        pull[side][i] = 0.85;
      } else {
        // The local reflex: the touched side pulls together, so that the touched spot moves away.
        if (Math.abs(i - t.seg) <= 2 && side === t.side) {
          arrive[side][i] = width / 2 / SPEED + 2 * SYNAPSE + travel(s, along);
          pull[side][i] = [1, 0.7, 0.3][Math.abs(i - t.seg)];
        }
        if (hasHead) {
          const back = brain + 3 * SYNAPSE + travel(s, (i + 0.5) * step);
          arrive[side][i] = Math.min(arrive[side][i], back);
        }
      }
    }
  return { arrive, pull, brain, escapes: hasHead };
}

/** Seconds until the last muscle that will ever hear of it is told. */
export function lastTold(a: Answer): number {
  return Math.max(...a.arrive.flat().filter(Number.isFinite));
}
export function firstTold(a: Answer): number {
  return Math.min(...a.arrive.flat());
}
/** How many of the 28 muscles take part. */
export const movers = (a: Answer) => a.arrive.flat().filter(Number.isFinite).length;

/** How long it takes until the far end of the body can answer, for the worst place to touch. */
export function worst(s: Setup): number {
  return lastTold(answer({ ...s, cut: false }, { seg: SEG - 1, side: 0 }));
}

/** All wires together, measured in body lengths. */
export function wiring(plan: Plan): number {
  const step = 1 / SEG;
  const width = 1 / 9;
  if (plan === 'none') return 0;
  if (plan === 'net') return 2 * (SEG - 1) * step + SEG * width + 2 * (SEG - 1) * Math.hypot(step, width);
  const ladder = 2 * 1 + SEG * width + 2 * 2 * SEG * (width / 2);
  if (plan === 'cord') return ladder;
  // One private line from every piece of skin to the head, and one back to every muscle
  const lines = 2 * 2 * Array.from({ length: SEG }, (_, i) => (i + 0.5) * step).reduce((a, b) => a + b, 0);
  return ladder + lines;
}

/** Which way to turn for food: compares the smell at the two sides of the head. Positive = to its right. */
export function steer(leftSmell: number, rightSmell: number): number {
  return Math.max(-1, Math.min(1, (6 * (rightSmell - leftSmell)) / (leftSmell + rightSmell + 1e-9)));
}

export function clock(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'never';
  const p = (v: number) => (v >= 100 ? String(Math.round(v)) : v >= 10 ? String(Math.round(v)) : String(Number(v.toFixed(1))));
  if (seconds < 1) return `${p(seconds * 1000)} ms`;
  if (seconds < 90) return `${p(seconds)} s`;
  if (seconds < 5400) return `${p(seconds / 60)} minutes`;
  if (seconds < 172800) return `${p(seconds / 3600)} hours`;
  if (seconds < 3.2e7) return `${p(seconds / 86400)} days`;
  return `${p(seconds / 3.156e7)} years`;
}

export function lengthName(m: number): string {
  if (m < 0.01) return `${Number((m * 1000).toPrecision(2))} mm`;
  if (m < 1) return `${Number((m * 100).toPrecision(2))} cm`;
  return `${Number(m.toPrecision(2))} m`;
}
