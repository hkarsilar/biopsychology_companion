/**
 * The basal ganglia as a gatekeeper. Three wishes ask for the body at the same time. The output nucleus (GPi) holds
 * all of them back; go cells and stop cells in the striatum decide whose brake is released.
 *
 * The equations follow the model of Gurney, Prescott and Redgrave (2001), in units where 1 is "very active".
 */
export const CHANNELS = 3;
export interface Settings {
  /** Strength of each wish, 0 to 1 */
  wish: number[];
  /** Dopamine compared to a healthy brain: 1 is normal */
  dopamine: number;
  /** Share of the stop cells that is left. Huntington's disease destroys them first. */
  stopCells: number;
  /** Deep brain stimulation of the subthalamic nucleus */
  dbs: boolean;
  /** Size of the random little wishes that are always there */
  noise: number;
}
export const HEALTHY: Settings = { wish: [0, 0, 0], dopamine: 1, stopCells: 1, dbs: false, noise: 0 };

const ramp = (a: number, eps: number) => Math.min(1, Math.max(0, a - eps));
/**
 * How strongly dopamine helps the go cells and quiets the stop cells. The curve is flat near 1: the brain makes up
 * for a small loss, so that symptoms come late.
 */
export const help = (dopamine: number) => (dopamine < 1 ? -0.12 + 0.32 * Math.sqrt(dopamine) : 0.2 + 0.28 * (dopamine - 1));
/** Below this activity of the GPi the brake is off */
export const OPEN = 0.09;
const TAU = 0.045;
/** Weight of the cortex on the go cells */
const GO = 1.15;
/** Stop cells are always a little active and keep the GPe in check */
const TONIC = 0.1;
/** What is left of the drive from the subthalamic nucleus while it is stimulated */
const DBS = 0.36;

export class Gate {
  go = [0, 0, 0];
  stop = [0, 0, 0];
  stn = [0.12, 0.12, 0.12];
  gpe = [0.4, 0.4, 0.4];
  gpi = [0.3, 0.3, 0.3];
  /** How far each action has started, 0 to 1 */
  move = [0, 0, 0];
  private hum = [0, 0, 0];

  constructor(private readonly random: () => number = Math.random) {
    for (let i = 0; i < 200; i++) this.step(0.01, HEALTHY);
  }
  /** Brake of one channel compared to rest: 1 is held, 0 is free */
  brake(i: number): number {
    return Math.min(1.6, this.gpi[i] / REST);
  }
  step(dt: number, s: Settings): void {
    let left = dt;
    while (left > 1e-9) {
      const h = Math.min(0.01, left);
      left -= h;
      this.small(h, s);
    }
  }
  private small(h: number, s: Settings) {
    const k = h / TAU;
    const lam = help(s.dopamine);
    const c = s.wish.map((w, i) => {
      this.hum[i] += (-this.hum[i] * h) / 0.35 + s.noise * Math.sqrt((2 * h) / 0.35) * (this.random() + this.random() + this.random() - 1.5) * 2;
      return Math.max(0, w + this.hum[i]);
    });
    const drive = 0.9 * this.stn.reduce((a, b) => a + b, 0) * (s.dbs ? DBS : 1);
    for (let i = 0; i < CHANNELS; i++) {
      const go = ramp(c[i] * GO * (1 + lam), 0.2);
      const stop = (TONIC + ramp(c[i] * (1 - lam), 0.2)) * s.stopCells;
      const stn = ramp(c[i] - this.gpe[i], -0.25);
      const gpe = ramp(drive - this.stop[i], -0.2);
      const gpi = ramp(drive - this.go[i] - 0.3 * this.gpe[i], -0.2);
      this.go[i] += (go - this.go[i]) * k;
      this.stop[i] += (stop - this.stop[i]) * k;
      this.stn[i] += (stn - this.stn[i]) * k;
      this.gpe[i] += (gpe - this.gpe[i]) * k;
      this.gpi[i] += (gpi - this.gpi[i]) * k;
      const open = Math.max(0, 1 - this.gpi[i] / OPEN);
      this.move[i] += ((open > 0 ? 0.35 + 0.65 * open : 0) - this.move[i]) * Math.min(1, h / (open > 0 ? 0.25 : 0.12));
    }
  }
}
/** Activity of the GPi at rest, found by letting the model run */
export const REST = (() => {
  let stn = 0.12, gpe = 0.4;
  for (let i = 0; i < 4000; i++) {
    const d = 0.9 * 3 * stn;
    stn += (ramp(-gpe, -0.25) - stn) * 0.1;
    gpe += (ramp(d - TONIC, -0.2) - gpe) * 0.1;
  }
  return ramp(0.9 * 3 * stn - 0.3 * gpe, -0.2);
})();

/** Let the model settle and tell which gates are open. */
export function settle(s: Settings, t = 1.5): { open: boolean[]; gpi: number[] } {
  const g = new Gate(() => 0.5);
  g.step(t, { ...s, noise: 0 });
  return { open: g.gpi.map((x) => x < OPEN), gpi: [...g.gpi] };
}

/** The little random wishes that everybody has */
export const HUM = 0.15;
/** Spikes per second of the GPi, for the screen: about 75 at rest */
export function hertz(gpi: number): number {
  const x = gpi / REST;
  return x < 1 ? 75 * x : 75 + 65 * (1 - Math.exp(1 - x));
}
