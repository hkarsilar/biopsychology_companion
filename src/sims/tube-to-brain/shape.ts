/**
 * How the brain grows, as a drawing that can be asked for any week: a tube with five rooms, two hemispheres
 * that grow over it, and a cerebellum. Everything is measured in units of 19 mm of the grown model brain,
 * with the nose on the left. The real size changes far more than the drawing, so it is told separately.
 */
import type { Division } from '../shared/brain/regions';

export type P = [number, number];
const DEG = Math.PI / 180;
export const DIRECTIONS = 72;
/** From millimetres in the model brain to drawing units */
export const unit = (y: number, z: number): P => [-(y + 17) / 19, (z - 8) / 19];

/** The middle line of the tube: which pairs of points belong to which division */
export const SPANS: [Division, number, number][] = [
  ['spinal cord', 10, 12],
  ['myelencephalon', 8, 10],
  ['metencephalon', 6, 8],
  ['mesencephalon', 4, 6],
  ['diencephalon', 2, 4],
  ['telencephalon', 0, 2],
];

interface Stage {
  week: number;
  /** Middle line with the radius: x, y, r */
  tube: [number, number, number][];
  /** Hemisphere: centre and radii left-right and up-down */
  half: [number, number, number, number];
  /** How far the outline has become that of the grown brain, 0 to 1 */
  adult: number;
  cerebellum: [number, number, number, number];
  /** Length of the brain in mm */
  size: number;
}
const STAGES: Stage[] = [
  {
    week: 3.4,
    tube: [[-4.3, -0.1, 0.4], [-3.7, 0.15, 0.46], [-3.1, 0.35, 0.48], [-2.6, 0.48, 0.48], [-2, 0.56, 0.47], [-1.4, 0.6, 0.47], [-0.8, 0.58, 0.46], [-0.2, 0.5, 0.45], [0.5, 0.36, 0.44], [1.2, 0.18, 0.42], [2, -0.06, 0.38], [3.2, -0.5, 0.35], [4.6, -1.15, 0.33]],
    half: [-4.2, 0, 0.05, 0.05], adult: 0, cerebellum: [0, 0.5, 0.05, 0.05], size: 2.5,
  },
  {
    week: 4,
    tube: [[-2.9, -1.7, 0.5], [-2.9, -1, 0.84], [-2.7, -0.35, 0.95], [-2.25, 0.4, 0.78], [-1.7, 1.05, 0.42], [-0.95, 1.45, 0.86], [-0.1, 1.28, 0.4], [0.55, 0.75, 0.8], [1.15, 0.15, 0.88], [1.65, -0.55, 0.68], [2.05, -1.35, 0.42], [2.3, -2.5, 0.37], [2.25, -3.9, 0.35]],
    half: [-2.9, -1.2, 0.1, 0.1], adult: 0, cerebellum: [0.6, 0.8, 0.05, 0.05], size: 4,
  },
  {
    week: 5.2,
    tube: [[-3.3, -1.55, 0.4], [-3, -0.95, 0.62], [-2.4, -0.5, 0.58], [-1.95, 0.25, 0.68], [-1.45, 1.05, 0.44], [-0.6, 1.5, 0.68], [0.15, 1.05, 0.36], [0.25, 0.1, 0.62], [0.65, -0.65, 0.6], [1.35, -1.05, 0.52], [1.95, -1.75, 0.4], [2.2, -2.8, 0.36], [2.1, -4, 0.34]],
    half: [-3.05, -0.85, 0.95, 0.9], adult: 0, cerebellum: [0.75, 0.35, 0.22, 0.3], size: 8,
  },
  {
    week: 7.5,
    tube: [[-2.6, -0.6, 0.4], [-2.2, -0.4, 0.5], [-1.7, -0.3, 0.55], [-1.2, 0.05, 0.66], [-0.75, 0.62, 0.46], [-0.1, 0.95, 0.66], [0.42, 0.45, 0.4], [0.45, -0.4, 0.62], [0.65, -1.15, 0.56], [1, -1.75, 0.48], [1.35, -2.45, 0.37], [1.55, -3.3, 0.33], [1.6, -4.1, 0.32]],
    half: [-2.35, 0.05, 1.75, 1.45], adult: 0, cerebellum: [1.05, -0.2, 0.42, 0.45], size: 18,
  },
  {
    week: 11,
    tube: [[-1.6, 0.2, 0.4], [-1.3, 0.05, 0.45], [-0.9, -0.05, 0.55], [-0.4, -0.05, 0.68], [-0.05, 0, 0.5], [0.35, -0.2, 0.6], [0.5, -0.85, 0.44], [0.5, -1.55, 0.66], [0.68, -2.15, 0.5], [0.95, -2.7, 0.45], [1.2, -3.2, 0.36], [1.45, -3.8, 0.31], [1.55, -4.4, 0.3]],
    half: [-1.25, 0.55, 2.85, 2.2], adult: 0.12, cerebellum: [1.55, -1.45, 0.72, 0.6], size: 32,
  },
  {
    week: 20,
    tube: [[-1, 0.3, 0.4], [-0.7, 0.1, 0.42], [-0.4, 0, 0.5], [0.05, -0.05, 0.7], [0.25, -0.5, 0.5], [0.32, -1, 0.55], [0.38, -1.5, 0.48], [0.42, -2.15, 0.74], [0.65, -2.6, 0.5], [0.95, -3.1, 0.44], [1.2, -3.5, 0.35], [1.5, -4.05, 0.3], [1.65, -4.5, 0.3]],
    half: [-0.2, 0.6, 4, 2.9], adult: 0.7, cerebellum: [2.25, -2.35, 1.15, 0.85], size: 60,
  },
  {
    week: 38,
    tube: [[-1, 0.3, 0.4], [-0.7, 0.1, 0.42], [-0.4, 0, 0.5], [0.05, -0.05, 0.7], [0.25, -0.5, 0.5], [0.32, -1, 0.55], [0.38, -1.5, 0.48], [0.42, -2.15, 0.74], [0.65, -2.6, 0.5], [0.95, -3.1, 0.44], [1.2, -3.5, 0.35], [1.5, -4.05, 0.3], [1.65, -4.5, 0.3]],
    half: [0, 0.6, 4.4, 3], adult: 1, cerebellum: [2.45, -2.45, 1.45, 1.05], size: 110,
  },
];
export const FIRST = 3;
/** Counted from conception; doctors count from the last period, two weeks more */
export const BIRTH = 38;

/** The two stages around a week, and how far it is from the first to the second */
function blend(week: number): { a: Stage; b: Stage; t: number } {
  const w = Math.min(BIRTH, Math.max(STAGES[0].week, week));
  let i = 0;
  while (i < STAGES.length - 2 && STAGES[i + 1].week <= w) i++;
  return { a: STAGES[i], b: STAGES[i + 1], t: (w - STAGES[i].week) / (STAGES[i + 1].week - STAGES[i].week) };
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Shape {
  tube: [number, number, number][];
  /** Outline of the hemisphere */
  half: P[];
  cerebellum: [number, number, number, number];
  /** Real length in mm */
  size: number;
}
/** `grown` is the outline of the cortex of the model brain, as distances from its middle in all directions. */
export function shape(week: number, grown: number[]): Shape {
  const { a, b, t } = blend(week);
  const pick = (k: 'half' | 'cerebellum') => a[k].map((v, i) => mix(v, b[k][i], t)) as [number, number, number, number];
  const [cx, cy, rx, ry] = pick('half');
  const adult = mix(a.adult, b.adult, t);
  const half: P[] = [];
  for (let i = 0; i < DIRECTIONS; i++) {
    const th = i * (360 / DIRECTIONS) * DEG;
    // Before it looks grown up, the hemisphere is an egg with a temporal lobe that slowly comes round
    const egg = 1 / Math.hypot(Math.cos(th) / rx, Math.sin(th) / ry);
    const bud = 0.16 * Math.min(1, adult * 6) * Math.exp(-Math.pow(((i - 47 + DIRECTIONS * 1.5) % DIRECTIONS) - DIRECTIONS / 2, 2) / 40) * ry;
    const r = mix(egg + bud, grown[i], adult);
    const [gx, gy] = [mix(cx, MIDDLE[0], adult), mix(cy, MIDDLE[1], adult)];
    half.push([gx + Math.cos(th) * r, gy + Math.sin(th) * r]);
  }
  return {
    tube: a.tube.map((p, i) => p.map((v, k) => mix(v, b.tube[i][k], t)) as [number, number, number]),
    half,
    cerebellum: pick('cerebellum'),
    size: Math.exp(mix(Math.log(a.size), Math.log(b.size), t)),
  };
}
export const MIDDLE: P = [0, 0.6];

/** Distances from the middle to the edge of the cortex in a side picture of the model. */
export function outline(pic: { w: number; h: number; codes: Uint8Array }): number[] {
  const out: number[] = [];
  for (let i = 0; i < DIRECTIONS; i++) {
    const th = i * (360 / DIRECTIONS) * DEG;
    let r = 6;
    for (; r > 0; r -= 0.02) {
      const [x, y] = [MIDDLE[0] + Math.cos(th) * r, MIDDLE[1] + Math.sin(th) * r];
      const [ym, zm] = [-x * 19 - 17, y * 19 + 8];
      const px = Math.floor(((80 - ym) / 192) * pic.w);
      const py = Math.floor(((84 - zm) / 160) * pic.h);
      const c = px >= 0 && py >= 0 && px < pic.w && py < pic.h ? pic.codes[px + pic.w * py] : 0;
      if (c > 0 && c < 64) break;
    }
    out.push(r);
  }
  return out;
}

/** The plate bends into a groove and then into a tube, during weeks 3 and 4. 0 is flat, 1 is closed. */
export const closed = (week: number): number => Math.min(1, Math.max(0, (week - 3.05) / 0.85));

export interface Line {
  division: Division;
  three: string;
  five: string;
  parts: string;
  fluid: string;
}
export const FAMILY: Line[] = [
  { division: 'telencephalon', three: 'Forebrain (prosencephalon)', five: 'Telencephalon', parts: 'Cortex, basal ganglia, hippocampus, amygdala', fluid: 'Lateral ventricles' },
  { division: 'diencephalon', three: '', five: 'Diencephalon', parts: 'Thalamus, hypothalamus', fluid: 'Third ventricle' },
  { division: 'mesencephalon', three: 'Midbrain (mesencephalon)', five: 'Mesencephalon', parts: 'Tectum, tegmentum', fluid: 'Cerebral aqueduct' },
  { division: 'metencephalon', three: 'Hindbrain (rhombencephalon)', five: 'Metencephalon', parts: 'Pons, cerebellum', fluid: 'Fourth ventricle' },
  { division: 'myelencephalon', three: '', five: 'Myelencephalon', parts: 'Medulla', fluid: '' },
];

export function story(week: number): [string, string] {
  if (week < 3.4) return ['A flat plate', 'A strip of skin cells on the back of the embryo gets the order to become nervous system. It bends into a groove.'];
  if (week < 3.95) return ['The groove closes', 'The two edges meet and grow together, like a zip. If a part stays open, the child is born with spina bifida or without most of the brain.'];
  if (week < 4.7) return ['Three swellings', 'The front end of the tube blows up into three rooms: forebrain, midbrain and hindbrain. The rest becomes the spinal cord.'];
  if (week < 6.5) return ['Five swellings', 'Forebrain and hindbrain split in two. All five divisions of the grown brain are there, and the whole thing is as long as a grain of rice.'];
  if (week < 10) return ['The hemispheres take off', 'The telencephalon has grown two bubbles, left and right. They grow faster than everything else.'];
  if (week < 16) return ['Covering the rest', 'The hemispheres grow backwards and then down and forwards again, in the shape of a C. The diencephalon disappears under them.'];
  if (week < 25) return ['Smooth as an egg', 'The midbrain is covered too. Most neurons of the cortex have been born and are travelling to their place. The surface is still smooth.'];
  if (week < 34) return ['The folds appear', 'The cortex grows faster than what lies below it, so it must fold. The large grooves come first.'];
  return ['Ready to be born', 'All large folds are there. The brain has about a quarter of its final weight. What still has to grow: connections and myelin.'];
}
