/** The two pictures of the CSF lab, made from slices of the model brain: from the side and from the front. */
import { clamp } from '../shared/kit';
import { codeOf } from '../shared/brain/regions';
import { slice, WINDOW, type BrainVolume } from '../shared/brain/volume';

export const PER_MM = 2;
const GREY = [204, 146, 134];
const PALE = [247, 236, 218];
const ink = (t: number, _c: number, out: Uint8ClampedArray, o: number) => {
  const k = clamp((t - 135) / 95, 0, 1);
  const shade = clamp(t / 120, 0, 1);
  for (let i = 0; i < 3; i++) out[o + i] = (GREY[i] + (PALE[i] - GREY[i]) * k) * (0.72 + 0.28 * shade);
  out[o + 3] = clamp((t - 18) / 70, 0, 1) * 255;
};

/** The cut from the side lies on the surface of the cortex, which would look half clear with the ink above. */
const sideInk = (t: number, c: number, out: Uint8ClampedArray, o: number) => {
  ink(t, c, out, o);
  if (t < 90) for (let i = 0; i < 3; i++) out[o + i] = GREY[i] * (0.86 + 0.14 * clamp(t / 90, 0, 1));
  out[o + 3] = clamp((t - 26) / 30, 0, 1) * 255;
};

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

/** Everything that is not connected with the outside becomes solid. */
function silhouette(im: ImageData, color: [number, number, number]): HTMLCanvasElement {
  const { width: w, height: h, data } = im;
  const out = new Uint8Array(w * h);
  const stack: number[] = [];
  const visit = (q: number) => {
    if (!out[q] && data[q * 4 + 3] < 60) {
      out[q] = 1;
      stack.push(q);
    }
  };
  for (let x = 0; x < w; x++) {
    visit(x);
    visit((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    visit(y * w);
    visit(y * w + w - 1);
  }
  while (stack.length) {
    const q = stack.pop()!;
    const x = q % w;
    if (x > 0) visit(q - 1);
    if (x < w - 1) visit(q + 1);
    if (q >= w) visit(q - w);
    if (q < w * (h - 1)) visit(q + w);
  }
  const [c, ctx] = canvas(w, h);
  const m = ctx.createImageData(w, h);
  for (let q = 0; q < out.length; q++) {
    m.data.set(color, q * 4);
    m.data[q * 4 + 3] = out[q] ? 0 : 255;
  }
  ctx.putImageData(m, 0, 0);
  return c;
}

export interface Side {
  tissue: HTMLCanvasElement;
  /** Solid shapes of the brain in the colours of bone and of fluid */
  bone: HTMLCanvasElement;
  water: HTMLCanvasElement;
  /** Ventricles as seen through the brain, with their centre in mm (y, z) */
  rooms: Record<'lateral' | 'third' | 'fourth', { mask: HTMLCanvasElement; at: [number, number] }>;
  /** A point in the fluid around the brain, seen from its middle in a direction in degrees (0 = the face, 90 = the top) */
  around: (degrees: number, gap?: number) => [number, number];
}
const BONE: [number, number, number] = [226, 214, 188];
export const WATER: [number, number, number] = [79, 143, 216];

const MIDDLE = [-15, 15];

export function sideView(vol: BrainVolume): Side {
  const [l, r, b, t] = WINDOW.sagittal;
  const w = Math.abs(r - l) * PER_MM;
  const h = Math.abs(t - b) * PER_MM;
  const [tissue, ctx] = canvas(w, h);
  const im = ctx.createImageData(w, h);
  slice(vol, 'sagittal', 1.4, im, sideInk, false);
  ctx.putImageData(im, 0, 0);
  const room = (id: string) => {
    const code = codeOf(id);
    const [mask, m] = canvas(w, h);
    const { nx, ny, nz, step, lo } = vol;
    let sy = 0;
    let sz = 0;
    let n = 0;
    m.fillStyle = `rgb(${WATER.join(',')})`;
    for (let k = 0; k < nz; k++)
      for (let j = 0; j < ny; j++) {
        let hit = false;
        for (let i = 0; i < nx && !hit; i++) hit = vol.code[i + nx * (j + ny * k)] === code;
        if (!hit) continue;
        const [y, z] = [lo[1] + j * step, lo[2] + k * step];
        sy += y;
        sz += z;
        n++;
        m.beginPath();
        m.arc((l - y) * PER_MM, (t - z) * PER_MM, step * PER_MM * 0.95, 0, 7);
        m.fill();
      }
    return { mask, at: [sy / n, sz / n] as [number, number] };
  };
  const around = (deg: number, gap = 2.2): [number, number] => {
    // Bridge the grooves: take the farthest edge in a narrow bundle of directions
    let far = 0;
    for (let d = -5; d <= 5; d += 1) {
      const a = ((deg + d) * Math.PI) / 180;
      for (let q = 130; q > far; q -= 0.5) {
        const px = Math.round((l - (MIDDLE[0] + Math.cos(a) * q)) * PER_MM);
        const py = Math.round((t - (MIDDLE[1] + Math.sin(a) * q)) * PER_MM);
        if (px >= 0 && py >= 0 && px < w && py < h && im.data[(px + w * py) * 4 + 3] > 120) {
          far = q * Math.cos((d * Math.PI) / 180);
          break;
        }
      }
    }
    const a = (deg * Math.PI) / 180;
    return [MIDDLE[0] + Math.cos(a) * (far + gap), MIDDLE[1] + Math.sin(a) * (far + gap)];
  };
  return { tissue, around, bone: silhouette(im, BONE), water: silhouette(im, WATER), rooms: { lateral: room('lateral-ventricle'), third: room('third-ventricle'), fourth: room('fourth-ventricle') } };
}

export interface Front {
  source: ImageData;
  out: HTMLCanvasElement;
  key: string;
}
export const FRONT_AT = -4;
/** The inside of the skull in the picture from the front: centre and half axes in mm (x, z). */
export const SKULL = { x: 0, z: 14, a: 72, b: 69 };

export function frontView(vol: BrainVolume): Front {
  const [l, r, b, t] = WINDOW.coronal;
  const [out, ctx] = canvas((r - l) * PER_MM, (t - b) * PER_MM);
  const source = ctx.createImageData(out.width, out.height);
  slice(vol, 'coronal', FRONT_AT, source, ink, false);
  ctx.putImageData(source, 0, 0);
  return { source, out, key: '' };
}

export interface Swell {
  x: number;
  z: number;
  /** Radius in mm before, and how many times larger it is now */
  r: number;
  k: number;
}
/** Where a piece of tissue moves when the ventricles swell. Nothing moves at the skull. */
export function pushed(x: number, z: number, list: Swell[], fill: number): [number, number] {
  let [px, pz] = [x, z];
  for (const s of list) {
    const [dx, dz] = [x - s.x, z - s.z];
    const d = Math.hypot(dx, dz);
    if (d < 0.01 || Math.abs(s.k - 1) < 0.01) continue;
    const [ux, uz] = [dx / d, dz / d];
    const far = ray(s.x, s.z, ux, uz);
    const grown = Math.min(far * 0.8, s.r * s.k);
    const power = Math.log(grown / far) / Math.log(s.r / far);
    const to = d >= far ? d : far * Math.pow(d / far, power);
    px += ux * (to - d);
    pz += uz * (to - d);
  }
  return [SKULL.x + (px - SKULL.x) * fill, SKULL.z + (pz - SKULL.z) * fill];
}
/** Distance from a point inside the skull to the bone. */
function ray(x: number, z: number, ux: number, uz: number): number {
  const [X, Z] = [(x - SKULL.x) / SKULL.a, (z - SKULL.z) / SKULL.b];
  const [U, V] = [ux / SKULL.a, uz / SKULL.b];
  const A = U * U + V * V;
  const B = X * U + Z * V;
  const C = X * X + Z * Z - 1;
  return (-B + Math.sqrt(Math.max(0, B * B - A * C))) / A;
}

/** Bend the slice: a net of small squares, each drawn at its new place. */
export function bend(f: Front, list: Swell[], fill: number): HTMLCanvasElement {
  const key = [...list.map((s) => s.k.toFixed(2)), fill.toFixed(3)].join();
  if (key === f.key) return f.out;
  f.key = key;
  const [l, r, b, t] = WINDOW.coronal;
  const { width: w, height: h, data: src } = f.source;
  const ctx = f.out.getContext('2d')!;
  const im = ctx.createImageData(w, h);
  const cell = 4;
  const nx = Math.floor((r - l) / cell);
  const nz = Math.floor((t - b) / cell);
  const px = new Float32Array((nx + 1) * (nz + 1));
  const py = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, z] = pushed(l + i * cell, t - j * cell, list, fill);
      px[j * (nx + 1) + i] = (x - l) * PER_MM;
      py[j * (nx + 1) + i] = (t - z) * PER_MM;
    }
  const s = cell * PER_MM;
  const tri = (a: number, b2: number, c: number, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => {
    const [x0, y0, x1, y1, x2, y2] = [px[a], py[a], px[b2], py[b2], px[c], py[c]];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-6) return;
    const [lx, hx] = [Math.max(0, Math.floor(Math.min(x0, x1, x2))), Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2)))];
    const [ly, hy] = [Math.max(0, Math.floor(Math.min(y0, y1, y2))), Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)))];
    for (let y = ly; y <= hy; y++)
      for (let x = lx; x <= hx; x++) {
        const u = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / area;
        const v = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / area;
        const k = 1 - u - v;
        if (u < -0.002 || v < -0.002 || k < -0.002) continue;
        const sx = clamp(u * ax + v * bx + k * cx, 0, w - 1.01);
        const sy = clamp(u * ay + v * by + k * cy, 0, h - 1.01);
        const [ix, iy] = [Math.floor(sx), Math.floor(sy)];
        const [fx, fy] = [sx - ix, sy - iy];
        const q = (iy * w + ix) * 4;
        const o = (y * w + x) * 4;
        for (let c2 = 0; c2 < 4; c2++)
          im.data[o + c2] = (src[q + c2] * (1 - fx) + src[q + 4 + c2] * fx) * (1 - fy) + (src[q + w * 4 + c2] * (1 - fx) + src[q + w * 4 + 4 + c2] * fx) * fy;
      }
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const [x, y] = [i * s, j * s];
      tri(a, a + 1, a + nx + 1, x, y, x + s, y, x, y + s);
      tri(a + 1, a + nx + 2, a + nx + 1, x + s, y, x + s, y + s, x, y + s);
    }
  ctx.putImageData(im, 0, 0);
  return f.out;
}
