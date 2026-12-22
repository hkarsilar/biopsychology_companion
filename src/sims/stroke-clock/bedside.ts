/** The patient at the bedside: both arms and legs held up, a smile, a sentence, and what the patient sees. */
import { clamp } from '../shared/kit';
import { roundRect } from '../shared/canvas';
import type { Hemi } from './model';

const FUR = '#a8724e';
const EDGE = '#6f452e';
const PALE = '#c4956f';
const GOWN = '#7fb3c8';
const GOWN_EDGE = '#3f6f86';

/** How much of each job is lost, 0 to 1 */
export type Lost = Record<string, number>;

export function sentence(lost: Lost, side: Hemi): string {
  const { speak = 0, understand = 0, start = 0, notice = 0 } = lost;
  if (start > 0.6) return '…';
  if (speak > 0.6 && understand > 0.6) return 'Tan… tan…';
  if (speak > 0.6) return 'Tea… kettle… floor.';
  if (understand > 0.6) return 'I was plinning the kettle to the spoons, you know?';
  if (speak > 0.22 || understand > 0.22) return 'I made… the… the hot thing. Tea!';
  if (side === 'right' && notice > 0.5) return 'My left arm? It is fine. Why do you ask?';
  return 'I was making tea when it began.';
}

export interface Colors {
  text: string;
  muted: string;
  surface: string;
  border: string;
  bg: string;
  font: string;
}

export function drawBedside(ctx: CanvasRenderingContext2D, w: number, h: number, lost: Lost, side: Hemi, t: number, c: Colors): void {
  const s = Math.min(w / 5.6, h / 3.75);
  const other = side === 'left' ? -1 : 1; // a stroke on the left hits the patient's right, which is on the left of the picture
  const l = (id: string) => clamp((lost[id] ?? 0) * 1.25 - 0.12, 0, 1);
  ctx.save();
  ctx.translate(w * 0.5 - 0.72 * s, h * 0.36);
  ctx.scale(s, s);
  ctx.lineCap = ctx.lineJoin = 'round';
  const sway = Math.sin(t * 1.7) * 0.012;

  // Bed
  ctx.fillStyle = c.surface;
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 0.03;
  roundRect(ctx, -1.75, 1.42, 3.5, 0.34, 0.12);
  ctx.fill();
  ctx.stroke();

  // Legs, held up: a weak one sinks
  for (const e of [-1, 1]) {
    const weak = e === other ? l('leg') : 0;
    const y = 1.5 + weak * 0.62 + (weak ? sway * 2 : sway);
    limb(ctx, [[e * 0.36, 1.32], [e * 0.52, 1.42 + weak * 0.2], [e * 0.62, y + 0.12]], 0.34, FUR, EDGE);
    ctx.fillStyle = '#5a3a28';
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(e * 0.63, y + 0.2, 0.2, 0.24, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
  }

  // Arms, held out to the sides
  for (const e of [-1, 1]) {
    const weak = e === other ? l('arm') : 0;
    const a = -0.16 + weak * 1.35 + (weak > 0.05 ? sway * 3 : sway);
    const [sx, sy] = [e * 0.52, 0.72];
    const [ex, ey] = [sx + e * Math.cos(a) * 0.62, sy + Math.sin(a) * 0.62];
    const b = a + weak * 0.15 - 0.05;
    const [hx, hy] = [ex + e * Math.cos(b) * 0.52, ey + Math.sin(b) * 0.52];
    limb(ctx, [[sx, sy], [ex, ey], [hx, hy]], 0.25, FUR, EDGE);
    limb(ctx, [[sx, sy], [sx + (ex - sx) * 0.72, sy + (ey - sy) * 0.72]], 0.36, GOWN, GOWN_EDGE);
    ctx.fillStyle = '#5a3a28';
    ctx.beginPath();
    ctx.ellipse(hx, hy, 0.15, 0.13, b * e, 0, 7);
    ctx.fill();
  }

  // Body
  ctx.fillStyle = GOWN;
  ctx.strokeStyle = GOWN_EDGE;
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.moveTo(-0.5, 0.5);
  ctx.bezierCurveTo(-0.72, 0.75, -0.76, 1.2, -0.68, 1.46);
  ctx.lineTo(0.68, 1.46);
  ctx.bezierCurveTo(0.76, 1.2, 0.72, 0.75, 0.5, 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head
  for (const e of [-1, 1]) {
    ctx.fillStyle = EDGE;
    ctx.beginPath();
    ctx.ellipse(e * 0.42, -0.62, 0.12, 0.15, e * 0.35, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = FUR;
  ctx.strokeStyle = EDGE;
  ctx.beginPath();
  ctx.moveTo(0, -0.68);
  ctx.bezierCurveTo(0.36, -0.7, 0.56, -0.6, 0.58, -0.25);
  ctx.bezierCurveTo(0.6, 0.1, 0.56, 0.28, 0.5, 0.46);
  ctx.bezierCurveTo(0.43, 0.68, 0.2, 0.7, 0, 0.7);
  ctx.bezierCurveTo(-0.2, 0.7, -0.43, 0.68, -0.5, 0.46);
  ctx.bezierCurveTo(-0.56, 0.28, -0.6, 0.1, -0.58, -0.25);
  ctx.bezierCurveTo(-0.56, -0.6, -0.36, -0.7, 0, -0.68);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALE;
  ctx.beginPath();
  ctx.ellipse(0, 0.36, 0.42, 0.31, 0, 0, 7);
  ctx.fill();
  const face = l('face');
  // Eyes: the forehead and eyes get orders from both hemispheres, so they stay even
  const away = (lost.notice ?? 0) > 0.5 ? -other * 0.045 : 0;
  for (const e of [-1, 1]) {
    ctx.fillStyle = '#fbf6ee';
    ctx.beginPath();
    ctx.ellipse(e * 0.32, -0.23, 0.13, 0.11, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#2a1810';
    ctx.beginPath();
    ctx.arc(e * 0.32 + away, -0.22, 0.075, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffffdd';
    ctx.beginPath();
    ctx.arc(e * 0.32 + away - 0.025, -0.25, 0.016, 0, 7);
    ctx.fill();
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(e * 0.32 - 0.11, -0.41);
    ctx.quadraticCurveTo(e * 0.32, -0.46, e * 0.32 + 0.11, -0.41);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a2f22';
  roundRect(ctx, -0.19, 0.05, 0.38, 0.17, 0.08);
  ctx.fill();
  // Mouth: a smile, with one corner that hangs
  ctx.strokeStyle = '#3a1f16';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  const corner = (e: number) => (e === other ? 0.36 + face * 0.15 : 0.35);
  ctx.moveTo(-0.27, corner(-1));
  ctx.bezierCurveTo(-0.14, 0.47 + (other === -1 ? face * 0.02 : 0), 0.14, 0.47 + (other === 1 ? face * 0.02 : 0), 0.27, corner(1));
  ctx.stroke();
  if (face > 0.3) {
    ctx.lineWidth = 0.022;
    ctx.strokeStyle = withA(EDGE, 0.8);
    ctx.beginPath();
    ctx.moveTo(-other * 0.36, 0.22);
    ctx.quadraticCurveTo(-other * 0.4, 0.33, -other * 0.34, 0.42);
    ctx.stroke();
  }
  ctx.restore();

  // Speech
  const size = clamp(s * 0.155, 11, 15);
  ctx.font = `600 ${size}px ${c.font}`;
  const say = sentence(lost, side);
  const [bx, bw] = [w * 0.5 + 0.12 * s, Math.min(w * 0.5 - 0.12 * s - 8, 2.5 * s)];
  const lines = wrap(ctx, `“${say}”`, bw - 1.6 * size);
  const bh = lines.length * size * 1.3 + size;
  ctx.fillStyle = c.surface;
  ctx.strokeStyle = c.border;
  ctx.lineWidth = 1.5;
  roundRect(ctx, bx, 8, bw, bh, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = c.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  lines.forEach((line, i) => ctx.fillText(line, bx + size * 0.8, 8 + size * 1.12 + i * size * 1.3));

  // What the patient sees, through both eyes
  const r = 0.62 * s;
  const [vx, vy] = [w * 0.5 + 1.9 * s, h - r - size * 2.1];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(vx, vy, r * 1.25, r, 0, 0, 7);
  ctx.clip();
  view(ctx, vx, vy, r);
  // The left half of the view goes to the right hemisphere, for both eyes
  const dark = l('see');
  if (dark > 0) {
    ctx.fillStyle = `rgba(18,20,28,${0.95 * dark})`;
    ctx.fillRect(side === 'left' ? vx : vx - r * 1.3, vy - r, r * 1.3, r * 2);
  }
  ctx.restore();
  ctx.strokeStyle = c.muted;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(vx, vy, r * 1.25, r, 0, 0, 7);
  ctx.stroke();
  ctx.fillStyle = c.muted;
  ctx.textAlign = 'center';
  ctx.font = `500 ${Math.max(10.5, size * 0.88)}px ${c.font}`;
  ctx.fillText('what the patient sees', Math.min(vx, w - ctx.measureText('what the patient sees').width / 2 - 6), h - size * 0.95);
  ctx.textBaseline = 'alphabetic';
}

const withA = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

function limb(ctx: CanvasRenderingContext2D, pts: [number, number][], width: number, fill: string, edge: string) {
  for (const [color, by] of [[edge, 0.05], [fill, 0]] as [string, number][]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width + by;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

/** A window, a table and a cup of tea */
function view(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = '#e9dcc3';
  ctx.fillRect(-1.3, -1, 2.6, 2);
  ctx.fillStyle = '#8fc6ea';
  ctx.fillRect(-0.98, -0.72, 0.72, 0.78);
  ctx.strokeStyle = '#8a6a48';
  ctx.lineWidth = 0.06;
  ctx.strokeRect(-0.98, -0.72, 0.72, 0.78);
  ctx.beginPath();
  ctx.moveTo(-0.62, -0.72);
  ctx.lineTo(-0.62, 0.06);
  ctx.stroke();
  ctx.fillStyle = '#b07a4c';
  ctx.fillRect(-1.3, 0.36, 2.6, 0.7);
  ctx.fillStyle = '#c4473e';
  roundRect(ctx, 0.22, 0.02, 0.44, 0.42, 0.09);
  ctx.fill();
  ctx.strokeStyle = '#c4473e';
  ctx.lineWidth = 0.08;
  ctx.beginPath();
  ctx.arc(0.7, 0.2, 0.12, -1.4, 1.4);
  ctx.stroke();
  ctx.fillStyle = '#4f9c62';
  for (const [a, b, k] of [[0.78, -0.62, -0.5], [0.95, -0.5, 0.4], [0.62, -0.46, -1.1]]) {
    ctx.beginPath();
    ctx.ellipse(a, b, 0.24, 0.1, k, 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  return [...out, line];
}
