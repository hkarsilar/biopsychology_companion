import { roundRect } from '../shared/canvas';
import { AVERAGE, drawFace, type Face } from '../shared/face';

/** A market square from a café table. 760 × 440. */
export const SW = 760;
export const SH = 440;

export const PEOPLE: Face[] = [
  { ...AVERAGE, skin: '#e3b594', hair: '#8d3f25', iris: '#6e8a5c', style: 'short', wide: 0.8, jaw: 1, apart: -0.8, eyes: 0.6, brow: -0.6, thick: 1.4, nose: 0.8, noseWide: 1, mouth: -0.5, smile: 0.25, beard: '#8d3f25', shirt: '#4f7d62' },
  { ...AVERAGE, skin: '#cf9a74', hair: '#2a211d', iris: '#5b3c22', style: 'bob', wide: -0.4, jaw: -0.6, apart: 0.9, eyeSize: 1.2, eyes: 0.2, brow: 0.8, nose: -1, noseWide: -0.6, mouth: 0.6, mouthWide: 0.8, lips: 1, smile: 0.8, shirt: '#3f6fa8' },
  { ...AVERAGE, skin: '#8a5b3e', hair: '#1f1815', iris: '#3c2616', style: 'curly', wide: 0.1, jaw: 0, apart: 0.1, eyeSize: -0.3, eyes: -0.6, brow: 0.2, browTilt: -1, nose: 0.4, noseWide: 0.9, mouth: -0.2, lips: 0.8, smile: 0.1, shirt: '#a2743a' },
];
const AT: [number, number, number][] = [[262, 214, 50], [404, 204, 51], [540, 216, 50]];

/** Seconds for one round of the tram, and for one cup of tea */
const TRAM = 11;
const TEA = 7;

export function square(c: CanvasRenderingContext2D, t: number, sameFace: boolean): void {
  const sky = c.createLinearGradient(0, 0, 0, 120);
  sky.addColorStop(0, '#86bbe0');
  sky.addColorStop(1, '#e8eef0');
  c.fillStyle = sky;
  c.fillRect(0, 0, SW, 180);
  // Houses
  const wall = ['#a3553f', '#d7a464', '#6f8f86', '#b9664a', '#e2c9a0', '#86505a', '#c98d5a', '#7d8fa8', '#b05a44'];
  for (let i = 0; i < 9; i++) {
    const x = i * 86 - 8;
    const top = 58 + ((i * 37) % 23);
    c.fillStyle = wall[i];
    c.beginPath();
    c.moveTo(x, 190);
    c.lineTo(x, top);
    if (i % 3 === 0) for (let k = 0; k < 4; k++) (c.lineTo(x + 10 + k * 10, top - k * 9), c.lineTo(x + 10 + k * 10, top - (k + 1) * 9));
    if (i % 3 === 1) c.quadraticCurveTo(x + 14, top - 34, x + 34, top - 38);
    c.lineTo(x + 42, top - 40);
    if (i % 3 === 0) for (let k = 3; k >= 0; k--) (c.lineTo(x + 74 - k * 10, top - (k + 1) * 9), c.lineTo(x + 74 - k * 10, top - k * 9));
    if (i % 3 === 1) (c.lineTo(x + 50, top - 38), c.quadraticCurveTo(x + 70, top - 34, x + 84, top));
    c.lineTo(x + 84, top);
    c.lineTo(x + 84, 190);
    c.fill();
    for (let row = 0; row < 3; row++)
      for (let k = 0; k < 2; k++) {
        c.fillStyle = '#f3f0e6';
        c.fillRect(x + 13 + k * 34, top + 8 + row * 34, 24, 24);
        c.fillStyle = '#50687c';
        c.fillRect(x + 15 + k * 34, top + 10 + row * 34, 20, 20);
        c.fillStyle = '#f3f0e6';
        c.fillRect(x + 24 + k * 34, top + 10 + row * 34, 2, 20);
      }
  }
  // Ground
  c.fillStyle = '#b5ada1';
  c.fillRect(0, 186, SW, SH);
  c.strokeStyle = 'rgba(80,70,60,0.22)';
  c.lineWidth = 1;
  for (let y = 200; y < 330; y += 13 + (y - 200) * 0.09) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(SW, y);
    c.stroke();
  }
  c.fillStyle = '#6d6862';
  c.fillRect(0, 221, SW, 3);
  c.fillRect(0, 230, SW, 3);
  // The tram: from left to right
  const u = (t % TRAM) / 7;
  const tx = -300 + u * 1120;
  if (u < 1) {
    c.fillStyle = '#c4352c';
    roundRect(c, tx, 138, 280, 82, 14);
    c.fill();
    c.fillStyle = '#f2ece0';
    c.fillRect(tx, 186, 280, 9);
    c.fillStyle = '#2f4354';
    for (let i = 0; i < 6; i++) {
      roundRect(c, tx + 12 + i * 44, 150, 36, 28, 4);
      c.fill();
    }
    c.fillStyle = '#20232a';
    for (const x of [44, 76, 204, 236]) {
      c.beginPath();
      c.arc(tx + x, 221, 9, 0, 7);
      c.fill();
    }
    c.strokeStyle = '#33363d';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(tx + 120, 138);
    c.lineTo(tx + 140, 122);
    c.lineTo(tx + 160, 138);
    c.stroke();
  }
  // The man with balloons
  c.strokeStyle = 'rgba(40,40,50,0.6)';
  c.lineWidth = 1.2;
  const hand: [number, number] = [116, 236];
  const balloons = [[64, 92, '#e6b422'], [98, 66, '#d8412f'], [136, 88, '#3b7fc4'], [84, 124, '#5aa552'], [124, 130, '#e07aa8']] as const;
  balloons.forEach(([x, y, col], i) => {
    const bx = x + Math.sin(t * 1.1 + i) * 5;
    c.beginPath();
    c.moveTo(...hand);
    c.quadraticCurveTo(bx + 8, (y + hand[1]) / 2, bx, y + 24);
    c.stroke();
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(bx, y, 18, 23, 0, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath();
    c.ellipse(bx - 6, y - 8, 4, 7, 0.5, 0, 7);
    c.fill();
  });
  c.fillStyle = '#33363d';
  c.fillRect(74, 288, 12, 36);
  c.fillRect(92, 288, 12, 36);
  c.fillStyle = '#5a4a74';
  roundRect(c, 68, 222, 42, 74, 14);
  c.fill();
  c.strokeStyle = '#5a4a74';
  c.lineWidth = 11;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(102, 236);
  c.lineTo(...hand);
  c.stroke();
  c.fillStyle = '#d8a582';
  c.beginPath();
  c.arc(89, 206, 15, 0, 7);
  c.fill();
  c.fillStyle = '#2f2a2a';
  c.beginPath();
  c.arc(84, 207, 1.8, 0, 7);
  c.arc(94, 207, 1.8, 0, 7);
  c.fill();
  c.fillRect(82, 212, 14, 2.5);
  c.beginPath();
  c.ellipse(89, 196, 18, 7, 0, Math.PI, 0);
  c.fill();
  c.fillRect(66, 195, 46, 3);
  // The fruit stall
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#f4efe4' : '#3e8a5a';
    c.beginPath();
    c.moveTo(618 + i * 18, 168);
    c.lineTo(636 + i * 18, 168);
    c.lineTo(640 + i * 19, 200);
    c.arc(630.5 + i * 19, 200, 9.5, 0, Math.PI);
    c.fill();
  }
  c.fillStyle = '#7a5a3c';
  c.fillRect(624, 204, 5, 92);
  c.fillRect(750, 204, 5, 92);
  c.fillStyle = '#9b7450';
  c.fillRect(618, 256, 142, 44);
  for (const [x, ripe] of [[624, true], [692, false]] as const) {
    c.fillStyle = '#c9a77c';
    c.fillRect(x, 238, 62, 26);
    for (let i = 0; i < 12; i++) {
      const bx = x + 7 + (i % 6) * 9.6;
      const by = 246 + Math.floor(i / 6) * 10;
      c.fillStyle = ripe ? '#cf2a2c' : '#7d9a3c';
      c.beginPath();
      c.moveTo(bx - 5, by - 4);
      c.quadraticCurveTo(bx, by - 8, bx + 5, by - 4);
      c.quadraticCurveTo(bx + 4, by + 5, bx, by + 7);
      c.quadraticCurveTo(bx - 4, by + 5, bx - 5, by - 4);
      c.fill();
    }
  }
  // Three people on the other side of the table
  PEOPLE.forEach((f, i) => {
    const [x, y, s] = AT[i];
    const face: Face = sameFace ? { ...AVERAGE, skin: f.skin, hair: f.hair, style: f.style, shirt: f.shirt, smile: 0 } : f;
    const fx = x + Math.sin(t * 0.7 + i * 2) * 2.5;
    const fy = y + Math.sin(t * 0.9 + i) * 1.5;
    c.fillStyle = f.shirt;
    c.fillRect(fx - 1.35 * s, fy + 2 * s, 2.7 * s, 20);
    drawFace(c, fx, fy, s, face);
  });
  // The table
  c.fillStyle = '#a87b50';
  c.beginPath();
  c.moveTo(150, 312);
  c.lineTo(690, 312);
  c.lineTo(SW + 10, SH);
  c.lineTo(-10 + 60, SH);
  c.fill();
  c.fillStyle = 'rgba(70,40,15,0.18)';
  for (let i = 0; i < 5; i++) c.fillRect(120, 330 + i * 24, 600, 2);
  // A key
  c.save();
  c.translate(384, 382);
  c.rotate(-0.22);
  for (const [dy, col] of [[3, 'rgba(50,30,10,0.35)'], [0, '#c9cdd6']] as const) {
    c.strokeStyle = col;
    c.lineWidth = 9;
    c.beginPath();
    c.arc(-44, dy, 17, 0, 7);
    c.stroke();
    c.beginPath();
    c.moveTo(-27, dy);
    c.lineTo(58, dy);
    c.moveTo(36, dy);
    c.lineTo(36, dy + 18);
    c.moveTo(53, dy);
    c.lineTo(53, dy + 23);
    c.stroke();
  }
  c.restore();
  // Tea
  const k = (t % TEA) / TEA;
  const fill = k < 0.72 ? k / 0.72 : 1;
  const [ux, uy] = [588, 366];
  c.fillStyle = '#f2f5f6';
  c.beginPath();
  c.moveTo(ux - 30, uy - 18);
  c.lineTo(ux + 30, uy - 18);
  c.quadraticCurveTo(ux + 27, uy + 26, ux, uy + 28);
  c.quadraticCurveTo(ux - 27, uy + 26, ux - 30, uy - 18);
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = '#b8642a';
  c.fillRect(ux - 32, uy + 26 - fill * 38, 64, 60);
  c.fillStyle = 'rgba(242,245,246,0.55)';
  c.fillRect(ux - 32, uy - 20, 64, 60);
  c.restore();
  c.fillStyle = k < 0.02 ? '#dfe5e8' : '#8f4a1c';
  c.beginPath();
  c.ellipse(ux, uy - 18 + (1 - fill) * 4, 28, 6 * (0.5 + 0.5 * fill), 0, 0, 7);
  c.fill();
  c.strokeStyle = '#f2f5f6';
  c.lineWidth = 3.5;
  c.beginPath();
  c.ellipse(ux, uy - 18, 30, 7, 0, 0, 7);
  c.stroke();
  const lift = k < 0.72 ? 1 : 1 - Math.min(1, (k - 0.72) / 0.08) * (k > 0.92 ? (1 - k) / 0.08 : 1);
  if (lift > 0.9) {
    c.strokeStyle = '#a8541f';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(ux + 14, uy - 62);
    c.quadraticCurveTo(ux + 3, uy - 52, ux + 1, uy - 16);
    c.stroke();
  }
  c.save();
  c.translate(ux + 74, uy - 62);
  c.rotate(-0.5 * lift);
  c.fillStyle = '#35607a';
  c.beginPath();
  c.ellipse(4, 0, 38, 29, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.moveTo(-26, -8);
  c.lineTo(-62, -28);
  c.lineTo(-56, -36);
  c.lineTo(-20, -22);
  c.fill();
  c.strokeStyle = '#35607a';
  c.lineWidth = 8;
  c.beginPath();
  c.arc(44, -2, 17, -1.4, 1.5);
  c.stroke();
  c.fillStyle = '#274a60';
  c.beginPath();
  c.ellipse(4, -27, 15, 6, 0, 0, 7);
  c.fill();
  c.restore();
  c.lineCap = 'butt';
}
