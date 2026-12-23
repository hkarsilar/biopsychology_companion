/** The same heat on the same skin, and very different pain. Rounded numbers in the size of the real effects. */
export type Mind = 'plain' | 'cream' | 'fear' | 'game' | 'calm';
export type Drug = 'none' | 'morphine' | 'naloxone';
export type Who = 'healthy' | 'insula' | 'channel';
export interface Setup {
  heat: number;
  mind: Mind;
  drug: Drug;
  who: Who;
}
export interface Result {
  /** Fibres in the arm */
  nerve: number;
  /** Order from the brainstem down to the cord */
  pag: number;
  s1: number;
  insula: number;
  acc: number;
  /** 0 to 10 */
  strong: number;
  bad: number;
}
const cut = (x: number) => Math.max(0, Math.min(1, x));
export function hurt(s: Setup): Result {
  const nerve = s.who === 'channel' ? 0 : 1 / (1 + Math.exp(-(s.heat - 46) / 1.1));
  // The body's own opioids. Naloxone blocks the place where they act.
  const own = s.mind === 'cream' ? 0.42 : s.mind === 'game' ? 0.34 : 0;
  const pag = s.who === 'channel' ? 0 : own;
  const works = s.drug === 'naloxone' ? (s.mind === 'game' ? 0.45 : 0.05) : 1;
  const down = own * works;
  const m = s.drug === 'morphine' ? 0.5 : 0;
  const cord = cut(nerve * (1 - down) * (1 - m) * (s.mind === 'fear' ? 1.25 : 1));
  const care = (s.mind === 'fear' ? 1.2 : s.mind === 'calm' ? 0.45 : 1) * (s.drug === 'morphine' ? 0.7 : 1);
  const damaged = s.who === 'insula';
  return { nerve, pag, s1: cord, insula: damaged ? 0 : cut(cord * (0.7 + 0.3 * care)), acc: cut(cord * care * (damaged ? 0.25 : 1)), strong: 10 * cut(cord * 0.95), bad: 10 * cut(cord * 0.92 * care * (damaged ? 0.08 : 1)) };
}
