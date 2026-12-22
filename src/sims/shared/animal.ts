/**
 * An animal that gets up: from a capybara on four legs (t = 0) to a person on two (t = 1).
 * Everything is a point in metres, facing right, with the ground at y = 0. Drawn from tubes, with brain and cord.
 */
import { withAlpha } from './canvas';

export type XY = [number, number];
/** A piece of body: a tube through points that each have their own thickness */
export type Tube = [number, number, number][];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const deg = Math.PI / 180;
const go = (p: XY, angle: number, d: number): XY => [p[0] + Math.cos(angle) * d, p[1] + Math.sin(angle) * d];

export type Spot = 'brain' | 'neck' | 'back';

export interface Pose {
  body: Tube[];
  far: Tube[];
  ear: [number, number, number];
  eye: [number, number, number];
  brain: { at: XY; w: number; h: number };
  cerebellum: { at: XY; r: number };
  /** The cord from the brain to its end */
  cord: XY[];
  /** Where the arrows stand */
  spots: Record<Spot, XY>;
}

/** Angle of the trunk above the horizontal, in degrees. */
export const lean = (t: number): number => 90 * t;

export function pose(t: number): Pose {
  const th = lean(t) * deg;
  const neckA = mix(32, 88, t) * deg;
  const hip: XY = [mix(-0.95, -0.08, t), mix(0.74, 0.98, t) + 0.05 * Math.sin(Math.PI * t)];
  const L = mix(1.2, 0.49, t);
  const chest = go(hip, th, L * 0.55);
  const shoulder = go(hip, th, L);
  const headAt = go(shoulder, neckA, mix(0.5, 0.29, t));
  const up: XY = [-Math.sin(th), Math.cos(th)];
  const off = (p: XY, d: number): XY => [p[0] + up[0] * d, p[1] + up[1] * d];

  const footY = 0.05;
  const leg = (dx: number): Tube => {
    const foot: XY = [hip[0] + mix(-0.02, 0.0, t) + dx, footY];
    const knee: XY = [(hip[0] + foot[0]) / 2 + mix(0.12, 0.05, t), mix(0.4, 0.52, t)];
    return [
      [hip[0] + dx * 0.3, hip[1] - mix(0.08, 0.04, t), mix(0.27, 0.135, t)],
      [knee[0], knee[1], mix(0.13, 0.085, t)],
      [foot[0], foot[1] + 0.05, mix(0.08, 0.055, t)],
      [foot[0] + mix(0.13, 0.15, t), foot[1], mix(0.06, 0.042, t)],
    ];
  };
  const arm = (dx: number): Tube => {
    const free = Math.min(1, t * 1.6);
    const hand: XY = [shoulder[0] + mix(0.02, 0.2, t) + dx, mix(footY + 0.03, shoulder[1] - 0.6, free)];
    const elbow: XY = [(shoulder[0] + hand[0]) / 2 + mix(-0.06, -0.05, t), (shoulder[1] + hand[1]) / 2 + 0.02];
    const start = off([shoulder[0], shoulder[1]], mix(-0.1, 0, t));
    return [
      [start[0], start[1], mix(0.19, 0.085, t)],
      [elbow[0], elbow[1], mix(0.1, 0.062, t)],
      [hand[0], hand[1], mix(0.075, 0.05, t)],
    ];
  };
  const trunk: Tube = [
    [hip[0], hip[1], mix(0.42, 0.16, t)],
    [chest[0], chest[1], mix(0.45, 0.165, t)],
    [shoulder[0], shoulder[1], mix(0.33, 0.13, t)],
  ];
  const neck: Tube = [
    [shoulder[0], shoulder[1], mix(0.31, 0.09, t)],
    [headAt[0] - mix(0.02, 0.02, t), headAt[1] - mix(0.02, 0.1, t), mix(0.24, 0.075, t)],
  ];
  const skull: Tube = [
    [headAt[0] - mix(0, 0.035, t), headAt[1] + mix(0.02, 0.05, t), mix(0.23, 0.165, t)],
    [headAt[0] + mix(0.12, 0.045, t), headAt[1] + mix(0.01, 0.03, t), mix(0.22, 0.155, t)],
  ];
  const snout: Tube = [
    [headAt[0] + mix(0.1, 0.05, t), headAt[1] - mix(0.02, 0.05, t), mix(0.21, 0.12, t)],
    [headAt[0] + mix(0.46, 0.105, t), headAt[1] - mix(0.05, 0.08, t), mix(0.17, 0.09, t)],
  ];
  const nose: Tube = [
    [headAt[0] + mix(0.5, 0.13, t), headAt[1] + mix(0.02, 0.02, t), mix(0.1, 0.05, t)],
    [headAt[0] + mix(0.52, 0.215, t), headAt[1] + mix(-0.02, -0.015, t), mix(0.1, 0.028, t)],
  ];

  const brainAt: XY = [headAt[0] + mix(-0.01, -0.005, t), headAt[1] + mix(0.09, 0.075, t)];
  const w = mix(0.13, 0.142, t);
  const h = mix(0.078, 0.105, t);
  const cbl: XY = [brainAt[0] - mix(0.13, 0.085, t), brainAt[1] - mix(0.015, 0.1, t)];
  const stem: XY = [brainAt[0] - mix(0.1, 0.02, t), brainAt[1] - mix(0.055, 0.12, t)];
  const back = mix(0.27, 0.085, t);
  const neckBack = go(shoulder, neckA, mix(0.2, 0.12, t));
  const nd = mix(0.17, 0.035, t);
  const cord: XY[] = [
    [brainAt[0], brainAt[1] - h * 0.5],
    stem,
    [neckBack[0] - Math.sin(neckA) * nd, neckBack[1] + Math.cos(neckA) * nd],
    off(shoulder, back),
    off(chest, back + mix(0.05, 0.01, t)),
    off(go(hip, th, L * 0.12), back),
  ];
  return {
    body: [leg(0.06), trunk, neck, skull, snout, nose, arm(0.03)],
    far: [leg(-0.14), arm(mix(0.2, -0.06, t))],
    ear: [headAt[0] - mix(0.12, 0.03, t), headAt[1] + mix(0.2, -0.015, t), mix(0.065, 0.04, t)],
    eye: [headAt[0] + mix(0.2, 0.118, t), headAt[1] + mix(0.1, 0.01, t), mix(0.026, 0.017, t)],
    brain: { at: brainAt, w, h },
    cerebellum: { at: cbl, r: mix(0.05, 0.05, t) },
    cord,
    spots: { brain: brainAt, neck: cord[2], back: off(go(hip, th, L * 0.36), back + mix(0.04, 0.008, t)) },
  };
}

export interface Frame {
  X: (x: number) => number;
  Y: (y: number) => number;
  /** Pixels per metre */
  s: number;
}
/** Yellow, like the drawings of nerves in old books. */
export const CORD = '#ffd166';

/** The body with an outline, an ear and an eye. */
export function drawBody(ctx: CanvasRenderingContext2D, p: Pose, t: number, f: Frame): void {
  const { X, Y, s } = f;
  const fur = blend([168, 114, 78], [190, 146, 118], t);
  const dark = blend([112, 74, 50], [138, 100, 80], t);
  const tubes = (list: Tube[], grow: number, color: string) => {
    ctx.fillStyle = color;
    for (const tube of list) for (let i = 1; i < tube.length; i++) capsule(ctx, tube[i - 1], tube[i], grow, f);
  };
  const lw = Math.max(2, s * 0.012) / s;
  tubes(p.far, lw, dark);
  tubes(p.far, 0, blend([132, 88, 60], [160, 120, 96], t));
  const ear = (grow: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(X(p.ear[0]), Y(p.ear[1]), (p.ear[2] + grow) * s, 0, 7);
    ctx.fill();
  };
  if (t < 0.6) ear(lw, dark);
  tubes(p.body, lw, dark);
  if (t < 0.6) ear(0, dark);
  tubes(p.body, 0, fur);
  if (t >= 0.6) ear(0, withAlpha(dark, 0.8));
  ctx.fillStyle = '#2b1d16';
  ctx.beginPath();
  ctx.arc(X(p.eye[0]), Y(p.eye[1]), p.eye[2] * s, 0, 7);
  ctx.fill();
}

/** Brain, cerebellum and spinal cord. */
export function drawNervous(ctx: CanvasRenderingContext2D, p: Pose, f: Frame): void {
  const { X, Y, s } = f;
  const cord = smooth(p.cord);
  const path = () => {
    ctx.beginPath();
    cord.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
  };
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = '#6b4a1f';
  ctx.lineWidth = 0.062 * s;
  path();
  ctx.stroke();
  ctx.strokeStyle = CORD;
  ctx.lineWidth = 0.042 * s;
  path();
  ctx.stroke();
  ctx.lineWidth = Math.max(1, 0.01 * s);
  ctx.strokeStyle = '#6b4a1f';
  ctx.fillStyle = CORD;
  for (const [x, y, rx, ry] of [
    [...p.cerebellum.at, p.cerebellum.r, p.cerebellum.r * 0.85],
    [...p.brain.at, p.brain.w, p.brain.h],
  ] as [number, number, number, number][]) {
    ctx.beginPath();
    ctx.ellipse(X(x), Y(y), rx * s, ry * s, 0, 0, 7);
    ctx.fill();
    ctx.stroke();
  }
}

function blend(a: number[], b: number[], t: number): string {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

/** A tube between two circles of different size. */
function capsule(ctx: CanvasRenderingContext2D, a: [number, number, number], b: [number, number, number], grow: number, { X, Y, s }: Frame) {
  const [x0, y0, r0] = [X(a[0]), Y(a[1]), (a[2] + grow) * s];
  const [x1, y1, r1] = [X(b[0]), Y(b[1]), (b[2] + grow) * s];
  const d = Math.hypot(x1 - x0, y1 - y0);
  ctx.beginPath();
  if (d <= Math.abs(r0 - r1) + 0.01) {
    const big = r0 > r1;
    ctx.arc(big ? x0 : x1, big ? y0 : y1, Math.max(r0, r1), 0, 7);
  } else {
    const a0 = Math.atan2(y1 - y0, x1 - x0);
    const k = Math.acos((r0 - r1) / d);
    ctx.arc(x0, y0, r0, a0 + k, a0 - k + 2 * Math.PI);
    ctx.arc(x1, y1, r1, a0 - k, a0 + k);
  }
  ctx.closePath();
  ctx.fill();
}

/** A smooth line through all points. */
export function smooth(p: XY[], n = 12): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) {
      const u = k / n;
      out.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)) as XY);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}
