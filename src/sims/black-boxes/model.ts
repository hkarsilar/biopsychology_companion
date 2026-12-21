/** Three machines that add two numbers. Their answers are the same; their response times and mistakes are not. */

import { rng } from '../shared/canvas';

export type Method = 'count' | 'columns' | 'memory';
export const METHODS: Record<Method, { name: string; how: string }> = {
  count: { name: 'Counting on', how: 'It starts with the larger number and counts up, one by one, as often as the smaller number says.' },
  columns: { name: 'Column by column', how: 'It adds the ones, writes one digit down and carries the rest to the tens, as you learned at school.' },
  memory: { name: 'Memory', how: 'It calculates nothing. It has a list with the answers to all 10,000 sums from 0 + 0 to 99 + 99.' },
};
export const METHOD_IDS = Object.keys(METHODS) as Method[];

export type Material = 'marbles' | 'neurons' | 'chip';
/** Milliseconds for one unit of work */
export const MATERIALS: Record<Material, { name: string; ms: number }> = {
  neurons: { name: 'Neurons', ms: 1 },
  marbles: { name: 'Marbles and levers', ms: 12 },
  chip: { name: 'A computer chip', ms: 1e-6 },
};

/** How often a sum needs a carry: 38 + 17 once, 85 + 47 twice. */
export function carries(a: number, b: number): number {
  let n = 0;
  let c = 0;
  while (a > 0 || b > 0 || c > 0) {
    c = (a % 10) + (b % 10) + c > 9 ? 1 : 0;
    n += c;
    a = Math.floor(a / 10);
    b = Math.floor(b / 10);
  }
  return n;
}

const digits = (x: number) => String(x).length;

/** Units of work: reading the sum and answering cost 300, whatever the method. */
export function work(m: Method, a: number, b: number): number {
  if (m === 'count') return 300 + 55 * Math.min(a, b);
  if (m === 'columns') return 300 + 380 * Math.max(digits(a), digits(b)) + 420 * carries(a, b);
  return 300 + 550;
}

export interface Trial {
  a: number;
  b: number;
  method: Method;
  answer: number;
  right: boolean;
  /** Milliseconds */
  time: number;
}

/** Ask one machine. In a hurry, it goes wrong about one time in four, and in its own way. */
export function ask(m: Method, a: number, b: number, material: Material, hurry: boolean, r: () => number): Trial {
  const noise = 1 + (r() + r() + r() - 1.5) * 0.12;
  let answer = a + b;
  if (hurry && r() < 0.28) {
    if (m === 'count' && Math.min(a, b) > 0) answer += r() < 0.5 ? -1 : 1;
    else if (m === 'columns' && carries(a, b) > 0) answer -= 10 ** firstCarry(a, b);
    else if (m === 'memory') answer = neighbour(a, b, r);
  }
  return { a, b, method: m, answer, right: answer === a + b, time: work(m, a, b) * noise * MATERIALS[material].ms * (hurry ? 0.75 : 1) };
}

/** Forgetting the first carry makes the answer 10 too small, or 100 if only the tens overflow. */
function firstCarry(a: number, b: number): number {
  for (let k = 1; ; k++) if ((a % 10 ** k) + (b % 10 ** k) >= 10 ** k) return k;
}

/** The answer to a sum that looks similar: one digit of the question is mixed up. */
function neighbour(a: number, b: number, r: () => number): number {
  for (;;) {
    const d = [-20, -10, -3, -2, 2, 3, 10, 20][Math.floor(r() * 8)];
    if (a + d >= 0 && a + d <= 99) return a + d + b;
  }
}

/** Which machine uses which method: one of the six orders. */
export function hide(seed: number): Method[] {
  const r = rng(seed * 48611 + 5);
  r();
  const a = [...METHOD_IDS];
  for (let i = 2; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** What happens inside, in words. */
export function trace(m: Method, a: number, b: number): string {
  if (m === 'memory') return `Go to line ${a}, column ${b}. There it says ${a + b}.`;
  if (m === 'count') {
    const [hi, lo] = [Math.max(a, b), Math.min(a, b)];
    if (!lo) return `Start at ${hi}. Nothing to count. ${hi}.`;
    const all = Array.from({ length: lo }, (_, i) => hi + i + 1);
    return `Start at ${hi}. ${lo > 7 ? `${all.slice(0, 4).join(', ')} … ${all.slice(-2).join(', ')}` : all.join(', ')}. That was ${lo} ${lo === 1 ? 'step' : 'steps'}.`;
  }
  const out: string[] = [];
  let c = 0;
  const n = Math.max(digits(a), digits(b));
  for (let k = 0; k < n; k++) {
    const p = Math.floor(a / 10 ** k) % 10;
    const q = Math.floor(b / 10 ** k) % 10;
    const s = p + q + c;
    const place = k ? 'Tens' : 'Ones';
    out.push(`${place}: ${p} + ${q}${c ? ' + 1' : ''} = ${s}${s > 9 && k < n - 1 ? `, write ${s % 10}, carry 1` : ''}.`);
    c = s > 9 ? 1 : 0;
  }
  return `${out.join(' ')} Together: ${a + b}.`;
}

/** A time in the unit that suits it. */
export function clock(ms: number): string {
  const f = (x: number) => (x < 10 ? x.toFixed(2) : x < 100 ? x.toFixed(1) : Math.round(x).toString());
  if (ms >= 1000) return `${f(ms / 1000)} s`;
  if (ms >= 1) return `${f(ms)} ms`;
  if (ms >= 1e-3) return `${f(ms * 1e3)} µs`;
  return `${f(ms * 1e6)} ns`;
}
