/** Draws the patient, a capybara seen from the front, and the tools of the examination. */
import { roundRect } from '../shared/canvas';
import { gaze, type Patient, type Test } from './model';

const FUR = '#a8724e';
const EDGE = '#6f452e';
const PALE = '#c4956f';
const INK = '#2b1d16';

/** How long each test takes, in seconds. */
export const LENGTH: Record<Test, number> = { smell: 3.6, read: 4, light: 4, follow: 6.4, touch: 3.6, smile: 2.4, whisper: 3.6, bitter: 3.6, aah: 2.4, shrug: 2.4, tongue: 2.4 };

const WAY: [number, number][] = [[0, 0], [0.95, 0], [0.95, -0.9], [0.95, 0.9], [0, 0], [-0.95, 0], [-0.95, -0.9], [-0.95, 0.9], [0, 0]];
/** The path of the finger during the test. */
export function finger(t: number): [number, number] {
  const u = Math.min(WAY.length - 1.001, Math.max(0, (t / LENGTH.follow) * (WAY.length - 1)));
  const i = Math.floor(u);
  const k = ease((u - i) * 1.35);
  return [WAY[i][0] + (WAY[i + 1][0] - WAY[i][0]) * k, WAY[i][1] + (WAY[i + 1][1] - WAY[i][1]) * k];
}
const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface Scene {
  patient: Patient;
  test: Test | null;
  /** Seconds since the test began */
  t: number;
  /** Where the patient looks, -1 to 1 */
  look: [number, number];
  colors: { text: string; bg: string; surface: string; font: string; muted: string };
}

export function drawPatient(ctx: CanvasRenderingContext2D, w: number, h: number, sc: Scene): void {
  const s = Math.min(w / 3.3, h / 3.02);
  ctx.save();
  ctx.translate(w / 2, h * 0.47);
  ctx.scale(s, s);
  ctx.lineJoin = ctx.lineCap = 'round';
  const { patient: p, test, t } = sc;
  // The right side of the patient is on the left of the picture.
  const weak = p.side === 'right' ? -1 : 1;
  const is = (n: number) => p.nerve === n;
  const half = test ? LENGTH[test] / 2 : 1;
  /** Tests that take one side after the other: first the patient's right, then the left. */
  const turn = t < half ? -1 : 1;
  const within = t < half ? t : t - half;
  const act = ease(t / 0.45);

  // Shoulders
  const lift = (side: number) => (test === 'shrug' ? (is(11) && side === weak ? 0.02 : 0.24) * act : 0) - (is(11) && side === weak ? 0.05 : 0);
  ctx.fillStyle = '#4d7f9e';
  ctx.strokeStyle = '#2e5068';
  ctx.lineWidth = 0.035;
  ctx.beginPath();
  ctx.moveTo(-1.42, 1.75);
  ctx.bezierCurveTo(-1.45, 1.2 - lift(-1), -1.05, 0.98 - lift(-1), -0.5, 0.9);
  ctx.lineTo(0.5, 0.9);
  ctx.bezierCurveTo(1.05, 0.98 - lift(1), 1.45, 1.2 - lift(1), 1.42, 1.75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ears
  for (const e of [-1, 1]) {
    ctx.fillStyle = EDGE;
    ctx.beginPath();
    ctx.ellipse(e * 0.6, -0.95, 0.17, 0.21, e * 0.35, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#d9a98a';
    ctx.beginPath();
    ctx.ellipse(e * 0.605, -0.93, 0.09, 0.125, e * 0.35, 0, 7);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = FUR;
  ctx.strokeStyle = EDGE;
  ctx.beginPath();
  ctx.moveTo(0, -1.02);
  ctx.bezierCurveTo(0.5, -1.04, 0.8, -0.9, 0.83, -0.4);
  ctx.bezierCurveTo(0.86, 0.1, 0.8, 0.4, 0.72, 0.68);
  ctx.bezierCurveTo(0.62, 1.0, 0.3, 1.04, 0, 1.04);
  ctx.bezierCurveTo(-0.3, 1.04, -0.62, 1.0, -0.72, 0.68);
  ctx.bezierCurveTo(-0.8, 0.4, -0.86, 0.1, -0.83, -0.4);
  ctx.bezierCurveTo(-0.8, -0.9, -0.5, -1.04, 0, -1.02);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALE;
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 0.6, 0.46, 0, 0, 7);
  ctx.fill();

  // Eyes
  const target: [number, number] = test === 'follow' ? finger(t) : test ? [0, 0] : sc.look;
  for (const e of [-1, 1] as const) {
    const [ex, ey] = [e * 0.47, -0.38];
    const mine = e === weak;
    const covered = test === 'read' && e !== turn;
    const lit = test === 'light' ? (within > 0.35 && within < half - 0.25 ? turn : 0) : 0;
    // Light reaches the brain through the optic nerve; both pupils answer through the oculomotor nerves.
    const seen = lit !== 0 && !(is(2) && lit === weak);
    const reacts = !(is(3) && mine);
    const size = reacts ? (seen ? 0.042 + 0.05 * (1 - ease((within - 0.35) / 0.3)) : 0.092) : 0.118;
    const [gx, gy] = gaze(target[0], target[1], e, mine && [3, 4, 6].includes(p.nerve) ? p.nerve : 0);
    const close = test === 'smile' ? act * (is(7) && mine ? 0.12 : 1) : 0;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 0.225, 0.19, 0, 0, 7);
    ctx.clip();
    ctx.fillStyle = '#fbf6ee';
    ctx.fillRect(ex - 0.3, ey - 0.3, 0.6, 0.6);
    const [ix, iy] = [ex + gx * 0.105, ey + gy * 0.08];
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath();
    ctx.arc(ix, iy, 0.135, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#120c08';
    ctx.beginPath();
    ctx.arc(ix, iy, size, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffffdd';
    ctx.beginPath();
    ctx.arc(ix - 0.045, iy - 0.05, 0.02, 0, 7);
    ctx.fill();
    // Lids
    const droop = is(3) && mine ? 0.19 : is(7) && mine ? 0 : 0.045;
    const down = Math.max(droop, close * 0.39);
    ctx.fillStyle = '#93613f';
    ctx.fillRect(ex - 0.3, ey - 0.2, 0.6, down);
    ctx.restore();
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 0.225, 0.19, 0, 0, 7);
    ctx.stroke();
    if (down > 0.02 && down < 0.36) {
      ctx.beginPath();
      const k = Math.sqrt(Math.max(0, 1 - ((down - 0.19) / 0.19) ** 2)) * 0.225;
      ctx.moveTo(ex - k, ey - 0.19 + down);
      ctx.lineTo(ex + k, ey - 0.19 + down);
      ctx.stroke();
    }
    // Brow
    const raise = is(7) && mine ? -0.02 : test === 'smile' ? 0.03 * act : 0.02;
    ctx.lineWidth = 0.045;
    ctx.beginPath();
    ctx.moveTo(ex - 0.17, ey - 0.27 - raise);
    ctx.quadraticCurveTo(ex, ey - 0.35 - raise * 1.5, ex + 0.17, ey - 0.27 - raise);
    ctx.stroke();
    if (covered) {
      ctx.fillStyle = '#5b6473';
      ctx.strokeStyle = '#3a414d';
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.arc(ex, ey, 0.29, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex + e * 0.25, ey + 0.15);
      ctx.lineTo(ex + e * 0.75, ey + 0.55);
      ctx.lineWidth = 0.09;
      ctx.stroke();
    }
    if (lit === e) torch(ctx, ex, ey, e);
  }

  // Nose
  ctx.fillStyle = '#4a2f22';
  roundRect(ctx, -0.27, 0.05, 0.54, 0.25, 0.12);
  ctx.fill();
  ctx.fillStyle = '#1d120c';
  for (const e of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(e * 0.13, 0.18, 0.055, 0.04, e * -0.4, 0, 7);
    ctx.fill();
  }

  // Mouth
  const open = test === 'aah' ? act : test === 'tongue' || test === 'bitter' ? act * 0.8 : 0;
  const my = 0.58;
  if (open > 0.03) {
    const rx = 0.3;
    const ry = 0.29 * open;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, my + ry * 0.45, rx, ry, 0, 0, 7);
    ctx.fillStyle = '#6d1f26';
    ctx.fill();
    ctx.clip();
    // Two arches of the soft palate, and the uvula between them
    const up = (e: number) => (test === 'aah' ? (is(10) && e === weak ? 0.1 : -0.06 * act) : 0.02);
    ctx.fillStyle = '#d97b78';
    ctx.beginPath();
    ctx.moveTo(-0.35, my - 0.32);
    ctx.lineTo(-0.35, my + 0.1);
    ctx.quadraticCurveTo(-0.17, my - 0.02 + up(-1) * 1.6, 0, my + 0.03);
    ctx.quadraticCurveTo(0.17, my - 0.02 + up(1) * 1.6, 0.35, my + 0.1);
    ctx.lineTo(0.35, my - 0.32);
    ctx.fill();
    const lean = test === 'aah' && is(10) ? -weak * 0.07 : 0;
    ctx.strokeStyle = '#d97b78';
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    ctx.moveTo(lean * 0.4, my);
    ctx.lineTo(lean, my + 0.09);
    ctx.stroke();
    if (test !== 'tongue') {
      ctx.fillStyle = '#e58d8a';
      ctx.beginPath();
      ctx.ellipse(0, my + 0.42 * open, 0.23, 0.16, 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.ellipse(0, my + ry * 0.45, rx, ry, 0, 0, 7);
    ctx.stroke();
    if (test === 'tongue') {
      ctx.save();
      ctx.translate(0, my + 0.1);
      ctx.rotate(is(12) ? -weak * 0.6 * act : 0);
      ctx.fillStyle = '#ec8f90';
      ctx.strokeStyle = '#a3484d';
      ctx.lineWidth = 0.025;
      const len = 0.42 * act;
      ctx.beginPath();
      ctx.moveTo(-0.15, 0);
      ctx.lineTo(-0.15, len * 0.7);
      ctx.quadraticCurveTo(-0.14, len, 0, len);
      ctx.quadraticCurveTo(0.14, len, 0.15, len * 0.7);
      ctx.lineTo(0.15, 0);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0.02);
      ctx.lineTo(0, len * 0.7);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    const corner = (e: number) => (is(7) && e === weak ? 0.075 : test === 'smile' ? -0.15 * act : -0.02);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.moveTo(0, 0.3);
    ctx.lineTo(0, my - 0.02);
    ctx.stroke();
    ctx.beginPath();
    for (const e of [-1, 1]) {
      ctx.moveTo(0, my - 0.02);
      ctx.quadraticCurveTo(e * 0.2, my + 0.08, e * 0.38, my + corner(e));
    }
    ctx.stroke();
    if (test === 'smile')
      for (const e of [-1, 1])
        if (!(is(7) && e === weak)) {
          ctx.lineWidth = 0.025;
          ctx.beginPath();
          ctx.arc(e * 0.36, my - 0.15, 0.13, e > 0 ? -0.4 : Math.PI - 0.6, e > 0 ? 0.6 : Math.PI + 0.4);
          ctx.stroke();
        }
  }
  // Whiskers
  ctx.strokeStyle = '#7d5135';
  ctx.lineWidth = 0.014;
  ctx.beginPath();
  for (const e of [-1, 1])
    for (const k of [-1, 0, 1]) {
      ctx.moveTo(e * 0.42, 0.42 + k * 0.05);
      ctx.lineTo(e * 0.68, 0.4 + k * 0.1);
    }
  ctx.stroke();

  // Tools and answers for tests of one side at a time
  const near = ease(within / 0.35) * (1 - ease((within - half + 0.35) / 0.3));
  const answer = within > 0.7 && within < half - 0.05;
  const say = (good: string, bad: string, n: number) => answer && bubble(ctx, turn, is(n) && turn === weak ? bad : good, sc);
  if (test === 'smell') {
    const [x, y] = [turn * (0.16 + 0.4 * (1 - near)), 0.52 + 0.5 * (1 - near)];
    ctx.fillStyle = '#f3efe6';
    ctx.strokeStyle = '#7a7466';
    ctx.lineWidth = 0.025;
    roundRect(ctx, x - 0.13, y, 0.26, 0.24, 0.05);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4b2c17';
    ctx.beginPath();
    ctx.ellipse(x, y + 0.02, 0.12, 0.035, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 0.022;
    ctx.beginPath();
    for (const d of [-0.05, 0.05]) {
      ctx.moveTo(x + d, y - 0.03);
      ctx.bezierCurveTo(x + d + 0.05, y - 0.12, x + d - 0.05, y - 0.18, x + d + 0.02, y - 0.27);
    }
    ctx.stroke();
    say('Coffee!', 'Nothing.', 1);
  } else if (test === 'read') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#8a8f99';
    ctx.lineWidth = 0.02;
    roundRect(ctx, -0.42, 0.72, 0.84, 0.4, 0.04);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15181f';
    ctx.font = `700 0.26px ${sc.colors.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('K A P Y', 0, 0.93);
    say('K, A, P, Y.', 'All dark.', 2);
  } else if (test === 'touch') {
    const x = turn * (0.68 + 0.5 * (1 - near) + 0.03 * Math.sin(within * 14) * near);
    ctx.strokeStyle = '#e9e2d2';
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(x, 0.12);
    ctx.lineTo(x + turn * 0.6, 0.4);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#b9b4a6';
    ctx.lineWidth = 0.015;
    ctx.beginPath();
    ctx.ellipse(x, 0.12, 0.09, 0.065, turn * 0.4, 0, 7);
    ctx.fill();
    ctx.stroke();
    say('I feel it.', 'Did you start?', 5);
  } else if (test === 'whisper') {
    ctx.strokeStyle = '#8ecbf2';
    ctx.lineWidth = 0.03;
    for (let k = 0; k < 3; k++) {
      const u = (within * 0.9 + k / 3) % 1;
      ctx.globalAlpha = (1 - u) * near;
      ctx.beginPath();
      ctx.arc(turn * (1.45 - u * 0.45), -0.85, 0.1 + 0.1 * u, turn > 0 ? Math.PI - 0.8 : -0.8, turn > 0 ? Math.PI + 0.8 : 0.8);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    say('Capybara!', 'What?', 8);
  } else if (test === 'bitter') {
    const x = turn * (0.13 + 0.25 * (1 - near));
    ctx.strokeStyle = '#d8dee8';
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(x, my + 0.1);
    ctx.lineTo(x + turn * 0.55, my + 0.75);
    ctx.stroke();
    ctx.fillStyle = '#9ccb3b';
    ctx.beginPath();
    ctx.arc(x, my + 0.12, 0.045, 0, 7);
    ctx.fill();
    say('Bitter!', 'Nothing.', 9);
  } else if (test === 'aah' && t > 0.3) bubble(ctx, 1, is(10) ? 'aa…hh…' : 'Aaaaah!', sc);

  if (test === 'follow' || !test) {
    const [fx, fy] = test ? finger(t) : sc.look;
    if (test || Math.hypot(fx, fy) > 0.02) {
      ctx.save();
      ctx.translate(fx * 1.25, -0.38 + fy * 0.85);
      ctx.fillStyle = '#eebd9c';
      ctx.strokeStyle = '#8b5e45';
      ctx.lineWidth = 0.02;
      roundRect(ctx, -0.06, 0, 0.12, 0.5, 0.06);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbe3d5';
      roundRect(ctx, -0.035, 0.02, 0.07, 0.08, 0.03);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  ctx.font = `600 ${Math.max(11, Math.min(14, w / 42))}px ${sc.colors.font}`;
  ctx.fillStyle = sc.colors.muted;
  ctx.textAlign = 'left';
  ctx.fillText('the patient’s right', 10, 20);
  ctx.textAlign = 'right';
  ctx.fillText('the patient’s left', w - 10, 20);
}

function torch(ctx: CanvasRenderingContext2D, x: number, y: number, e: number) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, 0.42);
  g.addColorStop(0, 'rgba(255, 244, 190, 0.38)');
  g.addColorStop(1, 'rgba(255, 244, 190, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 0.42, 0, 7);
  ctx.fill();
  ctx.translate(x + e * 0.42, y + 0.3);
  ctx.rotate(e > 0 ? 0.62 : Math.PI - 0.62);
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(-0.06, -0.1, 0.08, 0.2);
  ctx.fillStyle = '#444b58';
  roundRect(ctx, 0.02, -0.09, 0.5, 0.18, 0.05);
  ctx.fill();
  ctx.restore();
}

function bubble(ctx: CanvasRenderingContext2D, side: number, text: string, sc: Scene) {
  ctx.save();
  ctx.font = `700 0.17px ${sc.colors.font}`;
  const w = ctx.measureText(text).width + 0.24;
  const x = side * 1.1 - w / 2;
  const y = 0.42;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2b3447';
  ctx.lineWidth = 0.02;
  roundRect(ctx, x, y, w, 0.32, 0.13);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(side * 0.9, y + 0.31);
  ctx.lineTo(side * 0.68, y + 0.4);
  ctx.lineTo(side * 1.02, y + 0.31);
  ctx.fill();
  ctx.fillStyle = '#141a26';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, side * 1.1, y + 0.17);
  ctx.restore();
}
