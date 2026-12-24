/**
 * Where is that sound? Two ears, two clues.
 *
 * A sound off to one side reaches the near ear first, and reaches it louder because the head
 * is in the way of the other one. The first clue is useful for low frequencies and the second
 * for high ones, which is Lord Rayleigh's duplex theory of 1907.
 *
 * Angles are degrees: 0 straight ahead, 90 to the right, 180 behind, −90 to the left.
 */

/** Half the width of a head, in metres */
export const HEAD = 0.0875;
/** The speed of sound in air at room temperature, in metres a second */
export const SPEED = 343;

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Fold an angle into −180 to 180. */
export function tidy(deg: number): number {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

/** How far off the midline the direction is, from 0 straight ahead or behind to 90 at the side. */
export const offMidline = (deg: number): number => Math.abs(Math.asin(Math.sin(rad(tidy(deg)))) * (180 / Math.PI));

/**
 * The difference in arrival time between the two ears, in microseconds, positive when the
 * sound reaches the right ear first. Woodworth's formula: the extra path round a sphere.
 */
export function itd(deg: number): number {
  const a = rad(tidy(deg));
  const side = Math.asin(clamp(Math.sin(a), -1, 1)); // front and back give the same delay
  return ((HEAD / SPEED) * (side + Math.sin(side))) * 1e6;
}

/** The largest level difference a head can make at this frequency, in decibels. */
export function shadow(hz: number): number {
  // Nothing below about 500 Hz, growing to around 20 dB by 8 kHz
  const f = clamp(hz, 20, 20000);
  return clamp(20 * (Math.log10(f / 400) / Math.log10(8000 / 400)), 0, 20);
}

/** The difference in level between the ears, in decibels, positive when the right ear is louder. */
export function ild(deg: number, hz: number): number {
  return shadow(hz) * Math.sin(rad(tidy(deg)));
}

/**
 * Whether each clue is usable at this frequency. Below about 1,500 Hz the wave is longer than
 * the head, so a difference in phase is unambiguous; above it, the same phase difference fits
 * several directions and the level difference takes over.
 */
export function cues(hz: number): { timing: boolean; level: boolean; why: string } {
  const timing = hz < 1500;
  const level = shadow(hz) > 4;
  if (timing && !level) return { timing, level, why: 'Low enough that the timing clue is unambiguous, and too low for the head to cast much of a shadow.' };
  if (!timing && level) return { timing, level, why: 'Too high for timing: the wave is shorter than the head, so the same phase difference fits more than one direction. The shadow is strong, though.' };
  if (timing && level) return { timing, level, why: 'In the middle, where both clues work, though neither is at its best. This is the range where people localise worst.' };
  return { timing, level, why: 'Neither clue is much use at this frequency.' };
}

/**
 * Where the listener thinks the sound is. Timing and level alone cannot tell front from back,
 * so both answers come out unless the folds of the outer ear settle it.
 */
export function heard(deg: number, pinna: boolean): number[] {
  const a = tidy(deg);
  const mirror = tidy(180 - a);
  if (pinna || Math.abs(a) === 90) return [a];
  return [a, mirror];
}

/** The cone of confusion in one sentence, plus what the clues say. */
export function say(deg: number, hz: number, pinna: boolean): string {
  const a = tidy(deg);
  const c = cues(hz);
  const where = Math.abs(a) < 8 ? 'straight ahead' : Math.abs(a) > 172 ? 'directly behind' : `${Math.abs(a).toFixed(0)} degrees to the ${a > 0 ? 'right' : 'left'}${Math.abs(a) > 90 ? ' and behind' : ''}`;
  const numbers = `The right ear hears it ${Math.abs(itd(a)).toFixed(0)} microseconds ${itd(a) >= 0 ? 'earlier' : 'later'} and ${Math.abs(ild(a, hz)).toFixed(1)} decibels ${ild(a, hz) >= 0 ? 'louder' : 'quieter'}.`;
  const guesses = heard(a, pinna);
  const end =
    guesses.length > 1
      ? ` Both ${where} and its mirror in front or behind give those same two numbers, so from the two ears alone the direction is ambiguous.`
      : pinna
        ? ' The folds of the outer ear colour the sound differently from in front and from behind, which settles it.'
        : ' At the side the two clues are at their largest and there is nothing to confuse it with.';
  return `The sound is ${where}. ${numbers}${end} ${c.why}`;
}
