/** A sorting game with a secret rule that changes without a word. Cups differ in colour, pattern and number of biscuits. */
export type Rule = 'colour' | 'pattern' | 'number';
export const RULES: Rule[] = ['colour', 'pattern', 'number'];
export interface Cup {
  colour: number;
  pattern: number;
  number: number;
}
/** The four trays. Tray i has colour i, pattern i and i + 1 biscuits. */
export const TRAYS: Cup[] = [0, 1, 2, 3].map((i) => ({ colour: i, pattern: i, number: i }));
/** After so many right answers in a row, the rule changes */
export const RUN = 6;
export const TRIALS = 48;

/** A cup that belongs to three different trays under the three rules, so that every choice tells which rule was used. */
export function deal(r: () => number): Cup {
  const p = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return { colour: p[0], pattern: p[1], number: p[2] };
}
export const usedRule = (cup: Cup, tray: number): Rule | null => RULES.find((q) => cup[q] === tray) ?? null;

export interface Turn {
  cup: Cup;
  tray: number;
  used: Rule | null;
  rule: Rule;
  right: boolean;
  /** Wrong, by the rule that was right before the last change, and the player has already heard a “no” since then */
  stuck: boolean;
  /** The rule changed after this turn */
  change: boolean;
}
const ORDER: Rule[] = ['colour', 'number', 'pattern'];

export class Game {
  turns: Turn[] = [];
  rule: Rule = ORDER[0];
  old: Rule | null = null;
  private row = 0;
  private warned = false;
  cup: Cup;
  constructor(private r: () => number) {
    this.cup = deal(r);
  }
  get over(): boolean {
    return this.turns.length >= TRIALS;
  }
  put(tray: number): Turn {
    const used = usedRule(this.cup, tray);
    const right = used === this.rule;
    const t: Turn = { cup: this.cup, tray, used, rule: this.rule, right, stuck: !right && this.warned && used !== null && used === this.old, change: false };
    this.turns.push(t);
    this.row = right ? this.row + 1 : 0;
    if (!right) this.warned = true;
    if (this.row === RUN) {
      t.change = true;
      this.old = this.rule;
      this.rule = ORDER[(ORDER.indexOf(this.rule) + 1) % 3];
      this.row = 0;
      this.warned = false;
    }
    this.cup = deal(this.r);
    return t;
  }
  get changes(): number {
    return this.turns.filter((t) => t.change).length;
  }
  get stuck(): number {
    return this.turns.filter((t) => t.stuck).length;
  }
}

/** Two players of our own. `hold`: how often the player keeps a rule although it was just called wrong. */
export class Player {
  private mine: Rule;
  private out = new Set<Rule>();
  constructor(
    private r: () => number,
    readonly hold: number,
  ) {
    this.mine = RULES[Math.floor(r() * 3)];
  }
  /** Which tray for this cup? */
  choose(cup: Cup): number {
    return cup[this.mine];
  }
  hear(right: boolean): void {
    if (right) {
      this.out.clear();
      return;
    }
    if (this.r() < this.hold) return;
    this.out.add(this.mine);
    let rest = RULES.filter((q) => !this.out.has(q));
    if (!rest.length) {
      this.out = new Set([this.mine]);
      rest = RULES.filter((q) => q !== this.mine);
    }
    this.mine = rest[Math.floor(this.r() * rest.length)];
  }
}
export const HOLD = { healthy: 0.08, frontal: 0.86 };
export function playThrough(r: () => number, hold: number): Game {
  const g = new Game(r);
  const p = new Player(r, hold);
  while (!g.over) p.hear(g.put(p.choose(g.cup)).right);
  return g;
}
