/**
 * Trains the small network of the "Letter reader" lab (lesson 3.5) and writes its weights to
 * src/sims/letter-net/weights.ts. All drawings are made by src/sims/letter-net/letters.ts;
 * no handwriting of real people is involved.
 *
 * Run it with: node scripts/train-letters.ts
 */
import { writeFileSync } from 'node:fs';
import { LETTERS, PIXELS, SIZE, drawLetter, rasterise } from '../src/sims/letter-net/letters.ts';

const HIDDEN = 24;
const OUT = LETTERS.length;
const STEPS = Number(process.argv[2] ?? 5000);
const BATCH = 40;
const DECAY = 2e-4;
const SMOOTH = 1.2e-3;

let seed = 20261221;
function rand(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

const sample = (noise: number) => {
  const k = Math.floor(rand() * OUT);
  const x = rasterise(drawLetter(LETTERS[k], rand, 1), 1.2 + rand() * 0.9);
  if (noise) for (let i = 0; i < PIXELS; i++) x[i] = Math.max(0, Math.min(1, x[i] + gauss() * noise));
  return { x, k };
};

const wh = new Float64Array(HIDDEN * PIXELS).map(() => gauss() * 0.05);
const bh = new Float64Array(HIDDEN);
const wo = new Float64Array(OUT * HIDDEN).map(() => gauss() * 0.2);
const bo = new Float64Array(OUT);
const params = [wh, bh, wo, bo];
const grads = params.map((p) => new Float64Array(p.length));
const m1 = params.map((p) => new Float64Array(p.length));
const m2 = params.map((p) => new Float64Array(p.length));

function forward(x: ArrayLike<number>, h: Float64Array, y: Float64Array) {
  for (let j = 0; j < HIDDEN; j++) {
    let s = bh[j];
    for (let i = 0; i < PIXELS; i++) if (x[i]) s += wh[j * PIXELS + i] * x[i];
    h[j] = 1 / (1 + Math.exp(-s));
  }
  let max = -Infinity;
  for (let k = 0; k < OUT; k++) {
    let s = bo[k];
    for (let j = 0; j < HIDDEN; j++) s += wo[k * HIDDEN + j] * h[j];
    y[k] = s;
    max = Math.max(max, s);
  }
  let z = 0;
  for (let k = 0; k < OUT; k++) z += y[k] = Math.exp(y[k] - max);
  for (let k = 0; k < OUT; k++) y[k] /= z;
}

const h = new Float64Array(HIDDEN);
const y = new Float64Array(OUT);
for (let step = 1; step <= STEPS; step++) {
  grads.forEach((g) => g.fill(0));
  for (let b = 0; b < BATCH; b++) {
    const { x, k } = sample(0.08);
    forward(x, h, y);
    const dh = new Float64Array(HIDDEN);
    for (let o = 0; o < OUT; o++) {
      const e = (y[o] - (o === k ? 1 : 0)) / BATCH;
      grads[3][o] += e;
      for (let j = 0; j < HIDDEN; j++) {
        grads[2][o * HIDDEN + j] += e * h[j];
        dh[j] += e * wo[o * HIDDEN + j];
      }
    }
    for (let j = 0; j < HIDDEN; j++) {
      const e = dh[j] * h[j] * (1 - h[j]);
      grads[1][j] += e;
      for (let i = 0; i < PIXELS; i++) if (x[i]) grads[0][j * PIXELS + i] += e * x[i];
    }
  }
  for (let q = 0; q < wh.length; q++) grads[0][q] += DECAY * wh[q];
  for (let q = 0; q < wo.length; q++) grads[2][q] += DECAY * wo[q];
  // Neighbouring pixels should get similar weights, which keeps the maps readable
  for (let j = 0; j < HIDDEN; j++)
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++) {
        const i = j * PIXELS + r * SIZE + c;
        if (c + 1 < SIZE) {
          const d = wh[i] - wh[i + 1];
          grads[0][i] += SMOOTH * d;
          grads[0][i + 1] -= SMOOTH * d;
        }
        if (r + 1 < SIZE) {
          const d = wh[i] - wh[i + SIZE];
          grads[0][i] += SMOOTH * d;
          grads[0][i + SIZE] -= SMOOTH * d;
        }
      }
  const rate = 0.01 * (step < STEPS * 0.6 ? 1 : step < STEPS * 0.85 ? 0.3 : 0.1);
  params.forEach((p, n) => {
    const a = 1 - 0.9 ** step;
    const b = 1 - 0.999 ** step;
    for (let q = 0; q < p.length; q++) {
      const g = grads[n][q];
      m1[n][q] = 0.9 * m1[n][q] + 0.1 * g;
      m2[n][q] = 0.999 * m2[n][q] + 0.001 * g * g;
      p[q] -= (rate * (m1[n][q] / a)) / (Math.sqrt(m2[n][q] / b) + 1e-8);
    }
  });
}

// How well does it read new drawings?
let right = 0;
const TEST = 3000;
for (let i = 0; i < TEST; i++) {
  const { x, k } = sample(0);
  forward(x, h, y);
  if (y.indexOf(Math.max(...y)) === k) right++;
}
console.log(`${((100 * right) / TEST).toFixed(1)}% of ${TEST} new drawings right`);

// Mean picture of every letter, for the template reader
const mean = new Float64Array(OUT * PIXELS);
for (let k = 0; k < OUT; k++) for (let n = 0; n < 400; n++) rasterise(drawLetter(LETTERS[k], rand, 1), 1.6).forEach((v, i) => (mean[k * PIXELS + i] += v / 400));

/** 8 bits per weight, as text */
function pack(a: Float64Array): { scale: number; data: string } {
  const max = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  return { scale: Number((max / 127).toPrecision(6)), data: Buffer.from(Int8Array.from(a, (v) => Math.round((v / max) * 127)).buffer).toString('base64') };
}
const list = (a: Float64Array) => `[${[...a].map((v) => Number(v.toFixed(3))).join(', ')}]`;
const w = pack(wh);
const t = pack(mean);
writeFileSync(
  new URL('../src/sims/letter-net/weights.ts', import.meta.url),
  `// Made by scripts/train-letters.ts. Do not edit by hand.
export const HIDDEN = ${HIDDEN};
/** Weights from 256 pixels to every hidden neuron, one signed byte each, times the scale */
export const inputWeights = { scale: ${w.scale}, data: '${w.data}' };
export const hiddenBias = ${list(bh)};
/** Weights from the hidden neurons to the ten letters, row by row */
export const outputWeights = ${list(wo)};
export const outputBias = ${list(bo)};
/** The average drawing of every letter */
export const templates = { scale: ${t.scale}, data: '${t.data}' };
`,
);
