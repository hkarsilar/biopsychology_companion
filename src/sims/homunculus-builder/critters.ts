/** Six animals, drawn from the same parts. The numbers are rounded estimates from published maps. */
export type Bit = 'body' | 'front' | 'hind' | 'head' | 'mouth' | 'special' | 'tail';
export const BITS: Bit[] = ['body', 'front', 'hind', 'head', 'mouth', 'special', 'tail'];
export type Lengths = Record<Bit, number>;
export type CritterId = 'rat' | 'raccoon' | 'mole-rat' | 'star' | 'platypus' | 'pig';

export interface Critter {
  id: CritterId;
  name: string;
  /** [percent of the skin, percent of S1] */
  share: Record<Bit, [number, number]>;
  special: 'whiskers' | 'teeth' | 'star' | 'bill' | 'snout' | 'none';
  colour: string;
  /** Body: half length, half height */
  build: [number, number];
  tail: [number, number];
  ear: number;
  fact: string;
  hint: string;
}
export const CRITTERS: Critter[] = [
  {
    id: 'rat',
    name: 'Rat',
    share: { body: [45, 9], front: [4, 17], hind: [6, 7], head: [14, 12], mouth: [3, 13], special: [3, 40], tail: [25, 2] },
    special: 'whiskers',
    colour: '#8d8076',
    build: [62, 30],
    tail: [95, 4],
    ear: 11,
    hint: 'This animal is active at night, and feels its way along the walls.',
    fact: 'Every single whisker has its own small round field in the cortex, called a barrel. A rat sweeps its whiskers about eight times a second, and measures with them how wide a hole is.',
  },
  {
    id: 'raccoon',
    name: 'Raccoon',
    share: { body: [62, 8], front: [3, 60], hind: [4, 5], head: [12, 7], mouth: [3, 17], special: [0, 0], tail: [16, 3] },
    special: 'none',
    colour: '#7e7c80',
    build: [64, 38],
    tail: [55, 15],
    ear: 9,
    hint: 'This animal looks for its food under water, without looking.',
    fact: 'A raccoon has clever front paws, and searches for crayfish in dark streams with them. In its cortex, every pad of every finger has its own fold.',
  },
  {
    id: 'mole-rat',
    name: 'Naked mole-rat',
    share: { body: [70, 12], front: [3, 11], hind: [4, 8], head: [12, 13], mouth: [3, 19], special: [1, 31], tail: [7, 6] },
    special: 'teeth',
    colour: '#d9a59b',
    build: [60, 24],
    tail: [30, 5],
    ear: 0,
    hint: 'This animal digs and carries everything with the same tool.',
    fact: 'It lives underground and digs with its front teeth. It can move the two lower ones apart like chopsticks. Almost a third of its S1 is only for these four teeth.',
  },
  {
    id: 'star',
    name: 'Star-nosed mole',
    share: { body: [62, 7], front: [8, 25], hind: [6, 4], head: [10, 8], mouth: [2, 2], special: [1, 52], tail: [11, 2] },
    special: 'star',
    colour: '#4d4650',
    build: [58, 30],
    tail: [48, 6],
    ear: 0,
    hint: 'This one is nearly blind, and it still eats faster than any other mammal.',
    fact: 'Its nose has 22 fleshy fingers, with some 25,000 touch organs on an area as small as your fingertip. It needs about a quarter of a second to find a small insect, check it and eat it.',
  },
  {
    id: 'platypus',
    name: 'Platypus',
    share: { body: [55, 8], front: [8, 6], hind: [7, 5], head: [10, 4], mouth: [0, 0], special: [8, 75], tail: [12, 2] },
    special: 'bill',
    colour: '#6b5140',
    build: [66, 26],
    tail: [44, 17],
    ear: 0,
    hint: 'This animal dives with its eyes, ears and nostrils closed.',
    fact: 'Its bill feels touch, and also the weak electric fields of moving shrimps. In its cortex, stripes for touch and stripes for electricity lie side by side.',
  },
  {
    id: 'pig',
    name: 'Pig',
    share: { body: [78, 10], front: [4, 5], hind: [4, 3], head: [10, 12], mouth: [0, 0], special: [2, 68], tail: [2, 2] },
    special: 'snout',
    colour: '#e0a7a0',
    build: [76, 42],
    tail: [16, 4],
    ear: 14,
    hint: 'This animal finds mushrooms under the ground.',
    fact: 'A pig reads the ground with the flat disc of its snout. In its cortex, there is not much space for anything else.',
  },
];
export const plain = (): Lengths => ({ body: 1, front: 1, hind: 1, head: 1, mouth: 1, special: 1, tail: 1 });
export const inCortex = (k: Critter): Lengths => Object.fromEntries(BITS.map((b) => [b, k.share[b][0] ? Math.sqrt(k.share[b][1] / k.share[b][0]) : 0])) as Lengths;
export const mixed = (a: Lengths, b: Lengths, f: number): Lengths => Object.fromEntries(BITS.map((k) => [k, a[k] && b[k] ? a[k] ** (1 - f) * b[k] ** f : 0])) as Lengths;

/** Draw the animal from the side, facing left. `real` between 0 (grey clay) and 1 (its own colour). */
export function drawCritter(c: CanvasRenderingContext2D, k: Critter, s: Lengths, w: number, h: number, real: number): void {
  const [a, b] = [k.build[0] * s.body, k.build[1] * s.body];
  const r = 25 * s.head;
  const mouth = 13 * s.mouth;
  const paw = 8.5;
  const legL = 20 * s.body;
  const tailL = k.tail[0] * s.tail;
  const S = s.special;
  const spec = { whiskers: 34 * S, teeth: 10 * S, star: 13 * S, bill: 58 * S, snout: 15 * S, none: 0 }[k.special];
  const hx = -a - r * 0.45;
  const hy = -b * 0.55;
  const nose = k.special === 'bill' ? hx - r * 0.5 : hx - r * 0.8 - mouth * 0.9;
  const left = nose - (k.special === 'bill' ? spec : k.special === 'star' ? spec * 1.6 : k.special === 'whiskers' ? spec * 0.75 : k.special === 'snout' ? spec * 0.5 : mouth * 0.4);
  const right = a + tailL * 0.95;
  const top = Math.min(-b, hy - r * 1.35, hy - (k.special === 'star' ? spec : k.special === 'snout' ? spec : spec * 0.5) + r * 0.2);
  const bottom = Math.max(b * 0.8 + legL + Math.max(paw * s.front, paw * s.hind) * 1.4, hy + r * 0.3 + (k.special === 'teeth' ? spec * 2.6 : k.special === 'star' || k.special === 'snout' ? spec : k.special === 'whiskers' ? spec * 0.6 : spec * 0.4));
  const l2 = Math.min(left, -a * 0.55 - paw * s.front * 2.6);
  const z = Math.min((w - 30) / (right - l2), (h - 30) / (bottom - top), 2);
  c.save();
  c.translate(w / 2 - ((right + l2) / 2) * z, h / 2 - ((top + bottom) / 2) * z);
  c.scale(z, z);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const clay = '#c9b8a8';
  const col = blend(clay, k.colour, real);
  const pink = blend('#d3a99c', '#dc9a94', real);
  const line = 'rgba(40, 26, 20, 0.75)';
  const lw = 1.8 / z;
  const ink = (f: string) => {
    c.fillStyle = f;
    c.fill();
    c.strokeStyle = line;
    c.lineWidth = lw;
    c.stroke();
  };
  const oval = (x: number, y: number, p: number, q: number, rot = 0) => {
    c.beginPath();
    c.ellipse(x, y, p, q, rot, 0, 7);
  };
  // Tail
  const tw = k.tail[1] * s.tail;
  c.beginPath();
  if (k.special === 'bill') c.ellipse(a * 0.93 + tailL * 0.45, 0, tailL * 0.5, tw, 0.05, 0, 7);
  else {
    c.moveTo(a * 0.86, -b * 0.35 - tw * 0.5);
    c.quadraticCurveTo(a + tailL * 0.5, -b * 0.5 - tw * 0.6, a + tailL * 0.95, b * 0.2);
    c.quadraticCurveTo(a + tailL * 0.45, -b * 0.3 + tw * 1.1, a * 0.86, -b * 0.35 + tw * 0.7);
    c.closePath();
  }
  ink(k.tail[1] < 10 && k.id !== 'star' ? pink : col);
  if (k.id === 'raccoon' && real > 0.02) {
    c.save();
    c.clip();
    c.strokeStyle = `rgba(30, 28, 32, ${0.8 * real})`;
    c.lineWidth = tailL * 0.1;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(a + tailL * (0.12 + i * 0.22), -b * 1.2);
      c.lineTo(a + tailL * (0.06 + i * 0.22), b * 1.4);
      c.stroke();
    }
    c.restore();
  }
  // Legs and paws
  const leg = (x: number, size: number, dark: number) => {
    const y0 = b * 0.45;
    const y1 = b * 0.78 + legL;
    const t = b * 0.34;
    c.beginPath();
    c.moveTo(x - t, y0);
    c.lineTo(x - t * 0.6, y1);
    c.lineTo(x + t * 0.6, y1);
    c.lineTo(x + t, y0);
    c.closePath();
    ink(blend(col, '#000000', dark));
    const p = paw * size;
    if (p < 0.5) return;
    for (let f = 0; f < 4; f++) {
      const g = Math.PI * (0.99 - f * 0.16);
      const [fx, fy] = [Math.cos(g) * p * 2, Math.sin(g) * p * 1.3];
      c.beginPath();
      c.ellipse(x + fx * 0.72, y1 + p * 0.25 + fy * 0.72, p * 0.92, p * 0.27, Math.atan2(fy, fx), 0, 7);
      ink(blend(pink, '#000000', dark));
    }
    oval(x, y1 + p * 0.25, p * 0.95, p * 0.72);
    ink(blend(pink, '#000000', dark));
  };
  leg(-a * 0.38, s.front, 0.16);
  leg(a * 0.72, s.hind, 0.16);
  oval(0, 0, a, b);
  ink(col);
  leg(-a * 0.62, s.front, 0);
  leg(a * 0.5, s.hind, 0);
  c.beginPath();
  c.ellipse(0, 0, a * 0.985, b * 0.965, 0, 0.06, Math.PI - 0.06);
  c.fillStyle = col;
  c.fill();
  // Head
  if (k.ear) {
    oval(hx + r * 0.55, hy - r * 0.85, (k.ear / 25) * r * 1.05, (k.ear / 25) * r * 1.3, 0.4);
    ink(pink);
  }
  oval(hx, hy, r * 1.05, r);
  ink(col);
  if (k.id === 'raccoon' && real > 0.02) {
    c.fillStyle = `rgba(25, 23, 28, ${0.85 * real})`;
    oval(hx - r * 0.35, hy - r * 0.15, r * 0.5, r * 0.26, -0.3);
    c.fill();
  }
  if (mouth) {
    oval(hx - r * 0.8 - mouth * 0.25, hy + r * 0.25, mouth * 1.15, mouth * 0.85);
    ink(k.id === 'mole-rat' || k.id === 'star' ? pink : col);
  }
  const eye = r * (k.id === 'mole-rat' || k.id === 'star' ? 0.05 : 0.12);
  c.fillStyle = k.id === 'raccoon' && real > 0.5 ? '#f3efe9' : '#1d1512';
  c.beginPath();
  c.arc(hx - r * 0.4, hy - r * 0.2, eye, 0, 7);
  c.fill();
  // The special part
  const ny = hy + r * 0.25;
  if (k.special === 'none' || k.special === 'whiskers' || k.special === 'teeth') {
    oval(hx - r * 0.8 - mouth * 1.25, ny - mouth * 0.25, mouth * 0.3, mouth * 0.26);
    ink(k.special === 'none' ? '#2b2326' : pink);
  }
  if (k.special === 'whiskers') {
    const px = hx - r * 0.75;
    c.strokeStyle = blend('#6b5545', '#f4efe6', real * 0.6);
    c.lineWidth = Math.max(lw * 1.1, spec * 0.028);
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++) {
        const [x0, y0] = [px + j * spec * 0.13, ny + (i - 2) * spec * 0.075];
        const g = Math.PI * (1.02 - (i - 2) * 0.13) + j * 0.14;
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(x0 + Math.cos(g) * spec * 0.55, y0 - Math.sin(g) * spec * 0.55, x0 + Math.cos(g - 0.2) * spec, y0 - Math.sin(g - 0.2) * spec);
        c.stroke();
        c.beginPath();
        c.arc(x0, y0, spec * 0.03, 0, 7);
        c.fillStyle = '#4d3b30';
        c.fill();
      }
  }
  if (k.special === 'teeth')
    for (const [dy, m] of [[-0.2, 1], [1.15, -1]] as const)
      for (let i = 0; i < 2; i++) {
        c.beginPath();
        const x0 = hx - r * 0.8 - mouth * 0.95 + i * spec * 0.52;
        const y0 = ny + mouth * 0.35 + dy * spec;
        c.roundRect(x0 - spec * 0.35, y0, spec * 0.5, spec * 1.25, spec * (m > 0 ? 0.12 : 0.2));
        ink('#f4e6bd');
      }
  if (k.special === 'star') {
    const [x0, y0] = [nose - spec * 0.6, ny];
    c.beginPath();
    c.moveTo(nose + mouth * 0.9, ny - mouth * 0.7);
    c.lineTo(x0, ny - spec * 0.16);
    c.lineTo(x0, ny + spec * 0.16);
    c.lineTo(nose + mouth * 0.9, ny + mouth * 0.7);
    ink(pink);
    for (let i = 0; i < 22; i++) {
      const g = ((i + 0.5) / 22) * Math.PI * 2 - Math.PI / 2;
      const l = spec * (0.72 + 0.28 * Math.abs(Math.sin(g * 0.5 + Math.PI / 4)));
      c.beginPath();
      c.ellipse(x0 + Math.cos(g) * l * 0.55, y0 + Math.sin(g) * l * 0.55, l * 0.46, spec * 0.105, g, 0, 7);
      ink(i % 2 ? '#e58f95' : '#ef9fa3');
    }
    oval(x0, y0, spec * 0.24, spec * 0.24);
    ink('#e58f95');
    c.fillStyle = '#5a2530';
    for (const m of [-1, 1]) {
      c.beginPath();
      c.arc(x0 + m * spec * 0.09, y0, spec * 0.05, 0, 7);
      c.fill();
    }
  }
  if (k.special === 'bill') {
    c.beginPath();
    c.moveTo(nose + r * 0.2, ny - spec * 0.13);
    c.quadraticCurveTo(nose - spec * 0.55, ny - spec * 0.16, nose - spec * 0.9, ny - spec * 0.2);
    c.quadraticCurveTo(nose - spec * 1.08, ny, nose - spec * 0.88, ny + spec * 0.16);
    c.quadraticCurveTo(nose - spec * 0.5, ny + spec * 0.12, nose + r * 0.2, ny + spec * 0.14);
    c.closePath();
    ink(blend('#b9a08c', '#4f5563', real));
    c.fillStyle = '#1d1512';
    c.beginPath();
    c.ellipse(nose - spec * 0.8, ny - spec * 0.09, spec * 0.03, spec * 0.018, 0, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    c.lineWidth = lw;
    c.beginPath();
    c.moveTo(nose - spec * 0.93, ny + spec * 0.02);
    c.quadraticCurveTo(nose - spec * 0.4, ny + spec * 0.05, nose, ny + spec * 0.03);
    c.stroke();
  }
  if (k.special === 'snout') {
    const x0 = hx - r * 0.95 - spec * 0.3;
    c.beginPath();
    c.moveTo(hx - r * 0.5, hy - r * 0.45);
    c.lineTo(x0, ny - spec * 0.85);
    c.lineTo(x0, ny + spec * 0.85);
    c.lineTo(hx - r * 0.5, hy + r * 0.8);
    c.closePath();
    ink(col);
    oval(x0, ny, spec * 0.5, spec * 0.98);
    ink(pink);
    c.fillStyle = '#6e3a3a';
    for (const m of [-1, 1]) {
      c.beginPath();
      c.ellipse(x0 - spec * 0.04, ny + m * spec * 0.36, spec * 0.13, spec * 0.2, 0, 0, 7);
      c.fill();
    }
  }
  c.restore();
}

function blend(a: string, b: string, f: number): string {
  const p = (s: string) => (s.startsWith('rgb') ? s.match(/\d+/g)!.map(Number) : [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)));
  const [x, y] = [p(a), p(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(', ')})`;
}
