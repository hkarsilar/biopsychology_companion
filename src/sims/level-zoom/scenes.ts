import { rng, withAlpha } from '../shared/canvas';

/**
 * One small picture per level, drawn in a frame that runs from −1 to 1 across (and about −0.62 to
 * 0.62 from top to bottom). Each scene has a portal: the circle in which the next level lives.
 */

export interface Portal {
  x: number;
  y: number;
  r: number;
}

export type Pal = Record<'bg' | 'surface' | 'line' | 'text' | 'muted' | 'accent' | 'warn' | 'excite' | 'membrane' | 'edge' | 'na' | 'good', string>;

type Scene = { portal: Portal | null; draw: (ctx: CanvasRenderingContext2D, t: number, p: Pal) => void };

const TAU = Math.PI * 2;

// Neurocapy's own shapes, on a 240 × 180 sheet.
const CAPY = {
  body: 'M66 96 C 66 58, 108 44, 150 44 C 196 44, 226 66, 226 104 C 226 136, 204 152, 170 152 L 104 152 C 80 152, 66 128, 66 96 Z',
  head: 'M112 50 C 104 34, 66 26, 40 38 C 20 47, 12 66, 16 84 C 20 102, 40 112, 66 110 C 94 108, 116 96, 120 78 C 122 66, 118 58, 112 50 Z',
};

/** A capybara, `s` units wide, standing with its feet at y. `wave` lifts a front leg. */
function capybara(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flip: boolean, wave: number, fur = '#a8724e', dark = '#8a5a3b') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale((flip ? -1 : 1) * (s / 240), s / 240);
  ctx.translate(-120, -162);
  const leg = (lx: number, ly: number, lh: number, c: string) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(lx, ly, 19, lh, 9);
    ctx.fill();
  };
  leg(182, 124, 38, '#7a4e33');
  leg(204, 118, 42, dark);
  leg(110, 132, 30, dark);
  ctx.fillStyle = fur;
  ctx.fill(new Path2D(CAPY.body));
  ctx.save();
  ctx.translate(92, 134);
  ctx.rotate(wave * 2.3);
  leg(-9, -4, 34, '#7a4e33');
  ctx.restore();
  ctx.fillStyle = fur;
  ctx.fill(new Path2D(CAPY.head));
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.ellipse(106, 40, 10, 9, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2b1d16';
  ctx.beginPath();
  ctx.arc(78, 56, 5.2, 0, TAU);
  ctx.ellipse(20, 60, 4, 3, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#2b1d16';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, 90);
  ctx.quadraticCurveTo(34, 97, 46, 91);
  ctx.stroke();
  ctx.restore();
}

const wave = (t: number, from: number, to: number) => {
  const c = t % 5;
  return c > from && c < to ? 0.8 + 0.2 * Math.sin(t * 11) : 0;
};

// ---------- Society: a town of groups ----------
const town = (() => {
  const r = rng(41);
  const houses: { x: number; y: number; s: number; roof: number }[] = [];
  const hubs = [
    [-0.62, -0.28], [-0.1, -0.36], [0.5, -0.3], [-0.42, 0.24], [0.22, 0.12], [0.72, 0.28], [-0.82, 0.42], [0.05, 0.48],
  ];
  hubs.forEach(([hx, hy]) => {
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU;
      const d = 0.07 + 0.1 * r();
      houses.push({ x: hx + Math.cos(a) * d * 1.2, y: hy + Math.sin(a) * d * 0.8, s: 0.022 + 0.012 * r(), roof: Math.floor(r() * 3) });
    }
  });
  return { hubs, houses: houses.sort((a, b) => a.y - b.y) };
})();

const society: Scene = {
  portal: { x: 0.22, y: 0.12, r: 0.085 },
  draw(ctx, t, p) {
    ctx.strokeStyle = withAlpha(p.muted, 0.35);
    ctx.lineWidth = 0.014;
    ctx.lineCap = 'round';
    const roads = [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 7], [3, 7]];
    roads.forEach(([a, b], i) => {
      const [x1, y1] = town.hubs[a];
      const [x2, y2] = town.hubs[b];
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      // People on their way
      for (let k = 0; k < 2; k++) {
        const u = (t * 0.06 * (1 + (i % 3) * 0.3) + k * 0.5 + i * 0.13) % 1;
        ctx.fillStyle = k ? p.warn : p.accent;
        ctx.beginPath();
        ctx.arc(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, 0.008, 0, TAU);
        ctx.fill();
      }
    });
    const roofs = [p.accent, p.warn, p.excite];
    for (const h of town.houses) {
      ctx.fillStyle = withAlpha(p.text, 0.75);
      ctx.fillRect(h.x - h.s, h.y - h.s * 0.7, h.s * 2, h.s * 1.4);
      ctx.fillStyle = roofs[h.roof];
      ctx.beginPath();
      ctx.moveTo(h.x - h.s * 1.25, h.y - h.s * 0.7);
      ctx.lineTo(h.x, h.y - h.s * 1.8);
      ctx.lineTo(h.x + h.s * 1.25, h.y - h.s * 0.7);
      ctx.fill();
    }
    ctx.fillStyle = p.surface;
    ctx.beginPath();
    ctx.ellipse(0.22, 0.12, 0.085, 0.06, 0, 0, TAU);
    ctx.fill();
  },
};

// ---------- Group: a square with capybaras ----------
const group: Scene = {
  portal: { x: 0.52, y: 0.09, r: 0.26 },
  draw(ctx, t, p) {
    ctx.fillStyle = p.surface;
    ctx.fillRect(-1.6, -0.02, 3.2, 1.6);
    ctx.fillStyle = withAlpha(p.muted, 0.25);
    for (let i = -5; i <= 5; i++) {
      ctx.fillRect(i * 0.24 - 0.09, -0.3 - 0.05 * ((i * 7) % 3), 0.18, 0.3 + 0.05 * ((i * 7) % 3));
    }
    capybara(ctx, 0.02, 0.09, 0.2, false, 0, '#93694c', '#75503a');
    capybara(ctx, -0.02 + 0.02 * Math.sin(t * 0.7), 0.42, 0.34, true, 0, '#b98a63', '#96694a');
    capybara(ctx, 0.78, 0.1, 0.22, false, 0, '#7f5a43', '#654632');
    capybara(ctx, 0.52, 0.27, 0.42, false, wave(t, 2.6, 4), '#9b6a4a', '#7d5239');
    capybara(ctx, -0.42, 0.29, 0.44, true, wave(t, 0.8, 2.4));
  },
};

// ---------- Individual ----------
const individual: Scene = {
  portal: { x: -0.15, y: -0.105, r: 0.115 },
  draw(ctx, t, p) {
    ctx.fillStyle = p.surface;
    ctx.fillRect(-1.6, 0.4, 3.2, 1.2);
    capybara(ctx, 0.05, 0.47, 1.25, false, wave(t, 0.8, 2.8));
    // The brain, seen through the head
    ctx.fillStyle = withAlpha('#f3c6bd', 0.95);
    ctx.beginPath();
    ctx.ellipse(-0.15, -0.115, 0.09, 0.055, 0.05, 0, TAU);
    ctx.fill();
    // The eye again, in front of the brain
    ctx.fillStyle = '#2a1c14';
    ctx.beginPath();
    ctx.arc(-0.17, -0.083, 0.024, 0, TAU);
    ctx.fill();
  },
};

// ---------- Brain ----------
const BRAIN = new Path2D('M-0.62 0.02 C-0.66 -0.24 -0.42 -0.46 -0.08 -0.48 C0.3 -0.5 0.62 -0.34 0.68 -0.06 C0.71 0.1 0.62 0.19 0.48 0.2 C0.42 0.21 0.38 0.2 0.3 0.19 C0.18 0.28 0.02 0.32 -0.14 0.28 C-0.24 0.25 -0.28 0.2 -0.3 0.14 C-0.44 0.17 -0.6 0.14 -0.62 0.02 Z');
const brain: Scene = {
  portal: { x: 0.12, y: 0.12, r: 0.09 },
  draw(ctx, t, p) {
    ctx.fillStyle = '#c98f86';
    ctx.beginPath();
    ctx.ellipse(0.46, 0.28, 0.2, 0.12, 0.15, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 40, 40, 0.35)';
    ctx.lineWidth = 0.008;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(0.46, 0.28 + i * 0.035, 0.18 - Math.abs(i) * 0.03, 0.02, 0.15, 0, Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = '#d9a59b';
    ctx.beginPath();
    ctx.moveTo(0.18, 0.22);
    ctx.bezierCurveTo(0.2, 0.4, 0.24, 0.5, 0.26, 0.75);
    ctx.lineTo(0.38, 0.75);
    ctx.bezierCurveTo(0.36, 0.5, 0.36, 0.4, 0.38, 0.24);
    ctx.fill();
    ctx.fillStyle = '#eab9ae';
    ctx.fill(BRAIN);
    // A few grooves
    ctx.strokeStyle = 'rgba(120, 60, 60, 0.45)';
    ctx.lineWidth = 0.014;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D('M-0.28 0.12 C-0.16 0.04 0 0.02 0.18 -0.06 C0.24 -0.09 0.28 -0.14 0.3 -0.18'));
    ctx.lineWidth = 0.01;
    for (const d of [
      'M0.02 -0.46 C0 -0.34 -0.06 -0.22 -0.04 -0.08', 'M0.14 -0.45 C0.13 -0.34 0.07 -0.24 0.1 -0.1', 'M-0.14 -0.44 C-0.18 -0.34 -0.14 -0.24 -0.2 -0.12',
      'M-0.34 -0.36 C-0.3 -0.26 -0.4 -0.2 -0.36 -0.08', 'M0.36 -0.36 C0.3 -0.28 0.4 -0.24 0.38 -0.12', 'M0.5 -0.26 C0.46 -0.2 0.54 -0.12 0.5 -0.02', 'M-0.1 0.16 C0.02 0.18 0.14 0.1 0.26 0.08', 'M-0.5 -0.2 C-0.44 -0.14 -0.54 -0.06 -0.48 0.02',
    ]) ctx.stroke(new Path2D(d));
    // The wave of activity: see, recognise, remember, move
    const spots: [number, number, number][] = [[0.6, -0.02, 0.1], [0.12, 0.12, 0.09], [-0.12, 0.2, 0.07], [-0.36, -0.12, 0.1], [-0.02, -0.34, 0.08]];
    spots.forEach(([x, y, r], i) => {
      const c = (t * 0.8 - i * 0.55) % 4;
      const a = Math.max(0, 1 - Math.abs(c - 0.8) / 0.8);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, withAlpha(p.excite, 0.15 + 0.8 * a));
      g.addColorStop(1, withAlpha(p.excite, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    });
  },
};

// ---------- Circuit ----------
const net = (() => {
  const r = rng(77);
  const cells: { x: number; y: number; phase: number }[] = [];
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 9; i++) cells.push({ x: -0.95 + i * 0.24 + (row % 2) * 0.12 + (r() - 0.5) * 0.06, y: -0.45 + row * 0.3 + (r() - 0.5) * 0.06, phase: r() });
  cells[13] = { x: 0.13, y: -0.12, phase: 0.2 };
  const links: [number, number][] = [];
  cells.forEach((a, i) =>
    cells.forEach((b, j) => {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (i !== j && d < 0.42 && r() < 0.32) links.push([i, j]);
    }),
  );
  return { cells, links };
})();

function pyramid(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.95, y + s * 0.55, x + s * 0.75, y + s * 0.72);
  ctx.quadraticCurveTo(x, y + s * 0.9, x - s * 0.75, y + s * 0.72);
  ctx.quadraticCurveTo(x - s * 0.95, y + s * 0.55, x, y - s);
  ctx.closePath();
}

const circuit: Scene = {
  portal: { x: 0.13, y: -0.12, r: 0.1 },
  draw(ctx, t, p) {
    const act = net.cells.map((c) => {
      const u = (t * 0.45 + c.phase + c.x * 0.3) % 1;
      return u < 0.22 ? 1 - u / 0.22 : 0;
    });
    ctx.lineWidth = 0.006;
    net.links.forEach(([a, b]) => {
      const A = net.cells[a];
      const B = net.cells[b];
      ctx.strokeStyle = withAlpha(act[a] > 0.05 ? p.excite : p.muted, 0.25 + 0.6 * act[a]);
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.quadraticCurveTo((A.x + B.x) / 2 + (B.y - A.y) * 0.25, (A.y + B.y) / 2 - (B.x - A.x) * 0.25, B.x, B.y);
      ctx.stroke();
    });
    net.cells.forEach((c, i) => {
      pyramid(ctx, c.x, c.y, 0.045);
      ctx.fillStyle = p.membrane;
      ctx.fill();
      if (act[i] > 0) {
        ctx.fillStyle = withAlpha(p.excite, act[i]);
        ctx.fill();
      }
    });
  },
};

// ---------- Neuron ----------
const tree = (() => {
  const r = rng(12);
  const segs: { x1: number; y1: number; x2: number; y2: number; w: number }[] = [];
  const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    segs.push({ x1: x, y1: y, x2, y2, w });
    if (depth === 0) return;
    grow(x2, y2, a - 0.35 - 0.3 * r(), len * (0.72 + 0.15 * r()), w * 0.66, depth - 1);
    grow(x2, y2, a + 0.3 + 0.35 * r(), len * (0.72 + 0.15 * r()), w * 0.66, depth - 1);
  };
  grow(-0.18, -0.14, -2.1, 0.2, 0.045, 3);
  grow(-0.24, 0.02, 3.1, 0.2, 0.04, 3);
  grow(-0.1, -0.16, -0.9, 0.2, 0.04, 3);
  grow(-0.18, 0.14, 2.2, 0.17, 0.035, 2);
  return segs;
})();
// The dendrite tip we zoom in on: one on the left, well inside the frame.
const twig = tree.reduce((best, s) => (Math.hypot(s.x2 + 0.62, s.y2 + 0.02) < Math.hypot(best.x2 + 0.62, best.y2 + 0.02) ? s : best));

const neuron: Scene = {
  portal: { x: twig.x2, y: twig.y2, r: 0.09 },
  draw(ctx, t, p) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = p.membrane;
    for (const s of tree) {
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(-0.05, 0.03);
    ctx.bezierCurveTo(0.25, 0.12, 0.5, 0.02, 1.3, 0.2);
    ctx.stroke();
    ctx.fillStyle = p.membrane;
    ctx.beginPath();
    ctx.ellipse(-0.15, 0, 0.15, 0.17, -0.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = withAlpha(p.edge, 0.9);
    ctx.beginPath();
    ctx.arc(-0.16, 0, 0.055, 0, TAU);
    ctx.fill();
    // Input builds up, then a spike runs down the axon
    const c = (t * 0.7) % 3;
    const glow = Math.min(1, c / 1.3) * (c < 1.4 ? 1 : 0);
    ctx.fillStyle = withAlpha(p.excite, 0.55 * glow);
    ctx.beginPath();
    ctx.ellipse(-0.15, 0, 0.15, 0.17, -0.3, 0, TAU);
    ctx.fill();
    if (c > 1.35) {
      const u = (c - 1.35) / 1.4;
      const m = 1 - u;
      const x = m * m * m * -0.05 + 3 * m * m * u * 0.25 + 3 * m * u * u * 0.5 + u * u * u * 1.3;
      const y = m * m * m * 0.03 + 3 * m * m * u * 0.12 + 3 * m * u * u * 0.02 + u * u * u * 0.2;
      const g = ctx.createRadialGradient(x, y, 0, x, y, 0.1);
      g.addColorStop(0, p.excite);
      g.addColorStop(1, withAlpha(p.excite, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - 0.1, y - 0.1, 0.2, 0.2);
    }
  },
};

// ---------- Synapse ----------
const synapse: Scene = {
  portal: { x: 0.1, y: 0.16, r: 0.075 },
  draw(ctx, t, p) {
    const c = (t * 0.6) % 3;
    ctx.fillStyle = p.membrane;
    ctx.strokeStyle = p.edge;
    ctx.lineWidth = 0.018;
    const top = new Path2D('M-0.14 -1.1 C-0.12 -0.75 -0.5 -0.62 -0.52 -0.32 C-0.53 -0.1 -0.42 -0.03 -0.2 -0.02 L0.24 -0.02 C0.44 -0.03 0.54 -0.1 0.52 -0.32 C0.5 -0.62 0.12 -0.75 0.14 -1.1 Z');
    const bottom = new Path2D('M-0.4 0.14 C-0.2 0.12 0.2 0.12 0.4 0.14 C0.56 0.18 0.56 0.36 0.38 0.42 C0.2 0.48 0.16 0.6 0.18 1.1 L-0.18 1.1 C-0.16 0.6 -0.2 0.48 -0.38 0.42 C-0.56 0.36 -0.56 0.18 -0.4 0.14 Z');
    for (const s of [top, bottom]) {
      ctx.fill(s);
      ctx.stroke(s);
    }
    ctx.strokeStyle = withAlpha(p.excite, 0.9);
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.3, 0.135);
    ctx.lineTo(0.3, 0.135);
    ctx.stroke();
    const r = rng(5);
    for (let i = 0; i < 22; i++) {
      let x = -0.38 + 0.76 * r();
      let y = -0.42 + 0.3 * r();
      const docks = i < 4;
      if (docks) {
        x = -0.22 + i * 0.15;
        y = -0.16 + 0.1 * Math.min(1, Math.max(0, (c - 0.4) * 3));
      }
      if (docks && c > 0.8 && c < 2.4) continue;
      ctx.fillStyle = p.surface;
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 0.01;
      ctx.beginPath();
      ctx.arc(x, y, 0.042, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.accent;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc(x + 0.018 * Math.cos(k * 1.6 + i), y + 0.018 * Math.sin(k * 1.6 + i), 0.007, 0, TAU);
        ctx.fill();
      }
    }
    if (c > 0.75 && c < 2.2) {
      const u = (c - 0.75) / 1.45;
      ctx.fillStyle = withAlpha(p.accent, Math.min(1, 2.4 * (1 - u)));
      const q = rng(9);
      for (let i = 0; i < 44; i++) {
        const x0 = -0.22 + (i % 4) * 0.15;
        const a = q() * TAU;
        ctx.beginPath();
        ctx.arc(x0 + Math.cos(a) * 0.12 * u, 0 + 0.1 * Math.min(1, u * (0.7 + q())), 0.008, 0, TAU);
        ctx.fill();
      }
    }
  },
};

// ---------- Molecule ----------
const molecule: Scene = {
  portal: null,
  draw(ctx, t, p) {
    for (let i = -20; i <= 20; i++) {
      const x = i * 0.085;
      if (Math.abs(x) < 0.3) continue;
      ctx.strokeStyle = withAlpha(p.edge, 0.8);
      ctx.lineWidth = 0.012;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        for (const dx of [-0.014, 0.014]) {
          ctx.moveTo(x + dx, s * 0.14);
          ctx.quadraticCurveTo(x + dx * 2.2, s * 0.08, x + dx, s * 0.015);
        }
        ctx.stroke();
        ctx.fillStyle = p.membrane;
        ctx.beginPath();
        ctx.arc(x, s * 0.165, 0.037, 0, TAU);
        ctx.fill();
      }
    }
    const c = (t * 0.45) % 3;
    const open = Math.max(0, Math.min(1, (c - 0.6) * 3)) * Math.max(0, Math.min(1, (2.7 - c) * 3));
    ctx.fillStyle = p.accent;
    for (const s of [-1, 1]) {
      const g = 0.02 + 0.055 * open;
      ctx.beginPath();
      ctx.moveTo(s * 0.3, -0.36);
      ctx.bezierCurveTo(s * 0.34, -0.1, s * 0.27, 0.1, s * 0.27, 0.26);
      ctx.lineTo(s * (0.06 + g), 0.24);
      ctx.bezierCurveTo(s * g, 0.12, s * g, 0.04, s * (g + 0.02), -0.04);
      ctx.bezierCurveTo(s * (0.09 + g), -0.16, s * (0.08 + g), -0.24, s * (0.12 + g), -0.36);
      ctx.closePath();
      ctx.fill();
      // Glutamate in its pocket
      const gy = c < 0.6 ? -0.6 + (c / 0.6) * 0.29 : c > 2.7 ? -0.31 - (c - 2.7) * 1 : -0.31;
      ctx.fillStyle = p.warn;
      ctx.beginPath();
      ctx.roundRect(s * 0.225 - 0.035, gy - 0.05, 0.07, 0.07, 0.02);
      ctx.fill();
      ctx.fillStyle = p.accent;
    }
    ctx.fillStyle = p.na;
    const r = rng(3);
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.arc(-1 + 2 * r() + 0.02 * Math.sin(t * 2 + i), -0.58 + 0.32 * r() + 0.015 * Math.cos(t * 1.7 + i * 2), 0.024, 0, TAU);
      ctx.fill();
    }
    if (open > 0.3)
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.8 + i / 5) % 1;
        ctx.globalAlpha = Math.min(1, 4 * u, 4 * (1 - u)) * open;
        ctx.beginPath();
        ctx.arc(0.02 * Math.sin(i * 3 + t * 6), -0.5 + u * 1.05, 0.024, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
  },
};

export const SCENES: Scene[] = [society, group, individual, brain, circuit, neuron, synapse, molecule];
