/**
 * The cochlea as a place map.
 *
 * The basilar membrane is stiff and narrow at the base and floppy and wide at the apex, so a
 * wave running along it peaks at a different place for every frequency. Where it peaks is the
 * whole message: a nerve fibre knows its own place, and the brain reads the place as a pitch.
 *
 * Positions are a share of the way from the apex (0) to the base (1), which is how the standard
 * map is written. Distances in millimetres use a 35 mm membrane.
 */

/** Greenwood's map of the human cochlea: frequency at a place, in hertz. */
const A = 165.4;
const ALPHA = 2.1;
const K = 0.88;
export const LENGTH_MM = 35;
export const HEARING = { lo: 20, hi: 20000 } as const;

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** The frequency a place answers best, for `x` from the apex (0) to the base (1). */
export const freqAt = (x: number): number => A * (10 ** (ALPHA * clamp(x, 0, 1)) - K);

/** Where a frequency peaks, as a share of the way from the apex. */
export const placeOf = (hz: number): number => clamp(Math.log10(hz / A + K) / ALPHA, 0, 1);

/** The same place in millimetres from the apex. */
export const mmOf = (hz: number): number => placeOf(hz) * LENGTH_MM;

/** How wide the wave is on each side of its peak, as a share of the membrane. */
const BASAL = 0.22;
const APICAL = 0.085;

/**
 * The size of the travelling wave at place `x` for a tone of `hz`.
 *
 * The wave comes in at the base and grows as it goes, so the basal side of the peak is a long
 * slow slope. Past the peak it dies within a millimetre or two, which is why a high tone never
 * reaches the apex and a loud high tone drowns out a quiet higher one but not a quiet lower one.
 */
export function envelope(hz: number, x: number): number {
  const xc = placeOf(hz);
  const d = x - xc;
  return Math.exp(-((d / (d > 0 ? BASAL : APICAL)) ** 2));
}

/** The wave itself at a moment: the envelope, times a phase that lags more and more along the way. */
export function waveAt(hz: number, x: number, turns: number): number {
  const xc = placeOf(hz);
  const lag = 3.2 * clamp((1 - x) / Math.max(0.05, 1 - xc), 0, 1.4) ** 1.6;
  return envelope(hz, x) * Math.sin(2 * Math.PI * (turns - lag));
}

export interface Tone {
  hz: number;
  /** 0 to 1 */
  level: number;
}

/** Two tones at once, as the membrane adds them. */
export function envelopeOf(tones: readonly Tone[], x: number): number {
  return tones.reduce((sum, t) => sum + t.level * envelope(t.hz, x), 0);
}

export function waveOf(tones: readonly Tone[], x: number, turns: number): number {
  return tones.reduce((sum, t) => sum + t.level * waveAt(t.hz, x, turns * (t.hz / (tones[0]?.hz ?? t.hz))), 0);
}

export interface Damage {
  /** The middle of the dead patch, in hertz */
  hz: number;
  /** How wide it is, as a share of the membrane */
  width: number;
}

/** How many of the hair cells at place `x` still work, from 0 to 1. */
export function alive(x: number, damage: Damage | null): number {
  if (!damage) return 1;
  const d = (x - placeOf(damage.hz)) / damage.width;
  return 1 - 0.95 * Math.exp(-(d ** 2));
}

/** What the nerve gets: the wave at each place, times the hair cells left there. */
export function answer(tones: readonly Tone[], x: number, damage: Damage | null): number {
  return envelopeOf(tones, x) * alive(x, damage);
}

/** The place that answers most strongly, and the frequency the brain would read off it. */
export function loudestPlace(tones: readonly Tone[], damage: Damage | null, steps = 400): { x: number; hz: number; size: number } {
  let best = { x: 0, hz: 0, size: -1 };
  for (let i = 0; i <= steps; i++) {
    const x = i / steps;
    const size = answer(tones, x, damage);
    if (size > best.size) best = { x, hz: freqAt(x), size };
  }
  return best;
}

/** Round a frequency the way a person would say it. */
export const niceHz = (hz: number): string => (hz >= 1000 ? `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 1)} kHz` : `${Math.round(hz)} Hz`);

/** What the picture shows, in one or two sentences. */
export function say(tones: readonly Tone[], damage: Damage | null): string {
  const live = tones.filter((t) => t.level > 0.01);
  if (live.length === 0) return 'Nothing is sounding, so the membrane is still.';
  const places = live.map((t) => `${niceHz(t.hz)} peaks ${mmOf(t.hz).toFixed(1)} mm from the apex`);
  const sentence = `${places.join(', and ')}.`;
  if (!damage) return `${sentence} Every tone travels in at the base and dies just past its own place.`;
  const hit = live.filter((t) => Math.abs(placeOf(t.hz) - placeOf(damage.hz)) < damage.width);
  if (hit.length === 0) return `${sentence} The dead patch sits elsewhere on the membrane, so these tones are unaffected.`;
  return `${sentence} The dead patch is right where ${hit.map((t) => niceHz(t.hz)).join(' and ')} should be read, so the nerve hears almost nothing of it while the other places still answer.`;
}
