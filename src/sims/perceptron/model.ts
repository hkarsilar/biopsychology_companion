/** Berry school: a neuron with two inputs learns which berries are good to eat. */

import { rng } from '../shared/canvas';
import { countWrong, learn, type Lesson } from '../shared/learn';
import type { Unit } from '../shared/unit';

export interface Berry {
  /** Redness and size, both from 0 to 1 */
  inputs: [number, number];
  want: 0 | 1;
}

export type SetId = 'easy' | 'close' | 'misfit' | 'crossed' | 'own';

export const SETS: Record<SetId, { name: string; story: string }> = {
  easy: { name: 'Easy', story: 'Red and large berries are good, pale and small ones are poisonous. There is a lot of space between them.' },
  close: { name: 'Close', story: 'The same rule, but some good and poisonous berries look almost the same.' },
  misfit: { name: 'One odd berry', story: 'One poisonous berry looks exactly like the good ones.' },
  crossed: { name: 'Crossed', story: 'Good berries are small and red, or large and pale. The others are poisonous.' },
  own: { name: 'Your own', story: 'Put your own berries on the map.' },
};

const r2 = (x: number) => Math.round(x * 20) / 20;

/** Berries lie on a grid of 0.05, so that the numbers in the table stay short. */
export function makeSet(id: SetId, seed = 1): Berry[] {
  if (id === 'own') return [];
  const r = rng(seed * 7919 + id.length * 101 + 3);
  for (let i = 0; i < 4; i++) r();
  const out: Berry[] = [];
  const taken = new Set<string>();
  const put = (x: number, y: number, want: 0 | 1) => {
    const a = r2(x);
    const b = r2(y);
    if (a < 0.05 || a > 0.95 || b < 0.05 || b > 0.95 || taken.has(`${a},${b}`)) return false;
    taken.add(`${a},${b}`);
    out.push({ inputs: [a, b], want });
    return true;
  };
  if (id === 'crossed') {
    const spots: [number, number, 0 | 1][] = [
      [0.25, 0.25, 0],
      [0.75, 0.75, 0],
      [0.25, 0.75, 1],
      [0.75, 0.25, 1],
    ];
    for (const [cx, cy, want] of spots) for (let n = 0; n < 4; ) if (put(cx + (r() - 0.5) * 0.3, cy + (r() - 0.5) * 0.3, want)) n++;
    return shuffle(out, r);
  }
  // The true border: 0.8 × redness + 0.6 × size = 0.75, with some empty space on both sides
  const gap = id === 'close' ? 0.035 : 0.14;
  const counts = [0, 0];
  while (counts[0] < 8 || counts[1] < 8) {
    const x = r();
    const y = r();
    const d = (0.8 * r2(x) + 0.6 * r2(y) - 0.7) as number;
    const want = d > 0 ? 1 : 0;
    if (Math.abs(d) < gap || counts[want] >= 8) continue;
    if (put(x, y, want)) counts[want]++;
  }
  if (id === 'misfit') put(0.85, 0.85, 0) || put(0.8, 0.9, 0) || put(0.9, 0.8, 0);
  return shuffle(out, r);
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A neuron that has not learned anything yet. */
export function newborn(seed: number): Unit {
  const r = rng(seed * 6007 + 11);
  for (let i = 0; i < 4; i++) r();
  const w = () => Math.round((r() * 1.2 - 0.6) * 10) / 10 || 0.1;
  return { weights: [w(), w()], threshold: Math.round((r() * 0.8 - 0.2) * 10) / 10 };
}

export class School {
  unit: Unit;
  berries: Berry[];
  rate: number;
  /** Berry that comes next */
  at = 0;
  /** Mistakes made during each finished round */
  rounds: number[] = [];
  private mistakes = 0;
  seen = 0;
  last: (Lesson & { berry: number }) | null = null;

  constructor(berries: Berry[], unit: Unit, rate: number) {
    this.berries = berries;
    this.unit = unit;
    this.rate = rate;
  }

  /** Show the next berry and learn from it. */
  next(): (Lesson & { berry: number }) | null {
    if (!this.berries.length) return null;
    this.at %= this.berries.length;
    const b = this.berries[this.at];
    const l = learn(this.unit, b.inputs, b.want, this.rate);
    this.unit = l.after;
    this.last = { ...l, berry: this.at };
    this.seen++;
    if (l.error) this.mistakes++;
    this.at++;
    if (this.at >= this.berries.length) {
      this.rounds.push(this.mistakes);
      this.mistakes = 0;
      this.at = 0;
    }
    return this.last;
  }

  round(): void {
    if (!this.berries.length) return;
    do this.next();
    while (this.at !== 0);
  }

  get wrong(): number {
    return countWrong(this.unit, this.berries);
  }
}

/** Can any straight line separate these berries? Tries borders through pairs of points, both ways. */
export function separable(berries: Berry[]): boolean {
  const good = berries.filter((b) => b.want === 1);
  const bad = berries.filter((b) => b.want === 0);
  if (!good.length || !bad.length) return true;
  // Separable if some direction puts all good berries strictly beyond all bad ones.
  // The best direction is always at right angles to a line through two berries, or just beside it.
  const angles: number[] = [];
  for (const a of berries) for (const b of berries) if (a !== b) angles.push(Math.atan2(b.inputs[1] - a.inputs[1], b.inputs[0] - a.inputs[0]) + Math.PI / 2);
  for (const base of angles)
    for (const t of [base - 1e-4, base + 1e-4]) {
      const c = Math.cos(t);
      const s = Math.sin(t);
      const f = (b: Berry) => c * b.inputs[0] + s * b.inputs[1];
      if (Math.min(...good.map(f)) > Math.max(...bad.map(f)) + 1e-9) return true;
    }
  return false;
}
