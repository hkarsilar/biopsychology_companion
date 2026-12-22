/**
 * Draws one of the fixed views of the model brain, with every part in the colour you want.
 * Usage: const pic = await BrainPicture.load('lateral'); pic.paint((code) => '#rrggbb' | null); pic.draw(ctx, x, y, w).
 */
import { load, loadImage } from './load';
import { place, sizeOf, type View } from './views';
import { ARTERIES, codeOf, type Artery } from './regions';
import backBin from './data/back.bin?url';
import backWebp from './data/back.webp?url';
import bottomBin from './data/bottom.bin?url';
import bottomWebp from './data/bottom.webp?url';
import frontBin from './data/front.bin?url';
import frontWebp from './data/front.webp?url';
import lateralBin from './data/lateral.bin?url';
import lateralWebp from './data/lateral.webp?url';
import medialBin from './data/medial.bin?url';
import medialWebp from './data/medial.webp?url';
import topBin from './data/top.bin?url';
import topWebp from './data/top.webp?url';

const FILES: Record<View, [string, string]> = {
  lateral: [lateralBin, lateralWebp],
  medial: [medialBin, medialWebp],
  top: [topBin, topWebp],
  bottom: [bottomBin, bottomWebp],
  front: [frontBin, frontWebp],
  back: [backBin, backWebp],
};

export type Tint = (code: number, artery: Artery | null) => string | null;

export class BrainPicture {
  readonly aspect: number;
  private tint: HTMLCanvasElement;
  private out: HTMLCanvasElement;
  private key = '';

  private constructor(
    readonly view: View,
    private img: HTMLImageElement,
    readonly w: number,
    readonly h: number,
    /** Part numbers (see regions.ts), row by row */
    readonly codes: Uint8Array,
    readonly arteries: Uint8Array,
  ) {
    const [mw, mh] = sizeOf(view);
    this.aspect = mw / mh;
    this.tint = document.createElement('canvas');
    this.tint.width = w;
    this.tint.height = h;
    this.out = document.createElement('canvas');
    this.out.width = img.naturalWidth;
    this.out.height = img.naturalHeight;
  }

  static async load(view: View): Promise<BrainPicture> {
    const [bin, webp] = FILES[view];
    const [data, img] = await Promise.all([load<{ w: number; h: number }>(bin), loadImage(webp)]);
    const w = data.head.w >> 1;
    const h = data.head.h >> 1;
    return new BrainPicture(view, img, w, h, data.body.subarray(0, w * h), data.body.subarray(w * h, 2 * w * h));
  }

  /** Choose the colours. `null` keeps the plain colour. Call again only when something changed: `key` tells what you drew last. */
  paint(plain: string, tint: Tint, key = ''): void {
    if (key && key === this.key) return;
    this.key = key;
    const table = new Uint8Array(256 * 4 * 3);
    const [r0, g0, b0] = rgb(plain);
    for (let c = 1; c < 256; c++)
      for (let a = 0; a < 4; a++) {
        const v = tint(c, a ? ARTERIES[a - 1] : null);
        const [r, g, b] = v ? rgb(v) : [r0, g0, b0];
        table.set([r, g, b], (c * 4 + a) * 3);
      }
    const ctx = this.tint.getContext('2d')!;
    const im = ctx.createImageData(this.w, this.h);
    for (let q = 0; q < this.codes.length; q++) {
      const c = this.codes[q];
      const t = (c * 4 + this.arteries[q]) * 3;
      im.data[q * 4] = c ? table[t] : r0;
      im.data[q * 4 + 1] = c ? table[t + 1] : g0;
      im.data[q * 4 + 2] = c ? table[t + 2] : b0;
      im.data[q * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
    const o = this.out.getContext('2d')!;
    o.globalCompositeOperation = 'copy';
    o.imageSmoothingEnabled = true;
    o.drawImage(this.tint, 0, 0, this.out.width, this.out.height);
    o.globalCompositeOperation = 'multiply';
    o.drawImage(this.img, 0, 0);
    // A little of the light on top, so that dark colours keep their shape.
    o.globalCompositeOperation = 'soft-light';
    o.globalAlpha = 0.35;
    o.drawImage(this.img, 0, 0);
    o.globalAlpha = 1;
    o.globalCompositeOperation = 'destination-in';
    o.drawImage(this.img, 0, 0);
    o.globalCompositeOperation = 'source-over';
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, flip = false): void {
    const h = w / this.aspect;
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    if (flip) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(this.out, 0, 0, w, h);
    } else ctx.drawImage(this.out, x, y, w, h);
    ctx.restore();
  }

  /** The painted picture itself, to use as a surface somewhere else. */
  get image(): HTMLCanvasElement {
    return this.out;
  }

  /** The part under a point of the picture; u and v run from 0 to 1. Looks around a little, so that edges are easy to hit. */
  codeAt(u: number, v: number, reach = 2): number {
    const cx = Math.floor(u * this.w);
    const cy = Math.floor(v * this.h);
    for (let r = 0; r <= reach; r++)
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const [x, y] = [cx + dx, cy + dy];
          if (x >= 0 && y >= 0 && x < this.w && y < this.h && this.codes[y * this.w + x]) return this.codes[y * this.w + x];
        }
    return 0;
  }

  arteryAt(u: number, v: number): Artery | null {
    const x = Math.floor(u * this.w);
    const y = Math.floor(v * this.h);
    const a = x >= 0 && y >= 0 && x < this.w && y < this.h ? this.arteries[y * this.w + x] : 0;
    return a ? ARTERIES[a - 1] : null;
  }

  private centres = new Map<number, [number, number] | null>();
  /** The middle of the largest visible piece of a part, for its label. Null when it cannot be seen here. */
  centre(id: string): [number, number] | null {
    const code = codeOf(id);
    if (!this.centres.has(code)) this.centres.set(code, middle(this.codes, this.w, this.h, code));
    return this.centres.get(code)!;
  }

  /** Where a point in the brain (mm) lies in this picture, 0 to 1. */
  place(p: readonly number[]): [number, number] {
    return place(this.view, p);
  }
}

/** The point of an area that lies furthest from its edge. */
export function middle(codes: Uint8Array, w: number, h: number, code: number): [number, number] | null {
  const d = new Uint16Array(w * h);
  let best = 0;
  let at = -1;
  for (let q = 0; q < d.length; q++) if (codes[q] === code) d[q] = 1 + Math.min(q % w ? d[q - 1] : 0, q >= w ? d[q - w] : 0);
  for (let q = d.length - 1; q >= 0; q--) {
    if (codes[q] !== code) continue;
    d[q] = Math.min(d[q], 1 + (q % w < w - 1 ? d[q + 1] : 0), 1 + (q < d.length - w ? d[q + w] : 0));
    if (d[q] > best) {
      best = d[q];
      at = q;
    }
  }
  return at < 0 ? null : [((at % w) + 0.5) / w, (Math.floor(at / w) + 0.5) / h];
}

export function rgb(color: string): [number, number, number] {
  const c = color.trim();
  if (c.startsWith('#')) {
    const hex = c.length === 4 ? c.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : c;
    const n = parseInt(hex.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = c.match(/[\d.]+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [200, 200, 200];
}
