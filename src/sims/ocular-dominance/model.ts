import { NearFar, type Reach } from '../shared/near-far';

/**
 * Ocular dominance stripes from competition (in the spirit of Swindale, 1980). Each cell of a
 * patch of primary visual cortex has a value from −1 (driven only by the left eye) to +1 (only by
 * the right eye). Neighbours support each other's choice; cells a little further away push the
 * other way. Everything happens at a speed set by the critical period.
 */

export const REACH: Reach = { near: 3, far: 6.5 };

export interface Eyes {
  left: boolean;
  right: boolean;
}

/** How easily connections change at a given age in weeks (kitten): 0 to 1. */
export function plasticity(week: number): number {
  const ramp = (a: number, b: number) => Math.min(1, Math.max(0, (week - a) / (b - a)));
  const up = ramp(1, 4);
  const down = 1 - ramp(7, 14);
  return Math.max(0, up * up * (3 - 2 * up) * down * down * (3 - 2 * down));
}

export const CORTEX = { first: 2, last: 20, stepsPerWeek: 12, k: 1, gain: 1.75, gainSquint: 14, takeover: 0.35, takeoverRate: 0.08 };

export class CortexModel {
  field: NearFar;
  week = CORTEX.first;
  eyes: Eyes = { left: true, right: true };
  /** Eyes that point in different directions never see the same thing at once */
  squint = false;
  /**
   * Territory that one eye has won from the other: positive when the right eye's connections have
   * spread. It grows only while the eyes compete unequally, and stays when the shut eye reopens.
   */
  taken = 0;

  constructor(
    readonly w: number,
    readonly h: number,
    rand: () => number,
  ) {
    this.field = new NearFar(w, h, REACH, true);
    // At the start both eyes reach everywhere, with only a faint preference.
    for (let i = 0; i < this.field.u.length; i++) this.field.u[i] = (rand() - 0.5) * 0.5;
    for (let n = 0; n < 6; n++) this.change(0.5, 2.2);
  }

  get u(): Float32Array {
    return this.field.u;
  }

  /** Advantage of the right eye: +1 when only the right eye is open, −1 when only the left is. */
  private get advantage(): number {
    return (this.eyes.right ? 1 : 0) - (this.eyes.left ? 1 : 0);
  }

  private change(rate: number, gain: number) {
    const { field, u } = this;
    field.sums();

    for (let i = 0; i < u.length; i++) {
      const goal = Math.tanh(gain * (field.near[i] - CORTEX.k * field.far[i] + this.taken));
      u[i] += rate * (goal - u[i]);
    }
  }

  step(): void {
    const p = plasticity(this.week);
    const target = this.advantage * CORTEX.takeover;
    if (target !== 0) this.taken += CORTEX.takeoverRate * p * (target - this.taken);
    if (p > 0.001) this.change(0.3 * p, this.squint ? CORTEX.gainSquint : CORTEX.gain);
    this.week += 1 / CORTEX.stepsPerWeek;
  }

  stats(): Stats {
    const groups = new Array(7).fill(0) as number[];
    let left = 0;
    for (const v of this.u) {
      groups[Math.min(6, Math.floor(((v + 1) / 2) * 7))]++;
      if (v < 0) left++;
    }
    const n = this.u.length;
    return { left: left / n, right: 1 - left / n, both: (groups[2] + groups[3] + groups[4]) / n, groups: groups.map((g) => g / n) };
  }
}

export interface Stats {
  /** Share of cells that prefer each eye */
  left: number;
  right: number;
  /** Share of cells that listen to both eyes about equally */
  both: number;
  /** Seven groups, from "only left" to "only right" */
  groups: number[];
}
