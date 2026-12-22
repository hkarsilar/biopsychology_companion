/** Black, violet, red, yellow, white: a colour scale that always gets lighter, for pictures of activity. */
const HOT: [number, number, number, number][] = [[0, 4, 4, 14], [0.22, 62, 18, 104], [0.48, 186, 46, 84], [0.74, 246, 150, 52], [1, 255, 250, 214]];
export const HOT_BLACK = 'rgb(4, 4, 14)';

export function hot(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t || 0));
  const i = Math.max(1, HOT.findIndex((h) => h[0] >= x));
  const [a, b] = [HOT[i - 1], HOT[i]];
  const u = (x - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((c) => a[c] + (b[c] - a[c]) * u) as [number, number, number];
}
export const hotHex = (t: number): string => `#${hot(t).map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
