/** The patient from the front, one part of the body that moves or tingles, and what the patient sees. */
import { roundRect } from '../shared/canvas';
import type { Answer, Body } from './responses';

const FUR = '#a8724e';
const EDGE = '#6f452e';
const PALE = '#c4956f';
const DARK = '#5a3a28';
export const KIND_COLOR: Record<string, string> = {
  move: '#ff8f4a', feel: '#4fb3ff', see: '#ffd84d', hear: '#7ddf8a', stop: '#ff6b7d', word: '#ff6b7d', will: '#c79bff', face: '#ffd84d', colour: '#ffd84d', motion: '#ffd84d', scene: '#c79bff', taste: '#7ddf8a', none: '#c9ced9',
};

/** Where each part is, for the side at the right of the picture (the patient's left) */
const SPOT: Record<Body, [number, number]> = {
  toes: [0.42, 2.62], leg: [0.4, 1.9], hip: [0.45, 1.2], trunk: [0.38, 0.55], shoulder: [0.68, -0.18], arm: [1.02, 0.3], hand: [1.3, 0.95], thumb: [1.14, 0.98], eye: [0.27, -1.42], lips: [0.2, -0.86], jaw: [0.24, -0.66], tongue: [0.08, -0.76],
};

/** `t` runs from 0 (the current starts) to 1 (all over). */
export function drawPatient(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, a: Answer | null, t: number): void {
  const on = a && t < 1 ? Math.sin(Math.min(1, t * 1.15) * Math.PI) : 0;
  const act = (p: Body, side: -1 | 1) => (a?.kind === 'move' && a.part === p && (a.side === 'left' ? 1 : -1) === side ? on * (0.82 + 0.18 * Math.sin(t * 60)) : 0);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = ctx.lineJoin = 'round';
  const limb = (pts: [number, number][], w: number, fill = FUR, edge = EDGE) => {
    for (const [c, by] of [[edge, 0.06], [fill, 0]] as [string, number][]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w + by;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    }
  };
  const blob = (px: number, py: number, rx: number, ry: number, rot = 0, fill = DARK) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, 7);
    ctx.fill();
    ctx.stroke();
  };
  const lean = (act('trunk', 1) - act('trunk', -1)) * 0.12;
  // Legs
  for (const e of [-1, 1] as const) {
    const up = act('leg', e) * 0.42;
    const hip = act('hip', e) * 0.16;
    const foot: [number, number] = [e * (0.42 + up * 0.5 + hip), 2.5 - up];
    limb([[e * (0.32 + hip), 1.15], [e * (0.42 + up * 0.7 + hip), 1.8 - up * 0.7], foot], 0.36);
    blob(foot[0] + e * 0.04, foot[1] + 0.1, 0.24, 0.16);
    const toe = act('toes', e);
    for (let i = 0; i < 3; i++) blob(foot[0] + e * 0.04 + (i - 1) * (0.13 + toe * 0.05), foot[1] + 0.2 - toe * 0.13, 0.075, 0.085);
  }
  // Neck and body
  limb([[lean * 0.6, -0.75], [lean, -0.15]], 0.62);
  ctx.fillStyle = FUR;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(-0.55 + lean, -0.35);
  ctx.bezierCurveTo(-0.85, 0.2, -0.86, 0.9, -0.62, 1.35);
  ctx.quadraticCurveTo(0, 1.6, 0.62, 1.35);
  ctx.bezierCurveTo(0.86, 0.9, 0.85, 0.2, 0.55 + lean, -0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALE;
  ctx.beginPath();
  ctx.ellipse(lean * 0.6, 0.62, 0.42, 0.62, 0, 0, 7);
  ctx.fill();
  // Arms
  for (const e of [-1, 1] as const) {
    const sh = act('shoulder', e) * 0.2;
    const lift = act('arm', e);
    const from: [number, number] = [e * 0.6 + lean, -0.12 - sh];
    const ang = 1.05 - lift * 1.5;
    const elbow: [number, number] = [from[0] + e * Math.cos(ang) * 0.6, from[1] + Math.sin(ang) * 0.6];
    const ang2 = ang + 0.15 - lift * 0.8;
    const wrist: [number, number] = [elbow[0] + e * Math.cos(ang2) * 0.52, elbow[1] + Math.sin(ang2) * 0.52];
    limb([from, elbow, wrist], 0.27);
    const flex = act('hand', e);
    const th = act('thumb', e);
    const ha = ang2 - flex * 1.3;
    const hand: [number, number] = [wrist[0] + e * Math.cos(ha) * 0.14, wrist[1] + Math.sin(ha) * 0.14];
    blob(hand[0], hand[1], 0.17, 0.14, ha * e);
    for (let i = -1; i < 2; i++) limb([hand, [hand[0] + e * Math.cos(ha + i * 0.35) * (0.27 - flex * 0.08), hand[1] + Math.sin(ha + i * 0.35) * (0.27 - flex * 0.08)]], 0.075, DARK);
    limb([hand, [hand[0] - e * (0.17 + th * 0.05), hand[1] + 0.1 - th * 0.24]], 0.085, DARK);
  }
  // Head
  for (const e of [-1, 1]) blob(e * 0.42 + lean, -1.86, 0.13, 0.16, e * 0.35, EDGE);
  ctx.save();
  ctx.translate(lean, -1.2);
  ctx.fillStyle = FUR;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 0.045;
  ctx.beginPath();
  ctx.moveTo(0, -0.74);
  ctx.bezierCurveTo(0.38, -0.76, 0.6, -0.66, 0.62, -0.28);
  ctx.bezierCurveTo(0.64, 0.1, 0.6, 0.3, 0.53, 0.5);
  ctx.bezierCurveTo(0.45, 0.74, 0.22, 0.76, 0, 0.76);
  ctx.bezierCurveTo(-0.22, 0.76, -0.45, 0.74, -0.53, 0.5);
  ctx.bezierCurveTo(-0.6, 0.3, -0.64, 0.1, -0.62, -0.28);
  ctx.bezierCurveTo(-0.6, -0.66, -0.38, -0.76, 0, -0.74);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALE;
  ctx.beginPath();
  ctx.ellipse(0, 0.38, 0.45, 0.33, 0, 0, 7);
  ctx.fill();
  for (const e of [-1, 1] as const) {
    const shut = act('eye', e);
    ctx.fillStyle = '#fbf6ee';
    ctx.beginPath();
    ctx.ellipse(e * 0.32, -0.23, 0.13, 0.11 * (1 - shut * 0.9), 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#2a1810';
    ctx.beginPath();
    ctx.ellipse(e * 0.32, -0.22, 0.075, 0.075 * (1 - shut * 0.9), 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#4a2f22';
  roundRect(ctx, -0.2, 0.05, 0.4, 0.17, 0.08);
  ctx.fill();
  const [ll, lr] = [act('lips', -1), act('lips', 1)];
  const jaw = Math.max(act('jaw', -1), act('jaw', 1));
  const tongue = Math.max(act('tongue', -1), act('tongue', 1));
  const open = Math.max(jaw, tongue * 0.7);
  const my = 0.4;
  if (open > 0.05) {
    ctx.fillStyle = '#6d1f26';
    ctx.beginPath();
    ctx.ellipse((act('jaw', 1) - act('jaw', -1)) * 0.06, my + 0.06 * open, 0.17, 0.15 * open, 0, 0, 7);
    ctx.fill();
  }
  if (tongue > 0.05) {
    ctx.fillStyle = '#e88a8f';
    ctx.beginPath();
    ctx.ellipse((act('tongue', 1) - act('tongue', -1)) * 0.13, my + 0.14 * tongue, 0.08, 0.14 * tongue, 0, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = '#3a1f16';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(-0.2 - ll * 0.13, my - ll * 0.12);
  ctx.quadraticCurveTo(0, my + 0.05, 0.2 + lr * 0.13, my - lr * 0.12);
  ctx.stroke();
  ctx.restore();

  // Tingling or an urge: rings around the place
  if (a?.part && (a.kind === 'feel' || a.kind === 'will' || (a.kind === 'move' && !['arm', 'hand', 'leg'].includes(a.part))) && on > 0.02) {
    const e = a.side === 'left' ? 1 : -1;
    const [px, py] = SPOT[a.part];
    ctx.strokeStyle = KIND_COLOR[a.kind];
    for (let i = 0; i < 3; i++) {
      const k = (t * 3 + i / 3) % 1;
      ctx.globalAlpha = on * (1 - k);
      ctx.lineWidth = 0.055;
      if (a.kind === 'will') ctx.setLineDash([0.12, 0.13]);
      ctx.beginPath();
      ctx.arc(e * px, py, 0.13 + k * 0.38, 0, 7);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    if (a.kind === 'feel') {
      ctx.fillStyle = KIND_COLOR.feel;
      for (let i = 0; i < 7; i++) {
        const an = i * 0.9 + t * 9;
        ctx.globalAlpha = on * 0.9;
        ctx.beginPath();
        ctx.arc(e * px + Math.cos(an) * 0.17, py + Math.sin(an * 1.3) * 0.15, 0.03, 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }
  if (a?.kind === 'hear' && on > 0.02) {
    const e = a.side === 'left' ? 1 : -1;
    ctx.strokeStyle = KIND_COLOR.hear;
    ctx.lineWidth = 0.05;
    ctx.globalAlpha = on;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(e * 0.62, -1.8, 0.16 + 0.13 * i + 0.03 * Math.sin(t * 50), e > 0 ? -0.9 : Math.PI - 0.5, e > 0 ? 0.5 : Math.PI + 0.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/** What the patient sees: the doctor in the room. */
export function drawSight(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, a: Answer | null, t: number, line: string): void {
  const on = a && t < 1 ? Math.sin(Math.min(1, t * 1.1) * Math.PI) : 0;
  const k = a?.kind;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.clip();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineCap = 'round';
  ctx.fillStyle = '#dfe7ea';
  ctx.fillRect(-1, -1, 2, 2);
  ctx.save();
  if (k === 'motion') ctx.translate(on * 0.14 * Math.sin(t * 9), 0);
  ctx.fillStyle = '#b9cdd3';
  for (let i = -5; i < 6; i++) ctx.fillRect(i * 0.24 - 0.01, -1, 0.02, 2);
  // The doctor
  const f = k === 'face' ? on : 0;
  ctx.fillStyle = '#f7f7f4';
  ctx.beginPath();
  ctx.ellipse(0, 1.05, 0.72, 0.6, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#b3344a';
  ctx.beginPath();
  ctx.moveTo(-0.08, 0.5);
  ctx.lineTo(0.08, 0.5);
  ctx.lineTo(0.12, 0.95);
  ctx.lineTo(0, 1.05);
  ctx.lineTo(-0.12, 0.95);
  ctx.fill();
  ctx.fillStyle = '#8a5a3c';
  for (const e of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(e * (0.34 + f * 0.1), -0.62 + f * e * 0.12, 0.11, 0.13, 0, 0, 7);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(f * 0.05, -0.08, 0.46 + f * 0.1 * Math.sin(t * 12), 0.6, f * 0.12, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#b98a66';
  ctx.beginPath();
  ctx.ellipse(-f * 0.16, 0.22, 0.32, 0.24, 0, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#24140d';
  for (const e of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(e * (0.24 - f * 0.06 * e), -0.24 + e * f * 0.12, 0.055 + f * 0.03 * e, 0.06, 0, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = '#2b3a55';
  ctx.lineWidth = 0.035;
  for (const e of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(e * 0.24, -0.24, 0.14, 0, 7);
    ctx.stroke();
  }
  ctx.fillStyle = '#4a2f22';
  roundRect(ctx, -0.14 - f * 0.26, 0.03 + f * 0.05, 0.28, 0.13, 0.05);
  ctx.fill();
  ctx.strokeStyle = '#3a1f16';
  ctx.beginPath();
  ctx.moveTo(-0.13 - f * 0.1, 0.3 + f * 0.08);
  ctx.quadraticCurveTo(0, 0.37, 0.13, 0.3 - f * 0.07);
  ctx.stroke();
  ctx.restore();

  if (k === 'see' && a!.spot && on > 0) {
    const [sx, sy] = [a!.spot[0], -a!.spot[1]];
    ctx.globalAlpha = on;
    const big = a!.regionId === 'visual-association';
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, big ? 0.34 : 0.17);
    g.addColorStop(0, '#fff9d9');
    g.addColorStop(0.35, '#ffd84dcc');
    g.addColorStop(1, '#ffd84d00');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.strokeStyle = '#fffbe6';
    ctx.lineWidth = 0.03;
    const n = big ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const an = (i / n) * Math.PI * (big ? 2 : 1) + t * (big ? 10 : 2);
      ctx.beginPath();
      if (big) ctx.arc(sx, sy, 0.22, an, an + 1.2);
      else {
        ctx.moveTo(sx - Math.cos(an) * 0.13, sy - Math.sin(an) * 0.13);
        ctx.lineTo(sx + Math.cos(an) * 0.13, sy + Math.sin(an) * 0.13);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (k === 'colour' && on > 0) {
    ctx.fillStyle = `rgba(60,110,255,${0.5 * on})`;
    ctx.fillRect(a!.side === 'left' ? -1 : 0, -1, 1, 2);
  }
  if (k === 'scene' && on > 0) {
    ctx.globalAlpha = on * 0.8;
    ctx.fillStyle = '#e7d3ae';
    ctx.fillRect(-1, -1, 2, 2);
    ctx.fillStyle = '#7f6a50';
    ctx.fillRect(-0.9, -0.35, 1.1, 0.75);
    ctx.fillStyle = '#5a4636';
    ctx.beginPath();
    ctx.moveTo(-1, -0.35);
    ctx.lineTo(-0.35, -0.75);
    ctx.lineTo(0.3, -0.35);
    ctx.fill();
    ctx.fillStyle = '#f3e4c0';
    for (const wx of [-0.75, -0.42, -0.09]) ctx.fillRect(wx, -0.15, 0.17, 0.28);
    ctx.strokeStyle = '#4a4038';
    ctx.lineWidth = 0.035;
    for (const off of [0.52, 0.74]) {
      ctx.beginPath();
      ctx.moveTo(-1, off);
      ctx.lineTo(1, off + 0.1);
      ctx.stroke();
    }
    for (let i = -5; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 0.2, 0.5 + i * 0.01);
      ctx.lineTo(i * 0.2 - 0.04, 0.8 + i * 0.01);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.stroke();
}
