/**
 * A Pacinian corpuscle in slow motion. Time in ms, pressure from 0 to 1, voltage in mV above rest.
 *
 * The layers with fluid between them let a sudden change through and swallow everything that lasts (a high-pass filter).
 * The ending inside has channels that open when it is squeezed. Its membrane is a small capacitor (a low-pass filter).
 */
export const TAU_FLUID = 0.7;
export const TAU_MEMBRANE = 0.55;
export const THRESHOLD = 8;
/** Voltage when all channels are open for long */
export const DRIVE = 26;
/** Getting used to a voltage is slow, and recovering between two waves is quick */
const TAU_TIRED = 22;
const TAU_FRESH = 2;
const REFRACTORY = 2.4;

export interface Bulb {
  t: number;
  /** Pressure on the outside, and the part that the layers have already swallowed */
  outer: number;
  soaked: number;
  /** Pressure on the ending itself */
  core: number;
  open: number;
  v: number;
  /** The fibre gets used to a voltage that lasts */
  tired: number;
  since: number;
  spikes: number[];
}
export const rest = (): Bulb => ({ t: 0, outer: 0, soaked: 0, core: 0, open: 0, v: 0, tired: 0, since: 99, spikes: [] });

/** `press` is what the outside gets now; `layers` is 1 (all of them) or 0 (peeled). */
export function step(b: Bulb, press: number, layers: number, dt: number): Bulb {
  const outer = b.outer + (press - b.outer) * (1 - Math.exp(-dt / 0.35));
  const soaked = b.soaked + (outer - b.soaked) * (1 - Math.exp(-dt / TAU_FLUID));
  const core = outer - layers * soaked;
  // Going out again bends the ending as well, but less
  const squeeze = core > 0 ? core : -0.3 * core;
  const open = squeeze ** 2 / (squeeze ** 2 + 0.12 ** 2);
  const v = b.v + (DRIVE * open - b.v) * (1 - Math.exp(-dt / TAU_MEMBRANE));
  const tired = b.tired + (v - b.tired) * (1 - Math.exp(-dt / (v > b.tired ? TAU_TIRED : TAU_FRESH)));
  const since = b.since + dt;
  const fire = v > THRESHOLD + 0.95 * b.tired && since > REFRACTORY;
  return { t: b.t + dt, outer, soaked, core, open, v, tired, since: fire ? 0 : since, spikes: fire ? [...b.spikes, b.t + dt] : b.spikes };
}

/** A vibration that begins at 0: pressure between 0 and `amp` */
export const wave = (t: number, hz: number, amp = 0.62): number => (amp / 2) * (1 - Math.cos((2 * Math.PI * hz * t) / 1000));

/** Spikes for each wave, once the vibration has gone on for 60 ms. */
export function follows(hz: number, layers: number): number {
  let b = rest();
  const dt = 0.05;
  const long = Math.max(200, 3000 / hz);
  while (b.t < 60 + long) b = step(b, wave(b.t, hz), layers, dt);
  return (b.spikes.filter((s) => s > 60).length / long) * (1000 / hz);
}
