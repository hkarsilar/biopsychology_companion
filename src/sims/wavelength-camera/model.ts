/** One meadow, photographed at any wavelength from ultraviolet to body heat. All wavelengths in nanometres. */
export const LOW = 200;
export const HIGH = 20000;
export const VISIBLE: [number, number] = [390, 700];

type Curve = [number, number][];
function at(c: Curve, x: number): number {
  if (x <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i++) {
    if (x <= c[i][0]) {
      const [[a, p], [b, q]] = [c[i - 1], c[i]];
      return p + ((q - p) * (x - a)) / (b - a);
    }
  }
  return c[c.length - 1][1];
}

/** Everything in the picture: how much light it throws back, and how warm it is (°C) */
const LEAF: Curve = [[300, 0.03], [400, 0.05], [500, 0.06], [550, 0.16], [600, 0.08], [670, 0.04], [700, 0.12], [750, 0.6], [1150, 0.62], [1300, 0.5], [1450, 0.12], [1700, 0.3], [1950, 0.05], [2200, 0.16], [2600, 0.03]];
const YELLOW: Curve = [[450, 0.05], [490, 0.12], [530, 0.66], [600, 0.82], [1200, 0.8], [1450, 0.3], [2600, 0.1]];
const BROWN: Curve = [[300, 0.05], [400, 0.09], [500, 0.16], [600, 0.28], [700, 0.38], [900, 0.5], [1300, 0.55], [2000, 0.35], [2600, 0.1]];
export const THINGS = {
  sky: { light: [[300, 0.7], [400, 0.68], [480, 0.6], [550, 0.48], [650, 0.34], [800, 0.15], [1200, 0.04], [2600, 0]] as Curve, warm: -30 },
  cloud: { light: [[300, 0.8], [1300, 0.85], [1500, 0.4], [2600, 0.1]] as Curve, warm: -8 },
  hill: { light: [[300, 0.06], [400, 0.08], [550, 0.18], [670, 0.09], [750, 0.5], [1150, 0.52], [1450, 0.12], [2600, 0.04]] as Curve, warm: 14 },
  grass: { light: LEAF, warm: 16 },
  leaf: { light: LEAF.map(([x, y]) => [x, y * 0.85]) as Curve, warm: 15 },
  trunk: { light: [[300, 0.04], [450, 0.09], [600, 0.17], [800, 0.34], [1300, 0.45], [2600, 0.12]] as Curve, warm: 19 },
  water: { light: [[300, 0.2], [450, 0.24], [550, 0.18], [650, 0.12], [750, 0.05], [900, 0.02], [2600, 0]] as Curve, warm: 12 },
  sign: { light: [[300, 0.75], [400, 0.8], [1300, 0.8], [2000, 0.5], [2600, 0.2]] as Curve, warm: 20 },
  cream: { light: [[300, 0.02], [375, 0.03], [400, 0.72], [420, 0.8], [1300, 0.8], [2000, 0.5], [2600, 0.2]] as Curve, warm: 20 },
  daisy: { light: [[300, 0.04], [380, 0.08], [420, 0.7], [450, 0.86], [1200, 0.84], [1450, 0.3], [2600, 0.1]] as Curve, warm: 17 },
  petal: { light: [[300, 0.4], [370, 0.5], [410, 0.14], ...YELLOW] as Curve, warm: 17 },
  guide: { light: [[300, 0.02], [410, 0.04], ...YELLOW] as Curve, warm: 17 },
  poppy: { light: [[300, 0.12], [370, 0.14], [420, 0.05], [580, 0.05], [620, 0.55], [700, 0.72], [1200, 0.74], [1450, 0.3], [2600, 0.1]] as Curve, warm: 17 },
  fur: { light: [[300, 0.03], [450, 0.08], [550, 0.17], [620, 0.27], [700, 0.34], [900, 0.48], [1300, 0.5], [2600, 0.12]] as Curve, warm: 27 },
  skin: { light: [[300, 0.03], [450, 0.05], [600, 0.12], [900, 0.4], [1300, 0.35], [1450, 0.08], [2600, 0.05]] as Curve, warm: 35 },
  straw: { light: BROWN, warm: 17 },
  mouse: { light: BROWN, warm: 34 },
} satisfies Record<string, { light: Curve; warm: number }>;
export type Thing = keyof typeof THINGS;
const NAMES = Object.keys(THINGS) as Thing[];

/** How much of the picture comes from the things' own heat: 0 below 2.5 µm, 1 above 4 µm */
export const glow = (nm: number): number => Math.min(1, Math.max(0, (nm - 2500) / 1500));
const planck = (nm: number, kelvin: number): number => 1 / (nm ** 5 * (Math.exp(1.4388e7 / (nm * kelvin)) - 1));

/** Sunlight at the ground, 1 at the best wavelength. Ozone takes the short end, water vapour bites pieces out of the long one. */
export function sun(nm: number): number {
  const top = planck(500, 5800);
  const ozone = 1 / (1 + Math.exp(-(nm - 318) / 6));
  const bite = (mid: number, w: number, deep: number) => 1 - deep * Math.exp(-(((nm - mid) / w) ** 2));
  return (planck(nm, 5800) / top) * ozone * bite(940, 28, 0.6) * bite(1130, 35, 0.6) * bite(1390, 65, 1) * bite(1880, 90, 1) * bite(2680, 260, 1);
}
/** Light that is left after 24 mm of water, the length of a human eye */
export function throughWater(nm: number): number {
  const lost: Curve = [[200, 7], [250, 1], [300, 0.02], [420, 0.005], [600, 0.2], [700, 0.6], [760, 2.6], [810, 2], [900, 7], [970, 46], [1080, 15], [1190, 105], [1270, 100], [1440, 3100], [1650, 520], [1930, 12000], [20000, 60000]];
  return Math.exp(-at(lost, nm) * 0.024);
}
/** Does any light reach the camera? Between 14 µm and 20 µm, the air swallows even the heat. */
export function reaches(nm: number): number {
  const own = glow(nm) * Math.min(1, Math.max(0, (17000 - nm) / 3000)) * (nm > 5200 && nm < 7600 ? 0.75 : 1);
  return Math.max(own, Math.min(1, sun(nm) * (nm > 700 ? 14 : 6)));
}

/** Grey value of a thing in a photo at one wavelength, with the exposure set for this photo; 0 to 1 */
export function grey(thing: Thing, nm: number): number {
  const g = glow(nm);
  const best = Math.max(...NAMES.map((n) => (n === 'sky' || n === 'cloud' ? 0 : at(THINGS[n].light, nm))), 0.12);
  const light = Math.min(1, at(THINGS[thing].light, nm) / best);
  const heat = Math.min(1, Math.max(0, (THINGS[thing].warm - 6) / 30));
  return (light ** 0.75 * (1 - g) + heat * g) * Math.min(1, reaches(nm) * 1.15);
}

export type Eyes = 'human' | 'dog' | 'bee' | 'viper';
const mean = (t: Thing, a: number, b: number): number => {
  let s = 0;
  for (let i = 0; i <= 8; i++) s += at(THINGS[t].light, a + ((b - a) * i) / 8);
  return s / 9;
};
/** Screen colours for what an eye sees. A bee sees ultraviolet and no red, so its three colours are moved: ultraviolet to blue, blue to green, green to red. */
export function look(thing: Thing, eyes: Eyes): [number, number, number] {
  const tone = (x: number) => Math.round(255 * Math.min(1, x * 1.12) ** 0.5);
  if (eyes === 'viper') {
    const v = Math.round(255 * Math.min(1, Math.max(0, (THINGS[thing].warm - 6) / 30)));
    return [v, v, v];
  }
  if (eyes === 'bee') return [tone(mean(thing, 510, 570)), tone(mean(thing, 420, 460)), tone(mean(thing, 320, 370))];
  const blue = tone(mean(thing, 430, 480));
  if (eyes === 'dog') {
    const y = tone(mean(thing, 520, 600));
    return [y, y, blue];
  }
  return [tone(mean(thing, 595, 660)), tone(mean(thing, 515, 570)), blue];
}

/** The colour of light of one wavelength on a screen, roughly (after Dan Bruton) */
export function hue(nm: number): [number, number, number] {
  let c: [number, number, number] = [0, 0, 0];
  if (nm < 380 || nm > 780) return c;
  if (nm < 440) c = [(440 - nm) / 60, 0, 1];
  else if (nm < 490) c = [0, (nm - 440) / 50, 1];
  else if (nm < 510) c = [0, 1, (510 - nm) / 20];
  else if (nm < 580) c = [(nm - 510) / 70, 1, 0];
  else if (nm < 645) c = [1, (645 - nm) / 65, 0];
  else c = [1, 0, 0];
  const f = nm < 420 ? 0.35 + (0.65 * (nm - 380)) / 40 : nm > 700 ? 0.35 + (0.65 * (780 - nm)) / 80 : 1;
  return c.map((v) => Math.round(255 * (v * f) ** 0.8)) as [number, number, number];
}

export const QUESTS = [
  { id: 'sign', ask: 'Read the sign', found: (nm: number) => nm >= 325 && nm <= 385 },
  { id: 'guide', ask: 'Find the landing marks in the yellow flowers', found: (nm: number) => nm >= 325 && nm <= 390 },
  { id: 'leaf', ask: 'Turn the leaves white', found: (nm: number) => nm >= 760 && nm <= 1320 },
  { id: 'mouse', ask: 'Find the mouse', found: (nm: number) => nm >= 3600 && nm <= 15000 },
] as const;

/** What to say about a photo */
export function about(nm: number): string {
  if (nm < 312) return '<strong>Black.</strong> The ozone high above us swallows this light. Good for us: it would burn our skin within minutes.';
  if (nm < 390) return '<strong>Ultraviolet.</strong> Bees see this. White flowers turn dark, yellow flowers show a dark middle, and the sign says something. Your lens keeps this light away from your retina.';
  if (nm < 450) return '<strong>Violet and blue.</strong> Leaves and fur throw back very little of it, so nearly everything is dark, except the sky, the sign and the white flowers.';
  if (nm < 500) return '<strong>Blue-green.</strong> The yellow flowers are still dark: yellow is what is left when the blue is missing.';
  if (nm < 580) return '<strong>Green.</strong> The leaves are a little brighter here than in blue or red. That is all it takes to make a meadow green.';
  if (nm < 710) return '<strong>Red.</strong> Now the poppies shine. The leaves are dark, because they catch red light and live on it.';
  if (nm < 1320) return '<strong>Near infrared.</strong> Leaves cannot use this light and throw it back, so they look like snow. The water is black: it swallows the light. Your eye is full of water.';
  if (nm < 2500) return '<strong>Infrared.</strong> The eye, the leaves and the air are all full of water, and water stops nearly everything here.';
  if (nm < 4000) return '<strong>In between.</strong> There is hardly any sunlight left, but warm things begin to shine by themselves.';
  if (nm < 15000) return '<strong>Body heat.</strong> Nothing here is sunlight any more. Everything shines by itself, and warm things shine more. An animal cannot hide, not even at night.';
  return '<strong>Getting dark again.</strong> The air swallows this light after a few metres.';
}
export function name(nm: number): string {
  return nm < 10000 ? (nm < 1000 ? `${Math.round(nm)} nm` : `${(nm / 1000).toFixed(nm < 3000 ? 2 : 1)} µm`) : `${(nm / 1000).toFixed(1)} µm`;
}
