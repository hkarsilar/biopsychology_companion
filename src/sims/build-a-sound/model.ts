/**
 * A sound built out of sine waves.
 *
 * Every steady sound is a sum of sines: one at the fundamental frequency and one at each
 * whole multiple of it. The amplitudes decide what it sounds like, the phases decide what the
 * wave looks like, and the ear hears the first and is nearly deaf to the second.
 */

export const HARMONICS = 8;
/** Fundamental frequency, in hertz */
export const F0 = { lo: 80, hi: 440, start: 160 } as const;

export type Amps = number[];

export interface Sound {
  /** Amplitude of each harmonic, 0 to 1, starting with the fundamental */
  amps: Amps;
  /** Phase of each harmonic, in turns (0 to 1) */
  phases: number[];
  f0: number;
}

export const zeroPhases = (): number[] => new Array<number>(HARMONICS).fill(0);

/** A sawtooth: every harmonic, falling as 1/n. It sounds bright and buzzing. */
export const saw = (): Amps => Array.from({ length: HARMONICS }, (_, i) => 1 / (i + 1));
/** A square wave: odd harmonics only, falling as 1/n. Hollow, like a clarinet. */
export const square = (): Amps => Array.from({ length: HARMONICS }, (_, i) => ((i + 1) % 2 ? 1 / (i + 1) : 0));
/** One sine and nothing else. */
export const pure = (): Amps => Array.from({ length: HARMONICS }, (_, i) => (i === 0 ? 1 : 0));
/** A sawtooth with the fundamental taken out: the pitch stays where it was. */
export const missing = (): Amps => saw().map((a, i) => (i === 0 ? 0 : a));
/** Strong second and third harmonics, as a voiced vowel has. */
export const vowel = (): Amps => [0.6, 1, 0.8, 0.35, 0.5, 0.2, 0.08, 0.05];

export const PRESETS: Record<string, { amps: Amps; f0?: number; scrambled?: boolean }> = {
  pure: { amps: pure() },
  saw: { amps: saw() },
  square: { amps: square() },
  vowel: { amps: vowel() },
  missing: { amps: missing() },
  phase: { amps: saw(), scrambled: true },
};

/** The pressure at time `t` seconds, before any scaling. */
export function at(s: Sound, t: number): number {
  let y = 0;
  for (let i = 0; i < s.amps.length; i++) {
    const a = s.amps[i] ?? 0;
    if (a === 0) continue;
    y += a * Math.sin(2 * Math.PI * ((i + 1) * s.f0 * t + (s.phases[i] ?? 0)));
  }
  return y;
}

/** `n` samples of the wave over `ms` milliseconds. */
export function samples(s: Sound, ms: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => at(s, (i / (n - 1)) * (ms / 1000)));
}

/** The largest value the wave reaches, so a drawing or a loudspeaker can be kept inside its range. */
export function peak(s: Sound): number {
  let top = 0;
  const n = 600;
  const period = 1 / s.f0;
  for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(at(s, (i / n) * period)));
  return top || 1;
}

/** How loud it is: the root mean square, which for a sum of sines is set by the amplitudes alone. */
export function rms(s: Sound): number {
  return Math.sqrt(s.amps.reduce((sum, a) => sum + (a * a) / 2, 0));
}

/** Which harmonics are actually there. */
export const present = (amps: Amps): number[] => amps.map((a, i) => (a > 0.02 ? i + 1 : 0)).filter((n) => n > 0);

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * The pitch a listener hears: the largest frequency of which every harmonic present is a
 * whole multiple. Take the fundamental away and that frequency does not move, which is why
 * a voice on a telephone, with nothing below 300 Hz in it, keeps its pitch.
 */
export function heard(amps: Amps, f0: number): { hz: number; missing: boolean } {
  const there = present(amps);
  if (there.length === 0) return { hz: 0, missing: false };
  return { hz: f0 * there.reduce(gcd), missing: there[0] !== 1 };
}

/** Phases that leave the sound alone and change the wave's shape beyond recognition. */
export function scramble(seed: number): number[] {
  let s = seed >>> 0 || 7;
  return Array.from({ length: HARMONICS }, () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  });
}

/** What the wave and the spectrum say, in one sentence. */
export function say(s: Sound): string {
  const there = present(s.amps);
  if (there.length === 0) return 'Every harmonic is at zero, so there is nothing to hear.';
  const h = heard(s.amps, s.f0);
  const shape = there.length === 1 ? 'A single sine wave, which is as plain as a sound gets.' : `${there.length} harmonics are sounding${there.every((n) => n % 2) ? ', all of them odd, which is what makes a clarinet hollow' : ''}.`;
  const pitch = h.missing
    ? `The fundamental is switched off, and the pitch still sits at ${Math.round(h.hz)} Hz: the ear takes the pitch from the spacing of the harmonics, not from the energy at the bottom.`
    : `The pitch is the fundamental, ${Math.round(h.hz)} Hz.`;
  return `${shape} ${pitch}`;
}
