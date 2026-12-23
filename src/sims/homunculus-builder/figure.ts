import type { PartId, Sizes } from './model';

const SKIN = '#dfa583';
const LINE = '#8a5638';

export interface Placed {
  id: PartId;
  x: number;
  y: number;
  r: number;
}
/** Draw a person whose parts have the given lengths (1 is normal). Returns where the parts are, in canvas pixels. */
export function drawFigure(c: CanvasRenderingContext2D, s: Sizes, w: number, h: number, hot: PartId | null): Placed[] {
  // All measures for a person of normal proportions, about 330 high
  const trunk = { w: 38 * s.trunk, h: 60 * s.trunk };
  const leg = { l: 118 * s.leg, w: 25 * s.leg };
  const foot = { w: 21 * s.foot, h: 9.5 * s.foot };
  const arm = { l: 92 * s.arm, w: 17 * s.arm };
  const hand = 11.5 * s.hand;
  const head = 29 * s.face;
  const lips = { w: 12 * s.lips, h: 4.2 * s.lips };
  const tongue = 5.5 * s.tongue;
  const neck = 10 * Math.min(s.trunk, s.face) + 5;
  // Height and width of everything, to fit it into the canvas
  const up = trunk.h + neck + head * 2.35;
  const down = trunk.h + leg.l + foot.h * 2;
  const reach = Math.max(trunk.w * 0.9 + arm.l * 0.86 + hand * 3.6, lips.w, head * 1.1, leg.w + foot.w * 1.7);
  const z = Math.min((h - 24) / (up + down), (w - 24) / (2 * reach), 2.4);
  const cx = w / 2;
  const cy = 12 + up * z + (h - 24 - (up + down) * z) / 2;
  const placed: Placed[] = [];
  const put = (id: PartId, x: number, y: number, r: number) => placed.push({ id, x: cx + x * z, y: cy + y * z, r: Math.max(12, r * z) });
  c.save();
  c.translate(cx, cy);
  c.scale(z, z);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const thin = 1.8 / z;
  const fill = (id: PartId, col = SKIN) => {
    c.fillStyle = id === hot ? '#b69cff' : col;
    c.strokeStyle = LINE;
    c.lineWidth = thin;
    c.fill();
    c.stroke();
  };
  const oval = (x: number, y: number, a: number, b: number, rot = 0) => {
    c.beginPath();
    c.ellipse(x, y, a, b, rot, 0, 7);
  };
  const sausage = (x1: number, y1: number, x2: number, y2: number, wide: number, id: PartId) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const r = wide / 2;
    c.beginPath();
    c.arc(x1, y1, r, a + Math.PI / 2, a - Math.PI / 2);
    c.arc(x2, y2, r, a - Math.PI / 2, a + Math.PI / 2);
    c.closePath();
    fill(id);
  };
  // Legs and feet
  for (const m of [-1, 1]) {
    const hip = trunk.w * 0.5;
    const ankle = [m * (hip + leg.l * 0.09), trunk.h * 0.86 + leg.l];
    oval(ankle[0] + m * foot.w * 0.6, ankle[1] + foot.h, foot.w, foot.h);
    fill('foot');
    for (let t = 0; t < 5; t++) {
      oval(ankle[0] + m * (foot.w * (1.42 - t * 0.02)), ankle[1] + foot.h * (0.25 + t * 0.34), foot.w * (0.2 - t * 0.02), foot.h * 0.24);
      fill('foot');
    }
    sausage(m * hip, trunk.h * 0.7, ankle[0], ankle[1], leg.w, 'leg');
    put('leg', (m * hip + ankle[0]) / 2, trunk.h * 0.8 + leg.l * 0.5, leg.w);
    put('foot', ankle[0] + m * foot.w * 0.6, ankle[1] + foot.h, foot.w);
  }
  // Arms and hands
  for (const m of [-1, 1]) {
    const from = [m * trunk.w * 0.86, -trunk.h * 0.72];
    const elbow = [from[0] + m * arm.l * 0.4, from[1] + arm.l * 0.36];
    const wrist = [elbow[0] + m * arm.l * 0.42, elbow[1] - arm.l * 0.22];
    sausage(from[0], from[1], elbow[0], elbow[1], arm.w, 'arm');
    sausage(elbow[0], elbow[1], wrist[0], wrist[1], arm.w * 0.86, 'arm');
    put('arm', elbow[0], elbow[1], arm.l * 0.35);
    const palm = [wrist[0] + m * hand * 0.7, wrist[1] - hand * 0.8];
    for (let f = 0; f < 4; f++) {
      const a = -Math.PI / 2 + m * (-0.1 + f * 0.33);
      const l = hand * [1.95, 2.15, 2, 1.6][f];
      sausage(palm[0] + Math.cos(a) * hand * 0.75, palm[1] + Math.sin(a) * hand * 0.75, palm[0] + Math.cos(a) * l, palm[1] + Math.sin(a) * l, hand * 0.46, 'hand');
    }
    const t = -Math.PI / 2 - m * 0.95;
    sausage(palm[0] + Math.cos(t) * hand * 0.6, palm[1] + Math.sin(t) * hand * 0.6, palm[0] + Math.cos(t) * hand * 1.75, palm[1] + Math.sin(t) * hand * 1.75, hand * 0.56, 'hand');
    oval(palm[0], palm[1], hand * 0.95, hand * 1.05, m * 0.3);
    fill('hand');
    put('hand', palm[0], palm[1] - hand * 0.6, hand * 1.6);
  }
  // Trunk with a small pair of trousers
  c.beginPath();
  c.moveTo(-trunk.w * 0.95, -trunk.h * 0.8);
  c.quadraticCurveTo(0, -trunk.h * 1.12, trunk.w * 0.95, -trunk.h * 0.8);
  c.quadraticCurveTo(trunk.w * 0.75, 0, trunk.w * 0.95, trunk.h * 0.86);
  c.quadraticCurveTo(0, trunk.h * 1.05, -trunk.w * 0.95, trunk.h * 0.86);
  c.quadraticCurveTo(-trunk.w * 0.75, 0, -trunk.w * 0.95, -trunk.h * 0.8);
  fill('trunk');
  c.beginPath();
  c.moveTo(-trunk.w * 0.86, trunk.h * 0.5);
  c.lineTo(trunk.w * 0.86, trunk.h * 0.5);
  c.lineTo(trunk.w * 0.97, trunk.h * 0.98);
  c.lineTo(-trunk.w * 0.97, trunk.h * 0.98);
  c.closePath();
  c.fillStyle = '#4a6fa5';
  c.fill();
  put('trunk', 0, -trunk.h * 0.1, trunk.w);
  // Head
  const hy = -trunk.h - neck - head;
  sausage(0, -trunk.h * 0.85, 0, hy + head * 0.6, Math.max(8, head * 0.55), 'trunk');
  for (const m of [-1, 1]) {
    oval(m * head * 1.02, hy + head * 0.05, head * 0.17, head * 0.28);
    fill('face');
  }
  oval(0, hy, head, head * 1.2);
  fill('face');
  c.fillStyle = '#4a3527';
  c.beginPath();
  c.moveTo(-head * 1.02, hy - head * 0.2);
  c.quadraticCurveTo(-head * 0.95, hy - head * 1.4, 0, hy - head * 1.34);
  c.quadraticCurveTo(head * 0.95, hy - head * 1.4, head * 1.02, hy - head * 0.2);
  c.quadraticCurveTo(head * 0.5, hy - head * 0.85, 0, hy - head * 0.8);
  c.quadraticCurveTo(-head * 0.5, hy - head * 0.85, -head * 1.02, hy - head * 0.2);
  c.fill();
  for (const m of [-1, 1]) {
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(m * head * 0.4, hy - head * 0.18, head * 0.2, head * 0.14, 0, 0, 7);
    c.fill();
    c.fillStyle = '#2d2016';
    c.beginPath();
    c.arc(m * head * 0.4, hy - head * 0.18, head * 0.09, 0, 7);
    c.fill();
  }
  c.strokeStyle = LINE;
  c.lineWidth = thin * 1.2;
  c.beginPath();
  c.moveTo(0, hy - head * 0.1);
  c.quadraticCurveTo(-head * 0.24, hy + head * 0.3, head * 0.06, hy + head * 0.3);
  c.stroke();
  put('face', -head * 0.45, hy - head * 0.05, head * 0.6);
  const my = hy + head * 0.72;
  // The lower lip, the tongue over it, and the upper lip on top
  c.beginPath();
  c.moveTo(-lips.w, my);
  c.quadraticCurveTo(0, my - lips.h * 0.5, lips.w, my);
  c.quadraticCurveTo(0, my + lips.h * 1.9, -lips.w, my);
  c.fillStyle = '#4a1a20';
  c.fill();
  c.beginPath();
  c.moveTo(-lips.w, my);
  c.quadraticCurveTo(0, my + lips.h * 4.6, lips.w, my);
  c.quadraticCurveTo(0, my + lips.h * 1.7, -lips.w, my);
  fill('lips', '#c4545a');
  c.beginPath();
  c.moveTo(-tongue * 0.8, my + lips.h * 0.2);
  c.lineTo(-tongue * 0.9, my + tongue * 1.4);
  c.quadraticCurveTo(-tongue * 0.8, my + tongue * 2.6, 0, my + tongue * 2.6);
  c.quadraticCurveTo(tongue * 0.8, my + tongue * 2.6, tongue * 0.9, my + tongue * 1.4);
  c.lineTo(tongue * 0.8, my + lips.h * 0.2);
  c.closePath();
  fill('tongue', '#e07a80');
  c.beginPath();
  c.moveTo(0, my + lips.h * 0.8);
  c.lineTo(0, my + tongue * 1.7);
  c.stroke();
  c.beginPath();
  c.moveTo(-lips.w, my);
  c.quadraticCurveTo(-lips.w * 0.45, my - lips.h * 1.9, 0, my - lips.h * 0.95);
  c.quadraticCurveTo(lips.w * 0.45, my - lips.h * 1.9, lips.w, my);
  c.quadraticCurveTo(0, my + lips.h * 0.7, -lips.w, my);
  fill('lips', '#b9474a');
  put('lips', lips.w * 0.5, my - lips.h * 0.6, Math.max(lips.w * 0.5, 6));
  put('tongue', 0, my + tongue * 1.7, Math.max(tongue, 5));
  c.restore();
  return placed;
}
