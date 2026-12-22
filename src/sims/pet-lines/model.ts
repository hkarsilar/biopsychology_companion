/** Positron emission tomography of one slice: three tracers, three invented people. */
import type { BrainVolume } from '../shared/brain/volume';
import { codeOf } from '../shared/brain/regions';
import { ALL, N, sharpen, smear } from '../shared/tomo';

export type Tracer = 'sugar' | 'dopamine' | 'amyloid';
export type Illness = 'healthy' | 'parkinson' | 'alzheimer';
export const TRACERS: Record<Tracer, { name: string; what: string }> = {
  sugar: { name: 'Sugar', what: 'It goes where cells are hungry, and synapses are the hungriest part of a brain.' },
  dopamine: { name: 'Dopamine', what: 'It goes into the endings of the axons that release dopamine.' },
  amyloid: { name: 'Amyloid', what: 'It sticks to clumps of a protein that collect in Alzheimer’s disease. A little sticks to all white matter.' },
};
export const PEOPLE: { name: string; story: string; has: Illness }[] = [
  { name: 'Person 1', story: '68 years old. Forgets appointments, and got lost on the way to the baker.', has: 'alzheimer' },
  { name: 'Person 2', story: '70 years old. Forgets names, and is worried because of a sick sister.', has: 'healthy' },
  { name: 'Person 3', story: '66 years old. Walks slowly, the left hand trembles, the handwriting has become small.', has: 'parkinson' },
];
/** Height of the slice, and how many mm the picture is wide */
export const Z = 8;
export const WIDE = 200;

const HUNGRY_LOSS = ['wernicke', 'temporal', 'inferior-parietal', 'posterior-cingulate', 'mt', 'auditory'].map(codeOf);
const PUTAMEN = codeOf('putamen');
const CAUDATE = codeOf('caudate');

/** How much of the tracer sits at a point (x: right side positive) */
export function uptake(tracer: Tracer, ill: Illness, tone: number, code: number, x: number, y: number): number {
  const fluid = Math.max(0, 1 - tone / 130);
  const white = Math.min(1, Math.max(0, (tone - 130) / 105));
  const grey = 1 - fluid - white * (1 - fluid);
  if (tracer === 'sugar') {
    let g = 1;
    if (ill === 'alzheimer') g = HUNGRY_LOSS.includes(code) ? 0.36 : code < 63 && y < 0 && y > -70 && Math.abs(x) > 36 ? 0.55 : 0.95;
    return grey * g + white * (1 - fluid) * 0.32 + fluid * 0.03;
  }
  if (tracer === 'dopamine') {
    let d = 0.1 * (1 - fluid);
    if (code === PUTAMEN || code === CAUDATE) {
      d = 1;
      // In Parkinson's disease, the back of the putamen loses it first, and one side is worse than the other
      if (ill === 'parkinson') d = code === CAUDATE ? (x > 0 ? 0.6 : 0.8) : x > 0 ? 0.16 : 0.34;
    }
    return d;
  }
  return (ill === 'alzheimer' ? grey * 0.95 : grey * 0.16) + white * (1 - fluid) * 0.5 + fluid * 0.05;
}

export function mapOf(vol: BrainVolume, tracer: Tracer, ill: Illness): Float32Array {
  const out = new Float32Array(N * N);
  const k = WIDE / N;
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const x = (N / 2 - i - 0.5) * k;
      const y = (N / 2 - j - 0.5) * k - 16;
      const tone = vol.toneAt(x, y, Z);
      const code = vol.codeAt(x, y, Z);
      if (tone > 25 || code) out[j * N + i] = uptake(tracer, ill, tone, code, x, y);
    }
  return out;
}

export interface Hit {
  x: number;
  y: number;
  /** Direction bin (degrees) and detector */
  a: number;
  d: number;
}
/** Collects decays: each one gives a line, and nothing says where on the line it happened. */
export class Ring {
  readonly lines = new Float32Array(ALL * N);
  count = 0;
  last: Hit[] = [];
  private cum: Float64Array;
  constructor(
    map: Float32Array,
    private r: () => number,
  ) {
    this.cum = new Float64Array(map.length);
    let s = 0;
    for (let q = 0; q < map.length; q++) this.cum[q] = s += map[q];
  }
  hit(): Hit {
    const u = this.r() * this.cum[this.cum.length - 1];
    let [lo, hi] = [0, this.cum.length - 1];
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (this.cum[m] < u) lo = m + 1;
      else hi = m;
    }
    // The positron flies a millimetre or two before it is gone, and the detectors are not points
    const blur = () => ((this.r() + this.r() + this.r() - 1.5) * 2 * 2.6) / WIDE;
    const x = (((lo % N) + this.r()) / N) * 2 - 1 + blur();
    const y = 1 - ((Math.floor(lo / N) + this.r()) / N) * 2 + blur();
    const a = Math.floor(this.r() * ALL);
    const t = (a * Math.PI) / 180;
    const d = Math.max(0, Math.min(N - 1, Math.floor(((x * Math.cos(t) + y * Math.sin(t) + 1) / 2) * N)));
    return { x, y, a, d };
  }
  add(n: number): void {
    for (let q = 0; q < n; q++) {
      const h = this.hit();
      this.lines[h.a * N + h.d]++;
      if (n - q <= 24) this.last.push(h);
    }
    this.count += n;
    if (this.last.length > 24) this.last.splice(0, this.last.length - 24);
  }
  /** The picture, as activity per pixel: 1 is the mean of the whole map */
  picture(out: Float32Array): void {
    out.fill(0);
    if (!this.count) return;
    // Smoothing: strong with few lines, weak with many
    const w = Math.max(1.15, Math.min(4, 26 / Math.pow(this.count, 0.25)));
    const kernel = Array.from({ length: 13 }, (_, q) => Math.exp(-((q - 6) ** 2) / (2 * w * w)));
    const sum = kernel.reduce((a, b) => a + b, 0);
    const step = 2;
    const p = new Float32Array(N);
    const soft = new Float32Array(N);
    for (let a = 0; a < ALL; a += step) {
      for (let d = 0; d < N; d++) p[d] = this.lines[a * N + d] + this.lines[(a + 1) * N + d];
      for (let d = 0; d < N; d++) {
        let s = 0;
        for (let q = 0; q < 13; q++) s += kernel[q] * (p[d + q - 6] ?? 0);
        soft[d] = s / sum;
      }
      smear(out, sharpen(soft), a + 0.5);
    }
    // Counts per line, turned into activity per area, in units of its mean
    const k = (2 * Math.PI * N) / this.count;
    for (let q = 0; q < out.length; q++) out[q] *= k;
  }
}
