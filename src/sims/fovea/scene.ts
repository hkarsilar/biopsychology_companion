import { rng } from '../shared/canvas';
import { capyHead } from '../shared/capy-head';

/** Width and height of the picture in degrees: a screen at arm's length */
export const WIDE = 30;
export const HIGH = 17;

export interface Bather {
  x: number;
  y: number;
  s: number;
  hat: 'orange' | 'leaf' | 'towel' | 'berry';
}

/** Fifty capybaras in a hot spring. Exactly one carries a strawberry. */
export function bathers(seed: number): Bather[] {
  const r = rng(seed);
  const out: Bather[] = [];
  const cols = 10;
  const rows = 5;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const y = 4.4 + j * 2.75 + (r() - 0.5) * 0.7;
      out.push({ x: 1.9 + i * 2.88 + (j % 2) * 0.7 + (r() - 0.5) * 0.7, y, s: 1.75 + j * 0.13, hat: (['orange', 'orange', 'leaf', 'towel'] as const)[Math.floor(r() * 4)] });
    }
  // Never right in the middle, where the eye begins
  const far = out.map((_, i) => i).filter((i) => Math.hypot(out[i].x - WIDE / 2, out[i].y - HIGH / 2) > 6);
  out[far[Math.floor(r() * far.length)]].hat = 'berry';
  return out;
}

/** `k` is the number of pixels per degree */
export function paintBath(c: CanvasRenderingContext2D, k: number, all: Bather[]): void {
  const w = WIDE * k;
  const h = HIGH * k;
  const sky = c.createLinearGradient(0, 0, 0, h * 0.2);
  sky.addColorStop(0, '#d9e4ea');
  sky.addColorStop(1, '#f5efe2');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const r = rng(8);
  // Snow on pines
  for (let i = 0; i < 26; i++) {
    const x = (i / 25) * w + (r() - 0.5) * k;
    const s = (1.1 + r() * 0.8) * k;
    c.fillStyle = i % 2 ? '#47685a' : '#5b7d6c';
    for (let t = 0; t < 3; t++) {
      c.beginPath();
      c.moveTo(x, 2.9 * k - s * (1.15 + t * 0.42));
      c.lineTo(x - s * (0.55 - t * 0.13), 2.9 * k - s * (0.2 + t * 0.4));
      c.lineTo(x + s * (0.55 - t * 0.13), 2.9 * k - s * (0.2 + t * 0.4));
      c.fill();
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(x, 2.9 * k - s * 1.95, s * 0.13, 0, 7);
    c.fill();
  }
  c.fillStyle = '#6aa7ad';
  c.fillRect(0, 2.9 * k, w, h);
  c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  c.lineWidth = 0.05 * k;
  for (let i = 0; i < 120; i++) {
    const x = r() * w;
    const y = 3.2 * k + r() * h;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 0.3 * k, y - 0.12 * k, x + 0.6 * k, y);
    c.stroke();
  }
  for (let i = 0; i < 34; i++) {
    c.fillStyle = ['#8b8f94', '#74797f', '#a2a6aa'][i % 3];
    c.beginPath();
    c.ellipse((i / 33) * w, 2.95 * k + r() * 0.12 * k, (0.5 + r() * 0.35) * k, (0.24 + r() * 0.14) * k, 0, 0, 7);
    c.fill();
  }
  for (const b of all) {
    const [x, y, s] = [b.x * k, b.y * k, b.s * k];
    c.save();
    c.beginPath();
    c.rect(x - s, y - s * 1.4, s * 2, s * 1.72);
    c.clip();
    capyHead(c, x, y, s, 'yum');
    c.restore();
    c.fillStyle = 'rgba(230, 246, 246, 0.7)';
    c.beginPath();
    c.ellipse(x, y + s * 0.33, s * 0.62, s * 0.08, 0, 0, 7);
    c.fill();
    const hx = x + s * 0.02;
    const hy = y - s * 0.42;
    if (b.hat === 'orange') {
      c.fillStyle = '#ee9320';
      c.beginPath();
      c.arc(hx, hy - s * 0.12, s * 0.17, 0, 7);
      c.fill();
      c.fillStyle = '#3f7a3f';
      c.fillRect(hx - s * 0.03, hy - s * 0.32, s * 0.06, s * 0.06);
    } else if (b.hat === 'leaf') {
      c.fillStyle = '#5a9a4a';
      c.beginPath();
      c.ellipse(hx, hy - s * 0.04, s * 0.26, s * 0.1, -0.35, 0, 7);
      c.fill();
    } else if (b.hat === 'towel') {
      c.fillStyle = '#f6f4ef';
      c.beginPath();
      c.roundRect(hx - s * 0.2, hy - s * 0.14, s * 0.4, s * 0.17, s * 0.05);
      c.fill();
      c.fillStyle = '#5b86c9';
      c.fillRect(hx - s * 0.2, hy - s * 0.08, s * 0.4, s * 0.04);
    } else {
      c.fillStyle = '#d32f3a';
      c.beginPath();
      c.moveTo(hx, hy + s * 0.03);
      c.bezierCurveTo(hx - s * 0.26, hy - s * 0.14, hx - s * 0.2, hy - s * 0.32, hx, hy - s * 0.27);
      c.bezierCurveTo(hx + s * 0.2, hy - s * 0.32, hx + s * 0.26, hy - s * 0.14, hx, hy + s * 0.03);
      c.fill();
      c.fillStyle = '#3f8a3f';
      c.fillRect(hx - s * 0.12, hy - s * 0.33, s * 0.24, s * 0.07);
      c.fillStyle = '#ffe9a8';
      for (const [u, v] of [[-0.08, -0.17], [0.07, -0.18], [0, -0.08]]) c.fillRect(hx + u * s, hy + v * s, s * 0.03, s * 0.045);
    }
  }
}
