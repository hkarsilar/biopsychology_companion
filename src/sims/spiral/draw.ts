/** The picture of the loop: eight discs that fill, and the arrows between them. Used by the spiral and the treatment bench. */
import { clamp } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { ARROWS, INDEX, MOOD, PARTS, type State } from './model';

const [GOOD, MID, LOW] = [[47, 165, 138], [92, 122, 214], [126, 70, 190]];
/** The colour of a mood: green when well, violet when low */
export const shade = (m: number, a = 1) => {
  const [p, q, t] = m < 0.5 ? [GOOD, MID, m * 2] : [MID, LOW, m * 2 - 1];
  return `rgba(${p.map((v, i) => Math.round(v + (q[i] - v) * clamp(t, 0, 1))).join(', ')}, ${a})`;
};
export const [CUT, PUSH] = ['#dc5a6a', '#e0a030'];

export interface Net {
  x: State;
  cut?: ReadonlySet<number>;
  /** Index of a highlighted arrow */
  chosen?: number;
  beat: number;
  /** What is pushing from outside, if anything */
  push?: string;
  /** Strength of each arrow, 1 = full */
  gain?: number[];
  /** Where help gets in: colours per arrow and per part */
  aid?: { arrows: string[][]; parts: string[][] };
}
export function shape(width: number) {
  const small = width < 440;
  const [W, H, R, r] = small ? [340, 380, 131, 33] : [460, 440, 171, 38];
  const [cx, cy] = [W / 2, H / 2];
  const at = (i: number): [number, number] => {
    const a = (-112.5 + i * 45) * (Math.PI / 180);
    return [cx + Math.cos(a) * R, cy + Math.sin(a) * R * (small ? 1.14 : 1)];
  };
  const path = (i: number) => {
    const [p, q] = [at(INDEX[ARROWS[i].from]), at(INDEX[ARROWS[i].to])];
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const d = Math.hypot(dx, dy);
    const b = d < R ? 13 : 26;
    const [mx, my] = [(p[0] + q[0]) / 2 + (dy / d) * b, (p[1] + q[1]) / 2 - (dx / d) * b];
    const e = (r + 5) / d;
    return (u: number): [number, number] => {
      const t = e + u * (1 - 2 * e - 0.012);
      const k = 1 - t;
      return [k * k * p[0] + 2 * k * t * mx + t * t * q[0], k * k * p[1] + 2 * k * t * my + t * t * q[1]];
    };
  };
  return { k: width / W, small, r, at, path, cx, cy };
}
export function drawNet(cv: HTMLCanvasElement, el: Element, o: Net): void {
  const { w, h } = fitCanvas(cv);
  const c = cv.getContext('2d')!;
  const pal = readPalette(el, { muted: '--text-muted', text: '--text', bg: '--bg', body: '--surface-2', line: '--border-strong', accent: '--accent' });
  c.clearRect(0, 0, w, h);
  const g = shape(w);
  c.save();
  c.scale(g.k, g.k);
  c.lineCap = 'round';
  const { x, beat } = o;
  const order = ARROWS.map((_, i) => i).sort((a, b) => Number(a === o.chosen) - Number(b === o.chosen));
  for (const i of order) {
    const a = ARROWS[i];
    const p = g.path(i);
    const flow = x[INDEX[a.from]] * (o.gain?.[i] ?? 1);
    const cut = !!o.cut?.has(i);
    const chosen = i === o.chosen;
    const lw = 1.6 + 5 * a.w * flow;
    const stroke = (u0: number, u1: number) => {
      c.beginPath();
      for (let q = 0; q <= 12; q++) {
        const [X, Y] = p(u0 + ((u1 - u0) * q) / 12);
        q ? c.lineTo(X, Y) : c.moveTo(X, Y);
      }
      c.stroke();
    };
    o.aid?.arrows[i].forEach((colour, q, all) => {
      c.strokeStyle = colour;
      c.lineWidth = 9 + 7 * (all.length - q);
      stroke(0, 1);
    });
    if (chosen) {
      c.strokeStyle = withAlpha(pal.accent, 0.4);
      c.lineWidth = lw + 9;
      stroke(0, 1);
    }
    const col = cut ? withAlpha(CUT, 0.85) : withAlpha(pal.text, 0.3 + 0.55 * flow);
    c.strokeStyle = col;
    c.lineWidth = cut ? 1.8 : lw;
    if (cut) {
      c.setLineDash([3, 6]);
      stroke(0, 0.4);
      stroke(0.6, 1);
      c.setLineDash([]);
      const [X, Y] = p(0.5);
      c.lineWidth = 3;
      c.beginPath();
      for (const [u, v] of [[1, 1], [1, -1]]) {
        c.moveTo(X - 6 * u, Y - 6 * v);
        c.lineTo(X + 6 * u, Y + 6 * v);
      }
      c.stroke();
    } else stroke(0, 0.93);
    const [ax, ay] = p(0.86);
    const [bx, by] = p(1);
    const t = Math.atan2(by - ay, bx - ax);
    const s = 7 + lw * 0.9;
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(bx, by);
    c.lineTo(bx - Math.cos(t - 0.45) * s, by - Math.sin(t - 0.45) * s);
    c.lineTo(bx - Math.cos(t + 0.45) * s, by - Math.sin(t + 0.45) * s);
    c.fill();
    if (!cut && flow > 0.3) {
      const u = (beat * (0.25 + 0.7 * flow) + i * 0.37) % 1;
      const [X, Y] = p(0.04 + u * 0.82);
      c.fillStyle = shade(flow);
      c.strokeStyle = pal.bg;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(X, Y, 4 + 3 * a.w * flow, 0, 7);
      c.fill();
      c.stroke();
    }
  }
  PARTS.forEach((p, i) => {
    const [X, Y] = g.at(i);
    const v = x[i];
    c.fillStyle = pal.body;
    c.beginPath();
    c.arc(X, Y, g.r, 0, 7);
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = shade(v, 0.75);
    const top = Y + g.r - 2 * g.r * v;
    c.beginPath();
    c.moveTo(X - g.r, Y + g.r);
    for (let q = 0; q <= 10; q++) c.lineTo(X - g.r + (2 * g.r * q) / 10, top + Math.sin(beat * 2 + q * 0.9 + i) * 1.6);
    c.lineTo(X + g.r, Y + g.r);
    c.fill();
    c.restore();
    c.strokeStyle = i === MOOD ? pal.text : pal.line;
    c.lineWidth = i === MOOD ? 3 : 2;
    c.beginPath();
    c.arc(X, Y, g.r, 0, 7);
    c.stroke();
    o.aid?.parts[i].forEach((colour, q) => {
      c.strokeStyle = colour;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(X, Y, g.r + 4 + 4 * q, 0, 7);
      c.stroke();
    });
    if (i === 0 && o.push) {
      c.strokeStyle = PUSH;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(X, Y, g.r + 5, 0, 7);
      c.stroke();
    }
    c.textAlign = 'center';
    c.font = `600 ${g.small ? 11 : 12}px system-ui, sans-serif`;
    c.lineJoin = 'round';
    c.strokeStyle = withAlpha(pal.bg, 0.75);
    c.lineWidth = 3.5;
    c.strokeText(p.short, X, Y + 4);
    c.fillStyle = pal.text;
    c.fillText(p.short, X, Y + 4);
  });
  if (o.push) {
    const [X, Y] = g.at(0);
    c.fillStyle = pal.text;
    c.textAlign = 'left';
    c.font = `600 ${g.small ? 12 : 13}px system-ui, sans-serif`;
    c.fillText(o.push, 10, Math.max(16, Y - g.r - 12));
    c.strokeStyle = PUSH;
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(X - g.r - 16, Y - g.r + 2);
    c.lineTo(X - g.r * 0.86 - 3, Y - g.r * 0.62);
    c.stroke();
  }
  c.restore();
}
