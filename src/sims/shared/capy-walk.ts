/** A capybara from the side, facing right, that can walk, eat and scratch. (x, y) is on the ground below its middle; `s` is its length. */
export interface Gait {
  /** Position in the step cycle, in cycles */
  step: number;
  /** 0 standing, 1 walking with full steps */
  walk: number;
  /** 0 head up, 1 head in the grass */
  graze: number;
  /** 0 to 1, a hind leg scratches the side */
  scratch: number;
  /** Seconds, for chewing, scratching and shaking */
  t: number;
  /** Size of the shaking of a front leg, 0 to 1 */
  shake?: number;
  /** Bend forward, 0 to 1 */
  stoop?: number;
}
const FUR = '#a8714a';
const DARK = '#7b4d2f';
const FAR = '#8d5b3a';

export function capyWalk(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, g: Gait): void {
  const { walk, graze, scratch, t } = g;
  const stoop = g.stoop ?? 0;
  const bob = Math.sin(g.step * Math.PI * 4) * 0.008 * walk;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const leg = (hx: number, phase: number, color: string, extra = 0, lift = 0) => {
    const a = Math.sin((g.step + phase) * Math.PI * 2);
    const up = Math.max(0, Math.cos((g.step + phase) * Math.PI * 2)) * 0.05 * walk;
    const fx = hx + a * 0.085 * walk + extra;
    const fy = -0.02 - up - lift;
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.085;
    ctx.beginPath();
    ctx.moveTo(hx, -0.26 + bob);
    ctx.quadraticCurveTo(hx + a * 0.02 * walk + (extra ? 0.02 : 0.015), -0.14, fx, fy);
    ctx.stroke();
    ctx.lineWidth = 0.05;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 0.035, fy + 0.002);
    ctx.stroke();
  };
  leg(-0.24, 0.5, FAR);
  leg(0.2, 0, FAR);
  // Body
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.moveTo(-0.4, -0.25 + bob);
  ctx.bezierCurveTo(-0.43, -0.48 + bob, -0.2, -0.54 + bob, 0.02, -0.52 + bob);
  ctx.bezierCurveTo(0.2, -0.52 + bob, 0.33, -0.48 + bob + stoop * 0.04, 0.33, -0.33 + bob + stoop * 0.03);
  ctx.bezierCurveTo(0.33, -0.18 + bob, 0.1, -0.16 + bob, -0.05, -0.16 + bob);
  ctx.bezierCurveTo(-0.25, -0.15 + bob, -0.38, -0.14 + bob, -0.4, -0.25 + bob);
  ctx.fill();
  // Head: turns around the neck
  ctx.save();
  ctx.translate(0.25, -0.4 + bob + stoop * 0.03);
  const chew = graze * Math.sin(t * 9) * 0.02;
  ctx.rotate(graze * 0.95 + chew + stoop * 0.25 + Math.sin(g.step * Math.PI * 4) * 0.02 * walk);
  ctx.beginPath();
  ctx.moveTo(-0.08, -0.1);
  ctx.bezierCurveTo(0.0, -0.17, 0.08, -0.18, 0.16, -0.16);
  ctx.lineTo(0.3, -0.13);
  ctx.bezierCurveTo(0.35, -0.12, 0.35, 0.0, 0.31, 0.03);
  ctx.bezierCurveTo(0.22, 0.07, 0.08, 0.09, -0.02, 0.12);
  ctx.bezierCurveTo(-0.12, 0.1, -0.14, -0.04, -0.08, -0.1);
  ctx.fill();
  ctx.fillStyle = DARK;
  ctx.beginPath();
  ctx.ellipse(0.05, -0.165, 0.028, 0.035, -0.3, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0.315, -0.075, 0.022, 0.03, 0.1, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#1d1512';
  ctx.beginPath();
  ctx.arc(0.14, -0.1, 0.016, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0.145, -0.105, 0.005, 0, 7);
  ctx.fill();
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 0.01;
  ctx.beginPath();
  ctx.moveTo(0.31, 0.0);
  ctx.quadraticCurveTo(0.25, 0.03, 0.2, 0.015 + Math.abs(chew));
  ctx.stroke();
  ctx.restore();
  // Near legs
  const shake = (g.shake ?? 0) * Math.sin(t * Math.PI * 10) * 0.02 * (1 - walk);
  leg(0.16, 0.5, FUR, shake);
  if (scratch > 0.02) {
    const k = scratch;
    const q = Math.sin(t * 32) * 0.03 * k;
    ctx.strokeStyle = FUR;
    ctx.lineWidth = 0.09;
    ctx.beginPath();
    ctx.moveTo(-0.27, -0.26);
    ctx.quadraticCurveTo(-0.27 + 0.16 * k, -0.1 - 0.06 * k, -0.26 + (0.28 + q) * k, -0.02 - (0.26 + q) * k);
    ctx.stroke();
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 0.012;
    ctx.globalAlpha = k;
    for (const i of [0, 1, 2]) {
      ctx.beginPath();
      ctx.arc(0.03 + i * 0.01, -0.3, 0.05 + i * 0.03, -1.4 + q * 4, -0.4 + q * 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else leg(-0.28, 0, FUR);
  ctx.restore();
}
