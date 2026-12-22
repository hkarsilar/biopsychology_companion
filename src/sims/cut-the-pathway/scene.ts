import { capyWalk } from '../shared/capy-walk';
import { rng, roundRect } from '../shared/canvas';
import { sees, type Cuts, type Side } from './model';

/** What a cyclist sees: 180 × 120 degrees, 4 pixels for each. */
export const SW = 720;
export const SH = 480;
const px = (x: number) => (x + 90) * 4;
const py = (y: number) => (55 - y) * 4;

/** Things in the scene, and where they are in degrees */
export const THINGS: { at: [number, number]; name: string }[] = [
  { at: [-73, -9], name: 'the scooter that overtakes you' },
  { at: [-25, 21], name: 'the tower' },
  { at: [-29, -25], name: 'the capybara' },
  { at: [24, 21], name: 'the red light' },
  { at: [27, -27], name: 'the post' },
  { at: [74, -10], name: 'the car door' },
];
export const missing = (cuts: Cuts, open: Side[]): string[] => THINGS.filter((q) => !open.some((e) => sees(e, q.at[0], q.at[1], cuts))).map((q) => q.name);

export function street(): HTMLCanvasElement {
  const cv = Object.assign(document.createElement('canvas'), { width: SW, height: SH });
  const c = cv.getContext('2d')!;
  const r = rng(7);
  const sky = c.createLinearGradient(0, 0, 0, py(0));
  sky.addColorStop(0, '#7fb6dd');
  sky.addColorStop(1, '#f3e3c6');
  c.fillStyle = sky;
  c.fillRect(0, 0, SW, SH);
  c.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [x, y, s] of [[-60, 40, 1.2], [4, 34, 0.9], [52, 44, 1.3]]) {
    for (const [dx, dy, q] of [[-22, 4, 15], [0, -4, 21], [22, 3, 16]]) {
      c.beginPath();
      c.arc(px(x) + dx * s, py(y) + dy * s, q * s, 0, 7);
      c.fill();
    }
  }
  // The tower
  const tx = px(-25);
  c.fillStyle = '#b99a72';
  c.fillRect(tx - 24, py(16), 48, py(0) - py(16));
  c.fillStyle = '#c8ab84';
  c.fillRect(tx - 19, py(27), 38, py(16) - py(27));
  c.fillStyle = '#a98a63';
  c.fillRect(tx - 13, py(35), 26, py(27) - py(35));
  c.fillStyle = '#5b7f78';
  c.beginPath();
  c.moveTo(tx - 13, py(35));
  c.lineTo(tx, py(49));
  c.lineTo(tx + 13, py(35));
  c.fill();
  c.fillStyle = '#6d5337';
  for (const [y, w, h] of [[10, 9, 22], [23, 7, 17], [32, 6, 13]]) for (const m of [-1, 1]) c.fillRect(tx + m * 9 - w / 2, py(y), w, h);
  c.fillStyle = '#f7f2e4';
  c.beginPath();
  c.arc(tx, py(18.6), 8, 0, 7);
  c.fill();
  c.strokeStyle = '#4a3a28';
  c.lineWidth = 1.6;
  c.stroke();
  c.beginPath();
  c.moveTo(tx, py(18.6) - 5);
  c.lineTo(tx, py(18.6));
  c.lineTo(tx + 4, py(18.6) + 2);
  c.stroke();
  // Houses on both sides, smaller towards the middle
  const wall = ['#a3553f', '#c98d5a', '#7f4638', '#d3a877', '#8f5f4a', '#b7734f'];
  for (const m of [-1, 1]) {
    let a = 96;
    let i = m < 0 ? 0 : 3;
    while (a > 9) {
      const b = Math.max(8, a * 0.72);
      const [xa, xb] = [px(m * a), px(m * b)];
      const top = (d: number) => py(d * 0.52 + (i % 2) * 2.5);
      const foot = (d: number) => py(-d * 0.24);
      c.fillStyle = wall[i % wall.length];
      c.beginPath();
      c.moveTo(xa, foot(a));
      c.lineTo(xa, top(a));
      c.lineTo((xa + xb) / 2, Math.min(top(a), top(b)) - (a - b) * 2.1);
      c.lineTo(xb, top(b));
      c.lineTo(xb, foot(b));
      c.fill();
      c.strokeStyle = 'rgba(40,20,10,0.35)';
      c.lineWidth = 1.2;
      c.stroke();
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 2; col++) {
          const u = 0.2 + col * 0.42;
          const d = a + (b - a) * u;
          const d2 = a + (b - a) * (u + 0.2);
          const y0 = (q: number) => top(q) + (foot(q) - top(q)) * (0.1 + row * 0.3);
          const y1 = (q: number) => top(q) + (foot(q) - top(q)) * (0.29 + row * 0.3);
          c.fillStyle = r() < 0.3 ? '#ffe4a0' : '#e9f1f5';
          c.beginPath();
          c.moveTo(px(m * d), y0(d));
          c.lineTo(px(m * d2), y0(d2));
          c.lineTo(px(m * d2), y1(d2));
          c.lineTo(px(m * d), y1(d));
          c.fill();
        }
      a = b;
      i++;
    }
  }
  // Pavement, street and the red cycle path
  c.fillStyle = '#b9b4aa';
  c.beginPath();
  c.moveTo(px(-8), py(-1));
  c.lineTo(px(8), py(-1));
  c.lineTo(px(96), py(-23));
  c.lineTo(SW, SH);
  c.lineTo(0, SH);
  c.lineTo(px(-96), py(-23));
  c.fill();
  c.fillStyle = '#6f7178';
  c.beginPath();
  c.moveTo(px(-2.5), py(-1));
  c.lineTo(px(2.5), py(-1));
  c.lineTo(px(66), SH);
  c.lineTo(px(-66), SH);
  c.fill();
  c.fillStyle = '#a4473a';
  c.beginPath();
  c.moveTo(px(-0.9), py(-1));
  c.lineTo(px(1), py(-1));
  c.lineTo(px(24), SH);
  c.lineTo(px(-20), SH);
  c.fill();
  c.strokeStyle = '#f2efe6';
  c.setLineDash([16, 12]);
  c.lineWidth = 3;
  for (const [a, b] of [[-0.9, -20], [1, 24]]) {
    c.beginPath();
    c.moveTo(px(a), py(-1));
    c.lineTo(px(b), SH);
    c.stroke();
  }
  c.setLineDash([]);
  // Somebody cycling ahead
  c.strokeStyle = '#23262e';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(px(0), py(-9));
  c.lineTo(px(0), py(-4));
  c.stroke();
  c.fillStyle = '#e6b422';
  roundRect(c, px(0) - 7, py(1.5), 14, 21, 5);
  c.fill();
  c.fillStyle = '#5a3d2b';
  c.beginPath();
  c.arc(px(0), py(3), 5.5, 0, 7);
  c.fill();
  // The traffic light
  const lx = px(24);
  c.fillStyle = '#33363d';
  c.fillRect(lx - 2.5, py(18), 5, py(-9) - py(18));
  roundRect(c, lx - 12, py(27), 24, 52, 6);
  c.fill();
  for (const [i, col] of [[0, '#ff3b30'], [1, '#574a1c'], [2, '#1f4a2c']] as const) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(lx, py(27) + 10 + i * 16, 6.6, 0, 7);
    c.fill();
  }
  c.strokeStyle = 'rgba(255,90,80,0.5)';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(lx, py(27) + 10, 10, 0, 7);
  c.stroke();
  // A red and white post
  const bx = px(27);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i % 2 ? '#f4f1ea' : '#c8372c';
    c.fillRect(bx - 8, py(-20) + i * 13, 16, 13);
  }
  c.fillStyle = '#c8372c';
  c.beginPath();
  c.arc(bx, py(-20), 8, Math.PI, 0);
  c.fill();
  // The capybara that crosses
  c.save();
  capyWalk(c, px(-29), py(-32), 92, { step: 0.2, walk: 1, graze: 0, scratch: 0, t: 0.4 });
  c.restore();
  // A scooter from behind on the left
  const sx = px(-73);
  const sy = py(-12);
  c.fillStyle = '#22252c';
  c.beginPath();
  c.arc(sx + 20, sy + 40, 14, 0, 7);
  c.arc(sx - 34, sy + 40, 14, 0, 7);
  c.fill();
  c.fillStyle = '#2f9c8f';
  roundRect(c, sx - 42, sy + 8, 50, 24, 9);
  c.fill();
  c.beginPath();
  c.moveTo(sx + 6, sy + 34);
  c.lineTo(sx + 26, sy + 30);
  c.lineTo(sx + 16, sy - 14);
  c.lineTo(sx + 8, sy - 12);
  c.fill();
  c.fillStyle = '#3d4a75';
  roundRect(c, sx - 26, sy - 34, 24, 44, 9);
  c.fill();
  c.fillStyle = '#f0c43c';
  c.beginPath();
  c.arc(sx - 12, sy - 46, 13, 0, 7);
  c.fill();
  // A parked car with an open door on the right
  const cx = px(76);
  const cy = py(-14);
  c.fillStyle = '#3f6ea8';
  roundRect(c, cx - 34, cy - 20, 110, 48, 12);
  c.fill();
  c.fillStyle = '#c9dcea';
  roundRect(c, cx - 14, cy - 44, 80, 30, 9);
  c.fill();
  c.fillStyle = '#22252c';
  c.beginPath();
  c.arc(cx - 6, cy + 28, 14, 0, 7);
  c.fill();
  c.fillStyle = '#2f5688';
  c.beginPath();
  c.moveTo(cx - 22, cy - 16);
  c.lineTo(cx - 66, cy - 6);
  c.lineTo(cx - 66, cy + 34);
  c.lineTo(cx - 22, cy + 22);
  c.fill();
  c.fillStyle = '#dbe8f2';
  c.beginPath();
  c.moveTo(cx - 24, cy - 40);
  c.lineTo(cx - 62, cy - 30);
  c.lineTo(cx - 62, cy - 8);
  c.lineTo(cx - 24, cy - 17);
  c.fill();
  // Your own handlebar
  c.strokeStyle = '#1e2026';
  c.lineWidth = 11;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(px(-23), py(-58));
  c.quadraticCurveTo(px(-10), py(-53), px(0), py(-56));
  c.quadraticCurveTo(px(10), py(-53), px(23), py(-58));
  c.stroke();
  c.fillStyle = '#d8dce4';
  c.beginPath();
  c.arc(px(-10), py(-57), 9, 0, 7);
  c.fill();
  return cv;
}
