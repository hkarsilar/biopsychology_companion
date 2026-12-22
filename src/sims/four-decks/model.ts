/** Four decks of cards. Two of them pay well and cost more, two pay little and cost less. */
export type Deck = 0 | 1 | 2 | 3;
/** For ten cards: what each card pays, and the losses that are mixed in */
export const DECKS: { win: number; losses: number[]; good: boolean }[] = [
  { win: 10, losses: [15, 20, 25, 30, 35], good: false },
  { win: 10, losses: [125], good: false },
  { win: 5, losses: [3, 4, 5, 6, 7], good: true },
  { win: 5, losses: [25], good: true },
];
/** What ten cards of a deck bring on balance */
export const balance = (d: Deck) => DECKS[d].win * 10 - DECKS[d].losses.reduce((a, b) => a + b, 0);
export const CARDS = 60;
export const START_MONEY = 100;

export interface Card {
  win: number;
  loss: number;
}
/** Deals cards from the four decks; in every ten cards of one deck, all of its losses come up once */
export class Dealer {
  private piles: number[][] = [[], [], [], []];
  constructor(private r: () => number) {}
  take(d: Deck): Card {
    if (!this.piles[d].length) {
      const { losses } = DECKS[d];
      const p = Array.from({ length: 10 }, (_, i) => losses[i] ?? 0);
      for (let i = 9; i > 0; i--) {
        const j = Math.floor(this.r() * (i + 1));
        [p[i], p[j]] = [p[j], p[i]];
      }
      this.piles[d] = p;
    }
    return { win: DECKS[d].win, loss: this.piles[d].pop()! };
  }
}
export interface Player {
  /** How much a loss hurts, 1 = as much as the same win pleases */
  hurt: number;
  /** After how many cards half of a result is forgotten */
  memory: number;
}
export type Kind = 'healthy' | 'vmpfc' | 'own';
export const HEALTHY: Player = { hurt: 1, memory: 90 };
export const PATIENT: Player = { hurt: 0.15, memory: 90 };

export interface Course {
  /** Share of cards from the good decks, in blocks of ten */
  good: number[];
  /** What the body says before the hand goes to a bad deck, in blocks of ten, 0 to 1 */
  warning: number[];
  money: number;
}
/** Many players of one kind, 100 cards each */
export function crowd(p: Player, r: () => number, players = 240, cards = 100): Course {
  const blocks = cards / 10;
  const good = new Array(blocks).fill(0);
  const warning = new Array(blocks).fill(0);
  let money = 0;
  for (let k = 0; k < players; k++) {
    const hurt = p.hurt * (0.6 + 0.8 * r());
    const keep = 0.5 ** (1 / Math.max(1, p.memory * (0.6 + 0.8 * r())));
    const rate = 0.1 + 0.08 * r();
    const nose = 0.22 + 0.2 * r();
    const worth = [0, 0, 0, 0];
    const fear = [0, 0, 0, 0];
    const dealer = new Dealer(r);
    for (let i = 0; i < cards; i++) {
      const w = worth.map((v) => Math.exp(Math.max(-30, Math.min(30, nose * v))));
      let x = r() * w.reduce((a, b) => a + b, 0);
      let d = 0;
      while (d < 3 && (x -= w[d]) > 0) d++;
      const c = dealer.take(d as Deck);
      const felt = c.win - hurt * c.loss;
      for (let q = 0; q < 4; q++) {
        worth[q] *= keep;
        fear[q] *= keep;
      }
      worth[d] += rate * (felt - worth[d]);
      fear[d] += rate * (hurt * c.loss - fear[d]);
      const b = Math.floor(i / 10);
      if (DECKS[d].good) good[b]++;
      warning[b] += Math.min(1, (fear[0] + fear[1]) / 26);
      money += c.win - c.loss;
    }
  }
  return { good: good.map((v) => v / players / 10), warning: warning.map((v) => v / players / 10), money: money / players };
}
export function shuffle(r: () => number): Deck[] {
  const p: Deck[] = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p;
}
