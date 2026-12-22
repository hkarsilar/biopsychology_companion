/** Faces drawn from numbers, so that one can change a single distance and nothing else. */
export interface Face {
  skin: string;
  hair: string;
  iris: string;
  style: 'short' | 'long' | 'bun' | 'bald' | 'curly' | 'bob';
  /** All of these are 0 for an average face, about −1 to 1 */
  wide: number;
  jaw: number;
  /** Distance between the eyes */
  apart: number;
  /** Height of the eyes; up is more */
  eyes: number;
  eyeSize: number;
  brow: number;
  browTilt: number;
  thick: number;
  nose: number;
  noseWide: number;
  /** Height of the mouth; up is more */
  mouth: number;
  mouthWide: number;
  lips: number;
  /** −1 sad, 1 happy */
  smile: number;
  beard?: string;
  glasses?: boolean;
  shirt: string;
  /** What the muscles do right now. Without it, the face is at rest. */
  muscles?: Muscles;
}
/** How strongly a few groups of muscles pull, 0 to 1; the corners of the mouth go from −1 (down) to 1 (up) */
export interface Muscles {
  inner: number;
  outer: number;
  lower: number;
  wide: number;
  cheeks: number;
  wrinkle: number;
  corners: number;
  stretch: number;
  open: number;
}
export const AT_REST: Muscles = { inner: 0, outer: 0, lower: 0, wide: 0, cheeks: 0, wrinkle: 0, corners: 0, stretch: 0, open: 0 };
export const AVERAGE: Face = { skin: '#d8a582', hair: '#5a4030', iris: '#6a5a40', style: 'short', wide: 0, jaw: 0, apart: 0, eyes: 0, eyeSize: 0, brow: 0, browTilt: 0, thick: 0, nose: 0, noseWide: 0, mouth: 0, mouthWide: 0, lips: 0, smile: 0.1, shirt: '#5a6f94' };

const SKINS = ['#f0cdb0', '#e3b594', '#cf9a74', '#b17c56', '#8a5b3e', '#6a4430'];
const HAIRS = ['#2a211d', '#4b3324', '#7a5232', '#b78a4c', '#8d3f25', '#8f8c8a'];
const IRIS = ['#5b3c22', '#6e8a5c', '#5c88ac', '#7c6a45'];
const SHIRTS = ['#4d6c9c', '#8a4a55', '#4f7d62', '#6e5a94', '#a2743a', '#40505f'];

/** Somebody who does not exist. `r` gives numbers from 0 to 1. */
export function somebody(r: () => number, even = 1): Face {
  const n = () => (r() + r() - 1) * even;
  const k = Math.floor(r() * SKINS.length);
  const styles = ['short', 'long', 'bun', 'curly', 'bob', 'short'] as const;
  return {
    skin: SKINS[k],
    hair: k > 2 ? HAIRS[Math.floor(r() * 2)] : HAIRS[Math.floor(r() * HAIRS.length)],
    iris: k > 2 ? IRIS[0] : IRIS[Math.floor(r() * IRIS.length)],
    style: styles[Math.floor(r() * styles.length)],
    wide: n(), jaw: n(), apart: n(), eyes: n(), eyeSize: n(), brow: n(), browTilt: n(), thick: n(), nose: n(), noseWide: n(), mouth: n(), mouthWide: n(), lips: n(), smile: 0.1 + 0.2 * n(),
    shirt: SHIRTS[Math.floor(r() * SHIRTS.length)],
  };
}

function mix(a: string, b: string, t: number): string {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
/** Where the parts lie, in units of half the height of the head */
export function geometry(f: Face) {
  return {
    w: 0.7 + 0.05 * f.wide,
    ex: 0.27 + 0.045 * f.apart,
    ey: -0.06 - 0.05 * f.eyes,
    es: 0.12 + 0.016 * f.eyeSize,
    ny: 0.3 + 0.045 * f.nose,
    nw: 0.105 + 0.025 * f.noseWide,
    my: 0.55 - 0.05 * f.mouth,
    mw: 0.235 + 0.035 * f.mouthWide,
  };
}

/** A head with neck and shoulders. (x, y) is the middle of the head, s half its height in pixels. */
export function drawFace(c: CanvasRenderingContext2D, x: number, y: number, s: number, f: Face, body = true): void {
  const g = geometry(f);
  const dark = mix(f.skin, '#4a1f14', 0.34);
  const deep = mix(f.skin, '#3a140c', 0.55);
  const light = mix(f.skin, '#ffe0bf', 0.32);
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const oval = (px: number, py: number, rx: number, ry: number, a = 0) => {
    c.beginPath();
    c.ellipse(px, py, rx, ry, a, 0, 7);
  };
  const { w } = g;
  const chin = 0.3 + 0.07 * f.jaw;
  const e0 = f.muscles ?? AT_REST;
  const low = 1 + 0.1 * e0.open;
  // Hair behind the head
  c.fillStyle = mix(f.hair, '#000000', 0.25);
  if (f.style === 'long') {
    c.beginPath();
    c.moveTo(-w - 0.13, 1.35);
    c.bezierCurveTo(-w - 0.3, 0.3, -w - 0.22, -1.1, 0, -1.12);
    c.bezierCurveTo(w + 0.22, -1.1, w + 0.3, 0.3, w + 0.13, 1.35);
    c.fill();
  } else if (f.style === 'bob') {
    c.beginPath();
    c.moveTo(-w - 0.1, 0.62);
    c.bezierCurveTo(-w - 0.32, 0.1, -w - 0.2, -1.12, 0, -1.12);
    c.bezierCurveTo(w + 0.2, -1.12, w + 0.32, 0.1, w + 0.1, 0.62);
    c.fill();
  } else if (f.style === 'bun') {
    oval(0, -1.14, 0.27, 0.23);
    c.fill();
  } else if (f.style === 'curly') {
    for (let i = 0; i < 13; i++) {
      const a = Math.PI * (0.92 + (i / 12) * 1.16);
      oval(Math.cos(a) * (w + 0.06), -0.2 + Math.sin(a) * 0.82, 0.22, 0.22);
      c.fill();
    }
  }
  if (body) {
    c.fillStyle = f.shirt;
    c.beginPath();
    c.moveTo(-1.35, 2.05);
    c.bezierCurveTo(-1.3, 1.45, -0.8, 1.32, -0.36, 1.2);
    c.lineTo(0.36, 1.2);
    c.bezierCurveTo(0.8, 1.32, 1.3, 1.45, 1.35, 2.05);
    c.fill();
    c.fillStyle = dark;
    c.beginPath();
    c.moveTo(-0.33, 0.7);
    c.lineTo(-0.36, 1.2);
    c.quadraticCurveTo(0, 1.46, 0.36, 1.2);
    c.lineTo(0.33, 0.7);
    c.fill();
  }
  // Ears
  c.fillStyle = mix(f.skin, dark, 0.4);
  for (const m of [-1, 1]) {
    oval(m * (w + 0.015), 0.1, 0.09, 0.19, m * 0.12);
    c.fill();
  }
  // Head
  const grad = c.createRadialGradient(-0.12, -0.25, 0.1, 0, 0, 1.15);
  grad.addColorStop(0, light);
  grad.addColorStop(0.45, f.skin);
  grad.addColorStop(1, dark);
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(0, -0.98);
  c.bezierCurveTo(w * 1.06, -0.98, w * 1.1, -0.2, w, 0.14);
  c.bezierCurveTo(w * 0.93, 0.62, chin + 0.12, low, 0, low);
  c.bezierCurveTo(-chin - 0.12, low, -w * 0.93, 0.62, -w, 0.14);
  c.bezierCurveTo(-w * 1.1, -0.2, -w * 1.06, -0.98, 0, -0.98);
  c.fill();
  c.save();
  c.clip();
  // Cheeks and the shadow around the eyes
  const spot = (px: number, py: number, r: number, col: string, a: number) => {
    const q = c.createRadialGradient(px, py, 0, px, py, r);
    q.addColorStop(0, col + Math.round(a * 255).toString(16).padStart(2, '0'));
    q.addColorStop(1, `${col}00`);
    c.fillStyle = q;
    c.fillRect(px - r, py - r, 2 * r, 2 * r);
  };
  for (const m of [-1, 1]) {
    spot(m * 0.42, 0.34, 0.27, '#c8553e', 0.2);
    spot(m * g.ex, g.ey - 0.03, 0.24, deep, 0.3);
    spot(m * (g.nw + 0.03), g.ny - 0.02, 0.14, deep, 0.3);
  }
  spot(0, g.my + 0.17, 0.17, deep, 0.28);
  if (f.beard) {
    c.fillStyle = `${f.beard}d8`;
    c.beginPath();
    c.moveTo(-w - 0.05, 0.16);
    c.bezierCurveTo(-w * 0.75, 0.42, -0.42, g.my - 0.16, 0, g.my - 0.15);
    c.bezierCurveTo(0.42, g.my - 0.16, w * 0.75, 0.42, w + 0.05, 0.16);
    c.lineTo(w, 1.1);
    c.lineTo(-w, 1.1);
    c.fill();
  }
  c.restore();
  // Lines that the muscles draw into the skin
  if (f.muscles) {
    const line = (a: number, wide: number, d: (m: number) => void) => {
      if (a < 0.03) return;
      c.strokeStyle = deep + Math.round(Math.min(1, a) * 170).toString(16).padStart(2, '0');
      c.lineWidth = wide;
      for (const m of [-1, 1]) {
        c.beginPath();
        d(m);
        c.stroke();
      }
    };
    const up = (e0.inner + e0.outer) / 2;
    line(up * 0.8, 0.018, () => {
      c.moveTo(-0.34, -0.5);
      c.quadraticCurveTo(0, -0.53 - 0.03 * e0.inner, 0.34, -0.5);
      c.moveTo(-0.28, -0.42);
      c.quadraticCurveTo(0, -0.45 - 0.03 * e0.inner, 0.28, -0.42);
    });
    line(e0.lower, 0.024, (m) => {
      c.moveTo(m * 0.045, g.ey - 0.26);
      c.quadraticCurveTo(m * 0.025, g.ey - 0.19, m * 0.05, g.ey - 0.1);
    });
    line(e0.wrinkle, 0.018, (m) => {
      for (let i = 0; i < 3; i++) {
        c.moveTo(m * 0.015, g.ey + 0.02 + i * 0.045);
        c.quadraticCurveTo(m * 0.05, g.ey + i * 0.045, m * 0.085, g.ey + 0.045 + i * 0.045);
      }
    });
    line(Math.max(e0.wrinkle, e0.cheeks * 0.9, e0.stretch * 0.4), 0.022, (m) => {
      c.moveTo(m * (g.nw + 0.025), g.ny - 0.04);
      c.quadraticCurveTo(m * (g.mw + 0.06), g.ny + 0.06, m * (g.mw + 0.13), g.my - 0.02);
    });
    line(e0.cheeks * 0.9, 0.016, (m) => {
      const x0 = m * (g.ex + g.es * 1.25);
      for (const d of [-0.05, 0.01, 0.07]) {
        c.moveTo(x0, g.ey + d * 0.6);
        c.lineTo(x0 + m * 0.07, g.ey + d * 1.6);
      }
    });
  }
  // Nose
  c.strokeStyle = `${deep}66`;
  c.lineWidth = 0.028;
  c.beginPath();
  c.moveTo(-0.075, g.ey + 0.03);
  c.quadraticCurveTo(-0.05, g.ny - 0.18, -g.nw * 0.75, g.ny - 0.05);
  c.stroke();
  spot(0.01, g.ny - 0.06, 0.1, light, 0.75);
  c.strokeStyle = deep;
  c.lineWidth = 0.026;
  c.beginPath();
  c.moveTo(-g.nw, g.ny - 0.05);
  c.quadraticCurveTo(-g.nw - 0.02, g.ny + 0.035, -g.nw * 0.45, g.ny + 0.025);
  c.quadraticCurveTo(0, g.ny + 0.07, g.nw * 0.45, g.ny + 0.025);
  c.quadraticCurveTo(g.nw + 0.02, g.ny + 0.035, g.nw, g.ny - 0.05);
  c.stroke();
  // Eyes and brows
  for (const m of [-1, 1]) {
    const e = g.es;
    c.save();
    c.translate(m * g.ex, g.ey);
    c.scale(m, 1);
    const hi = 1 + 0.62 * e0.wide - 0.24 * e0.cheeks - 0.16 * e0.wrinkle - 0.2 * e0.lower * (1 - e0.wide);
    const lo = 1 + 0.3 * e0.wide - 0.95 * e0.cheeks - 0.5 * e0.wrinkle;
    const lid = () => {
      c.beginPath();
      c.moveTo(-e, 0.018);
      c.bezierCurveTo(-e * 0.55, -e * 0.66 * hi, e * 0.45, -e * 0.7 * hi, e, -0.012);
      c.bezierCurveTo(e * 0.5, e * 0.48 * lo, -e * 0.5, e * 0.48 * lo, -e, 0.018);
    };
    lid();
    c.fillStyle = '#fbf8f3';
    c.fill();
    c.save();
    lid();
    c.clip();
    oval(0, -0.012, e * 0.5, e * 0.5);
    c.fillStyle = f.iris;
    c.fill();
    c.lineWidth = 0.012;
    c.strokeStyle = '#1b1310';
    c.stroke();
    oval(0, -0.012, e * 0.23, e * 0.23);
    c.fillStyle = '#0c0908';
    c.fill();
    c.fillStyle = 'rgba(30,15,10,0.22)';
    c.fillRect(-e, -e * (1 + 0.5 * e0.wide), 2 * e, e * 0.62);
    c.restore();
    oval(-m * 0.02 * m + 0.018, -0.04, 0.015, 0.015);
    c.fillStyle = '#ffffff';
    c.fill();
    c.strokeStyle = '#2a1712';
    c.lineWidth = 0.032;
    c.beginPath();
    c.moveTo(-e, 0.018);
    c.bezierCurveTo(-e * 0.55, -e * 0.66 * hi, e * 0.45, -e * 0.7 * hi, e * 1.06, -0.02);
    c.stroke();
    c.strokeStyle = `${deep}aa`;
    c.lineWidth = 0.014;
    c.beginPath();
    c.moveTo(-e * 0.9, 0.03);
    c.bezierCurveTo(-e * 0.5, e * 0.5 * lo, e * 0.5, e * 0.5 * lo, e, 0);
    c.moveTo(-e * 0.8, -e * 0.42 * hi);
    c.bezierCurveTo(-e * 0.4, -e * 0.95 * hi, e * 0.5, -e * 0.98 * hi, e * 1.04, -e * 0.34);
    c.stroke();
    const by = -0.185 - 0.025 * f.brow;
    const bt = 0.035 * f.browTilt;
    c.strokeStyle = f.style === 'bald' ? mix(f.hair, f.skin, 0.2) : mix(f.hair, '#000000', 0.15);
    c.lineWidth = 0.052 + 0.014 * f.thick;
    c.beginPath();
    const bIn = -0.12 * e0.inner - 0.03 * e0.outer + 0.085 * e0.lower + 0.02 * e0.wrinkle;
    const bOut = -0.1 * e0.outer + 0.015 * e0.inner + 0.02 * e0.lower;
    c.moveTo(-e * 1.02 - 0.045 * e0.lower, by + 0.03 + bt + bIn);
    c.quadraticCurveTo(e * 0.2, by - 0.05 + (bIn + bOut) * 0.62 - 0.03 * e0.outer, e * 1.32, by + 0.035 - bt + bOut);
    c.stroke();
    c.restore();
  }
  // Mouth
  if (f.muscles) movingMouth(c, f, e0, g, lipOf(f));
  else {
    const up = -0.05 * f.smile;
    const th = 0.055 + 0.014 * f.lips;
    const lip = lipOf(f);
    c.fillStyle = lip;
    c.beginPath();
    c.moveTo(-g.mw, g.my + up);
    c.quadraticCurveTo(-g.mw * 0.4, g.my - th, -0.035, g.my - th * 0.95);
    c.quadraticCurveTo(0, g.my - th * 0.7, 0.035, g.my - th * 0.95);
    c.quadraticCurveTo(g.mw * 0.4, g.my - th, g.mw, g.my + up);
    c.quadraticCurveTo(0, g.my + th * 2.9 - up * 0.6, -g.mw, g.my + up);
    c.fill();
    c.strokeStyle = mix(lip, '#240a0c', 0.62);
    c.lineWidth = 0.024;
    c.beginPath();
    c.moveTo(-g.mw * 1.04, g.my + up);
    c.quadraticCurveTo(0, g.my + 0.018 - up * 1.1, g.mw * 1.04, g.my + up);
    c.stroke();
    spot(0, g.my + th * 0.85, 0.05, '#ffffff', 0.22);
  }
  if (f.glasses) {
    c.strokeStyle = '#23262e';
    c.lineWidth = 0.032;
    for (const m of [-1, 1]) {
      oval(m * g.ex, g.ey + 0.01, 0.19, 0.17);
      c.stroke();
      c.beginPath();
      c.moveTo(m * (g.ex + 0.19), g.ey);
      c.lineTo(m * w, g.ey + 0.02);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-g.ex + 0.19, g.ey);
    c.quadraticCurveTo(0, g.ey - 0.05, g.ex - 0.19, g.ey);
    c.stroke();
  }
  // Hair in front
  c.fillStyle = f.hair;
  c.beginPath();
  if (f.style === 'short') {
    c.moveTo(-w - 0.05, -0.12);
    c.bezierCurveTo(-w - 0.14, -0.85, -0.45, -1.16, 0.05, -1.13);
    c.bezierCurveTo(0.55, -1.13, w + 0.14, -0.8, w + 0.05, -0.12);
    c.bezierCurveTo(w - 0.04, -0.42, w - 0.12, -0.55, 0.36, -0.62);
    c.bezierCurveTo(0.05, -0.6, -0.3, -0.62, -0.42, -0.7);
    c.bezierCurveTo(-w + 0.06, -0.5, -w + 0.02, -0.35, -w - 0.05, -0.12);
  } else if (f.style === 'long' || f.style === 'bob') {
    const low = f.style === 'long' ? 1.1 : 0.55;
    c.moveTo(0.1, -1.1);
    c.bezierCurveTo(0.7, -1.12, w + 0.24, -0.6, w + 0.13, low);
    c.bezierCurveTo(w + 0.02, 0.4, w - 0.02, -0.1, 0.42, -0.46);
    c.bezierCurveTo(0.2, -0.62, 0.02, -0.76, -0.04, -0.82);
    c.bezierCurveTo(-0.2, -0.6, -w + 0.06, -0.35, -w - 0.01, 0.1);
    c.bezierCurveTo(-w - 0.02, 0.4, -w - 0.06, 0.7, -w - 0.13, low);
    c.bezierCurveTo(-w - 0.26, -0.6, -0.65, -1.14, 0.1, -1.1);
  } else if (f.style === 'bun') {
    c.moveTo(-w - 0.03, -0.05);
    c.bezierCurveTo(-w - 0.12, -0.9, -0.4, -1.1, 0, -1.09);
    c.bezierCurveTo(0.4, -1.1, w + 0.12, -0.9, w + 0.03, -0.05);
    c.bezierCurveTo(w - 0.08, -0.5, 0.35, -0.74, 0, -0.75);
    c.bezierCurveTo(-0.35, -0.74, -w + 0.08, -0.5, -w - 0.03, -0.05);
  } else if (f.style === 'curly') {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.03 + (i / 8) * 0.94);
      const [px, py] = [Math.cos(a) * (w - 0.04), -0.3 + Math.sin(a) * 0.56];
      c.moveTo(px + 0.2, py);
      c.ellipse(px, py, 0.2, 0.19, 0, 0, 7);
    }
  }
  c.fill();
  c.restore();
}

const lipOf = (f: Face) => mix(f.skin, '#a02c34', 0.52);
/** A mouth that can open, stretch, smile and be pressed together */
function movingMouth(c: CanvasRenderingContext2D, f: Face, e: Muscles, g: ReturnType<typeof geometry>, lip: string): void {
  const wide = g.mw * (1 + 0.32 * e.stretch + 0.22 * Math.max(0, e.corners) - 0.24 * e.open * (1 - e.stretch) * (1 - Math.max(0, e.corners)) - 0.1 * Math.max(0, -e.corners));
  const cy = g.my - 0.05 * f.smile - 0.105 * e.corners + 0.05 * e.open * (1 - e.stretch);
  // A mouth that is pressed together has thin lips
  const thin = 1 - 0.55 * e.lower * (1 - e.open) - 0.3 * e.stretch;
  const th = (0.055 + 0.014 * f.lips) * thin;
  const top = g.my - 0.035 * e.open - 0.055 * e.wrinkle + 0.03 * Math.max(0, e.corners);
  const low = g.my + 0.29 * e.open * (1 - 0.35 * e.stretch) + 0.045 * e.corners - 0.012 * e.wrinkle;
  // Curves through a middle point: the control point lies twice as far away from the corners
  const ctl = (mid: number) => 2 * mid - cy;
  c.fillStyle = lip;
  c.beginPath();
  c.moveTo(-wide, cy);
  c.quadraticCurveTo(-wide * 0.45, top - th * 1.15 - 0.02 * e.open, -0.035, top - th);
  c.quadraticCurveTo(0, top - th * 0.72, 0.035, top - th);
  c.quadraticCurveTo(wide * 0.45, top - th * 1.15 - 0.02 * e.open, wide, cy);
  c.quadraticCurveTo(wide * 0.62, ctl(low + th * 1.45) * 0.72 + cy * 0.28, 0, low + th * 1.45);
  c.quadraticCurveTo(-wide * 0.62, ctl(low + th * 1.45) * 0.72 + cy * 0.28, -wide, cy);
  c.fill();
  const gap = low - top;
  const inner = () => {
    c.beginPath();
    c.moveTo(-wide * 0.94, cy);
    c.quadraticCurveTo(0, ctl(top), wide * 0.94, cy);
    c.quadraticCurveTo(0, ctl(low), -wide * 0.94, cy);
  };
  if (e.open > 0.02 || (e.wrinkle > 0.3 && gap > 0.02)) {
    c.save();
    inner();
    c.clip();
    c.fillStyle = '#3a0f14';
    c.fillRect(-1, -1, 2, 3);
    c.fillStyle = '#b8505a';
    c.beginPath();
    c.ellipse(0, low + 0.03, wide * 0.55, gap * 0.42, 0, 0, 7);
    c.fill();
    const teeth = Math.max(e.stretch, Math.max(0, e.corners), e.wrinkle, 0.35);
    c.fillStyle = '#f7f3ea';
    c.beginPath();
    c.moveTo(-wide, cy - 0.05);
    c.quadraticCurveTo(0, ctl(top) - 0.05, wide, cy - 0.05);
    c.lineTo(wide * 0.9, cy + 0.02);
    c.quadraticCurveTo(0, ctl(top + Math.min(gap * 0.55, 0.075) * teeth + 0.012), -wide * 0.9, cy + 0.02);
    c.fill();
    if (e.stretch > 0.4) {
      c.beginPath();
      c.moveTo(-wide * 0.8, low + 0.08);
      c.quadraticCurveTo(0, low + 0.12, wide * 0.8, low + 0.08);
      c.lineTo(wide * 0.7, low - 0.01);
      c.quadraticCurveTo(0, low - 0.045 * e.stretch, -wide * 0.7, low - 0.01);
      c.fill();
    }
    c.restore();
  }
  c.strokeStyle = mix(lip, '#240a0c', 0.62);
  c.lineWidth = 0.02;
  inner();
  c.stroke();
}

/** The trick of Peter Thompson (1980): eyes and mouth are turned upside down inside the face. `cv` holds a face at (x, y) with size s. */
export function turnParts(cv: HTMLCanvasElement, x: number, y: number, s: number, f: Face): void {
  const g = geometry(f);
  const c = cv.getContext('2d')!;
  const copy = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
  copy.getContext('2d')!.drawImage(cv, 0, 0);
  const patch = (px: number, py: number, rx: number, ry: number) => {
    const [w, h] = [Math.ceil(rx * 2 * s), Math.ceil(ry * 2 * s)];
    const p = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const q = p.getContext('2d')!;
    q.translate(0, h);
    q.scale(1, -1);
    q.drawImage(copy, x + (px - rx) * s, y + (py - ry) * s, w, h, 0, 0, w, h);
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.globalCompositeOperation = 'destination-in';
    q.scale(w / 2, h / 2);
    const m = q.createRadialGradient(1, 1, 0, 1, 1, 1);
    m.addColorStop(0.78, '#000');
    m.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = m;
    q.fillRect(0, 0, 2, 2);
    c.drawImage(p, x + (px - rx) * s, y + (py - ry) * s, w, h);
  };
  for (const m of [-1, 1]) patch(m * g.ex, g.ey - 0.045, 0.23, 0.2);
  patch(0, g.my + 0.015, g.mw + 0.08, 0.125);
}
