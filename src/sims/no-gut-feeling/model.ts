/**
 * Choosing a lunch as a race: for every dish, reasons add up over time, and the first dish that is far enough
 * ahead of the others wins. The feeling "this one is good" is a steady push. Facts alone go to and fro.
 */
export interface Dish {
  name: string;
  /** How much this person really likes it, 0 to 1 */
  liked: number;
  facts: string[];
}
export const DISHES: Dish[] = [
  { name: 'Cheese sandwich', liked: 0.35, facts: ['cheap', 'you had it yesterday', 'ready at once', 'a bit dry'] },
  { name: 'Noodle soup', liked: 0.95, facts: ['warm', 'a queue of four people', 'one euro more', 'smells of ginger'] },
  { name: 'Salad', liked: 0.6, facts: ['healthy', 'does not fill you', 'fresh today', 'the bowl is heavy'] },
  { name: 'Pancake', liked: 0.5, facts: ['sweet', 'made while you wait', 'sticky fingers', 'the last one'] },
];
export interface Setup {
  /** How loudly the feeling speaks, 0 to 1 */
  feeling: number;
  /** How far ahead the winner must be, 0 (hasty) to 1 (very careful) */
  care: number;
}
export const NORMAL: Setup = { feeling: 0.7, care: 0.5 };
/** Steps per second, and after how many seconds the lunch break is over */
export const RATE = 20;
export const BREAK = 60;
const PUSH = 0.62;
const NOISE = 0.62;

export const line = (s: Setup) => 0.9 + 4.2 * s.care;

function normal(r: () => number): number {
  return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
}
/** One choice, step by step */
export class Race {
  sums: number[] = DISHES.map(() => 0);
  time = 0;
  winner: number | null = null;
  /** The fact that was looked at last */
  look: { dish: number; fact: number; good: boolean } = { dish: 0, fact: 0, good: true };
  constructor(
    readonly s: Setup,
    private r: () => number,
  ) {}
  get late(): boolean {
    return this.winner === null && this.time >= BREAK;
  }
  step(): void {
    if (this.winner !== null || this.late) return;
    const dt = 1 / RATE;
    this.time += dt;
    const mean = DISHES.reduce((a, d) => a + d.liked, 0) / DISHES.length;
    DISHES.forEach((d, i) => {
      this.sums[i] += PUSH * this.s.feeling * (d.liked - mean) * dt * 2.4 + NOISE * Math.sqrt(dt) * normal(this.r);
      // Old reasons fade, so that facts alone never settle the matter
      this.sums[i] *= 1 - 0.09 * dt;
    });
    if (Math.floor(this.time / 0.6) !== Math.floor((this.time - dt) / 0.6)) {
      const dish = Math.floor(this.r() * DISHES.length);
      this.look = { dish, fact: Math.floor(this.r() * 4), good: this.r() < 0.5 };
    }
    const best = this.sums.indexOf(Math.max(...this.sums));
    const second = Math.max(...this.sums.filter((_, i) => i !== best));
    if (this.sums[best] - second > line(this.s)) this.winner = best;
  }
  /** How far the leader is on the way to a decision, 0 to 1 */
  get lead(): number {
    const [a, b] = [...this.sums].sort((x, y) => y - x);
    return Math.min(1, (a - b) / line(this.s));
  }
}
export interface Many {
  /** Time of each choice in seconds; BREAK if there was none */
  times: number[];
  /** The dish chosen each time, or null */
  picks: (number | null)[];
  favourite: number;
  never: number;
  middle: number;
}
export function many(s: Setup, r: () => number, n = 300): Many {
  const times: number[] = [];
  const picks: (number | null)[] = [];
  let favourite = 0;
  let never = 0;
  for (let i = 0; i < n; i++) {
    const q = new Race(s, r);
    while (q.winner === null && !q.late) q.step();
    times.push(Math.min(BREAK, q.time));
    picks.push(q.winner);
    if (q.winner === null) never++;
    if (q.winner === 1) favourite++;
  }
  const sorted = [...times].sort((a, b) => a - b);
  return { times, picks, favourite: favourite / n, never: never / n, middle: sorted[Math.floor(n / 2)] };
}
