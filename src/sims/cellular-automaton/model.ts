/**
 * Cellular automata: the 256 "elementary" rules on a line of cells, and life-like rules on a grid.
 */

export type Row = Uint8Array;

// ---------- One line of cells ----------

/** The rule's answer for each of the eight neighbourhoods; index = 4·left + 2·self + right. */
export function ruleTable(rule: number): number[] {
  return Array.from({ length: 8 }, (_, i) => (rule >> i) & 1);
}

export function ruleFromTable(table: number[]): number {
  return table.reduce((sum, bit, i) => sum + (bit ? 1 << i : 0), 0);
}

/** The next row. The line is a ring: the last cell is a neighbour of the first. */
export function nextRow(row: Row, rule: number): Row {
  const n = row.length;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const idx = (row[(i - 1 + n) % n] << 2) | (row[i] << 1) | row[(i + 1) % n];
    out[i] = (rule >> idx) & 1;
  }
  return out;
}

export function runRule(first: Row, rule: number, steps: number): Row[] {
  const rows = [first];
  for (let t = 0; t < steps; t++) rows.push(nextRow(rows[t], rule));
  return rows;
}

export function singleCell(n: number): Row {
  const r = new Uint8Array(n);
  r[Math.floor(n / 2)] = 1;
  return r;
}

/** Swap left and right. */
export function mirrorRule(rule: number): number {
  const t = ruleTable(rule);
  return ruleFromTable(t.map((_, i) => t[((i & 1) << 2) | (i & 2) | (i >> 2)]));
}

/** Swap on and off. */
export function complementRule(rule: number): number {
  const t = ruleTable(rule);
  return ruleFromTable(t.map((_, i) => 1 - t[7 - i]));
}

/** The smallest of the (up to four) rules that are the same rule in a mirror or with colours swapped. */
export function representative(rule: number): number {
  const m = mirrorRule(rule);
  return Math.min(rule, m, complementRule(rule), complementRule(m));
}

export type Behaviour = 1 | 2 | 3 | 4;

/**
 * Wolfram's four classes for the 88 rules that are really different (as tabulated by Martínez, 2013).
 * Everything not listed here is class 2.
 */
const CLASS_1 = [0, 8, 32, 40, 128, 136, 160, 168];
const CLASS_3 = [18, 22, 30, 45, 60, 90, 105, 122, 126, 146, 150];
const CLASS_4 = [41, 54, 106, 110];

export function behaviour(rule: number): Behaviour {
  const r = representative(rule);
  if (CLASS_1.includes(r)) return 1;
  if (CLASS_3.includes(r)) return 3;
  if (CLASS_4.includes(r)) return 4;
  return 2;
}

// ---------- A grid of cells ----------

/** Pictures of well-known patterns; # is a living cell. */
export const STAMPS: Record<string, string[]> = {
  block: ['##', '##'],
  beehive: ['.##.', '#..#', '.##.'],
  loaf: ['.##.', '#..#', '.#.#', '..#.'],
  blinker: ['###'],
  toad: ['.###', '###.'],
  beacon: ['##..', '##..', '..##', '..##'],
  pulsar: [
    '..###...###..',
    '.............',
    '#....#.#....#',
    '#....#.#....#',
    '#....#.#....#',
    '..###...###..',
    '.............',
    '..###...###..',
    '#....#.#....#',
    '#....#.#....#',
    '#....#.#....#',
    '.............',
    '..###...###..',
  ],
  glider: ['.#.', '..#', '###'],
  spaceship: ['.#..#', '#....', '#...#', '####.'],
  rpentomino: ['.##', '##.', '.#.'],
  gun: [
    '........................#...........',
    '......................#.#...........',
    '............##......##............##',
    '...........#...#....##............##',
    '##........#.....#...##..............',
    '##........#...#.##....#.#...........',
    '..........#.....#.......#...........',
    '...........#...#....................',
    '............##......................',
  ],
};

/** Neighbour counts at which a dead cell is born and a living cell survives, as bit masks. */
export interface LifeRule {
  birth: number;
  survive: number;
}

export function parseLifeRule(text: string): LifeRule | null {
  const m = text.toLowerCase().match(/^b([0-8]*)\/?s([0-8]*)$/);
  if (!m) return null;
  const mask = (s: string) => [...s].reduce((a, d) => a | (1 << Number(d)), 0);
  return { birth: mask(m[1]), survive: mask(m[2]) };
}

export function formatLifeRule(r: LifeRule): string {
  const digits = (m: number) => [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((d) => (m >> d) & 1).join('');
  return `B${digits(r.birth)}/S${digits(r.survive)}`;
}

export const CONWAY: LifeRule = { birth: 1 << 3, survive: (1 << 2) | (1 << 3) };

export class LifeWorld {
  /** Cells kept beyond each edge when the world does not wrap, so gliders can leave the picture */
  readonly margin: number;
  readonly W: number;
  readonly H: number;
  cells: Uint8Array;
  /** Steps each living cell has been alive */
  age: Uint16Array;
  t = 0;

  constructor(
    readonly w: number,
    readonly h: number,
    public rule: LifeRule = CONWAY,
    readonly wrap = true,
  ) {
    this.margin = wrap ? 0 : 12;
    this.W = w + 2 * this.margin;
    this.H = h + 2 * this.margin;
    this.cells = new Uint8Array(this.W * this.H);
    this.age = new Uint16Array(this.W * this.H);
  }

  private idx(x: number, y: number): number {
    return (y + this.margin) * this.W + x + this.margin;
  }

  get(x: number, y: number): number {
    return this.cells[this.idx(x, y)] ?? 0;
  }

  ageAt(x: number, y: number): number {
    return this.age[this.idx(x, y)] ?? 0;
  }

  set(x: number, y: number, on: boolean): void {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = this.idx(x, y);
    this.cells[i] = on ? 1 : 0;
    this.age[i] = 0;
  }

  stamp(name: string, x0: number, y0: number): void {
    STAMPS[name]?.forEach((line, y) => [...line].forEach((c, x) => c === '#' && this.set(x0 + x, y0 + y, true)));
  }

  clear(): void {
    this.cells.fill(0);
    this.age.fill(0);
    this.t = 0;
  }

  neighbours(x: number, y: number): number {
    return this.count(x + this.margin, y + this.margin);
  }

  private count(X: number, Y: number): number {
    const { W, H, cells, wrap } = this;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        let x = X + dx;
        let y = Y + dy;
        if (wrap) {
          x = (x + W) % W;
          y = (y + H) % H;
        } else if (x < 0 || y < 0 || x >= W || y >= H) continue;
        n += cells[y * W + x];
      }
    return n;
  }

  step(): void {
    const { W, H, cells, age, rule, wrap } = this;
    const next = new Uint8Array(cells.length);
    const rim = 3;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const n = this.count(x, y);
        let on = (((cells[i] ? rule.survive : rule.birth) >> n) & 1) as number;
        // Without wrapping, whatever reaches the far rim (out of sight) disappears.
        if (!wrap && (x < rim || y < rim || x >= W - rim || y >= H - rim)) on = 0;
        next[i] = on;
        age[i] = on && cells[i] ? Math.min(65535, age[i] + 1) : 0;
      }
    this.cells = next;
    this.t++;
  }

  alive(): number {
    let n = 0;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) n += this.get(x, y);
    return n;
  }

  /** A fingerprint of the visible world, to notice when it repeats. */
  hash(): number {
    let h = 2166136261;
    for (let i = 0; i < this.cells.length; i++) {
      h ^= this.cells[i] + 1;
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
}
