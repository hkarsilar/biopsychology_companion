/**
 * The nine symptoms of a major depressive episode (DSM-5, in our own words) and the counting rule:
 * at least five of nine, and at least one of the first two.
 */
export interface Symptom {
  id: string;
  name: string;
  /** What it can look like: one form, or two opposite ones */
  forms: string[];
  core?: boolean;
}
export const SYMPTOMS: Symptom[] = [
  { id: 'mood', name: 'Low mood', forms: ['sad or empty nearly all day'], core: true },
  { id: 'interest', name: 'No interest', forms: ['nothing gives joy any more'], core: true },
  { id: 'appetite', name: 'Appetite', forms: ['hardly eats', 'eats much more'] },
  { id: 'sleep', name: 'Sleep', forms: ['lies awake at night', 'sleeps far too long'] },
  { id: 'movement', name: 'Movement', forms: ['cannot sit still', 'moves and speaks slowly'] },
  { id: 'energy', name: 'Energy', forms: ['tired from nothing'] },
  { id: 'guilt', name: 'Guilt', forms: ['feels worthless or guilty'] },
  { id: 'thinking', name: 'Thinking', forms: ['cannot concentrate or decide'] },
  { id: 'death', name: 'Death', forms: ['thinks of death again and again'] },
];
/** For each symptom: 0 = absent, 1 or 2 = which form */
export type Person = number[];
export const NEED = 5;
export const EMPTY: Person = SYMPTOMS.map(() => 0);

export const count = (p: Person) => p.filter(Boolean).length;
export const core = (p: Person) => p.some((v, i) => v > 0 && SYMPTOMS[i].core);
export const meets = (p: Person) => count(p) >= NEED && core(p);
export const shared = (a: Person, b: Person) => SYMPTOMS.filter((_, i) => a[i] && b[i]).length;
/** Shared, and also in the same form */
export const same = (a: Person, b: Person) => SYMPTOMS.filter((_, i) => a[i] && a[i] === b[i]).length;
/** Absent, first form, second form (if there is one), absent */
export const turn = (p: Person, i: number): Person => p.map((v, k) => (k === i ? (v + 1) % (SYMPTOMS[i].forms.length + 1) : v));

/** As a number with one bit per symptom, so that a pattern can be found again */
export const code = (p: Person) => p.reduce((t, v, i) => t + (v ? 1 << i : 0), 0);
/** Every pattern of symptoms that counts as the diagnosis, sorted from five symptoms to nine */
export const WAYS: number[] = Array.from({ length: 512 }, (_, n) => n)
  .filter((n) => meets(SYMPTOMS.map((_, i) => (n >> i) & 1)))
  .sort((a, b) => bits(a) - bits(b) || a - b);
export function bits(n: number): number {
  let t = 0;
  for (; n; n >>= 1) t += n & 1;
  return t;
}
