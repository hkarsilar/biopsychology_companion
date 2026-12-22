import type { Card } from './model';

/** Small drawings for the cards. The drawing fills about -1 to 1; `r` is half the size in pixels. */
export function drawCard(ctx: CanvasRenderingContext2D, card: Card, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2a2f3d';
  ctx.lineWidth = 0.07;
  DRAW[card](ctx);
  ctx.restore();
}
type C = CanvasRenderingContext2D;
const dot = (c: C, x: number, y: number, rx: number, ry: number, fill: string, turn = 0, line = true) => {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, 7);
  c.fillStyle = fill;
  c.fill();
  if (line) c.stroke();
};
const path = (c: C, d: string, fill: string | null, line = true) => {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (line) c.stroke(p);
};
const around = (n: number, f: (a: number, i: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) f(from + (i * 2 * Math.PI) / n, i);
};
const stem = (c: C, top: number) => {
  c.save();
  c.strokeStyle = '#3d8a4e';
  c.lineWidth = 0.1;
  path(c, `M0 ${top} L0 .95`, null);
  c.restore();
  path(c, 'M0 .8 Q.1 .45 .5 .45 Q.45 .8 0 .8 Z', '#58ad66');
};
const DRAW: Record<Card, (c: C) => void> = {
  sun: (c) => {
    c.save();
    c.strokeStyle = '#e39a16';
    c.lineWidth = 0.13;
    around(10, (a) => path(c, `M${Math.cos(a) * 0.68} ${Math.sin(a) * 0.68} L${Math.cos(a) * 0.93} ${Math.sin(a) * 0.93}`, null));
    c.restore();
    dot(c, 0, 0, 0.5, 0.5, '#ffd23f');
  },
  flower: (c) => {
    stem(c, 0);
    around(5, (a) => dot(c, Math.cos(a) * 0.32, -0.32 + Math.sin(a) * 0.32, 0.27, 0.27, '#f083b5'), -Math.PI / 2);
    dot(c, 0, -0.32, 0.19, 0.19, '#ffe27a');
  },
  sunflower: (c) => {
    stem(c, 0.1);
    around(14, (a) => dot(c, Math.cos(a) * 0.46, -0.3 + Math.sin(a) * 0.46, 0.2, 0.09, '#ffcb2e', a));
    dot(c, 0, -0.3, 0.33, 0.33, '#7a4a25');
    around(6, (a) => dot(c, Math.cos(a) * 0.17, -0.3 + Math.sin(a) * 0.17, 0.03, 0.03, '#d9a567', 0, false));
  },
  tooth: (c) => path(c, 'M-.55 -.55 C-.4 -.9 -.15 -.6 0 -.6 C.15 -.6 .4 -.9 .55 -.55 C.72 -.1 .42 .2 .4 .6 C.38 1 .16 .95 .14 .6 C.12 .3 -.12 .3 -.14 .6 C-.16 .95 -.38 1 -.4 .6 C-.42 .2 -.72 -.1 -.55 -.55 Z', '#ffffff'),
  brush: (c) => {
    for (let i = 0; i < 9; i++) path(c, `M${-0.72 + i * 0.18} .05 L${-0.76 + i * 0.19} .6`, null);
    path(c, 'M-.85 .1 L-.85 -.12 Q-.8 -.28 -.6 -.28 L.6 -.28 Q.8 -.28 .85 -.12 L.85 .1 Z', '#c98a4b');
    path(c, 'M-.45 -.28 Q-.4 -.7 0 -.7 Q.4 -.7 .45 -.28 L.22 -.28 Q.2 -.48 0 -.48 Q-.2 -.48 -.22 -.28 Z', '#a96e35');
  },
  toothbrush: (c) => {
    c.save();
    c.rotate(-0.6);
    path(c, 'M-.98 .08 Q-1.04 -.1 -.9 -.1 L.3 -.05 L.95 -.08 Q1.02 0 .95 .08 L.3 .06 L-.9 .14 Q-.96 .14 -.98 .08 Z', '#3fa7d6');
    for (let i = 0; i < 6; i++) path(c, `M${0.45 + i * 0.09} -.08 L${0.45 + i * 0.09} -.36`, null);
    path(c, 'M.4 -.2 L.96 -.2 L.96 -.4 L.4 -.4 Z', '#ffffff');
    c.restore();
  },
  star: (c) => {
    c.beginPath();
    around(10, (a, i) => c.lineTo(Math.cos(a) * (i % 2 ? 0.4 : 0.95), 0.06 + Math.sin(a) * (i % 2 ? 0.4 : 0.95)), -Math.PI / 2);
    c.closePath();
    c.fillStyle = '#8f7bea';
    c.fill();
    c.stroke();
  },
  fish: (c) => {
    path(c, 'M.35 0 L.92 -.42 Q.78 0 .92 .42 Z', '#e8792c');
    dot(c, -0.15, 0, 0.7, 0.42, '#ff9b45');
    path(c, 'M-.42 -.28 Q-.22 0 -.42 .28', null);
    path(c, 'M0 .05 Q.22 .1 .2 .28 Q0 .3 -.08 .14 Z', '#e8792c');
    dot(c, -0.6, -0.08, 0.07, 0.07, '#ffffff');
    dot(c, -0.6, -0.08, 0.02, 0.02, '#2a2f3d');
  },
  starfish: (c) => {
    const p: string[] = [];
    around(5, (a, i) => {
      const at = (r: number, t: number) => `${(Math.cos(a + t) * r).toFixed(3)} ${(0.05 + Math.sin(a + t) * r).toFixed(3)}`;
      p.push(`${i ? 'L' : 'M'}${at(0.33, -0.62)} L${at(0.84, -0.14)} Q${at(1.04, 0)} ${at(0.84, 0.14)} L${at(0.33, 0.62)}`);
    }, -Math.PI / 2);
    path(c, p.join(' ') + ' Z', '#f2705c');
    around(5, (a) => [0.3, 0.5, 0.7].forEach((r) => dot(c, Math.cos(a) * r, 0.05 + Math.sin(a) * r, 0.04, 0.04, '#ffd9c9', 0, false)), -Math.PI / 2);
    dot(c, 0, 0.05, 0.05, 0.05, '#ffd9c9', 0, false);
  },
  butter: (c) => {
    dot(c, 0, 0.5, 0.95, 0.24, '#d7e3ee');
    path(c, 'M-.62 -.12 L.4 -.12 L.4 .42 L-.62 .42 Z', '#ffe066');
    path(c, 'M-.62 -.12 L-.38 -.42 L.64 -.42 L.4 -.12 Z', '#fff0a6');
    path(c, 'M.4 -.12 L.64 -.42 L.64 .1 L.4 .42 Z', '#eec63c');
    path(c, 'M-.3 -.12 L-.3 .42', null);
  },
  fly: (c) => {
    for (const s of [-1, 1]) for (const [y0, y1] of [[-0.1, -0.3], [0.1, 0.18], [0.25, 0.65]]) path(c, `M${s * 0.15} ${y0} L${s * 0.45} ${y1} L${s * 0.62} ${y1 + 0.16}`, null);
    dot(c, 0, 0.15, 0.25, 0.48, '#4c566e');
    for (const s of [-1, 1]) dot(c, s * 0.34, 0.24, 0.2, 0.52, 'rgba(190, 220, 240, 0.85)', -s * 0.5);
    dot(c, 0, -0.42, 0.24, 0.2, '#3a4358');
    for (const s of [-1, 1]) dot(c, s * 0.18, -0.48, 0.13, 0.15, '#e0483e');
  },
  butterfly: (c) => {
    for (const s of [-1, 1]) {
      path(c, `M0 -.1 C${s * 0.25} -.95 ${s * 1.05} -.95 ${s * 0.92} -.35 C${s * 0.85} .02 ${s * 0.4} .1 0 .05 Z`, '#4aa3e0');
      path(c, `M0 .05 C${s * 0.4} .05 ${s * 0.8} .2 ${s * 0.66} .55 C${s * 0.5} .95 ${s * 0.1} .7 0 .2 Z`, '#8ccaf2');
      dot(c, s * 0.6, -0.42, 0.13, 0.13, '#ffe27a');
      path(c, `M0 -.42 Q${s * 0.08} -.75 ${s * 0.25} -.82`, null);
    }
    dot(c, 0, 0.05, 0.08, 0.5, '#2a2f3d');
  },
};
