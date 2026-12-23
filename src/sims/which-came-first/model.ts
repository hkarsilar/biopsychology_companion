/**
 * Why is the hippocampus of depressed people a little smaller? Three worlds with three different answers,
 * and five studies that one can do in each of them. Volumes in percent of the average.
 */
export type World = 'scar' | 'risk' | 'third';
export type Study = 'once' | 'years' | 'follow' | 'twins' | 'childhood';
export const WORLDS: { id: World; name: string; about: string }[] = [
  { id: 'scar', name: 'Depression makes it smaller', about: 'In this world, every year of illness costs a little volume.' },
  { id: 'risk', name: 'A smaller one makes depression more likely', about: 'In this world, the difference is there long before anybody is ill.' },
  { id: 'third', name: 'Something else does both', about: 'In this world, a hard childhood leaves a smaller hippocampus, and it also raises the risk of a depression. The two never touch each other.' },
];
export const STUDIES: { id: Study; name: string; about: string }[] = [
  { id: 'once', name: 'One scan', about: 'Scan 60 people with depression and 60 without, once.' },
  { id: 'years', name: 'Count the years', about: 'Scan 60 people with depression, and ask how many years of their life they were ill.' },
  { id: 'follow', name: 'Follow teenagers', about: 'Scan healthy teenagers, wait eight years, and scan them again. Some have become ill.' },
  { id: 'twins', name: 'Twins', about: 'Find pairs of identical twins where only one of the two has been ill.' },
  { id: 'childhood', name: 'Ask about childhood', about: 'Compare ill and healthy people, but only within the same kind of childhood.' },
];
export interface Person {
  /** Volume of the hippocampus, before and now */
  first: number;
  now: number;
  hard: boolean;
  ill: boolean;
  years: number;
}
function normal(r: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}
/** One person of a world. Pairs of twins share the first volume, and the childhood. */
export function person(w: World, r: () => number, twin?: Person): Person {
  const hard = twin ? twin.hard : r() < 0.4;
  const first = twin ? twin.first + 1.2 * normal(r) : 100 + 4.4 * normal(r) - (w === 'third' && hard ? 9 : 0);
  const risk = w === 'risk' ? 1 / (1 + Math.exp((first - 97) / 2)) : w === 'third' ? (hard ? 0.62 : 0.12) : 0.3;
  const ill = r() < risk;
  const years = ill ? 0.5 + 7.5 * r() : 0;
  const now = first - (w === 'scar' ? 1.75 * years : 0) + 0.9 * normal(r);
  return { first, now, hard, ill, years };
}
export interface Dot {
  /** The group, or the years of illness for a scatter plot */
  x: number;
  y: number;
}
export interface Result {
  study: Study;
  labels: string[];
  dots: Dot[];
  means: (number | null)[];
  /** Pairs of dots that belong to the same person or the same family */
  pairs?: [number, number][];
}
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);

export function run(w: World, study: Study, r: () => number): Result {
  const want = (test: (p: Person) => boolean, n: number) => {
    const out: Person[] = [];
    for (let i = 0; i < 6000 && out.length < n; i++) {
      const p = person(w, r);
      if (test(p)) out.push(p);
    }
    return out;
  };
  const group = (sets: [string, number[]][]): Result => ({ study, labels: sets.map(([n]) => n), dots: sets.flatMap(([, v], x) => v.map((y) => ({ x, y }))), means: sets.map(([, v]) => mean(v)) });
  if (study === 'once') return group([['healthy', want((p) => !p.ill, 60).map((p) => p.now)], ['ill', want((p) => p.ill, 60).map((p) => p.now)]]);
  if (study === 'years') {
    const all = want((p) => p.ill, 60);
    return { study, labels: [], dots: all.map((p) => ({ x: p.years, y: p.now })), means: [] };
  }
  if (study === 'follow') {
    const ok = want((p) => !p.ill, 60);
    const ill = want((p) => p.ill, 60);
    return group([
      ['stayed healthy: at 16', ok.map((p) => p.first)],
      ['became ill: at 16', ill.map((p) => p.first)],
      ['stayed healthy: at 24', ok.map((p) => p.now)],
      ['became ill: at 24', ill.map((p) => p.now)],
    ]);
  }
  if (study === 'twins') {
    const a: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < 9000 && a.length < 40; i++) {
      const p = person(w, r);
      const q = person(w, r, p);
      if (p.ill === q.ill) continue;
      a.push((p.ill ? q : p).now);
      b.push((p.ill ? p : q).now);
    }
    const g = group([['healthy twin', a], ['ill twin', b]]);
    return { ...g, pairs: a.map((_, i) => [i, a.length + i]) };
  }
  const pick = (hard: boolean, ill: boolean) => want((p) => p.hard === hard && p.ill === ill, 70).map((p) => p.now);
  return group([
    ['easy childhood: healthy', pick(false, false)],
    ['easy childhood: ill', pick(false, true)],
    ['hard childhood: healthy', pick(true, false)],
    ['hard childhood: ill', pick(true, true)],
  ]);
}
/** The slope of a straight line through the dots, per unit of x */
export function slope(d: Dot[]): number {
  const mx = mean(d.map((q) => q.x));
  const my = mean(d.map((q) => q.y));
  return d.reduce((s, q) => s + (q.x - mx) * (q.y - my), 0) / d.reduce((s, q) => s + (q.x - mx) ** 2, 0);
}
/** Which worlds fit what a study has found? True = still possible */
export const ALLOWS: Record<Study, Record<World, boolean>[]> = {
  once: [{ scar: true, risk: true, third: true }],
  years: [
    { scar: true, risk: false, third: false },
    { scar: false, risk: true, third: true },
  ],
  follow: [
    { scar: true, risk: false, third: false },
    { scar: false, risk: true, third: true },
  ],
  twins: [
    { scar: true, risk: false, third: false },
    { scar: false, risk: true, third: true },
  ],
  childhood: [
    { scar: true, risk: true, third: false },
    { scar: false, risk: false, third: true },
  ],
};
export function possible(w: World, done: Study[]): World[] {
  return WORLDS.map((x) => x.id).filter((x) => done.every((s) => ALLOWS[s].find((g) => g[w])![x]));
}
