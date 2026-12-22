/** A square of receptors that catch photons, and ganglion cells that each listen to n × n of them. */
export const SIDE = 96;
export const POOLS = [1, 2, 4, 8, 16];
/** Photons per receptor in one look, in the bright parts of the picture */
export const LIGHT = { star: 0.08, moon: 0.6, lamp: 7, day: 120 } as const;
export type Light = keyof typeof LIGHT;
/** A ganglion cell says nothing below this number of photons. Single hits could be chance. */
export const NEEDS = 3;

/** Poisson random number: how many photons arrive when `m` are expected */
export function poisson(m: number, r: () => number): number {
  if (m > 40) {
    const g = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    return Math.max(0, Math.round(m + Math.sqrt(m) * g));
  }
  const L = Math.exp(-m);
  let k = 0;
  let p = r();
  while (p > L) {
    k++;
    p *= r();
  }
  return k;
}

/** One look: photons caught by each receptor */
export function look(scene: Float32Array, light: number, r: () => number): Float32Array {
  return scene.map((v) => poisson(v * light, r));
}
/** What the ganglion cells report: 0 (dark) to about 1 (as bright as the brightest part) */
export function report(caught: Float32Array, n: number, light: number): Float32Array {
  const m = SIDE / n;
  const out = new Float32Array(m * m);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) out[Math.floor(y / n) * m + Math.floor(x / n)] += caught[y * SIDE + x];
  return out.map((s) => (s < NEEDS ? 0 : s / (n * n * light)));
}

/** How well the report fits the scene: a correlation, 0 to 1 */
export function fit(scene: Float32Array, rep: Float32Array, n: number): number {
  const m = SIDE / n;
  let [sa, sb, aa, bb, ab] = [0, 0, 0, 0, 0];
  const N = SIDE * SIDE;
  for (let y = 0; y < SIDE; y++)
    for (let x = 0; x < SIDE; x++) {
      const a = scene[y * SIDE + x];
      const b = Math.min(1.4, rep[Math.floor(y / n) * m + Math.floor(x / n)]);
      sa += a;
      sb += b;
      aa += a * a;
      bb += b * b;
      ab += a * b;
    }
  const cov = ab / N - (sa / N) * (sb / N);
  const v = (aa / N - (sa / N) ** 2) * (bb / N - (sb / N) ** 2);
  return v <= 1e-12 ? 0 : Math.max(0, cov / Math.sqrt(v));
}
/** The fit for every amount of sharing */
export function curve(scene: Float32Array, light: number, r: () => number, looks = 2): number[] {
  return POOLS.map((n) => {
    let s = 0;
    for (let i = 0; i < looks; i++) s += fit(scene, report(look(scene, light, r), n, light), n);
    return s / looks;
  });
}
