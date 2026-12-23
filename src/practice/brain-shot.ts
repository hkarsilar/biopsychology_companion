/**
 * One picture of the model brain for practice: a view from outside or a cut, with at most one part coloured,
 * and the answer to "which part is under this point?".
 */
import { fitCanvas } from '../sims/shared/canvas';
import { clamp } from '../sims/shared/kit';
import { BrainPicture, middle } from '../sims/shared/brain/picture';
import { PLAIN } from '../sims/shared/brain/palette';
import { codeOf } from '../sims/shared/brain/regions';
import { aspectOf, BrainVolume, slice, type Plane } from '../sims/shared/brain/volume';
import type { Shot } from './parts';

export const MARK = '#2f7dff';
const MARK_RGB = [47, 125, 255];
const GREY = [204, 146, 134];
const PALE = [247, 236, 218];

interface Source {
  aspect: number;
  /** The picture with these parts coloured */
  image(marks: Map<number, string>): CanvasImageSource;
  codeAt(u: number, v: number): number;
  centres(code: number): [number, number][];
  /** How much of the picture a part fills, 0 to 1 */
  share(code: number): number;
}
const shareOf = (codes: Uint8Array, code: number): number => {
  let n = 0;
  for (let q = 0; q < codes.length; q++) if (codes[q] === code) n++;
  return n / codes.length;
};

function outside(pic: BrainPicture): Source {
  return {
    aspect: pic.aspect,
    image(marks) {
      pic.paint(PLAIN, (c) => marks.get(c) ?? null, [...marks].join('|') || 'plain');
      return pic.image;
    },
    codeAt: (u, v) => pic.codeAt(u, v, 4),
    centres(code) {
      const m = middle(pic.codes, pic.w, pic.h, code);
      return m ? [m] : [];
    },
    share: (code) => shareOf(pic.codes, code),
  };
}

const CUT_W = 460;
function cut(vol: BrainVolume, plane: Plane, at: number): Source {
  const W = CUT_W;
  const H = Math.round(W / aspectOf(plane));
  const whole = new ImageData(W, H);
  const all = new Uint8Array(W * H);
  slice(vol, plane, at, whole, (t, c, out, o) => {
    all[o >> 2] = c;
    const k = clamp((t - 135) / 95, 0, 1);
    const shade = clamp(t / 120, 0, 1);
    for (let i = 0; i < 3; i++) out[o + i] = (GREY[i] + (PALE[i] - GREY[i]) * k) * (0.72 + 0.28 * shade);
    // Chambers with fluid are dark, so that they can be seen on light paper too
    const fluid = c >= 64 && c < 68;
    if (fluid) [out[o], out[o + 1], out[o + 2]] = [38, 48, 74];
    out[o + 3] = fluid ? 255 : clamp((t - 18) / 70, 0, 1) * 255;
  });
  // Cut the empty border away, so that the brain fills the picture
  let [x0, y0, x1, y1] = [W, H, 0, 0];
  for (let q = 0; q < all.length; q++)
    if (whole.data[q * 4 + 3] > 60) {
      const [x, y] = [q % W, Math.floor(q / W)];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
  if (x1 < x0) [x0, y0, x1, y1] = [0, 0, W - 1, H - 1];
  // The two halves are told apart by the middle of the picture, so the border goes evenly on both sides
  if (plane !== 'sagittal') [x0, x1] = [Math.min(x0, W - 1 - x1), Math.max(x1, W - 1 - x0)];
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const plain = new ImageData(w, h);
  const codes = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const from = (y + y0) * W + x0;
    codes.set(all.subarray(from, from + w), y * w);
    plain.data.set(whole.data.subarray(from * 4, (from + w) * 4), y * w * 4);
  }
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  return {
    aspect: w / h,
    image(marks) {
      const im = new ImageData(new Uint8ClampedArray(plain.data), w, h);
      const rgb = new Map([...marks].map(([c, hex]) => [c, hex === MARK ? MARK_RGB : hexRgb(hex)]));
      for (let q = 0; q < codes.length; q++) {
        const m = rgb.get(codes[q]);
        if (!m) continue;
        for (let i = 0; i < 3; i++) im.data[q * 4 + i] = m[i] * 0.85 + im.data[q * 4 + i] * 0.15;
        im.data[q * 4 + 3] = 255;
      }
      ctx.putImageData(im, 0, 0);
      return cv;
    },
    codeAt(u, v) {
      const [cx, cy] = [Math.floor(u * w), Math.floor(v * h)];
      for (let r = 0; r <= 5; r++)
        for (let dy = -r; dy <= r; dy++)
          for (let dx = -r; dx <= r; dx++) {
            const [x, y] = [cx + dx, cy + dy];
            if (x >= 0 && y >= 0 && x < w && y < h && codes[y * w + x] && codes[y * w + x] !== 63) return codes[y * w + x];
          }
      return cx >= 0 && cy >= 0 && cx < w && cy < h ? codes[cy * w + cx] : 0;
    },
    centres(code) {
      // One centre for each side of the picture where the part is
      const out: [number, number][] = [];
      for (const side of plane === 'sagittal' ? [0] : [0, 1]) {
        const half = plane === 'sagittal' ? codes : codes.map((c, q) => (q % w < w / 2 === (side === 0) ? c : 0));
        const m = middle(half, w, h, code);
        if (m) out.push(m);
      }
      // One part in the middle, not two
      if (out.length === 2 && Math.hypot(out[0][0] - out[1][0], out[0][1] - out[1][1]) < 0.09) return [[(out[0][0] + out[1][0]) / 2, (out[0][1] + out[1][1]) / 2]];
      return out;
    },
    share: (code) => shareOf(codes, code),
  };
}
const hexRgb = (hex: string): number[] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

let volume: Promise<BrainVolume> | null = null;
const shots = new Map<string, Promise<Source>>();

export class BrainShot {
  private constructor(
    readonly shot: Shot,
    private src: Source,
  ) {}

  static async load(shot: Shot): Promise<BrainShot> {
    const key = JSON.stringify(shot);
    if (!shots.has(key))
      shots.set(
        key,
        'view' in shot ? BrainPicture.load(shot.view).then(outside) : (volume ??= BrainVolume.load()).then((v) => cut(v, shot.plane, shot.at)),
      );
    return new BrainShot(shot, await shots.get(key)!);
  }

  get aspect(): number {
    return this.src.aspect;
  }

  private box(w: number, h: number): [number, number, number, number] {
    const pad = 8;
    const bw = Math.min(w - 2 * pad, (h - 2 * pad) * this.aspect);
    const bh = bw / this.aspect;
    return [(w - bw) / 2, (h - bh) / 2, bw, bh];
  }

  /** Draw into a canvas of any shape. `find` helps the eye to a small part: a ring, and a magnifying glass where there is room. */
  draw(canvas: HTMLCanvasElement, marks: { id: string; color?: string; find?: boolean }[], line: string): void {
    const { w, h } = fitCanvas(canvas);
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const [x, y, bw, bh] = this.box(w, h);
    const image = this.src.image(new Map(marks.map((m) => [codeOf(m.id), m.color ?? MARK])));
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, x, y, bw, bh);
    for (const m of marks) {
      const code = codeOf(m.id);
      const share = this.src.share(code);
      if (!m.find || share > 0.022) continue;
      const centres = this.src.centres(code);
      const r = Math.max(9, 1.7 * Math.sqrt((share * bw * bh) / centres.length / Math.PI));
      const ring = (cx: number, cy: number, radius: number) => {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#101828';
        ctx.stroke();
      };
      for (const [u, v] of centres) ring(x + u * bw, y + v * bh, r);
      const glass = Math.min(h * 0.36, (w - (x + bw)) / 2 - 10);
      if (glass < 44 || share > 0.012) continue;
      const [u, v] = centres[centres.length - 1];
      const zoom = Math.min(3.4, glass / (r * 1.25));
      const [gx, gy] = [w - glass - 8, h / 2];
      ctx.save();
      ctx.strokeStyle = line;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + u * bw + r, y + v * bh);
      ctx.lineTo(gx - glass, gy);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(gx, gy, glass, 0, Math.PI * 2);
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(image, gx - u * bw * zoom, gy - v * bh * zoom, bw * zoom, bh * zoom);
      ctx.restore();
    }
  }

  /** The part number under a pointer event on that canvas, 0 for nothing. */
  under(canvas: HTMLCanvasElement, clientX: number, clientY: number): number {
    const r = canvas.getBoundingClientRect();
    const [x, y, bw, bh] = this.box(r.width, r.height);
    return this.src.codeAt((clientX - r.left - x) / bw, (clientY - r.top - y) / bh);
  }

  /**
   * What somebody pointed at. A finger covers more than a small part does, so a small part also counts when it is close.
   */
  pointed(canvas: HTMLCanvasElement, clientX: number, clientY: number, looking: string): number {
    const want = codeOf(looking);
    const at = this.under(canvas, clientX, clientY);
    if (at === want || this.src.share(want) > 0.012) return at;
    for (const r of [5, 10])
      for (let i = 0; i < 8; i++) if (this.under(canvas, clientX + r * Math.cos((i * Math.PI) / 4), clientY + r * Math.sin((i * Math.PI) / 4)) === want) return want;
    return at;
  }

  /** Where the middle of a part lies in that canvas, in CSS pixels. */
  spot(canvas: HTMLCanvasElement, id: string): [number, number] | null {
    const r = canvas.getBoundingClientRect();
    const [x, y, bw, bh] = this.box(r.width, r.height);
    const c = this.src.centres(codeOf(id))[0];
    return c ? [x + c[0] * bw, y + c[1] * bh] : null;
  }
}
