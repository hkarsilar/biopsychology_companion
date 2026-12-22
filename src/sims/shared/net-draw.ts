/** Drawing helpers for small networks of threshold units, and for the "map" of their two inputs. */

import { withAlpha } from './canvas';
import { num, type Unit } from './unit';

export interface NetPal extends Record<string, string> {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  line: string;
  excite: string;
  inhibit: string;
  membrane: string;
  accent: string;
  warn: string;
  good: string;
  bad: string;
}

export const NET_PALETTE = {
  bg: '--bg',
  surface: '--surface-2',
  text: '--text',
  muted: '--text-muted',
  line: '--border-strong',
  excite: '--excite',
  inhibit: '--inhibit',
  membrane: '--membrane',
  accent: '--accent',
  warn: '--warn',
  good: '--good',
  bad: '--bad',
};

const INK = '#17130c';

export interface Fonts {
  body: string;
  mono: string;
}

export function fontsOf(el: Element): Fonts {
  const s = getComputedStyle(el);
  return { body: s.getPropertyValue('--font-body'), mono: s.getPropertyValue('--font-mono') };
}

/** A cell body: glows when it is on. `text` stands inside, `label` above or below. */
export function node(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  o: { on: boolean; text?: string; label?: string; below?: string; t?: number },
  p: NetPal,
  f: Fonts,
): void {
  if (o.on) {
    const g = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 1.8);
    g.addColorStop(0, withAlpha(p.excite, 0.5));
    g.addColorStop(1, withAlpha(p.excite, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = o.on ? p.excite : p.membrane;
  ctx.strokeStyle = o.on ? p.text : withAlpha(p.text, 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  if (o.text) {
    ctx.fillStyle = INK;
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${r * (o.text.length > 3 ? 0.66 : 0.85)}px ${f.mono}`;
    ctx.fillText(o.text, x, y + 1);
    ctx.textBaseline = 'alphabetic';
  }
  const px = Math.max(11, Math.min(14, r * 0.5));
  if (o.label) {
    ctx.fillStyle = p.text;
    ctx.font = `700 ${px}px ${f.body}`;
    ctx.fillText(o.label, x, y - r - 7);
  }
  if (o.below) {
    ctx.fillStyle = p.muted;
    ctx.font = `400 ${px * 0.95}px ${f.body}`;
    ctx.fillText(o.below, x, y + r + px + 4);
  }
  ctx.textAlign = 'left';
}

/** A connection: orange and pointed if it excites, blue and blunt if it inhibits, thicker if it is stronger. */
export function link(
  ctx: CanvasRenderingContext2D,
  a: [number, number, number],
  b: [number, number, number],
  weight: number,
  active: boolean,
  t: number,
  p: NetPal,
  f: Fonts,
  o: { text?: boolean; at?: number } = {},
): void {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ux = (b[0] - a[0]) / d;
  const uy = (b[1] - a[1]) / d;
  const x1 = a[0] + ux * a[2];
  const y1 = a[1] + uy * a[2];
  const x2 = b[0] - ux * (b[2] + 7);
  const y2 = b[1] - uy * (b[2] + 7);
  const colour = weight > 0 ? p.excite : weight < 0 ? p.inhibit : p.line;
  const strength = Math.min(1, Math.abs(weight) / 2);
  ctx.strokeStyle = withAlpha(colour, active || weight === 0 ? 1 : 0.65);
  ctx.lineWidth = weight === 0 ? 1.5 : 2 + 5 * strength;
  if (weight === 0) ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
  if (weight !== 0) {
    // Ending: a filled dot for excitation, a bar for inhibition
    ctx.fillStyle = colour;
    ctx.strokeStyle = colour;
    if (weight > 0) {
      ctx.beginPath();
      ctx.arc(x2, y2, 5 + 2 * strength, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x2 - uy * 9, y2 + ux * 9);
      ctx.lineTo(x2 + uy * 9, y2 - ux * 9);
      ctx.stroke();
    }
    if (active) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      for (let k = 0; k < 3; k++) {
        const u = (t * 0.8 + k / 3) % 1;
        ctx.fillStyle = p.text;
        ctx.beginPath();
        ctx.arc(x1 + ux * len * u, y1 + uy * len * u, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  if (o.text !== false) {
    const at = o.at ?? 0.45;
    const mx = x1 + (x2 - x1) * at;
    const my = y1 + (y2 - y1) * at;
    const s = num(weight);
    ctx.font = `600 13px ${f.mono}`;
    const w = ctx.measureText(s).width + 10;
    ctx.fillStyle = withAlpha(p.bg, 0.92);
    ctx.beginPath();
    ctx.roundRect(mx - w / 2, my - 11, w, 21, 6);
    ctx.fill();
    ctx.fillStyle = p.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, mx, my + 1);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

export interface Corner {
  x: number;
  y: number;
  /** Should the unit fire here? */
  want: number;
  /** Several inputs can end up at the same place */
  tag?: string;
}

/**
 * The map of two inputs. The side on which the unit fires is tinted, and the border between the two
 * sides is a straight line. Points that should fire are filled, the others are open.
 */
export function plane(
  ctx: CanvasRenderingContext2D,
  box: { x: number; y: number; s: number },
  o: { units: { unit: Unit; colour: string }[]; corners: Corner[]; here?: [number, number]; labels: [string, string]; lo?: number; hi?: number },
  p: NetPal,
  f: Fonts,
): void {
  const lo = o.lo ?? -0.45;
  const hi = o.hi ?? 1.45;
  const X = (v: number) => box.x + ((v - lo) / (hi - lo)) * box.s;
  const Y = (v: number) => box.y + box.s - ((v - lo) / (hi - lo)) * box.s;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.s, box.s);
  ctx.fillStyle = p.surface;
  ctx.fill();
  ctx.clip();
  // Firing side of every unit, in small blocks
  const step = box.s / 48;
  for (const { unit, colour } of o.units) {
    ctx.fillStyle = withAlpha(colour, o.units.length > 1 ? 0.2 : 0.28);
    ctx.beginPath();
    for (let i = 0; i < 48; i++) {
      // For each column, the firing part is one interval, because the border is a straight line.
      const x = lo + ((i + 0.5) / 48) * (hi - lo);
      const [a, b] = unit.weights;
      const rest = unit.threshold - a * x;
      let y0 = lo;
      let y1 = hi;
      if (Math.abs(b) < 1e-9) {
        if (rest > 1e-9) continue;
      } else if (b > 0) y0 = Math.max(lo, rest / b);
      else y1 = Math.min(hi, rest / b);
      if (y1 <= y0) continue;
      ctx.rect(box.x + i * step, Y(y1), step + 0.6, Y(y0) - Y(y1));
    }
    ctx.fill();
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    const [a, b] = unit.weights;
    ctx.beginPath();
    if (Math.abs(b) > Math.abs(a)) {
      ctx.moveTo(X(lo), Y((unit.threshold - a * lo) / b));
      ctx.lineTo(X(hi), Y((unit.threshold - a * hi) / b));
    } else if (Math.abs(a) > 1e-9) {
      ctx.moveTo(X((unit.threshold - b * lo) / a), Y(lo));
      ctx.lineTo(X((unit.threshold - b * hi) / a), Y(hi));
    }
    ctx.stroke();
  }
  // Axes through zero
  ctx.strokeStyle = withAlpha(p.muted, 0.45);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(X(lo), Y(0));
  ctx.lineTo(X(hi), Y(0));
  ctx.moveTo(X(0), Y(lo));
  ctx.lineTo(X(0), Y(hi));
  ctx.stroke();
  for (const c of o.corners) {
    const x = X(c.x);
    const y = Y(c.y);
    if (o.here && Math.abs(o.here[0] - c.x) < 0.01 && Math.abs(o.here[1] - c.y) < 0.01) {
      ctx.strokeStyle = p.warn;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fillStyle = c.want ? p.excite : p.bg;
    ctx.fill();
    ctx.strokeStyle = p.text;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (c.tag) {
      ctx.font = `600 12px ${f.mono}`;
      ctx.fillStyle = p.text;
      ctx.textAlign = c.x > 0.5 ? 'right' : 'left';
      ctx.fillText(c.tag, x + (c.x > 0.5 ? -16 : 16), y + (c.y > 0.5 ? -14 : 24));
      ctx.textAlign = 'left';
    }
  }
  ctx.restore();
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1;
  ctx.strokeRect(box.x, box.y, box.s, box.s);
  ctx.font = `600 13px ${f.body}`;
  ctx.fillStyle = p.muted;
  ctx.textAlign = 'center';
  ctx.fillText(o.labels[0], X(0.5), box.y + box.s + 17);
  ctx.save();
  ctx.translate(box.x - 8, Y(0.5));
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(o.labels[1], 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';
}
