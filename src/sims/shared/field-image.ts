/** Paint a coarse field of numbers as a smooth picture. */

export type Rgb = [number, number, number];

export function parseColor(c: string): Rgb {
  const s = c.trim();
  if (s.startsWith('#')) {
    const hex = s.length === 4 ? s.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3') : s;
    const n = parseInt(hex.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    return [p[0], p[1], p[2]];
  }
  return [128, 128, 128];
}

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** 256 colours from a function of t in 0…1. */
export function ramp(f: (t: number) => Rgb): Uint8ClampedArray {
  const out = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) out.set(f(i / 255), i * 3);
  return out;
}

export class FieldImage {
  readonly canvas = document.createElement('canvas');
  private img: ImageData | null = null;

  /**
   * Draw `u` (w × h values between lo and hi) `scale` times larger, interpolated between cells.
   * The result is in `this.canvas`, ready for drawImage.
   */
  paint(u: Float32Array, w: number, h: number, colours: Uint8ClampedArray, scale = 4, lo = 0, hi = 1, wrap = false): HTMLCanvasElement {
    const W = w * scale;
    const H = h * scale;
    if (!this.img || this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
      this.img = this.canvas.getContext('2d')!.createImageData(W, H);
    }
    const d = this.img.data;
    const span = 255 / (hi - lo);
    for (let Y = 0; Y < H; Y++) {
      const fy = (Y + 0.5) / scale - 0.5;
      let y0 = Math.floor(fy);
      const ty = fy - y0;
      let y1 = y0 + 1;
      if (wrap) {
        y0 = (y0 + h) % h;
        y1 %= h;
      } else {
        y0 = Math.max(0, y0);
        y1 = Math.min(h - 1, y1);
      }
      const r0 = y0 * w;
      const r1 = y1 * w;
      for (let X = 0; X < W; X++) {
        const fx = (X + 0.5) / scale - 0.5;
        let x0 = Math.floor(fx);
        const tx = fx - x0;
        let x1 = x0 + 1;
        if (wrap) {
          x0 = (x0 + w) % w;
          x1 %= w;
        } else {
          x0 = Math.max(0, x0);
          x1 = Math.min(w - 1, x1);
        }
        const v = (u[r0 + x0] * (1 - tx) + u[r0 + x1] * tx) * (1 - ty) + (u[r1 + x0] * (1 - tx) + u[r1 + x1] * tx) * ty;
        const c = Math.max(0, Math.min(255, Math.round((v - lo) * span))) * 3;
        const o = (Y * W + X) * 4;
        d[o] = colours[c];
        d[o + 1] = colours[c + 1];
        d[o + 2] = colours[c + 2];
        d[o + 3] = 255;
      }
    }
    this.canvas.getContext('2d')!.putImageData(this.img, 0, 0);
    return this.canvas;
  }
}
