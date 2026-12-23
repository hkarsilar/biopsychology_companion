import { ACTH, clock, CORTISOL, HEALTHY, QUIET, run, step, type Axis, type Body } from '../shared/hpa';

export type View = 'afternoon' | 'days';
export const VIEWS: [View, string][] = [['afternoon', 'One afternoon'], ['days', 'Two days and nights']];
/** Width of the chart and speed, in minutes and minutes per second; `at` is the hour at which it begins */
export const SPAN: Record<View, { wide: number; speed: number; at: number; jump: number }> = {
  afternoon: { wide: 300, speed: 7, at: 13, jump: 15 },
  days: { wide: 2880, speed: 65, at: 20, jump: 120 },
};
export const STRESS_MINUTES = 15;
export const STRESS_FORCE = 10;
/** In "again and again" mode, a new stress comes every so many minutes */
export const EVERY = 50;
export const PILL = 3;

export interface Sample {
  m: number;
  crh: number;
  acth: number;
  cortisol: number;
  /** The same stress in a healthy body without a tablet */
  plain: number;
  stress: boolean;
}
/** A body with its loop, and a healthy twin with the same day */
export class Loop {
  minute = 0;
  me: Axis = { ...QUIET };
  twin: Axis = { ...QUIET };
  ears = 1;
  again = false;
  log: Sample[] = [];
  private until = -1;

  constructor(readonly view: View) {
    this.settle();
  }
  get body(): Body {
    return { ...HEALTHY, ears: this.ears };
  }
  get hour(): number {
    return (SPAN[this.view].at + this.minute / 60) % 24;
  }
  get stressed(): boolean {
    return this.minute < this.until;
  }
  private rest(m: number): number {
    return this.view === 'days' ? clock((SPAN.days.at + m / 60 + 240) % 24) : 1;
  }
  /** Let the body find its own balance before the picture begins */
  settle(): void {
    this.minute = 0;
    this.until = -1;
    const two = 2880;
    this.me = run({ ...QUIET }, two, (m) => this.rest(m - two), this.body);
    this.twin = run({ ...QUIET }, two, (m) => this.rest(m - two), HEALTHY);
    this.log = [];
    this.note();
  }
  stress(): void {
    this.until = this.minute + STRESS_MINUTES;
  }
  tablet(): void {
    this.me = { ...this.me, pill: this.me.pill + PILL };
  }
  go(minutes: number): void {
    const dt = 1;
    for (let k = 0; k < minutes; k += dt) {
      if (this.again && this.view === 'afternoon' && this.minute % EVERY < dt && this.minute >= 10) this.stress();
      const drive = this.rest(this.minute) + (this.stressed ? STRESS_FORCE : 0);
      this.me = step(this.me, drive, this.body, dt);
      this.twin = step(this.twin, drive, HEALTHY, dt);
      this.minute += dt;
      this.note();
    }
    const old = this.minute - SPAN[this.view].wide - 60;
    if (this.log.length && this.log[0].m < old) this.log = this.log.filter((s) => s.m >= old);
  }
  private note() {
    const { crh, acth, cortisol } = this.me;
    this.log.push({ m: this.minute, crh, acth: acth * ACTH, cortisol: cortisol * CORTISOL, plain: this.twin.cortisol * CORTISOL, stress: this.stressed });
  }
  get last(): Sample {
    return this.log[this.log.length - 1];
  }
  /** How strongly the brake is pulled now, 0 to 1 */
  get brake(): number {
    const x = this.ears * (this.me.cortisol + this.me.pill);
    return (x * x) / (1 + x * x);
  }
}
