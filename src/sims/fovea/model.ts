/** What the eye can resolve, by distance from the centre of gaze (degrees). */

/** The smallest detail grows in a straight line. It has doubled at about 2 degrees. */
export const E2 = 2;
/** Smallest visible detail in arc minutes; 1 in the centre is normal sight */
export const detail = (e: number): number => 1 + e / E2;

/**
 * Receptors per square millimetre, after Østerberg (1935) and Curcio et al. (1990), smoothed by hand.
 * [degrees from the fovea, cones, rods], towards the temple
 */
export const DENSITY: [number, number, number][] = [
  [0, 180000, 0], [0.5, 90000, 8000], [1, 52000, 30000], [2, 30000, 62000], [4, 17000, 100000], [7, 11000, 125000], [12, 7500, 145000], [18, 6000, 150000], [25, 5200, 130000], [35, 4500, 100000], [50, 4000, 70000], [70, 3500, 45000],
];
export function density(e: number): { cones: number; rods: number } {
  const x = Math.abs(e);
  const i = Math.max(1, DENSITY.findIndex((d) => d[0] >= x));
  const a = DENSITY[i - 1] ?? DENSITY[DENSITY.length - 2];
  const b = DENSITY[i] ?? DENSITY[DENSITY.length - 1];
  const t = Math.min(1, (x - a[0]) / (b[0] - a[0]));
  return { cones: a[1] + (b[1] - a[1]) * t, rods: a[2] + (b[2] - a[2]) * t };
}
/** On the side of the nose, the optic nerve leaves at about 12 to 18 degrees */
export const DISC: [number, number] = [12.5, 18];

/** Letters around the centre, each `times` larger than the smallest one that can be read there. */
export interface Letter {
  ch: string;
  x: number;
  y: number;
  size: number;
}
const ALPHABET = 'CDHKNORSVZ';
export function chart(grow: boolean, radius: number, times: number, r: () => number): Letter[] {
  const out: Letter[] = [];
  // Letter height at the limit: five details, so 5 arc minutes in the centre
  const h = (e: number) => (5 / 60) * detail(e) * times;
  const rings: number[] = [];
  let e = grow ? h(0) * 2.9 : radius / 6;
  while (e + h(e) / 2 < radius) {
    rings.push(e);
    e = grow ? e + h(e) * 1.45 : e + radius / 6;
  }
  rings.forEach((q, k) => {
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
      out.push({ ch: ALPHABET[Math.floor(r() * ALPHABET.length)], x: Math.cos(a) * q, y: Math.sin(a) * q, size: grow ? h(q) : h(0) * 1.6 });
    }
  });
  return out;
}

/** Share of the field (in area) that is within `e` degrees: how small the sharp part is */
export const share = (e: number, field = 90): number => (1 - Math.cos((e * Math.PI) / 180)) / (1 - Math.cos((field * Math.PI) / 180));
