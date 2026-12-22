import { withAlpha } from '../shared/canvas';
import { half, REACH, sees, SITES, SPARED, inField, inBlindSpot, type Cuts, type Side, type Site } from './model';

/** The two eyes and their fibres, seen from above. World units: 600 × 722. */
export const PW = 600;
export const PH = 722;
type P = [number, number];
const EYE = { y: 205, r: 36 };
const eyeX = (e: Side) => (e === 'L' ? 218 : 382);
const RING = 182;

export interface Look {
  dark: boolean;
  bg: string;
  text: string;
  muted: string;
  line: string;
  surface: string;
  bad: string;
}
/** Left half of the world is blue, right half is orange */
export const colours = (dark: boolean): [string, string] => (dark ? ['#62b2f0', '#f3a63f'] : ['#1c74b4', '#b36800']);

export interface Strand {
  eye: Side;
  sx: -1 | 1;
  up: boolean;
  k: number;
  pts: P[];
  at: Partial<Record<Site, number>>;
}
const SAMPLES = 9;
function spline(c: P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < c.length - 1; i++) {
    const [a, b, d, e] = [c[Math.max(0, i - 1)], c[i], c[i + 1], c[Math.min(c.length - 1, i + 2)]];
    for (let j = 0; j < SAMPLES; j++) {
      const t = j / SAMPLES;
      const f = (n: 0 | 1) => 0.5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * t * t + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * t ** 3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(c[c.length - 1]);
  return out;
}
const ECC = [2, 20, 48];
/** The place on the retina where a light at this angle lands */
function spot(e: Side, deg: number): P {
  const a = (Math.max(-88, Math.min(88, deg)) * 0.85 * Math.PI) / 180;
  return [eyeX(e) - Math.sin(a) * EYE.r, EYE.y + Math.cos(a) * EYE.r];
}
function strand(eye: Side, sx: -1 | 1, up: boolean, k: number): Strand {
  const to = half(sx);
  const cross = to !== eye;
  /** +1 is away from the middle, on the side where the fibre ends */
  const s = to === 'L' ? -1 : 1;
  const e = eye === 'L' ? -1 : 1;
  const n = (up ? 0 : 3) + k;
  const inNerve = (cross ? -1 : 1) * (1.5 + n * 1.55) * e;
  const inTract = ((up ? 6 : 0) + k * 2 + (cross ? 1 : 0) - 5.5) * 1.7 * s;
  const from = spot(eye, sx * ECC[k]);
  const disc: P = [eyeX(eye) - e * 9, EYE.y + EYE.r + 2];
  const c: P[] = [
    [from[0], from[1] + (up ? 1 : -1)],
    [disc[0] + inNerve * 0.5, disc[1] + 6],
    [disc[0] - e * 14 + inNerve, 284],
    cross ? [300 + e * (20 - n), 318] : [300 + e * (34 + n * 1.5), 322],
    cross ? [300, 341 + (n - 2.5) * 2.6 * e] : [300 + e * (30 + n * 1.5), 342],
    [300 + s * 52 + inTract * 0.7, 368 - inTract * 0.6 * s],
    [300 + s * 92 + inTract, 398 - inTract * 0.35 * s],
    [300 + s * 110 + inTract, 426],
  ];
  const w = (k * 2 + (cross ? 1 : 0) - 2.5) * 3.1;
  const top = 598 + (2 - k) * 24 + (cross ? 5 : 0);
  if (up) c.push([300 + s * (142 + w * 0.6), 402 + w * 0.8], [300 + s * (184 + w), 432 + w * 0.3], [300 + s * (182 + w), 500], [300 + s * (118 + w * 0.8), 578 + w * 0.6], [300 + s * 52, top + 4], [300 + s * 33, top + 6]);
  else c.push([300 + s * (118 + w), 474], [300 + s * (98 + w), 530], [300 + s * (48 + w * 0.4), top - 14], [300 + s * 15, top]);
  const last = c.length - 1;
  return {
    eye, sx, up, k,
    pts: spline(c),
    at: { [`nerve${eye}`]: 2 * SAMPLES, ...(cross ? { chiasm: 4 * SAMPLES } : {}), [`tract${to}`]: 5.5 * SAMPLES + 0.5, [`${up ? 'meyer' : 'parietal'}${to}`]: (up ? 9.5 : 8.6) * SAMPLES, [`v1${to}`]: (last - 0.35) * SAMPLES } as Partial<Record<Site, number>>,
  };
}
export const STRANDS: Strand[] = (['L', 'R'] as Side[]).flatMap((e) => ([-1, 1] as const).flatMap((sx) => [true, false].flatMap((up) => [0, 1, 2].map((k) => strand(e, sx, up, k)))));

/** Where one can cut: in the middle of the strands that are cut there */
export const HANDLES: Record<Site, P> = Object.fromEntries(
  SITES.map(({ id }) => {
    const through = STRANDS.filter((s) => s.at[id] !== undefined).map((s) => s.pts[Math.round(s.at[id]!)]);
    return [id, [0, 1].map((n) => (Math.min(...through.map((p) => p[n])) + Math.max(...through.map((p) => p[n]))) / 2) as P];
  }),
) as Record<Site, P>;

export const ringPlace = (deg: number): P => [300 + Math.sin((deg * Math.PI) / 180) * RING, EYE.y - Math.cos((deg * Math.PI) / 180) * RING];
/** Angle in the visual field of a point near the ring, or null */
export function ringAngle(x: number, y: number): number | null {
  if (y > EYE.y + 14) return null;
  const r = Math.hypot(x - 300, y - EYE.y);
  return r > 95 ? (Math.atan2(x - 300, EYE.y - y) * 180) / Math.PI : null;
}
export function handleAt(x: number, y: number, reach = 24): Site | null {
  let best: Site | null = null;
  let d = reach;
  for (const { id } of SITES) {
    const r = Math.hypot(x - HANDLES[id][0], y - HANDLES[id][1]);
    if (r < d) [best, d] = [id, r];
  }
  return best;
}

export interface Scene {
  cuts: Cuts;
  /** The light, or null */
  light: [number, number] | null;
  open: Side[];
  /** Seconds, for the moving pulses; null: no movement */
  t: number | null;
  /** 0 wide pupils, 1 small ones */
  pupils: number;
  handles: boolean;
  hover?: Site | null;
  /** Highlight one place, without cutting it */
  mark?: Site | null;
  labels: boolean;
}

export function pathway(c: CanvasRenderingContext2D, w: number, look: Look, s: Scene): void {
  const z = w / PW;
  const [blue, orange] = colours(look.dark);
  const tint = (sx: number) => (sx < 0 ? blue : orange);
  const font = (px: number, bold = false) => `${bold ? 700 : 400} ${Math.max(px, 10.5 / z)}px system-ui, sans-serif`;
  c.save();
  c.scale(z, z);
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // The brain
  c.beginPath();
  c.moveTo(300, 262);
  for (const m of [1, -1] as const) {
    const x = (v: number) => 300 + m * v;
    if (m === 1) c.bezierCurveTo(x(30), 236, x(150), 236, x(186), 330), c.bezierCurveTo(x(262), 390, x(250), 560, x(172), 630), c.bezierCurveTo(x(120), 694, x(24), 706, x(6), 682), c.lineTo(300, 660);
    else c.moveTo(300, 262), c.bezierCurveTo(x(30), 236, x(150), 236, x(186), 330), c.bezierCurveTo(x(262), 390, x(250), 560, x(172), 630), c.bezierCurveTo(x(120), 694, x(24), 706, x(6), 682), c.lineTo(300, 660);
  }
  c.fillStyle = withAlpha(look.dark ? '#c9a8b8' : '#d9a8b4', look.dark ? 0.1 : 0.22);
  c.fill();
  c.strokeStyle = withAlpha(look.dark ? '#e0c3cf' : '#8d5b6b', 0.4);
  c.lineWidth = 1.6;
  c.stroke();
  c.beginPath();
  c.moveTo(300, 470);
  c.lineTo(300, 668);
  c.stroke();
  // Thalamus on both sides, and the midbrain between them
  for (const m of [-1, 1]) {
    c.beginPath();
    c.ellipse(300 + m * 110, 428, 25, 15, m * 0.35, 0, 7);
    c.fillStyle = withAlpha(look.text, 0.1);
    c.fill();
    c.strokeStyle = withAlpha(look.text, 0.35);
    c.stroke();
    c.setLineDash([3, 4]);
    c.strokeStyle = withAlpha(look.text, 0.5);
    c.beginPath();
    c.moveTo(300 + m * 78, 392);
    c.quadraticCurveTo(300 + m * 52, 432, 300 + m * 24, 438);
    c.stroke();
    c.setLineDash([]);
  }
  c.beginPath();
  c.ellipse(300, 440, 25, 15, 0, 0, 7);
  c.fillStyle = withAlpha(look.text, 0.1);
  c.fill();
  c.strokeStyle = withAlpha(look.text, 0.35);
  c.stroke();

  // The world, as a ring
  for (const m of [-1, 1]) {
    c.beginPath();
    c.arc(300, EYE.y, RING, m < 0 ? -Math.PI : -Math.PI / 2, m < 0 ? -Math.PI / 2 : 0);
    c.strokeStyle = withAlpha(tint(m), 0.32);
    c.lineWidth = 15;
    c.lineCap = 'butt';
    c.stroke();
    c.lineCap = 'round';
  }
  // Eyes
  const nose = () => {
    c.beginPath();
    c.moveTo(286, 238);
    c.quadraticCurveTo(292, 176, 300, 160);
    c.quadraticCurveTo(308, 176, 314, 238);
    c.strokeStyle = withAlpha(look.text, 0.35);
    c.lineWidth = 1.6;
    c.stroke();
  };
  nose();
  for (const e of ['L', 'R'] as Side[]) {
    const x = eyeX(e);
    c.beginPath();
    c.arc(x, EYE.y, EYE.r, 0, 7);
    c.fillStyle = look.dark ? '#e8edf6' : '#ffffff';
    c.globalAlpha = look.dark ? 0.14 : 1;
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = withAlpha(look.text, 0.7);
    c.lineWidth = 2;
    c.stroke();
    // Cornea, iris with its pupil, lens
    c.beginPath();
    c.arc(x, EYE.y - EYE.r + 7, 15, -Math.PI + 0.35, -0.35);
    c.stroke();
    const gap = 9 - 5.5 * s.pupils;
    c.strokeStyle = look.dark ? '#7fb08a' : '#4d7f59';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x - 19, EYE.y - 28);
    c.lineTo(x - gap, EYE.y - 30);
    c.moveTo(x + 19, EYE.y - 28);
    c.lineTo(x + gap, EYE.y - 30);
    c.stroke();
  }

  // Fibres
  const active = (q: Strand): boolean => {
    if (!s.light || !s.open.includes(q.eye)) return false;
    const [x, y] = s.light;
    if (!inField(q.eye, x, y) || inBlindSpot(q.eye, x, y)) return false;
    const r = Math.hypot(x, y);
    return q.sx === (x < 0 ? -1 : 1) && q.up === y >= 0 && q.k === (r < SPARED ? 0 : r < 32 ? 1 : 2);
  };
  const cutAt = (q: Strand): number => {
    let at = Infinity;
    for (const id of s.cuts) {
      if (id.startsWith('v1') && q.k === 0) continue;
      const v = q.at[id];
      if (v !== undefined && v < at) at = v;
    }
    return at;
  };
  const line = (pts: P[]) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  };
  for (const q of STRANDS) {
    const cut = cutAt(q);
    const col = tint(q.sx);
    const n = Math.min(q.pts.length, Math.floor(cut) + 1);
    c.strokeStyle = withAlpha(col, s.light ? 0.42 : 0.75);
    c.lineWidth = 1.5;
    line(q.pts.slice(0, n));
    if (n < q.pts.length) {
      c.strokeStyle = withAlpha(look.text, 0.2);
      c.setLineDash([2, 5]);
      line(q.pts.slice(n));
      c.setLineDash([]);
    }
  }
  if (s.light) {
    const [lx, ly] = s.light;
    const from = ringPlace(lx);
    for (const e of s.open) {
      const pupil: P = [eyeX(e), EYE.y - EYE.r + 5];
      const nosey = !inField(e, lx, ly) && (e === 'L' ? lx > 0 : lx < 0);
      c.strokeStyle = withAlpha(look.dark ? '#fff3b0' : '#8a6d00', nosey ? 0.35 : 0.8);
      c.lineWidth = 1.6;
      if (nosey) {
        // The nose is in the way
        const u = (300 - from[0]) / (pupil[0] - from[0]);
        line([from, [300, from[1] + (pupil[1] - from[1]) * u]]);
      } else line([from, pupil, spot(e, lx)]);
    }
    for (const q of STRANDS) {
      if (!active(q)) continue;
      const cut = cutAt(q);
      const n = Math.min(q.pts.length, Math.floor(cut) + 1);
      const run = q.pts.slice(0, n);
      const col = tint(q.sx);
      c.strokeStyle = withAlpha(col, 0.35);
      c.lineWidth = 8;
      line(run);
      c.strokeStyle = col;
      c.lineWidth = 2.8;
      line(run);
      if (s.t !== null)
        for (let j = 0; j < 4; j++) {
          const u = ((s.t * 34 + j * 26) % 104) + (q.eye === 'L' ? 0 : 2);
          if (u >= n - 1) continue;
          const [a, b] = [q.pts[Math.floor(u)], q.pts[Math.floor(u) + 1]];
          const f = u % 1;
          c.beginPath();
          c.arc(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 4.2, 0, 7);
          c.fillStyle = look.dark ? '#ffffff' : '#10131c';
          c.fill();
        }
      if (cut === Infinity) {
        const [x, y] = q.pts[q.pts.length - 1];
        const g = c.createRadialGradient(x, y, 0, x, y, 20);
        g.addColorStop(0, withAlpha(col, 0.9));
        g.addColorStop(1, withAlpha(col, 0));
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, 20, 0, 7);
        c.fill();
      }
    }
    // The light itself
    const g = c.createRadialGradient(from[0], from[1], 0, from[0], from[1], 21);
    g.addColorStop(0, '#fff6c8');
    g.addColorStop(0.4, 'rgba(255, 214, 90, 0.9)');
    g.addColorStop(1, 'rgba(255, 214, 90, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(from[0], from[1], 21, 0, 7);
    c.fill();
    c.fillStyle = '#5a4300';
    if (Math.abs(ly) > 8) {
      const m = ly > 0 ? -1 : 1;
      c.beginPath();
      c.moveTo(from[0] - 5, from[1] - 2 * m);
      c.lineTo(from[0] + 5, from[1] - 2 * m);
      c.lineTo(from[0], from[1] + 5 * m);
      c.fill();
    }
  }
  // Covers
  for (const e of ['L', 'R'] as Side[]) {
    if (s.open.includes(e)) continue;
    const x = eyeX(e);
    c.strokeStyle = look.dark ? '#aab4c8' : '#3a4256';
    c.lineWidth = 9;
    c.beginPath();
    c.arc(x, EYE.y + 4, EYE.r + 13, -Math.PI * 0.84, -Math.PI * 0.16);
    c.stroke();
  }
  // Handles
  for (const { id } of SITES) {
    const [x, y] = HANDLES[id];
    const cut = s.cuts.has(id);
    if (!s.handles && !cut && s.mark !== id) continue;
    const r = s.hover === id ? 13 : 11;
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = cut ? look.bad : s.mark === id ? withAlpha('#ffd166', 0.9) : withAlpha(look.surface, 0.72);
    c.fill();
    c.strokeStyle = cut ? '#ffffff' : look.text;
    c.lineWidth = cut ? 1.5 : 1.8;
    c.stroke();
    if (cut) {
      c.lineWidth = 2.6;
      line([[x - 4.5, y - 4.5], [x + 4.5, y + 4.5]]);
      line([[x + 4.5, y - 4.5], [x - 4.5, y + 4.5]]);
    }
  }
  if (s.labels) {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const tag = (t: string, x: number, y: number, col = look.muted, bold = false, align: CanvasTextAlign = 'center') => {
      c.font = font(13, bold);
      c.textAlign = align;
      c.lineWidth = 4;
      c.strokeStyle = look.bg;
      c.strokeText(t, x, y);
      c.fillStyle = col;
      c.fillText(t, x, y);
    };
    tag('Left half', 176, 42, blue, true, 'right');
    tag('Right half', 424, 42, orange, true, 'left');
    tag('Optic nerve', 126, 252, look.muted, false, 'center');
    tag('Chiasm', 300, 300);
    tag('Optic tract', 456, 370, look.muted, false, 'center');
    tag('Thalamus (LGN)', 300 - 104, 455);
    tag('Midbrain', 300, 470);
    tag('Upper half', 546, 494, look.muted, false, 'center');
    tag('Lower half', 342, 548, look.muted, false, 'center');
    tag('Visual cortex', 300, 711, look.muted, false, 'center');
    tag('left eye', 218, 160 - 16, look.muted, false, 'center');
    tag('right eye', 382, 160 - 16, look.muted, false, 'center');
  }
  c.restore();
}

/** The chart that an eye doctor draws for one eye. `light` in degrees. */
export function chart(c: CanvasRenderingContext2D, w: number, h: number, look: Look, eye: Side, cuts: Cuts | null, light: [number, number] | null, marks: { x: number; y: number; seen: boolean }[] = []): void {
  const [blue, orange] = colours(look.dark);
  const z = w / 184;
  const X = (x: number) => w / 2 + x * z;
  const Y = (y: number) => h * (58 / 124) - y * z;
  const edge = () => {
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const [co, si] = [Math.cos(a), Math.sin(a)];
      const out = eye === 'R' ? co : -co;
      const r = 1 / Math.hypot(co / (out > 0 ? REACH.out : REACH.in), si / (si > 0 ? REACH.up : REACH.down));
      if (i) c.lineTo(X(r * co), Y(r * si));
      else c.moveTo(X(r * co), Y(r * si));
    }
  };
  c.save();
  edge();
  c.save();
  c.clip();
  if (cuts) {
    const step = 1;
    for (const [sx, up] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      const gone = !sees(eye, sx * 25, up * 25, cuts);
      c.fillStyle = gone ? (look.dark ? '#05070c' : '#2a3040') : withAlpha(sx < 0 ? blue : orange, up > 0 ? 0.62 : 0.46);
      c.fillRect(X(sx < 0 ? -95 : 0), Y(up > 0 ? 70 : 0), 95 * z + step, 70 * z + step);
    }
    // The centre may survive
    for (const [sx, up] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
      if (sees(eye, sx * 25, up * 25, cuts) || !sees(eye, sx * 2, up * 2, cuts)) continue;
      c.fillStyle = withAlpha(sx < 0 ? blue : orange, 0.85);
      c.beginPath();
      c.moveTo(X(0), Y(0));
      c.arc(X(0), Y(0), SPARED * 1.35 * z, sx < 0 ? (up > 0 ? Math.PI : Math.PI / 2) : up > 0 ? -Math.PI / 2 : 0, sx < 0 ? (up > 0 ? 1.5 * Math.PI : Math.PI) : up > 0 ? 0 : Math.PI / 2);
      c.fill();
    }
  } else {
    c.fillStyle = withAlpha(look.text, 0.07);
    c.fillRect(0, 0, w, h);
  }
  c.strokeStyle = withAlpha(cuts && !look.dark ? '#10131c' : look.text, 0.28);
  c.lineWidth = 1;
  for (const r of [30, 60]) {
    c.beginPath();
    c.arc(X(0), Y(0), r * z, 0, 7);
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, Y(0));
  c.lineTo(w, Y(0));
  c.moveTo(X(0), 0);
  c.lineTo(X(0), h);
  c.stroke();
  if (cuts) {
    c.fillStyle = look.dark ? '#05070c' : '#2a3040';
    c.beginPath();
    c.ellipse(X(eye === 'R' ? 15.5 : -15.5), Y(-1.5), 2.9 * z, 3.8 * z, 0, 0, 7);
    c.fill();
  }
  c.restore();
  edge();
  c.strokeStyle = withAlpha(look.text, 0.6);
  c.lineWidth = 1.5;
  c.stroke();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(X(0), Y(0), 2.2, 0, 7);
  c.fill();
  for (const m of marks) {
    const [x, y] = [X(m.x), Y(m.y)];
    if (m.seen) {
      c.beginPath();
      c.arc(x, y, 4.6, 0, 7);
      c.fillStyle = look.dark ? '#ffd95a' : '#8a6500';
      c.fill();
    } else {
      c.strokeStyle = cuts ? '#ffffff' : look.text;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x - 4, y - 4);
      c.lineTo(x + 4, y + 4);
      c.moveTo(x + 4, y - 4);
      c.lineTo(x - 4, y + 4);
      c.stroke();
    }
  }
  if (light) {
    c.beginPath();
    c.arc(X(light[0]), Y(light[1]), 5, 0, 7);
    c.fillStyle = '#ffd95a';
    c.fill();
    c.strokeStyle = '#3a2c00';
    c.lineWidth = 1.5;
    c.stroke();
  }
  c.restore();
}
