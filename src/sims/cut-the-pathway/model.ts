/** From a place in the visual field to a place in the cortex, and what is lost when something on the way is cut. */

export type Side = 'L' | 'R';
export type Site = 'nerveL' | 'nerveR' | 'chiasm' | 'tractL' | 'tractR' | 'meyerL' | 'meyerR' | 'parietalL' | 'parietalR' | 'v1L' | 'v1R';
export type Cuts = ReadonlySet<Site>;

export const SITES: { id: Site; name: string }[] = [
  { id: 'nerveL', name: 'Left optic nerve' },
  { id: 'nerveR', name: 'Right optic nerve' },
  { id: 'chiasm', name: 'Middle of the chiasm' },
  { id: 'tractL', name: 'Left optic tract' },
  { id: 'tractR', name: 'Right optic tract' },
  { id: 'meyerL', name: 'Left lower fibres (temporal lobe)' },
  { id: 'meyerR', name: 'Right lower fibres (temporal lobe)' },
  { id: 'parietalL', name: 'Left upper fibres (parietal lobe)' },
  { id: 'parietalR', name: 'Right upper fibres (parietal lobe)' },
  { id: 'v1L', name: 'Left visual cortex' },
  { id: 'v1R', name: 'Right visual cortex' },
];

/** How far one eye can see, in degrees from the point it looks at */
export const REACH = { out: 90, in: 60, up: 55, down: 65 };
/** The very centre survives most strokes of the visual cortex */
export const SPARED = 5;

/** `x` is positive to the right and `y` is positive upwards, in degrees */
export function inField(eye: Side, x: number, y: number): boolean {
  const out = eye === 'R' ? x : -x;
  return (out / (out > 0 ? REACH.out : REACH.in)) ** 2 + (y / (y > 0 ? REACH.up : REACH.down)) ** 2 <= 1;
}
export function inBlindSpot(eye: Side, x: number, y: number): boolean {
  const out = eye === 'R' ? x : -x;
  return ((out - 15.5) / 2.9) ** 2 + ((y + 1.5) / 3.8) ** 2 <= 1;
}
/** The half of the brain that gets this half of the world */
export const half = (x: number): Side => (x < 0 ? 'R' : 'L');
export const crosses = (eye: Side, x: number): boolean => half(x) !== eye;

/** Everything that the signal passes on its way, in order */
export function route(eye: Side, x: number, y: number): Site[] {
  const h = half(x);
  return [`nerve${eye}`, ...(crosses(eye, x) ? ['chiasm'] : []), `tract${h}`, y >= 0 ? `meyer${h}` : `parietal${h}`, `v1${h}`] as Site[];
}
/** The first cut on the way, or null if the signal arrives */
export function stopped(eye: Side, x: number, y: number, cuts: Cuts): Site | null {
  const r = Math.hypot(x, y);
  return route(eye, x, y).find((s) => cuts.has(s) && !(s.startsWith('v1') && r < SPARED)) ?? null;
}
export function sees(eye: Side, x: number, y: number, cuts: Cuts): boolean {
  return inField(eye, x, y) && !inBlindSpot(eye, x, y) && !stopped(eye, x, y, cuts);
}
/** The branch to the midbrain leaves before the thalamus. It makes both pupils small. */
export function toPupils(eye: Side, x: number, y: number, cuts: Cuts): boolean {
  if (!inField(eye, x, y) || inBlindSpot(eye, x, y)) return false;
  const s = stopped(eye, x, y, cuts);
  return !s || s.startsWith('meyer') || s.startsWith('parietal') || s.startsWith('v1');
}

/** One point in the middle of each quarter of the field: up left, up right, down left, down right */
const QUARTERS: [number, number][] = [[-25, 25], [25, 25], [-25, -25], [25, -25]];
export interface Loss {
  L: boolean[];
  R: boolean[];
  /** The centre of a lost half can still be seen */
  spared: boolean;
}
export function loss(cuts: Cuts): Loss {
  const f = (e: Side) => QUARTERS.map(([x, y]) => !sees(e, x, y, cuts));
  const centre = [-2, 2].some((x) => [-2, 2].some((y) => sees('L', x, y, cuts) && !sees('L', x * 12, y * 12, cuts) && sees('R', x, y, cuts) && !sees('R', x * 12, y * 12, cuts)));
  return { L: f('L'), R: f('R'), spared: centre };
}

export interface Name {
  plain: string;
  /** The word that a doctor writes down */
  word: string;
}
export function nameOf(cuts: Cuts): Name {
  const l = loss(cuts);
  const key = (q: boolean[]) => q.map(Number).join('');
  const [a, b] = [key(l.L), key(l.R)];
  if (a === '0000' && b === '0000') return { plain: 'Nothing is missing', word: 'full visual fields' };
  if (a === '1111' && b === '1111') return l.spared ? { plain: 'Only the very centre is left', word: 'tunnel vision' } : { plain: 'Blind in both eyes', word: 'cortical blindness, or two cut nerves' };
  if (a === '1111' && b === '0000') return { plain: 'Blind in the left eye', word: 'monocular blindness' };
  if (b === '1111' && a === '0000') return { plain: 'Blind in the right eye', word: 'monocular blindness' };
  if (a === '1010' && b === '0101') return { plain: 'The outer half is missing in each eye', word: 'bitemporal hemianopia' };
  if (a === b) {
    const where: Record<string, Name> = {
      '1010': { plain: 'The left half is missing in both eyes', word: 'left homonymous hemianopia' },
      '0101': { plain: 'The right half is missing in both eyes', word: 'right homonymous hemianopia' },
      '1000': { plain: 'The upper left quarter is missing in both eyes', word: 'upper left quadrantanopia' },
      '0100': { plain: 'The upper right quarter is missing in both eyes', word: 'upper right quadrantanopia' },
      '0010': { plain: 'The lower left quarter is missing in both eyes', word: 'lower left quadrantanopia' },
      '0001': { plain: 'The lower right quarter is missing in both eyes', word: 'lower right quadrantanopia' },
      '1100': { plain: 'The upper half is missing in both eyes', word: 'altitudinal hemianopia' },
      '0011': { plain: 'The lower half is missing in both eyes', word: 'altitudinal hemianopia' },
    };
    if (where[a]) return l.spared ? { plain: where[a].plain.replace('is missing', 'is missing, except for the centre,'), word: `${where[a].word} with macular sparing` } : where[a];
  }
  return { plain: 'A mixture of several losses', word: 'more than one lesion' };
}

/** How much of the field that two healthy eyes share is still seen with both eyes open, 0 to 1 */
export function left(cuts: Cuts, open: Side[] = ['L', 'R']): number {
  let all = 0;
  let still = 0;
  for (let x = -89; x < 90; x += 2)
    for (let y = -64; y < 55; y += 2) {
      if (!inField('L', x, y) && !inField('R', x, y)) continue;
      all++;
      if (open.some((e) => sees(e, x, y, cuts))) still++;
    }
  return still / all;
}
