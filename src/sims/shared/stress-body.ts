import { roundRect, withAlpha } from './canvas';

/**
 * A see-through person with everything that takes part in a stress reaction: brain, hypothalamus, pituitary gland,
 * spinal cord, heart, and the adrenal glands on top of the kidneys. Hormones are dots that travel in the blood.
 * All levels are 0 (nothing) to 1 (a lot).
 */
export interface Show {
  /** The brain is alarmed */
  alarm?: number;
  /** Messages in the sympathetic nerves */
  nerve?: number;
  adrenaline?: number;
  crh?: number;
  acth?: number;
  cortisol?: number;
  /** How strongly cortisol holds back brain and pituitary */
  brake?: number;
  /** Cells that read other genes than before */
  genes?: number;
  /** Beats per minute */
  heart?: number;
  /** A place with a red ring */
  broken?: 'pituitary' | 'adrenal' | 'one-adrenal' | 'medicine' | null;
  labels?: Partial<Record<Spot, string>>;
}
type Spot = 'hypothalamus' | 'pituitary' | 'cord' | 'heart' | 'cortex' | 'medulla' | 'cell';
export const [BODY_W, BODY_H] = [400, 480];
export const HORMONE = { adrenaline: '#d1495b', crh: '#7b4fc9', acth: '#2f79c2', cortisol: '#d9820f' };
const INK = '#20242e';
const PAPER = '#f4f1e8';
const NERVE = '#c79a00';

type P = [number, number];
const DOWN: P[] = [[193, 104], [168, 128], [134, 156], [122, 210], [126, 262], [146, 300]];
const UP: P[] = [[254, 300], [274, 262], [278, 210], [266, 156], [232, 128], [207, 104]];
const smooth = (p: P[], u: number): P => {
  const q = Math.min(0.9999, Math.max(0, u)) * (p.length - 1);
  const i = Math.floor(q);
  const f = q - i;
  const g = (k: number) => p[Math.min(p.length - 1, Math.max(0, k))];
  const [a, b, d, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
  const at = (k: 0 | 1) => 0.5 * (2 * b[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * f * f + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * f ** 3);
  return [at(0), at(1)];
};
const line = (c: CanvasRenderingContext2D, p: P[]) => {
  c.beginPath();
  for (let i = 0; i <= 40; i++) {
    const [x, y] = smooth(p, i / 40);
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  }
};
/** A stream of up to `most` dots; the last one fades in, so that nothing jumps */
function stream(c: CanvasRenderingContext2D, level: number, most: number, colour: string, r: number, at: (i: number, u: number) => P, time: number, speed: number) {
  const n = Math.min(1, Math.max(0, level)) * most;
  for (let i = 0; i < Math.ceil(n); i++) {
    const u = (i * 0.618 + time * speed) % 1;
    const [x, y] = at(i, u);
    c.globalAlpha = Math.min(1, n - i) * Math.min(1, u * 12, (1 - u) * 12);
    c.fillStyle = colour;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
}

/** Draws the person into a 400 x 480 frame; `time` in seconds only moves the dots, `fs` is the size of the letters */
export function drawStressBody(c: CanvasRenderingContext2D, s: Show, time: number, fs = 14): void {
  c.save();
  c.fillStyle = PAPER;
  c.fillRect(0, 0, BODY_W, BODY_H);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  // The outline: head, neck, shoulders, chest, hips, and arms that end at the frame
  c.fillStyle = '#e6dccb';
  c.strokeStyle = '#c9bca4';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(180, 112);
  c.bezierCurveTo(178, 134, 160, 138, 134, 144);
  c.bezierCurveTo(98, 152, 92, 178, 88, 220);
  c.lineTo(76, 380);
  c.lineTo(100, 382);
  c.lineTo(112, 236);
  c.bezierCurveTo(118, 280, 118, 320, 110, 372);
  c.bezierCurveTo(104, 410, 104, 440, 104, 481);
  c.lineTo(296, 481);
  c.bezierCurveTo(296, 440, 296, 410, 290, 372);
  c.bezierCurveTo(282, 320, 282, 280, 288, 236);
  c.lineTo(300, 382);
  c.lineTo(324, 380);
  c.lineTo(312, 220);
  c.bezierCurveTo(308, 178, 302, 152, 266, 144);
  c.bezierCurveTo(240, 138, 222, 134, 220, 112);
  c.closePath();
  c.fill();
  c.stroke();
  c.beginPath();
  c.ellipse(200, 64, 47, 57, 0, 0, 7);
  c.fill();
  c.stroke();
  // Blood vessels
  for (const p of [DOWN, UP]) {
    c.strokeStyle = '#e3b7ad';
    c.lineWidth = 15;
    line(c, p);
    c.stroke();
    c.strokeStyle = '#efd3ca';
    c.lineWidth = 10;
    line(c, p);
    c.stroke();
  }
  // Brain
  const al = s.alarm ?? 0;
  c.fillStyle = mix('#e2b6a5', '#f08c6c', al);
  c.strokeStyle = '#a5654f';
  c.lineWidth = 1.8;
  c.beginPath();
  c.ellipse(200, 50, 38, 32, 0, 0, 7);
  c.fill();
  c.stroke();
  for (const [x, y, r, a] of [[180, 40, 9, 0.4], [200, 32, 10, 0.2], [219, 42, 9, -0.2], [177, 58, 8, 0.6], [223, 60, 8, -0.8]]) {
    c.beginPath();
    c.arc(x, y, r, a, a + 3);
    c.stroke();
  }
  // Spinal cord and the nerves to heart and adrenal gland
  c.strokeStyle = '#ded2a2';
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(200, 84);
  c.lineTo(200, 268);
  c.stroke();
  const wires: P[][] = [[[200, 186], [210, 190], [222, 196]], [[200, 250], [178, 262], [160, 296]], [[200, 250], [222, 262], [240, 296]]];
  c.strokeStyle = '#d3bf6e';
  c.lineWidth = 3;
  for (const p of wires) {
    line(c, p);
    c.stroke();
  }
  const nv = s.nerve ?? 0;
  if (nv > 0.01) {
    c.strokeStyle = withAlpha(NERVE, 0.35 + 0.65 * nv);
    c.lineWidth = 4;
    for (const p of wires) {
      line(c, p);
      c.stroke();
    }
    stream(c, nv, 7, NERVE, 4.5, (_i, u) => [200, 92 + u * 172], time, 1.3);
  }
  // Heart
  const beat = Math.max(0, Math.sin(time * ((s.heart ?? 65) / 60) * 2 * Math.PI)) ** 3;
  c.save();
  c.translate(226, 200);
  c.scale(1 + 0.13 * beat, 1 + 0.13 * beat);
  c.fillStyle = mix('#b65a66', '#e0253c', Math.min(1, ((s.heart ?? 65) - 65) / 50));
  c.beginPath();
  c.moveTo(0, 20);
  c.bezierCurveTo(-28, 0, -18, -24, 0, -10);
  c.bezierCurveTo(18, -24, 28, 0, 0, 20);
  c.fill();
  c.restore();
  // Kidneys with the adrenal glands on top
  for (const m of [-1, 1]) {
    c.save();
    c.translate(200 + m * 54, 344);
    c.scale(m, 1);
    c.fillStyle = '#a3594c';
    c.beginPath();
    c.moveTo(-6, -26);
    c.bezierCurveTo(22, -32, 24, 30, 0, 30);
    c.bezierCurveTo(-18, 30, -16, 14, -8, 4);
    c.bezierCurveTo(-14, -8, -20, -22, -6, -26);
    c.fill();
    c.fillStyle = mix('#e9c787', HORMONE.cortisol, Math.min(1, (s.cortisol ?? 0) * 1.1));
    c.strokeStyle = '#8a6a30';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(-22, -22);
    c.quadraticCurveTo(-4, -64, 18, -26);
    c.quadraticCurveTo(-2, -38, -22, -22);
    c.fill();
    c.stroke();
    c.fillStyle = mix('#c4868c', HORMONE.adrenaline, Math.min(1, (s.adrenaline ?? 0) * 1.5));
    c.beginPath();
    c.moveTo(-12, -31);
    c.quadraticCurveTo(-3, -50, 9, -34);
    c.quadraticCurveTo(-2, -40, -12, -31);
    c.fill();
    c.restore();
  }
  // Hypothalamus and pituitary gland
  c.fillStyle = mix('#cdb7ea', HORMONE.crh, s.crh ?? 0);
  c.strokeStyle = '#5b3a99';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(200, 71, 13, 7.5, 0, 0, 7);
  c.fill();
  c.stroke();
  c.fillStyle = mix('#a9c8e6', HORMONE.acth, s.acth ?? 0);
  c.strokeStyle = '#1f558c';
  c.beginPath();
  c.ellipse(200, 95, 8, 7, 0, 0, 7);
  c.fill();
  c.stroke();
  stream(c, s.crh ?? 0, 5, HORMONE.crh, 2.6, (i, u) => [197 + (i % 3) * 3, 78 + u * 11], time, 0.9);
  // Hormones in the blood
  stream(c, s.acth ?? 0, 16, HORMONE.acth, 3.6, (i, u) => wobble(smooth(DOWN, u), i), time, 0.16);
  stream(c, s.cortisol ?? 0, 22, HORMONE.cortisol, 4, (i, u) => wobble(smooth(UP, u), i), time, 0.13);
  stream(c, s.adrenaline ?? 0, 22, HORMONE.adrenaline, 3.4, (i, u) => wobble(smooth(i % 2 ? UP : DOWN, i % 2 ? u : 1 - u), i), time, 0.45);
  // The brake
  const br = s.brake ?? 0;
  if (br > 0.02) {
    c.strokeStyle = withAlpha(HORMONE.cortisol, 0.25 + 0.75 * br);
    c.lineWidth = 1.5 + 4.5 * br;
    for (const [x, y] of [[214, 71], [209, 96]]) {
      c.beginPath();
      c.moveTo(x + 7, y - 7);
      c.lineTo(x + 7, y + 7);
      c.stroke();
    }
  }
  // One cell of the body, much too large
  if (s.genes !== undefined) {
    c.fillStyle = '#d5e4dc';
    c.strokeStyle = '#6d9684';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(200, 432, 48, 32, 0, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = mix('#b8cfc4', '#5a9c80', s.genes);
    c.beginPath();
    c.ellipse(200, 432, 21, 16, 0, 0, 7);
    c.fill();
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    for (const k of [0, Math.PI]) {
      c.beginPath();
      for (let i = 0; i <= 16; i++) c.lineTo(186 + i * 1.75, 432 + Math.sin(i * 0.8 + k) * 5);
      c.stroke();
    }
    stream(c, s.genes, 8, '#2f7d5f', 3, (i, u) => [200 + Math.cos(i * 2.4) * (18 + 25 * u), 432 + Math.sin(i * 2.4) * (13 + 15 * u)], time, 0.25);
  }
  if (s.broken) {
    c.strokeStyle = '#d1002c';
    c.lineWidth = 4;
    c.beginPath();
    if (s.broken === 'pituitary') c.arc(200, 95, 19, 0, 7);
    if (s.broken === 'adrenal') c.arc(146, 308, 29, 0, 7);
    if (s.broken === 'adrenal' || s.broken === 'one-adrenal') {
      c.moveTo(283, 308);
      c.arc(254, 308, 29, 0, 7);
    }
    c.stroke();
    if (s.broken === 'medicine') {
      c.save();
      c.translate(338, 232);
      c.rotate(-0.5);
      c.lineWidth = 2;
      c.fillStyle = '#ffffff';
      roundRect(c, -22, -9, 44, 18, 9);
      c.fill();
      c.strokeStyle = '#d1002c';
      c.stroke();
      c.fillStyle = HORMONE.cortisol;
      roundRect(c, -22, -9, 22, 18, 9);
      c.fill();
      c.restore();
    }
  }
  // Labels with their lines
  const where: Record<Spot, [number, number, number, number, 'left' | 'right']> = {
    hypothalamus: [187, 71, 118, 58, 'right'],
    pituitary: [208, 96, 282, 88, 'left'],
    cord: [196, 158, 88, 128, 'right'],
    heart: [243, 194, 322, 176, 'left'],
    medulla: [251, 305, 326, 288, 'left'],
    cortex: [130, 316, 70, 412, 'left'],
    cell: [245, 424, 304, 414, 'left'],
  };
  c.font = `600 ${fs}px system-ui, sans-serif`;
  for (const [k, name] of Object.entries(s.labels ?? {}) as [Spot, string][]) {
    const [x, y, tx, ty, side] = where[k];
    c.strokeStyle = '#8d8878';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(k === 'cortex' ? tx : tx + (side === 'left' ? -4 : 4), k === 'cortex' ? ty - fs : ty - fs * 0.3);
    c.stroke();
    c.textAlign = k === 'cortex' ? 'center' : side;
    c.fillStyle = INK;
    name.split('|').forEach((q, i) => c.fillText(q, tx, ty + i * fs * 1.15));
  }
  c.textAlign = 'left';
  c.restore();
}
const wobble = ([x, y]: P, i: number): P => [x + Math.sin(i * 7.3) * 3.4, y + Math.cos(i * 5.1) * 3.4];
export function mix(a: string, b: string, f: number): string {
  const p = (q: string) => [1, 3, 5].map((i) => parseInt(q.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  const g = Math.min(1, Math.max(0, f));
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * g).toString(16).padStart(2, '0')).join('')}`;
}
