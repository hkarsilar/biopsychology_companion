import { roundRect } from '../shared/canvas';
import type { Thing } from './model';

/** The kitchen, 640 × 430. Everything is drawn from the point of view of the person at the table. */
export const KW = 640;
export const KH = 430;
/** Middle and radius of each thing, for the ring around it */
export const PLACE: Record<Thing, [number, number, number]> = {
  mug: [318, 268, 48],
  friend: [140, 108, 66],
  ball: [470, 112, 34],
  spoon: [176, 303, 46],
  bowls: [492, 272, 74],
  cat: [560, 384, 56],
  light: [320, 40, 30],
};

export function kitchen(c: CanvasRenderingContext2D, o: { ball: number | null; mugLift: number; cat: boolean }): void {
  // Wall, window, floor
  c.fillStyle = '#d9cfbd';
  c.fillRect(0, 0, KW, KH);
  c.fillStyle = '#cabda6';
  for (let x = 0; x < KW; x += 40) c.fillRect(x, 0, 1.5, 230);
  c.fillStyle = '#f6f1e6';
  roundRect(c, 48, 22, 184, 176, 6);
  c.fill();
  const sky = c.createLinearGradient(0, 30, 0, 190);
  sky.addColorStop(0, '#8cc3e6');
  sky.addColorStop(1, '#d6ecf2');
  c.fillStyle = sky;
  c.fillRect(58, 32, 164, 156);
  c.fillStyle = '#8fb97d';
  c.fillRect(58, 160, 164, 28);
  // The friend
  c.fillStyle = '#446c9b';
  c.beginPath();
  c.ellipse(140, 198, 52, 42, 0, Math.PI, 0);
  c.fill();
  c.fillStyle = '#c98f6a';
  c.fillRect(129, 134, 22, 24);
  c.beginPath();
  c.ellipse(140, 110, 29, 36, 0, 0, 7);
  c.fill();
  c.fillStyle = '#3a271d';
  c.beginPath();
  c.ellipse(140, 86, 32, 20, 0, Math.PI, 0);
  c.fill();
  c.beginPath();
  c.ellipse(140, 134, 21, 14, 0, 0, Math.PI);
  c.fill();
  c.fillStyle = '#c98f6a';
  c.beginPath();
  c.ellipse(140, 128, 13, 6, 0, 0, 7);
  c.fill();
  c.strokeStyle = '#3a271d';
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(140, 124, 8, 0.25, Math.PI - 0.25);
  c.stroke();
  for (const m of [-1, 1]) {
    c.beginPath();
    c.arc(140 + m * 11, 108, 7.5, 0, 7);
    c.stroke();
    c.beginPath();
    c.arc(140 + m * 11, 108, 2.4, 0, 7);
    c.fillStyle = '#2b1d16';
    c.fill();
  }
  c.beginPath();
  c.moveTo(136, 108);
  c.lineTo(144, 108);
  c.stroke();
  c.fillStyle = '#f6f1e6';
  c.fillRect(137, 32, 0.01, 1);
  c.strokeStyle = '#f6f1e6';
  c.lineWidth = 6;
  c.strokeRect(58, 32, 164, 156);
  // A shelf
  c.fillStyle = '#9b7450';
  c.fillRect(300, 128, 120, 8);
  for (const [x, h, col] of [[312, 40, '#6d8f5a'], [332, 48, '#b5533c'], [351, 36, '#d2a245'], [370, 44, '#4f6f95'], [392, 30, '#8a5a7a']] as const) {
    c.fillStyle = col;
    c.fillRect(x, 128 - h, 16, h);
  }
  // Floor and table
  c.fillStyle = '#8c8f98';
  c.fillRect(0, 226, KW, KH);
  c.fillStyle = '#7f828c';
  for (let i = 0; i < 8; i++) c.fillRect(i * 90 - 20, 226, 2, 220);
  c.fillStyle = '#b98a5c';
  c.beginPath();
  c.moveTo(70, 236);
  c.lineTo(580, 236);
  c.lineTo(626, 338);
  c.lineTo(22, 338);
  c.fill();
  c.fillStyle = '#94693f';
  c.fillRect(22, 338, 604, 12);
  // Two spoons
  for (const [x, col] of [[158, '#3c9a57'], [194, '#c9ccd4']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, 284, 9, 14, 0, 0, 7);
    c.fill();
    roundRect(c, x - 3, 294, 6, 38, 3);
    c.fill();
  }
  // Two bowls
  for (const [x, r] of [[452, 32], [528, 41]] as const) {
    c.fillStyle = '#e8eef2';
    c.beginPath();
    c.ellipse(x, 262, r, r * 0.86, 0, 0, Math.PI);
    c.fill();
    c.fillStyle = '#c7d2da';
    c.beginPath();
    c.ellipse(x, 262, r, r * 0.28, 0, 0, 7);
    c.fill();
    c.strokeStyle = '#5a88a8';
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(x, 268, r * 0.98, r * 0.6, 0, 0.35, Math.PI - 0.35);
    c.stroke();
  }
  // The mug
  c.save();
  c.translate(0, -o.mugLift * 70);
  c.strokeStyle = '#b3352b';
  c.lineWidth = 8;
  c.beginPath();
  c.arc(352, 266, 14, -Math.PI / 2, Math.PI / 2);
  c.stroke();
  c.fillStyle = '#c8402f';
  roundRect(c, 288, 236, 58, 62, 8);
  c.fill();
  c.fillStyle = '#a02f23';
  c.beginPath();
  c.ellipse(317, 238, 29, 7, 0, 0, 7);
  c.fill();
  c.strokeStyle = '#5b130c';
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(302, 242);
  c.lineTo(306, 254);
  c.lineTo(301, 264);
  c.lineTo(307, 276);
  c.stroke();
  c.restore();
  // The cat
  if (o.cat) {
    const [x, y] = [560, 392];
    c.fillStyle = '#2f3440';
    c.beginPath();
    c.ellipse(x, y, 46, 22, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(x - 38, y - 12, 16, 0, 7);
    c.fill();
    for (const m of [-1, 1]) {
      c.beginPath();
      c.moveTo(x - 38 + m * 5, y - 24);
      c.lineTo(x - 38 + m * 13, y - 36);
      c.lineTo(x - 38 + m * 15, y - 18);
      c.fill();
    }
    c.strokeStyle = '#2f3440';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x + 40, y + 4);
    c.quadraticCurveTo(x + 66, y + 14, x + 62, y - 14);
    c.stroke();
    c.lineCap = 'butt';
    c.strokeStyle = '#e9eef8';
    c.lineWidth = 1.6;
    for (const m of [-1, 1]) {
      c.beginPath();
      c.arc(x - 38 + m * 6, y - 13, 3.4, 0.2, Math.PI - 0.2);
      c.stroke();
    }
  }
  if (o.ball !== null) {
    const [x, y] = ballAt(o.ball);
    c.fillStyle = '#f0c43c';
    c.beginPath();
    c.arc(x, y, 17, 0, 7);
    c.fill();
    c.strokeStyle = '#a17c10';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x - 12, y - 6, 17, -0.4, 1.3);
    c.stroke();
  }
}
/** The ball flies in from the right; t from 0 to 1 */
export const ballAt = (t: number): [number, number] => [KW - 40 - 260 * t, 70 + 40 * Math.sin(t * Math.PI) * -0.6 + 150 * t * t];

/** Your own right hand, from below. `open` is the gap between finger and thumb in pixels. */
export function hand(c: CanvasRenderingContext2D, x: number, y: number, open: number): void {
  c.lineCap = 'round';
  c.strokeStyle = '#3f6fa8';
  c.lineWidth = 62;
  c.beginPath();
  c.moveTo(x + 150, y + 260);
  c.lineTo(x + 66, y + 118);
  c.stroke();
  c.strokeStyle = '#d8a27c';
  c.lineWidth = 46;
  c.beginPath();
  c.moveTo(x + 58, y + 104);
  c.lineTo(x + 30, y + 62);
  c.stroke();
  // Back of the hand, then three curled fingers, then thumb and finger with the gap between them
  const px = x + 24;
  const py = y + 52;
  for (const [col, extra] of [['#8f6245', 3], ['#d8a27c', 0]] as const) {
    c.strokeStyle = col;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 44 + extra;
    c.beginPath();
    c.moveTo(px + 8, py + 10);
    c.lineTo(px + 2, py + 2);
    c.stroke();
    for (const [m, lw, up] of [[-1, 19, 6], [1, 18, 0]] as const) {
      c.lineWidth = lw + extra;
      const tx = x + m * (open * 0.5 + 9);
      c.beginPath();
      c.moveTo(px + m * 10, py);
      c.lineTo(x + m * (open * 0.5 + 15) + (m < 0 ? -2 : 4), y + 24);
      c.lineTo(tx, y - up);
      c.stroke();
    }
  }
  c.strokeStyle = '#8f6245';
  c.lineWidth = 1.6;
  for (const k of [0, 1, 2]) {
    c.beginPath();
    c.arc(px + 6 + k * 9, py + 6 + k * 7, 9, 2.6, 4.6);
    c.stroke();
  }
  c.lineCap = 'butt';
  c.lineJoin = 'miter';
}
