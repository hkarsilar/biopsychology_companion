/**
 * A cell that makes serotonin, and a tablet that blocks its transporters, from the first hour to the tenth week.
 *
 * Levels are relative to the time before the first tablet (1 = as before). The directions, the order and the
 * speed follow experiments with animals and scans of people; the curves in between are a model.
 */
export type Plan = 'daily' | 'sometimes' | 'two' | 'sudden' | 'none';
export const PLANS: [Plan, string][] = [
  ['daily', 'every day'],
  ['sometimes', 'every third day'],
  ['two', 'stops after two weeks'],
  ['sudden', 'stops suddenly after week 6'],
  ['none', 'no tablet'],
];
export const DAYS = 70;
/** Time starts at 8 o'clock on day 1; one entry per hour */
export const HOURS = DAYS * 24;

export interface Hour {
  /** Share of the transporters that are blocked, 0 to 1 */
  blocked: number;
  /** How many signals the cell sends */
  firing: number;
  /** Share of the autoreceptors that are still at work on the cell body */
  brake: number;
  /** Serotonin around the cell body */
  body: number;
  /** Serotonin at the endings in the cortex */
  ending: number;
  /** Unwanted effects, 0 to 1 */
  side: number;
  /** Average mood, 0 to 100 */
  mood: number;
}

export const takes = (plan: Plan, day: number): boolean => plan === 'daily' || (plan === 'sometimes' && day % 3 === 0) || (plan === 'two' && day < 14) || (plan === 'sudden' && day < 42);

/** Half-life of the medicine in the blood, in hours */
const HALF = 35;
const K = 0.5;
/** The brake: firing falls until it fits the serotonin that it makes around its own cell body */
function firing(k: number, g: number): number {
  if (k <= 1) return 1;
  const [a, b] = [g * k, 1 - g];
  return a < 1e-6 ? 1 : Math.min(1, (-b + Math.sqrt(b * b + 4 * a)) / (2 * a));
}

export function course(plan: Plan, noBrake = false): Hour[] {
  const out: Hour[] = [];
  let [gut, drug, brake, used, change] = [0, 0, 1, 0, 0];
  for (let h = 0; h <= HOURS; h++) {
    const day = Math.floor(h / 24);
    if (h % 24 === 0 && takes(plan, day)) gut += 1;
    const blocked = drug / (drug + K);
    const f = firing(1 / (1 - 0.9 * blocked), noBrake && plan !== 'none' ? 0.15 * brake : 1.5 * brake);
    const body = f / (1 - 0.9 * blocked);
    const ending = f / (1 - 0.85 * blocked);
    // The gut has the same transporters. What one feels there is the change, until the body has got used to it
    const level = Math.log(1 / (1 - 0.85 * blocked));
    const extra = Math.max(0, ending - 1);
    out.push({ blocked, firing: f, brake, body, ending, side: Math.min(1, Math.abs(level - used)), mood: 28 + 18 * (1 - Math.exp(-h / 24 / 30)) + 21 * change });
    const moved = gut * 0.32;
    gut -= moved;
    drug = drug * Math.pow(0.5, 1 / HALF) + moved;
    const rest = 1 - 0.97 * (Math.max(0, body - 1) / (Math.max(0, body - 1) + 0.05));
    brake += (rest - brake) / (24 * 10);
    used += (level - used) / (24 * 9);
    change += (extra ** 2 / (extra ** 2 + 1) - change) / (24 * 20);
  }
  return out;
}

/** What one person writes into the diary: the average, plus good and bad days */
export const diary = (hours: Hour[], random: () => number): number[] =>
  Array.from({ length: DAYS }, (_, d) => Math.max(4, Math.min(96, hours[d * 24 + 12].mood + (random() + random() + random() - 1.5) * 15)));
