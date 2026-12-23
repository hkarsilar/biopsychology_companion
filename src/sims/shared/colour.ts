/**
 * Light → cones → colour on the screen, and what is left with a missing kind of cone.
 *
 * Colour matching functions: the multi-lobe fit of Wyman, Sloan & Shirley (2013) to CIE 1931.
 * Cones: Hunt-Pointer-Estevez, scaled so that daylight gives 1, 1, 1.
 * Dichromats: the missing cone is guessed from the other two, so that white stays white and one
 * lamp keeps its colour (after Viénot, Brettel & Mollon 1999).
 */
export type V3 = [number, number, number];
export const STEP = 5;
export const NM: number[] = Array.from({ length: 65 }, (_, i) => 390 + i * STEP);
export type Spectrum = number[];

const lobe = (x: number, m: number, a: number, b: number) => Math.exp(-0.5 * ((x - m) / (x < m ? a : b)) ** 2);
const CMF: V3[] = NM.map((l) => [
  1.056 * lobe(l, 599.8, 37.9, 31) + 0.362 * lobe(l, 442, 16, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2),
  0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1),
  1.217 * lobe(l, 437, 11.8, 36) + 0.681 * lobe(l, 459, 26, 13.8),
]);
const mul = (m: V3[], v: V3): V3 => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as V3;
function inverse(m: V3[]): V3[] {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const D = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [
    [(e * i - f * h) / D, (c * h - b * i) / D, (b * f - c * e) / D],
    [(f * g - d * i) / D, (a * i - c * g) / D, (c * d - a * f) / D],
    [(d * h - e * g) / D, (b * g - a * h) / D, (a * e - b * d) / D],
  ];
}
const TO_LMS: V3[] = [
  [0.4002, 0.7076, -0.0808],
  [-0.2263, 1.1653, 0.0457],
  [0, 0, 0.9182],
];
const RGB_XYZ: V3[] = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505],
];
const XYZ_RGB = inverse(RGB_XYZ);
const LMS_XYZ = inverse(TO_LMS);

const add = (s: Spectrum): V3 => {
  const v: V3 = [0, 0, 0];
  for (let i = 0; i < NM.length; i++) for (let k = 0; k < 3; k++) v[k] += s[i] * CMF[i][k];
  return v;
};
/** A light with the same energy everywhere counts as white here */
const white = mul(TO_LMS, add(NM.map(() => 1)));
/** What the three kinds of cones say to a light: long, middle, short. Even white of strength 1 gives 1, 1, 1. */
export const cones = (s: Spectrum): V3 => mul(TO_LMS, add(s)).map((v, i) => Math.max(0, v / white[i])) as V3;
/** How well one kind of cone catches each wavelength, 0 to 1 */
export function catches(kind: 0 | 1 | 2): Spectrum {
  const c = CMF.map((v) => Math.max(0, mul(TO_LMS, v)[kind]));
  const top = Math.max(...c);
  return c.map((v) => v / top);
}
const XYZ_WHITE = mul(RGB_XYZ, [1, 1, 1]);
const LMS_WHITE = mul(TO_LMS, XYZ_WHITE);
/** Cones to linear screen values. May leave 0 … 1. */
export const toLinear = (c: V3): V3 => mul(XYZ_RGB, mul(LMS_XYZ, c.map((v, i) => v * LMS_WHITE[i]) as V3));
export const fromLinear = (c: V3): V3 => mul(TO_LMS, mul(RGB_XYZ, c)).map((v, i) => v / LMS_WHITE[i]) as V3;

const curve = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
export const uncurve = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Pull a colour that the screen cannot show towards grey until it can, and dim it if it is too bright */
export function fit(c: V3): V3 {
  const low = Math.min(...c);
  let q = c;
  if (low < 0) {
    const y = Math.max(0, 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
    const t = y > 0 ? y / (y - low) : 0;
    q = c.map((v) => y + (v - y) * t) as V3;
  }
  const top = Math.max(...q);
  return (top > 1 ? q.map((v) => v / top) : q) as V3;
}
export const css = (linear: V3): string => `rgb(${fit(linear).map((v) => Math.round(255 * curve(Math.max(0, v)))).join(' ')})`;
export const cssOfCones = (c: V3): string => css(toLinear(c));
export const hex = (s: string): V3 => [1, 3, 5].map((i) => uncurve(parseInt(s.slice(i, i + 2), 16) / 255)) as V3;

export type Eyes = 'all' | 'noL' | 'noM' | 'noS';
export const EYES: [Eyes, string][] = [['all', 'All three cones'], ['noL', 'No L cones'], ['noM', 'No M cones'], ['noS', 'No S cones']];
export const LACKS: Record<Eyes, number> = { all: -1, noL: 0, noM: 1, noS: 2 };
const blue = fromLinear([0, 0, 1]);
const red = fromLinear([1, 0, 0]);
/** missing = p · a + (1 − p) · b, right for white and for one lamp */
const guess = (miss: number, a: number, b: number, lamp: V3) => (lamp[miss] - lamp[b]) / (lamp[a] - lamp[b]);
const P = { noL: guess(0, 1, 2, blue), noM: guess(1, 0, 2, blue), noS: guess(2, 0, 1, red) };
/** What the brain of this person can know about a colour: the missing cone follows from the other two */
export function through(c: V3, eyes: Eyes): V3 {
  const [l, m, s] = c;
  if (eyes === 'noL') return [P.noL * m + (1 - P.noL) * s, m, s];
  if (eyes === 'noM') return [l, P.noM * l + (1 - P.noM) * s, s];
  if (eyes === 'noS') return [l, m, P.noS * l + (1 - P.noS) * m];
  return c;
}
/** A screen colour as a person with these eyes would see it */
export const seenBy = (linear: V3, eyes: Eyes): V3 => (eyes === 'all' ? linear : toLinear(through(fromLinear(linear), eyes)));

/** A narrow light, like an LED or a laser */
export const lamp = (nm: number, wide = 9): Spectrum => NM.map((l) => Math.exp(-0.5 * ((l - nm) / wide) ** 2));
export const mix = (...parts: [Spectrum, number][]): Spectrum => NM.map((_, i) => parts.reduce((a, [s, k]) => a + s[i] * k, 0));

/** Oklab (Ottosson 2020): lightness, green–red, blue–yellow */
export function oklab(c: V3): V3 {
  const l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
  const m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
  const s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function fromOklab([L, a, b]: V3): V3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
export const solve3 = (cols: [V3, V3, V3], b: V3): V3 => mul(inverse([0, 1, 2].map((r) => [cols[0][r], cols[1][r], cols[2][r]] as V3)), b);
