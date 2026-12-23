/** Three linked cuts through the model brain, with one part in blue. */
import { fitCanvas, withAlpha } from '../sims/shared/canvas';
import { clamp } from '../sims/shared/kit';
import { aspectOf, pointIn, RANGE, smoothCode, WINDOW, type BrainVolume, type Plane } from '../sims/shared/brain/volume';
import { idOf, WHITE } from '../sims/shared/brain/regions';
import type { Vec } from '../sims/shared/gl';
import { inPlace, partCode, PLACES, placeOf } from './places';

export const PLANES: Plane[] = ['sagittal', 'coronal', 'horizontal'];
export const AXIS: Record<Plane, 0 | 1 | 2> = { sagittal: 0, coronal: 1, horizontal: 2 };
/** What the four edges of a picture are called: left, right, top, bottom */
export const EDGES: Record<Plane, [string, string, string, string]> = {
  sagittal: ['front', 'back', 'top', 'bottom'],
  coronal: ['left', 'right', 'top', 'bottom'],
  horizontal: ['left', 'right', 'front', 'back'],
};
const GREY = [204, 146, 134];
const PALE = [247, 236, 218];
const BLUE = [59, 139, 255];

/** What lies at a point: a place of the atlas, a part of the model, white matter, or nothing. */
export function idAt(vol: BrainVolume, [x, y, z]: Vec): string | null {
  const tone = vol.toneAt(x, y, z);
  const code = smoothCode(vol, x, y, z);
  const place = code ? PLACES.find((p) => inPlace(p, x, y, z, tone)) : undefined;
  if (place) return place.id;
  return code === WHITE ? 'white' : idOf(code);
}

/** The best point to look at a part: inside it, on the left, close to its middle, and where all three cuts can go. */
export function centreOf(vol: BrainVolume, id: string): Vec {
  const place = placeOf(id);
  const code = partCode(id);
  const list: Vec[] = [];
  const m: Vec = [0, 0, 0];
  const inside = (v: number, p: Plane) => v > RANGE[p][0] - 0.5 && v < RANGE[p][1] + 0.5;
  for (let k = 0; k < vol.nz; k++)
    for (let j = 0; j < vol.ny; j++)
      for (let i = 0; i < vol.nx; i++) {
        const q = i + vol.nx * (j + vol.ny * k);
        if (code ? vol.code[q] !== code : !vol.code[q]) continue;
        const p: Vec = [vol.lo[0] + i * vol.step, vol.lo[1] + j * vol.step, vol.lo[2] + k * vol.step];
        if (!inside(p[1], 'coronal') || !inside(p[2], 'horizontal') || (place && !inPlace(place, ...p, vol.tone[q]))) continue;
        list.push(p);
        for (let a = 0; a < 3; a++) m[a] += p[a];
      }
  for (let a = 0; a < 3; a++) m[a] /= list.length || 1;
  const far = (p: Vec) => (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2;
  for (const p of list.sort((a, b) => far(a) - far(b))) {
    const [x, y, z] = p.map(Math.round);
    // Parts on the midline are cut in the middle
    for (const at of [...(x < 4 ? [[0, y, z] as Vec] : []), [-x || 0, y, z] as Vec]) if (idAt(vol, at) === id) return at;
  }
  return [0, -18, 0];
}

const cache = new Map<Plane, { key: string; cv: HTMLCanvasElement }>();
export function paintCut(vol: BrainVolume, plane: Plane, at: number, id: string, w = 250): HTMLCanvasElement {
  const key = `${at}/${id}/${w}`;
  let c = cache.get(plane);
  if (!c) cache.set(plane, (c = { key: '', cv: document.createElement('canvas') }));
  if (c.key === key) return c.cv;
  c.key = key;
  const h = Math.round(w / aspectOf(plane));
  [c.cv.width, c.cv.height] = [w, h];
  const ctx = c.cv.getContext('2d')!;
  const im = ctx.createImageData(w, h);
  const out = im.data;
  const code = partCode(id);
  const place = placeOf(id);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = pointIn(plane, at, (x + 0.5) / w, (y + 0.5) / h);
      const t = vol.toneAt(p[0], p[1], p[2]);
      const here = smoothCode(vol, p[0], p[1], p[2]);
      if (t < 12 && !here) continue;
      const o = (y * w + x) * 4;
      const fluid = here >= 64 && here < 68;
      const k = clamp((t - 135) / 95, 0, 1);
      const shade = 0.72 + 0.28 * clamp(t / 120, 0, 1);
      const mine = code ? here === code : !!here && inPlace(place!, p[0], p[1], p[2], t);
      for (let i = 0; i < 3; i++) {
        const plain = fluid ? [38, 48, 74][i] : (GREY[i] + (PALE[i] - GREY[i]) * k) * shade;
        out[o + i] = mine ? BLUE[i] * 0.88 + plain * 0.12 : plain;
      }
      out[o + 3] = fluid || mine ? 255 : clamp((t - 18) / 70, 0, 1) * 255;
    }
  ctx.putImageData(im, 0, 0);
  return c.cv;
}

export interface CutColors {
  sagittal: string;
  coronal: string;
  horizontal: string;
  text: string;
  bg: string;
  font: string;
}
export function drawCut(cv: HTMLCanvasElement, vol: BrainVolume, plane: Plane, at: Vec, id: string, pal: CutColors): void {
  cv.style.aspectRatio = String(aspectOf(plane));
  const { w, h } = fitCanvas(cv);
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(paintCut(vol, plane, at[AXIS[plane]], id), 0, 0, w, h);
  const [l, r, b, t] = WINDOW[plane];
  const [a, s] = plane === 'coronal' ? [at[0], at[2]] : plane === 'horizontal' ? [at[0], at[1]] : [at[1], at[2]];
  const [u, v] = [((a - l) / (r - l)) * w, ((t - s) / (t - b)) * h];
  const [cu, cv2] = { coronal: [pal.sagittal, pal.horizontal], horizontal: [pal.sagittal, pal.coronal], sagittal: [pal.coronal, pal.horizontal] }[plane];
  // The lines leave a gap around the point, so that you can see what is there
  const gap = 11;
  ctx.lineWidth = 1.4;
  for (const [color, x0, y0, x1, y1] of [[cu, u, 0, u, v - gap], [cu, u, v + gap, u, h], [cv2, 0, v, u - gap, v], [cv2, u + gap, v, w, v]] as [string, number, number, number, number][]) {
    ctx.strokeStyle = withAlpha(color, 0.9);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  for (const [color, width] of [['#00000099', 4], ['#ffffff', 2]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(u, v, gap - 2, 0, 7);
    ctx.stroke();
  }
  const e = EDGES[plane];
  ctx.font = `600 ${clamp(w / 24, 10, 12.5)}px ${pal.font}`;
  const put = (text: string, x: number, y: number, align: CanvasTextAlign) => {
    ctx.textAlign = align;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = pal.bg;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = pal.text;
    ctx.fillText(text, x, y);
  };
  put(e[0], 6, h - 8, 'left');
  put(e[1], w - 6, h - 8, 'right');
}
/** The point under the pointer in a cut */
export function pointAt(cv: HTMLCanvasElement, plane: Plane, at: Vec, clientX: number, clientY: number): Vec {
  const r = cv.getBoundingClientRect();
  const p = pointIn(plane, at[AXIS[plane]], clamp((clientX - r.left) / r.width, 0, 1), clamp((clientY - r.top) / r.height, 0, 1));
  return [Math.round(clamp(p[0], -66, 66)), Math.round(clamp(p[1], -104, 70)), Math.round(clamp(p[2], -60, 78))];
}
