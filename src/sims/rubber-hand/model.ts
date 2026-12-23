/** The rubber hand illusion: does the brain take a hand of rubber for its own? A simple model with rounded numbers. */
export type Lies = 'like' | 'turned' | 'block';
export const POSTURE: Record<Lies, number> = { like: 1, turned: 0.12, block: 0.06 };
/** Distance between the hidden and the rubber hand, in cm */
export const GAP = 20;
export const LONG = 120;

/** How well do seen and felt strokes fit together? Delay in seconds */
export const fits = (delay: number): number => Math.exp(-((delay / 0.36) ** 2));

export class Belief {
  t = 0;
  /** 0: not mine, 1: mine */
  own = 0;
  /** How far has the felt place of the hand moved towards the rubber hand? In cm */
  drift = 0;
  /** Sweat on the skin, a short answer to a threat */
  sweat = 0;
  strokes = 0;
  step(dt: number, delay: number, lies: Lies, stroking: boolean): void {
    this.t += dt;
    const goal = stroking ? fits(delay) * POSTURE[lies] : 0;
    this.own += (goal - this.own) * (1 - Math.exp(-dt / (goal > this.own ? 14 : 8)));
    this.drift += (4.2 * this.own - this.drift) * (1 - Math.exp(-dt / 30));
    this.sweat *= Math.exp(-dt / 5);
  }
  /** A hammer comes down on the rubber hand */
  scare(): number {
    const jump = 0.12 + 0.88 * this.own;
    this.sweat = Math.max(this.sweat, jump);
    return jump;
  }
  /** Answer to "It felt as if the rubber hand were my hand", from -3 to +3 */
  get answer(): number {
    return -2.6 + 5 * this.own;
  }
}
