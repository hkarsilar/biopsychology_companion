/** Drawings for the frog and the fly. Everything is drawn from scratch in scene units (16 wide, 8 high). */

import { withAlpha } from '../shared/canvas';
import type { Stage } from './model';

const TAU = Math.PI * 2;

export interface FrogPal extends Record<string, string> {
  bg: string;
  surface: string;
  line: string;
  text: string;
  muted: string;
  accent: string;
  warn: string;
  excite: string;
  inhibit: string;
  good: string;
  bad: string;
  membrane: string;
}

const SKIN = '#6fa654';
const SKIN_DARK = '#4b7a3c';
const BELLY = '#d5dba6';
const TONGUE = '#e98a92';

export interface FrogPose {
  /** 0 closed, 1 wide open */
  mouth: number;
  /** How far the tongue is out, 0 to 1, and where it is going (scene units) */
  tongue: number;
  target: [number, number];
  /** Eyes sink into the head while swallowing */
  gulp: number;
  /** Where the eye looks, scene units */
  look: [number, number];
}

/** Base of the tongue, at the front of the lower jaw, in frog units */
const TIP: [number, number] = [1.36, -0.42];

export function frog(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, pose: FrogPose): void {
  const jaw = pose.mouth * 0.62;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Far hind foot and far front leg
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 0.17;
  ctx.beginPath();
  ctx.moveTo(0.72, 0.25);
  ctx.quadraticCurveTo(1.02, 0.55, 0.98, 0.93);
  ctx.stroke();
  toes(ctx, 0.98, 0.95, 0.24, SKIN_DARK);

  // Lower jaw and tongue, behind the head
  const [hx, hy] = [0.55, -0.34];
  const turn = (px: number, py: number): [number, number] => {
    const c = Math.cos(jaw);
    const k = Math.sin(jaw);
    return [hx + (px - hx) * c - (py - hy) * k, hy + (px - hx) * k + (py - hy) * c];
  };
  ctx.fillStyle = BELLY;
  ctx.beginPath();
  ctx.moveTo(...turn(0.5, -0.45));
  ctx.lineTo(...turn(1.38, -0.5));
  ctx.quadraticCurveTo(...turn(1.5, -0.36), ...turn(1.28, -0.26));
  ctx.quadraticCurveTo(...turn(0.95, -0.08), ...turn(0.45, 0.1));
  ctx.closePath();
  ctx.fill();
  if (pose.mouth > 0.05) {
    ctx.fillStyle = '#7c2f3a';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 0.08);
    ctx.lineTo(1.4, -0.58);
    ctx.lineTo(...turn(1.32, -0.48));
    ctx.closePath();
    ctx.fill();
  }
  if (pose.tongue > 0) {
    const [bx, by] = turn(...TIP);
    const tx = (pose.target[0] - x) / s;
    const ty = (pose.target[1] - y) / s;
    const ex = bx + (tx - bx) * pose.tongue;
    const ey = by + (ty - by) * pose.tongue;
    const sag = 0.16 * Math.sin(Math.PI * pose.tongue);
    ctx.strokeStyle = TONGUE;
    ctx.lineWidth = 0.15 - 0.05 * pose.tongue;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo((bx + ex) / 2, (by + ey) / 2 + sag, ex, ey);
    ctx.stroke();
    ctx.fillStyle = TONGUE;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 0.13, 0.1, 0.5, 0, TAU);
    ctx.fill();
  }

  // Body and upper head
  ctx.beginPath();
  ctx.moveTo(1.47, -0.56);
  ctx.bezierCurveTo(1.36, -0.8, 1.15, -0.97, 0.85, -1.0);
  ctx.bezierCurveTo(0.3, -1.06, -0.55, -0.82, -1.08, -0.12);
  ctx.bezierCurveTo(-1.42, 0.3, -1.5, 0.66, -1.28, 0.84);
  ctx.lineTo(0.2, 0.86);
  ctx.bezierCurveTo(0.56, 0.8, 0.72, 0.42, 0.72, 0.02);
  ctx.quadraticCurveTo(0.66, -0.18, 0.55, -0.36);
  ctx.quadraticCurveTo(1.0, -0.4, 1.47, -0.56);
  ctx.closePath();
  ctx.fillStyle = SKIN;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Pale belly and dark spots
  ctx.fillStyle = BELLY;
  ctx.beginPath();
  ctx.ellipse(0.42, 0.62, 0.62, 0.78, 0.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(-0.32, 0.02, 0.85, 0.72, 0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = withAlpha(SKIN_DARK, 0.85);
  for (const [a, b, r] of [[-0.75, -0.2, 0.14], [-0.35, -0.55, 0.16], [0.1, -0.8, 0.11], [-1.08, 0.18, 0.11], [-0.12, -0.35, 0.1], [0.3, -0.62, 0.08]] as const) {
    ctx.beginPath();
    ctx.ellipse(a, b, r * 1.3, r, 0.7, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  // Lip and nostril
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.moveTo(1.45, -0.55);
  ctx.quadraticCurveTo(1.0, -0.4, 0.56, -0.37);
  ctx.stroke();
  ctx.fillStyle = SKIN_DARK;
  ctx.beginPath();
  ctx.arc(1.28, -0.72, 0.03, 0, TAU);
  ctx.fill();
  // Ear drum
  ctx.strokeStyle = SKIN_DARK;
  ctx.fillStyle = withAlpha(SKIN_DARK, 0.4);
  ctx.beginPath();
  ctx.ellipse(0.4, -0.56, 0.11, 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();

  // Hind leg
  ctx.fillStyle = SKIN;
  ctx.strokeStyle = SKIN_DARK;
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.ellipse(-0.72, 0.45, 0.62, 0.36, -0.42, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 0.23;
  ctx.strokeStyle = SKIN;
  ctx.beginPath();
  ctx.moveTo(-0.32, 0.3);
  ctx.quadraticCurveTo(-0.85, 0.75, -1.12, 0.88);
  ctx.lineTo(-0.35, 0.95);
  ctx.stroke();
  toes(ctx, -0.35, 0.95, 0.34, SKIN);
  // Near front leg
  ctx.lineWidth = 0.2;
  ctx.beginPath();
  ctx.moveTo(0.4, 0.2);
  ctx.quadraticCurveTo(0.7, 0.6, 0.55, 0.95);
  ctx.stroke();
  toes(ctx, 0.55, 0.96, 0.26, SKIN);

  // Eye
  const ey = -1.06 + 0.2 * pose.gulp;
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0.72, ey, 0.29, 0, TAU);
  ctx.fill();
  if (pose.gulp < 0.6) {
    ctx.fillStyle = '#e8c547';
    ctx.beginPath();
    ctx.arc(0.75, ey - 0.02, 0.21, 0, TAU);
    ctx.fill();
    const dx = (pose.look[0] - x) / s - 0.75;
    const dy = (pose.look[1] - y) / s - ey;
    const d = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = '#15120a';
    ctx.beginPath();
    ctx.ellipse(0.75 + (0.06 * dx) / d, ey - 0.02 + (0.05 * dy) / d, 0.13, 0.085, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0.79 + (0.06 * dx) / d, ey - 0.06, 0.028, 0, TAU);
    ctx.fill();
  } else {
    ctx.strokeStyle = SKIN_DARK;
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.arc(0.73, ey - 0.02, 0.17, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
  ctx.restore();
}

function toes(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, colour: string) {
  ctx.strokeStyle = colour;
  const w = ctx.lineWidth;
  ctx.lineWidth = 0.07;
  for (const a of [-0.32, 0, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len * Math.cos(a), y + len * Math.sin(a) * 0.45);
    ctx.stroke();
  }
  ctx.lineWidth = w;
}

/** Parts of the frog's nervous system, in frog units, for the see-through view. */
export const PARTS = {
  eye: [0.72, -1.06],
  brain: [0.36, -0.8],
  motor: [0.02, -0.52],
  tongue: [0.98, -0.3],
} as const;

/** The nervous system seen through the skin; each part glows with its activity. */
export function nerves(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, act: { eye: number; brain: number; motor: number; muscle: number }, p: FrogPal): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  const line = (a: readonly [number, number], b: readonly [number, number], bend: number, on: number) => {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + bend, b[0], b[1]);
    ctx.strokeStyle = 'rgba(20, 24, 16, 0.75)';
    ctx.lineWidth = 0.1;
    ctx.stroke();
    ctx.strokeStyle = on > 0.05 ? p.excite : '#f1ead6';
    ctx.lineWidth = 0.05;
    ctx.stroke();
  };
  line(PARTS.eye, PARTS.brain, 0.04, act.eye);
  line(PARTS.brain, PARTS.motor, 0, act.brain);
  line(PARTS.motor, PARTS.tongue, 0.28, act.motor);
  const node = (at: readonly [number, number], r: number, on: number) => {
    if (on > 0.05) {
      const g = ctx.createRadialGradient(at[0], at[1], 0, at[0], at[1], r * 2.6);
      g.addColorStop(0, withAlpha(p.excite, 0.9 * on));
      g.addColorStop(1, withAlpha(p.excite, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(at[0], at[1], r * 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = on > 0.05 ? p.excite : '#f1ead6';
    ctx.strokeStyle = 'rgba(20, 24, 16, 0.75)';
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.arc(at[0], at[1], r, 0, TAU);
    ctx.fill();
    ctx.stroke();
  };
  node(PARTS.brain, 0.13, act.brain);
  node(PARTS.motor, 0.1, act.motor);
  ctx.restore();
}

export function fly(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, buzzing: boolean, p: FrogPal): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const flap = buzzing ? 0.35 + 0.5 * Math.abs(Math.sin(t * 47)) : 0.25;
  ctx.fillStyle = withAlpha(p.inhibit, 0.55);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.rotate(side * flap - 0.35);
    ctx.beginPath();
    ctx.ellipse(-0.1, -0.6, 0.2, 0.52, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = p.text;
  ctx.beginPath();
  ctx.ellipse(0.12, 0.02, 0.48, 0.26, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = p.bad;
  ctx.beginPath();
  ctx.arc(-0.38, -0.02, 0.19, 0, TAU);
  ctx.fill();
  if (!buzzing) {
    ctx.strokeStyle = p.text;
    ctx.lineWidth = 0.05;
    for (const k of [-0.15, 0.1, 0.35]) {
      ctx.beginPath();
      ctx.moveTo(k, 0.2);
      ctx.lineTo(k + 0.06, 0.45);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Egg, tadpole, tadpole with legs, froglet or frog, centred on x, y. */
export function stage(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, which: Stage, t: number, p: FrogPal): void {
  if (which === 'frog') {
    frog(ctx, x, y, s * 0.62, { mouth: 0, tongue: 0, target: [0, 0], gulp: 0, look: [x + 5, y - 1] });
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (which === 'egg') {
    for (const [a, b] of [[0, 0], [0.42, 0.1], [-0.4, 0.14], [0.2, -0.36], [-0.22, -0.32], [0.05, 0.42], [0.5, -0.3]] as const) {
      ctx.fillStyle = withAlpha(p.inhibit, 0.28);
      ctx.strokeStyle = withAlpha(p.inhibit, 0.6);
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.arc(a, b, 0.24, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a3324';
      ctx.beginPath();
      ctx.ellipse(a, b, 0.09, 0.07, 0.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const four = which === 'froglet';
  const legs = which !== 'tadpole';
  const colour = four ? SKIN : '#6d6a3c';
  const dark = four ? SKIN_DARK : '#4b4828';
  const tail = four ? 0.55 : 1.15;
  // Tail
  ctx.fillStyle = withAlpha(dark, 0.9);
  ctx.beginPath();
  ctx.moveTo(-0.25, -0.16);
  const w = Math.sin(t * 7) * 0.16;
  ctx.quadraticCurveTo(-0.3 - tail * 0.5, -0.32 + w, -0.25 - tail, w * 1.6);
  ctx.quadraticCurveTo(-0.3 - tail * 0.5, 0.32 + w, -0.25, 0.16);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = dark;
  if (legs) {
    ctx.lineWidth = 0.09;
    for (const [dx, k] of [[-0.18, 1], [-0.02, 0.8]] as const) {
      ctx.beginPath();
      ctx.moveTo(dx, 0.2);
      ctx.lineTo(dx - 0.26 * k, 0.48);
      ctx.lineTo(dx + 0.05, 0.62);
      ctx.stroke();
    }
  }
  if (four) {
    ctx.beginPath();
    ctx.moveTo(0.28, 0.2);
    ctx.lineTo(0.4, 0.5);
    ctx.lineTo(0.55, 0.6);
    ctx.stroke();
  }
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(0.12, 0, four ? 0.56 : 0.5, four ? 0.3 : 0.36, four ? -0.12 : 0, 0, TAU);
  ctx.fill();
  // Eye: on the side in a tadpole, on top in a froglet
  const [ex, ey] = four ? [0.42, -0.28] : [0.34, -0.08];
  ctx.fillStyle = '#e8c547';
  ctx.beginPath();
  ctx.arc(ex, ey, 0.1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#15120a';
  ctx.beginPath();
  ctx.arc(ex + 0.015, ey, 0.055, 0, TAU);
  ctx.fill();
  // Small round mouth of a tadpole, wide mouth of a froglet
  ctx.strokeStyle = '#2a2614';
  ctx.lineWidth = 0.03;
  ctx.beginPath();
  if (four) {
    ctx.moveTo(0.66, -0.06);
    ctx.quadraticCurveTo(0.5, 0.0, 0.32, 0.0);
  } else ctx.arc(0.58, 0.08, 0.05, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** Pond, plants and sky. `calm` seconds drive the ripples. */
export function pond(ctx: CanvasRenderingContext2D, t: number, p: FrogPal): void {
  // Far bank
  ctx.fillStyle = withAlpha(p.good, 0.16);
  ctx.beginPath();
  ctx.moveTo(0, 4.6);
  ctx.bezierCurveTo(3, 3.7, 5, 4.4, 8, 4.1);
  ctx.bezierCurveTo(11, 3.8, 13, 4.5, 16, 3.9);
  ctx.lineTo(16, 5.2);
  ctx.lineTo(0, 5.2);
  ctx.fill();
  // Water
  ctx.fillStyle = withAlpha(p.inhibit, 0.24);
  ctx.fillRect(0, 5.1, 16, 3);
  ctx.strokeStyle = withAlpha(p.inhibit, 0.5);
  ctx.lineWidth = 0.04;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = ((i * 3.7 + t * 0.12) % 18) - 1;
    const y = 5.5 + ((i * 0.83) % 2.2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 0.45, y - 0.09, x + 0.9, y);
    ctx.stroke();
  }
  // Reeds
  for (const [x, h, k] of [[0.7, 4.6, 0.12], [1.25, 3.7, -0.1], [15.1, 4.2, -0.14], [14.6, 3.2, 0.1]] as const) {
    const sway = Math.sin(t * 0.8 + x) * 0.08;
    ctx.strokeStyle = withAlpha(p.good, 0.6);
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    ctx.moveTo(x, 6.2);
    ctx.quadraticCurveTo(x + k, 6.2 - h * 0.6, x + k * 3 + sway, 6.2 - h);
    ctx.stroke();
    ctx.strokeStyle = '#8a5a3c';
    ctx.lineWidth = 0.26;
    ctx.beginPath();
    ctx.moveTo(x + k * 2.6 + sway * 0.85, 6.2 - h * 0.86);
    ctx.lineTo(x + k * 3 + sway, 6.2 - h);
    ctx.stroke();
  }
}

export function lily(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = '#3f7d57';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.17, 0, 0.12, TAU - 0.12);
  ctx.lineTo(x, y);
  ctx.fill();
  ctx.strokeStyle = '#57a076';
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.17, 0, 0.12, TAU - 0.12);
  ctx.stroke();
}
