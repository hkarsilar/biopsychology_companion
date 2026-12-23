/** The iron rod of 1848: a straight line through the head. Which parts of the model brain does it hit? */
import type { BrainVolume } from '../shared/brain/volume';
import { idOf, regionOf } from '../shared/brain/regions';

export type P3 = [number, number, number];
/** The rod was 3.2 cm thick */
export const RADIUS = 16;
/** It went in here, below the left cheekbone. x: right is positive, y: forwards, z: up; in mm. */
export const ENTRY: P3 = [-44, 53, -68];
/** Height of the point where we measure the way out: the top of the forehead */
export const TOP = 58;

export interface Aim {
  /** Way out: mm to the right of the midline (negative: left) */
  x: number;
  /** Way out: mm forwards */
  y: number;
}
export const exitOf = (a: Aim): P3 => [a.x, a.y, TOP];

/** Distance of a point from the line of the rod, in mm */
export function away(p: P3, a: P3, b: P3): number {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
  const t = (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2);
  return Math.hypot(v[0] - t * d[0], v[1] - t * d[1], v[2] - t * d[2]);
}

export interface Damage {
  side: 'left' | 'right' | 'middle';
  id: string;
  /** Share of this part that lies in the way of the rod, 0 to 1 */
  share: number;
}
export interface Report {
  hits: Damage[];
  /** Share of the grey matter of the frontal lobe (left, right) that was hit */
  left: number;
  right: number;
  /** Share of the whole brain in the way of the rod */
  brain: number;
}

const STEP = 2;
interface Cell {
  p: P3;
  key: string;
}
/** Everything that one needs again and again: the tissue points of the front of the brain, and how large each part is. */
export class Target {
  private cells: Cell[] = [];
  private total = new Map<string, number>();
  private all = 0;
  constructor(vol: BrainVolume) {
    for (let x = -74; x <= 74; x += STEP)
      for (let y = -104; y <= 74; y += STEP)
        for (let z = -60; z <= 80; z += STEP) {
          const id = idOf(vol.codeAt(x, y, z));
          if (vol.toneAt(x, y, z) > 60) this.all++;
          if (!id) {
            if (y > -30 && vol.toneAt(x, y, z) > 60) this.cells.push({ p: [x, y, z], key: '' });
            continue;
          }
          const key = `${id === 'corpus-callosum' ? 'middle' : x < 0 ? 'left' : 'right'} ${id}`;
          this.total.set(key, (this.total.get(key) ?? 0) + 1);
          if (y > -30) this.cells.push({ p: [x, y, z], key });
        }
  }
  shoot(aim: Aim): Report {
    const b = exitOf(aim);
    const n = new Map<string, number>();
    let hit = 0;
    for (const { p, key } of this.cells) {
      if (away(p, ENTRY, b) > RADIUS) continue;
      hit++;
      if (key) n.set(key, (n.get(key) ?? 0) + 1);
    }
    const lobe = (side: string) => {
      let [h, t] = [0, 0];
      for (const [k, v] of this.total) {
        const [s, id] = k.split(' ');
        if (s !== side || regionOf(id)?.lobe !== 'frontal') continue;
        t += v;
        h += n.get(k) ?? 0;
      }
      return h / t;
    };
    const hits = [...n]
      .map(([k, v]) => ({ side: k.split(' ')[0] as Damage['side'], id: k.split(' ')[1], share: v / this.total.get(k)! }))
      .filter((q) => q.share > 0.005 && q.id !== 'lateral-ventricle')
      .sort((p, q) => q.share - p.share);
    return { hits, left: lobe('left'), right: lobe('right'), brain: hit / this.all };
  }
}

/** What the doctors wrote down in 1848 and 1849, and what each note says about the way of the rod. */
export interface Note {
  id: 'walk' | 'speak' | 'hole';
  text: string;
  why: string;
  fits: boolean;
}
export function notes(aim: Aim, r: Report): Note[] {
  const max = (...ids: string[]) => Math.max(0, ...r.hits.filter((h) => ids.includes(h.id)).map((h) => h.share));
  return [
    { id: 'walk', text: 'He walked up the stairs himself, an hour later', why: 'the motor areas are whole', fits: max('motor', 'sma') < 0.12 && max('putamen', 'thalamus') < 0.12 },
    { id: 'speak', text: 'He spoke with the doctors', why: 'Broca’s area is whole', fits: max('broca') < 0.12 },
    { id: 'hole', text: 'The hole in the skull is near the midline, behind the hairline', why: 'the skull is in a museum', fits: Math.abs(aim.x) <= 20 && aim.y >= 22 && aim.y <= 46 },
  ];
}

/** Corners of the rod. `tip`: how far the point is behind the way in, in mm (negative: not there yet). */
export const LENGTH = 1090;
export function rod(aim: Aim, tip: number, sides = 28): { pos: Float32Array; nor: Float32Array; tri: Uint16Array } {
  const b = exitOf(aim);
  const l = Math.hypot(b[0] - ENTRY[0], b[1] - ENTRY[1], b[2] - ENTRY[2]);
  const u = b.map((v, i) => (v - ENTRY[i]) / l) as P3;
  // Two directions across the rod
  const e: P3 = [u[2], 0, -u[0]];
  const el = Math.hypot(...e);
  const p: P3 = [e[0] / el, 0, e[2] / el];
  const q: P3 = [u[1] * p[2] - u[2] * p[1], u[2] * p[0] - u[0] * p[2], u[0] * p[1] - u[1] * p[0]];
  // Rings: [mm behind the tip, radius, how much the surface looks forwards]
  const slope = (RADIUS - 3) / 180;
  const rings: [number, number, number][] = [[0, 0.01, 1], [0, 3, 1], [0, 3, slope], [180, RADIUS, slope], [180, RADIUS, 0], [LENGTH, RADIUS, 0], [LENGTH, RADIUS, -1], [LENGTH, 0.01, -1]];
  const pos: number[] = [];
  const nor: number[] = [];
  for (const [s, r, f] of rings)
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * 2 * Math.PI;
      const [ca, sa] = [Math.cos(a), Math.sin(a)];
      const w = Math.sqrt(1 - f * f);
      for (let d = 0; d < 3; d++) {
        const out = p[d] * ca + q[d] * sa;
        pos.push(ENTRY[d] + u[d] * (tip - s) + out * r);
        nor.push(out * w + u[d] * f);
      }
    }
  const tri: number[] = [];
  for (let k = 0; k < rings.length - 1; k++)
    for (let i = 0; i < sides; i++) {
      const [a, c] = [k * sides + i, k * sides + ((i + 1) % sides)];
      tri.push(a, a + sides, c, c, a + sides, c + sides);
    }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), tri: Uint16Array.from(tri) };
}
