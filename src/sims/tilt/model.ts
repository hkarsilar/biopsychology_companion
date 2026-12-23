/** Orientation channels, and what tired channels do to a vertical line. Angles in degrees, 0 = vertical, positive = clockwise. */
export const CHANNELS = Array.from({ length: 18 }, (_, i) => -90 + i * 10);
const TUNING = 19;
const SPREAD = 20;

/** Difference between two orientations, −90 to 90 */
export function apart(a: number, b: number): number {
  const d = (((a - b) % 180) + 270) % 180;
  return d - 90;
}
/** How tired a channel is after looking at `adapter` for `seconds`: 1 fresh, 0 dead */
export function gain(channel: number, adapter: number, seconds: number): number {
  const depth = 0.45 * (1 - Math.exp(-seconds / 15));
  return 1 - depth * Math.exp(-(apart(channel, adapter) ** 2) / (2 * SPREAD ** 2));
}
export function answers(line: number, adapter = 0, seconds = 0): number[] {
  return CHANNELS.map((c) => Math.exp(-(apart(c, line) ** 2) / (2 * TUNING ** 2)) * gain(c, adapter, seconds));
}
/** All cells vote. Orientations repeat after 180 degrees, so the angles are doubled first. */
export function vote(a: number[]): number {
  let [x, y] = [0, 0];
  a.forEach((v, i) => {
    const r = (CHANNELS[i] * 2 * Math.PI) / 180;
    x += v * Math.cos(r);
    y += v * Math.sin(r);
  });
  return (Math.atan2(y, x) * 90) / Math.PI;
}
export const seen = (line: number, adapter: number, seconds: number): number => vote(answers(line, adapter, seconds));

export const average = (v: number[]): number => v.reduce((a, b) => a + b, 0) / (v.length || 1);
/** Starting tilts of the line that the student has to put upright */
export const STARTS = [-7, 6, -5, 8];
