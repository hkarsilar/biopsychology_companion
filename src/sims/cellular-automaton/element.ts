import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { clamp, footer, head, seg, slider, toggle, transport } from '../shared/kit';
import {
  CONWAY,
  LifeWorld,
  STAMPS,
  behaviour,
  complementRule,
  formatLifeRule,
  mirrorRule,
  nextRow,
  parseLifeRule,
  ruleFromTable,
  ruleTable,
  runRule,
  singleCell,
  type Behaviour,
  type Row,
} from './model';

/**
 * <nc-cellular-automaton>: one line of cells under any of 256 rules, a map of all 256 rules,
 * and Conway's Game of Life. Point at any cell and the simulation says why it is on or off.
 *
 * Attributes: preset, mode (line | rules | life), rule, start (single | random), density, width,
 * twin, law ("b3s23"), pattern, speed, present, lab-href.
 */

type Mode = 'line' | 'rules' | 'life';
type Start = 'single' | 'random' | 'drawn';

interface CaPreset {
  mode: Mode;
  rule?: number;
  start?: Start;
  density?: number;
  width?: number;
  twin?: boolean;
  law?: string;
  /** Life pattern: a stamp name, "soup" or "empty" */
  pattern?: string;
  speed?: number;
  /** Rows to show before anything moves */
  rows?: number;
  play?: boolean;
  caption: string;
}

export const CA_PRESETS: Record<string, CaPreset> = {
  step: {
    mode: 'line',
    rule: 30,
    width: 31,
    speed: 4,
    caption: 'One cell is on. Press Step to make the next row. Point at any cell to see which of the eight cards decided it.',
  },
  'rule-30': {
    mode: 'line',
    rule: 30,
    width: 151,
    speed: 30,
    play: true,
    caption: 'Rule 30 from a single cell. The left edge is orderly, but nobody has found a shortcut that predicts the middle column.',
  },
  butterfly: {
    mode: 'line',
    rule: 30,
    start: 'random',
    width: 151,
    twin: true,
    speed: 30,
    play: true,
    caption: 'Two copies of rule 30 that differ in one single cell of the first row. Yellow marks every cell that came out differently.',
  },
  traffic: {
    mode: 'line',
    rule: 184,
    start: 'random',
    density: 35,
    width: 75,
    speed: 10,
    play: true,
    caption: 'Rule 184 as a road. Each lit cell is a car that moves one place to the right if the place in front is free. At 35% full, traffic soon flows.',
  },
  jam: {
    mode: 'line',
    rule: 184,
    start: 'random',
    density: 65,
    width: 75,
    speed: 10,
    play: true,
    caption: 'The same rule with the road 65% full. Every car can only move right, yet the traffic jams drift to the left.',
  },
  'rule-110': {
    mode: 'line',
    rule: 110,
    start: 'random',
    width: 151,
    speed: 30,
    play: true,
    caption: 'Rule 110. A regular background with small structures that travel, meet and change each other. It can, in principle, compute anything a computer can.',
  },
  dies: {
    mode: 'line',
    rule: 160,
    start: 'random',
    density: 70,
    width: 75,
    speed: 10,
    play: true,
    caption: 'Rule 160 keeps a cell on only if both neighbours are on. Whatever the first row looks like, the line goes dark.',
  },
  settles: {
    mode: 'line',
    rule: 108,
    start: 'random',
    width: 75,
    speed: 10,
    play: true,
    caption: 'Rule 108 settles into stripes and small blinkers. Each part repeats for ever and nothing spreads.',
  },
  atlas: {
    mode: 'rules',
    rule: 30,
    caption: 'All 256 rules, each started from one cell. Click one to meet it. Most die out or repeat; very few stay interesting.',
  },
  glider: {
    mode: 'life',
    pattern: 'glider',
    speed: 4,
    play: true,
    caption: 'A glider. No rule says “move”, yet this shape crawls one cell diagonally every four steps.',
  },
  oscillators: {
    mode: 'life',
    pattern: 'oscillators',
    speed: 4,
    play: true,
    caption: 'A blinker, a toad, a beacon and a pulsar. They change at every step and always come back.',
  },
  still: {
    mode: 'life',
    pattern: 'still',
    speed: 4,
    caption: 'A block, a beehive and a loaf. Every living cell has two or three living neighbours, so nothing changes. Now erase one cell and press Play.',
  },
  gun: {
    mode: 'life',
    pattern: 'gun',
    speed: 30,
    play: true,
    caption: 'A glider gun: 36 cells that fire a new glider every 30 steps, for ever.',
  },
  soup: {
    mode: 'life',
    pattern: 'soup',
    speed: 10,
    play: true,
    caption: 'A random soup. Order appears by itself: watch for blocks, blinkers and the odd glider.',
  },
  rpentomino: {
    mode: 'life',
    pattern: 'rpentomino',
    speed: 30,
    play: true,
    caption: 'Five cells. On an endless grid they take 1,103 steps to settle down. This grid wraps around, so your ending will differ.',
  },
  empty: {
    mode: 'life',
    pattern: 'empty',
    speed: 4,
    caption: 'An empty world. Click or drag to bring cells to life, then press Play.',
  },
};

const SPEEDS: [number, string][] = [
  [1, '1 step per second'],
  [4, '4 steps per second'],
  [10, '10 steps per second'],
  [30, '30 steps per second'],
];
const WIDTHS = [31, 75, 151];
const LIFE_W = 56;
const LIFE_H = 36;
const MAX_ROWS = 400;

const CLASS_TEXT: Record<Behaviour, { short: string; long: string }> = {
  1: { short: 'Dies out or fills up', long: 'every start ends in the same plain line' },
  2: { short: 'Settles or repeats', long: 'it settles into still or repeating patterns' },
  3: { short: 'Looks random', long: 'it never settles and looks like noise' },
  4: { short: 'Stays complex', long: 'local structures travel and interact' },
};

export class CellularAutomatonElement extends SimElement {
  private mode: Mode = 'line';
  private rule = 30;
  private start: Start = 'single';
  private density = 50;
  private width = 31;
  private twin = false;
  private speed = 4;
  private seed = 11;
  private rows: Row[] = [];
  private twinRows: Row[] = [];
  /** Number of the first row kept in `rows` */
  private firstRow = 0;
  private world = new LifeWorld(LIFE_W, LIFE_H);
  private lifeStart: Uint8Array = this.world.cells.slice();
  private pattern = 'glider';
  private hashes = new Map<number, number>();
  private lifeState = '';
  private filter: 0 | Behaviour = 0;
  private acc = 0;
  private cursor: { x: number; y: number } | null = null;
  private painting: boolean | null = null;
  private thumbs: HTMLCanvasElement | null = null;
  private thumbKey = '';
  private canvas!: HTMLCanvasElement;
  private basic = '';

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .cards { display: grid; grid-template-columns: repeat(8, 1fr); gap: 0.4rem; }
        @container (max-width: 640px) { .cards { grid-template-columns: repeat(4, 1fr); } }
        .cards button { display: grid; gap: 4px; justify-items: center; padding: 0.45rem 0.2rem; border-radius: var(--radius-s); min-width: 0; min-height: 0; background: var(--surface-2); }
        .cards .tri { display: grid; grid-template-columns: repeat(3, 0.95rem); gap: 2px; }
        .cards i { width: 0.95rem; height: 0.95rem; border-radius: 3px; border: 1px solid var(--border-strong); background: var(--bg); }
        .cards i.on { background: var(--accent); border-color: var(--accent); }
        .cards button.hit { border-color: var(--warn); box-shadow: 0 0 0 2px var(--warn); }
        .cards .out { width: 1.15rem; height: 1.15rem; }
        .cards .word { font: 500 0.72em var(--font-mono); color: var(--text-muted); }
        .counts { display: flex; flex-wrap: wrap; gap: 0.25rem; }
        .counts button { min-width: 2.1rem; min-height: 2.1rem; padding: 0; font-family: var(--font-mono); }
        .rule-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
        .rule-row input { width: 5.2rem; min-height: 2.5rem; border-radius: 999px; border: 1px solid var(--border-strong); background: var(--surface-2); text-align: center; font-family: var(--font-mono); }
        canvas { touch-action: pan-y; cursor: crosshair; }
        canvas.paint { touch-action: none; }
        h4 { font: 600 0.88em var(--font-body); margin: 0.6rem 0 0.35rem; color: var(--text-muted); }
        .controls { grid-template-columns: repeat(auto-fit, minmax(min(24rem, 100%), 1fr)); }
        .modes { margin-bottom: var(--sim-gap); }
      </style>
      <div class="sim" part="sim">
        ${head('Cellular automaton lab', 'Simple rules, one step at a time', transport({ step: 'Step', reset: 'Back to the start', speeds: SPEEDS }))}
        <div class="modes">${seg('mode', 'What to look at', [
          ['line', 'One line of cells'],
          ['rules', 'All 256 rules'],
          ['life', 'Game of Life'],
        ])}</div>
        <p class="caption" aria-live="off"></p>
        <figure>
          <canvas class="view" tabindex="0" role="application"></canvas>
          <figcaption><span class="legend"></span></figcaption>
        </figure>
        <div class="readouts" role="group" aria-label="Readouts">
          <span><b class="k-a">Step</b><span class="r-step">0</span></span>
          <span><b class="k-b">Cells on</b><span class="r-on"></span></span>
          <span><b class="k-c">Behaviour</b><span class="r-state"></span></span>
        </div>
        <div class="controls">
          <fieldset class="for-line" style="grid-column: 1 / -1">
            <legend>The rule: eight cards</legend>
            <p class="note" style="margin: 0 0 0.5rem">Each card shows three neighbours in one row, and the cell they make in the next. Click a card to change its answer.</p>
            <div class="cards">${[7, 6, 5, 4, 3, 2, 1, 0]
              .map(
                (i) =>
                  `<button type="button" data-i="${i}"><span class="tri" aria-hidden="true">${[4, 2, 1].map((b) => `<i class="${i & b ? 'on' : ''}"></i>`).join('')}</span><i class="out" aria-hidden="true"></i><span class="word" aria-hidden="true"></span></button>`,
              )
              .join('')}</div>
          </fieldset>
          <fieldset class="for-line for-rules">
            <legend>Rule number</legend>
            <div class="rule-row">
              <button class="prev" type="button" aria-label="Previous rule">−</button>
              <input class="rule" type="number" min="0" max="255" step="1" aria-label="Rule number, 0 to 255" />
              <button class="next" type="button" aria-label="Next rule">+</button>
              <button class="mirror" type="button" title="Swap left and right">Mirror</button>
              <button class="invert" type="button" title="Swap on and off">Swap colours</button>
            </div>
            <p class="note tight">The eight answers, read as a binary number, are the rule’s number.</p>
            <div class="for-rules"><h4>Show only rules that…</h4>${seg('filter', 'Show only rules that', [
              ['0', 'All'],
              ['1', 'Die out'],
              ['2', 'Settle'],
              ['3', 'Look random'],
              ['4', 'Stay complex'],
            ])}<div class="row"><button class="open primary" type="button">Open this rule</button></div></div>
          </fieldset>
          <fieldset class="for-line">
            <legend>First row</legend>
            ${seg('start', 'First row', [
              ['single', 'One cell on'],
              ['random', 'Random'],
              ['drawn', 'Draw it'],
            ])}
            ${slider('density', 'How many cells start on', 5, 95, 5)}
            <h4>Width</h4>
            ${seg('width', 'Number of cells in a row', WIDTHS.map((w) => [String(w), `${w} cells`]))}
            ${toggle('twin', 'Flip one cell and compare', 'Yellow marks every cell that comes out differently')}
          </fieldset>
          <fieldset class="for-life">
            <legend>Put something in the world</legend>
            <div class="row stamps" style="margin-top: 0.2rem">
              ${[
                ['glider', 'Glider'],
                ['oscillators', 'Oscillators'],
                ['still', 'Still lifes'],
                ['rpentomino', 'Five cells'],
                ['gun', 'Glider gun'],
                ['soup', 'Random soup'],
                ['empty', 'Clear'],
              ]
                .map(([v, l]) => `<button type="button" data-pattern="${v}">${l}</button>`)
                .join('')}
            </div>
            <p class="note tight">Click or drag on the world to add and erase cells.</p>
          </fieldset>
          <fieldset class="for-life">
            <legend>The law of this world</legend>
            <h4 style="margin-top: 0.2rem">A dead cell comes alive with this many neighbours</h4>
            <div class="counts" data-kind="birth" role="group" aria-label="Neighbours needed for birth"></div>
            <h4>A living cell survives with this many neighbours</h4>
            <div class="counts" data-kind="survive" role="group" aria-label="Neighbours needed to survive"></div>
            <div class="row"><button class="conway" type="button">Back to Conway’s rule</button><span class="note law"></span></div>
          </fieldset>
        </div>
        ${footer([
          ['Space', 'play or pause'],
          ['S', 'step'],
          ['R', 'back to the start'],
          ['Arrows', 'move over the cells'],
          ['Enter', 'switch a cell'],
        ])}
      </div>`);
    this.canvas = this.$('.view') as HTMLCanvasElement;
    this.root.querySelectorAll<HTMLElement>('.counts').forEach((box) => {
      box.innerHTML = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((d) => `<button type="button" data-d="${d}" aria-pressed="false">${d}</button>`).join('');
    });

    const attr = (n: string) => this.getAttribute(n);
    const name = attr('preset') ?? '';
    const custom = ['mode', 'rule', 'pattern', 'law'].some((n) => attr(n) !== null);
    const p: CaPreset = { ...(CA_PRESETS[name] ?? CA_PRESETS.step) };
    if (custom) {
      const m = attr('mode');
      p.mode = m === 'life' || m === 'rules' || m === 'line' ? m : attr('pattern') || attr('law') ? 'life' : attr('rule') ? 'line' : p.mode;
      p.rule = Math.round(this.numAttr('rule', 0, 255, p.rule ?? 30));
      if (attr('start') === 'random' || attr('start') === 'single') p.start = attr('start') as Start;
      p.density = this.numAttr('density', 5, 95, p.density ?? 50);
      p.width = WIDTHS.includes(Number(attr('width'))) ? Number(attr('width')) : p.width;
      p.twin = attr('twin') === '1' || p.twin;
      p.law = attr('law') ?? p.law;
      p.pattern = attr('pattern') ?? p.pattern;
      p.play = false;
      p.caption = '';
    }
    this.load(p);
    if (SPEEDS.some(([s]) => s === Number(attr('speed')))) this.speed = Number(attr('speed'));
    this.wire();
    this.sync();
    if (p.play && !this.reducedMotion) this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = CA_PRESETS[name];
    if (!p) return;
    this.pause();
    this.load(p);
    this.sync();
    this.render();
    if (p.play) this.play();
  }

  private load(p: CaPreset) {
    this.mode = p.mode;
    this.basic = p.caption;
    this.cursor = null;
    if (p.speed) this.speed = p.speed;
    if (p.mode === 'life') {
      const law = p.law ? parseLifeRule(p.law) : null;
      this.setWorld(p.pattern ?? 'glider', law ?? CONWAY);
    } else {
      this.rule = p.rule ?? this.rule;
      this.start = p.start ?? 'single';
      this.density = p.density ?? 50;
      this.width = p.width ?? 31;
      this.twin = p.twin ?? false;
      this.filter = 0;
      this.newLine();
    }
  }

  // ---------- Line ----------

  private newLine(first?: Row) {
    let r = first;
    if (!r) {
      if (this.start === 'random') {
        const rand = rng(this.seed * 7919);
        for (let i = 0; i < 20; i++) rand();
        r = Uint8Array.from({ length: this.width }, () => (rand() * 100 < this.density ? 1 : 0));
      } else if (this.start === 'drawn' && this.rows.length && this.firstRow === 0) r = this.rows[0];
      else r = singleCell(this.width);
    }
    this.rows = [r];
    this.firstRow = 0;
    this.makeTwin();
    this.acc = 0;
  }

  private makeTwin() {
    if (!this.twin) {
      this.twinRows = [];
      return;
    }
    const t = this.rows[0].slice();
    const mid = Math.floor(t.length / 2);
    t[mid] = 1 - t[mid];
    this.twinRows = [t];
    for (let i = 1; i < this.rows.length; i++) this.twinRows.push(nextRow(this.twinRows[i - 1], this.rule));
  }

  private get step(): number {
    return this.mode === 'life' ? this.world.t : this.firstRow + this.rows.length - 1;
  }

  // ---------- Life ----------

  private setWorld(pattern: string, law = this.world.rule) {
    this.pattern = pattern;
    const w = new LifeWorld(LIFE_W, LIFE_H, law, pattern !== 'gun');
    const mid = (name: string) => [Math.floor((LIFE_W - STAMPS[name][0].length) / 2), Math.floor((LIFE_H - STAMPS[name].length) / 2)] as const;
    if (pattern === 'soup') {
      const rand = rng(this.seed * 104729);
      for (let i = 0; i < 20; i++) rand();
      for (let y = 0; y < LIFE_H; y++) for (let x = 0; x < LIFE_W; x++) if (rand() < 0.3) w.set(x, y, true);
    } else if (pattern === 'oscillators') {
      w.stamp('blinker', 8, 9);
      w.stamp('toad', 7, 17);
      w.stamp('beacon', 7, 24);
      w.stamp('pulsar', 28, 11);
    } else if (pattern === 'still') {
      w.stamp('block', 13, 17);
      w.stamp('beehive', 25, 16);
      w.stamp('loaf', 39, 16);
    } else if (pattern === 'gun') w.stamp('gun', 2, 3);
    else if (pattern === 'glider') w.stamp('glider', 6, 6);
    else if (STAMPS[pattern]) w.stamp(pattern, ...mid(pattern));
    this.world = w;
    this.lifeStart = w.cells.slice();
    this.watchLife();
  }

  private watchLife() {
    this.hashes.clear();
    this.hashes.set(this.world.hash(), this.world.t);
    this.lifeState = this.world.alive() ? 'just starting' : 'empty';
  }

  private stepLife() {
    this.world.step();
    const h = this.world.hash();
    const seen = this.hashes.get(h);
    const alive = this.world.alive();
    if (!alive) this.lifeState = 'died out';
    else if (seen !== undefined) {
      const p = this.world.t - seen;
      this.lifeState = p === 1 ? 'still' : `repeats every ${p} steps`;
    } else this.lifeState = 'still changing';
    if (this.hashes.size > 3000) this.hashes.clear();
    if (seen === undefined) this.hashes.set(h, this.world.t);
    else this.hashes.set(h, this.world.t);
  }

  // ---------- Contract ----------

  private advance() {
    if (this.mode === 'life') this.stepLife();
    else if (this.mode === 'line') {
      this.rows.push(nextRow(this.rows[this.rows.length - 1], this.rule));
      if (this.twin) this.twinRows.push(nextRow(this.twinRows[this.twinRows.length - 1], this.rule));
      if (this.rows.length > MAX_ROWS) {
        this.rows.shift();
        this.twinRows.shift();
        this.firstRow++;
      }
    }
  }

  protected tick(dt: number): void {
    this.acc += dt * this.speed;
    let n = 0;
    while (this.acc >= 1 && n < 4) {
      this.advance();
      this.acc -= 1;
      n++;
    }
    if (n) this.updateReadouts();
  }

  stepOnce(): void {
    if (this.mode === 'rules') return;
    this.advance();
    this.updateReadouts();
    this.announce(`Step ${this.step}. ${this.onCount()} cells on.`, true);
  }

  reset(): void {
    this.pause();
    if (this.mode === 'life') {
      const w = new LifeWorld(LIFE_W, LIFE_H, this.world.rule, this.world.wrap);
      w.cells = this.lifeStart.slice();
      this.world = w;
      this.watchLife();
    } else {
      if (this.firstRow > 0) this.newLine();
      else this.newLine(this.rows[0]);
    }
    this.cursor = null;
    this.sync();
  }

  play(): void {
    if (this.mode === 'rules') return;
    if (this.mode === 'line' && this.start === 'drawn') this.basic = '';
    super.play();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.onRadio('mode', (v) => {
      this.pause();
      this.load(CA_PRESETS[v === 'life' ? 'glider' : v === 'rules' ? 'atlas' : 'step']);
      this.sync();
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.cards button').forEach((b) =>
      b.addEventListener('click', () => {
        const t = ruleTable(this.rule);
        const i = Number(b.dataset.i);
        t[i] = 1 - t[i];
        this.changeRule(ruleFromTable(t));
      }),
    );
    this.on('.rule', 'change', (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      this.changeRule(Number.isFinite(v) ? clamp(Math.round(v), 0, 255) : this.rule);
    });
    this.on('.prev', 'click', () => this.changeRule((this.rule + 255) % 256));
    this.on('.next', 'click', () => this.changeRule((this.rule + 1) % 256));
    this.on('.mirror', 'click', () => this.changeRule(mirrorRule(this.rule)));
    this.on('.invert', 'click', () => this.changeRule(complementRule(this.rule)));
    this.on('.open', 'click', () => this.openRule());
    this.onRadio('filter', (v) => {
      this.filter = Number(v) as 0 | Behaviour;
      this.sync();
      this.render();
    });
    this.onRadio('start', (v) => {
      this.pause();
      this.start = v as Start;
      if (v === 'random') this.seed++;
      if (v === 'drawn') {
        this.newLine(new Uint8Array(this.width));
        this.basic = 'Click cells in the top row to switch them on. Then press Step or Play.';
      } else {
        this.newLine();
        this.basic = '';
      }
      this.sync();
      this.render();
    });
    this.onRange('density', (v) => {
      this.density = v;
      this.start = 'random';
      this.newLine();
      this.basic = '';
      this.sync();
      this.render();
    });
    this.onRadio('width', (v) => {
      this.width = Number(v);
      if (this.start === 'drawn') this.start = 'single';
      this.newLine();
      this.sync();
      this.render();
    });
    this.on('.twin', 'change', (e) => {
      this.twin = (e.target as HTMLInputElement).checked;
      this.newLine(this.firstRow === 0 ? this.rows[0] : undefined);
      this.basic = '';
      this.sync();
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.stamps button').forEach((b) =>
      b.addEventListener('click', () => {
        const pattern = b.dataset.pattern ?? 'empty';
        this.pause();
        if (pattern === 'soup') this.seed++;
        this.setWorld(pattern);
        this.basic = Object.values(CA_PRESETS).find((p) => p.mode === 'life' && p.pattern === pattern)?.caption ?? '';
        this.sync();
        this.render();
      }),
    );
    this.root.querySelectorAll<HTMLButtonElement>('.counts button').forEach((b) =>
      b.addEventListener('click', () => {
        const kind = (b.parentElement as HTMLElement).dataset.kind as 'birth' | 'survive';
        const law = { ...this.world.rule };
        law[kind] ^= 1 << Number(b.dataset.d);
        this.world.rule = law;
        this.basic = '';
        this.watchLife();
        this.sync();
      }),
    );
    this.on('.conway', 'click', () => {
      this.world.rule = CONWAY;
      this.watchLife();
      this.sync();
    });
    this.on('.png', 'click', () => {
      const label = this.mode === 'life' ? `Game of Life, step ${this.step}` : this.mode === 'rules' ? 'All 256 rules' : `Rule ${this.rule}`;
      this.savePng([this.canvas], label, `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`);
    });
    this.on('.link', 'click', () =>
      void this.copyLinkWith(
        this.mode === 'life'
          ? { mode: 'life', pattern: this.pattern, law: formatLifeRule(this.world.rule).replace('/', '').toLowerCase() }
          : { mode: this.mode, rule: this.rule, start: this.start === 'random' ? 'random' : 'single', density: this.start === 'random' ? this.density : null, width: this.width, twin: this.twin },
      ),
    );

    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      const cell = this.cellAt(e);
      if (this.painting !== null && cell && this.mode === 'life') this.paint(cell, this.painting);
      if (e.pointerType === 'mouse' || this.painting !== null) this.moveCursor(cell);
    });
    c.addEventListener('pointerleave', () => {
      if (this.painting === null) this.moveCursor(null);
    });
    c.addEventListener('pointerdown', (e) => {
      const cell = this.cellAt(e);
      if (!cell) return;
      if (this.mode === 'life') {
        this.painting = !this.world.get(cell.x, cell.y);
        c.setPointerCapture(e.pointerId);
        this.paint(cell, this.painting);
        this.moveCursor(cell);
      } else this.activate(cell);
    });
    const stop = () => (this.painting = null);
    c.addEventListener('pointerup', stop);
    c.addEventListener('pointercancel', stop);
    c.addEventListener('keydown', (e) => {
      const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      const g = this.grid();
      if (d) {
        e.preventDefault();
        const at = this.cursor ?? { x: Math.floor(g.cols / 2), y: this.mode === 'line' ? g.top : 0 };
        const next = this.cursor ? { x: clamp(at.x + d[0], 0, g.cols - 1), y: clamp(at.y + d[1], g.top, g.top + g.rows - 1) } : at;
        this.moveCursor(next, true);
      } else if (e.key === 'Enter' && this.cursor) {
        e.preventDefault();
        if (this.mode === 'life') this.paint(this.cursor, !this.world.get(this.cursor.x, this.cursor.y));
        else this.activate(this.cursor);
        this.moveCursor(this.cursor, true);
      }
    });
    c.addEventListener('blur', () => this.moveCursor(null));
  }

  private changeRule(rule: number) {
    this.rule = rule;
    this.basic = '';
    if (this.mode === 'line') this.newLine(this.firstRow === 0 ? this.rows[0] : undefined);
    this.sync();
    this.render();
  }

  private openRule() {
    this.pause();
    this.load({ mode: 'line', rule: this.rule, width: 151, speed: 30, caption: '' });
    this.sync();
    this.play();
  }

  private paint(cell: { x: number; y: number }, on: boolean) {
    this.world.set(cell.x, cell.y, on);
    if (this.world.t === 0) this.lifeStart = this.world.cells.slice();
    this.basic = '';
    this.watchLife();
    this.updateReadouts();
    this.render();
  }

  /** Click on a cell in line mode, or on a rule in the atlas. */
  private activate(cell: { x: number; y: number }) {
    if (this.mode === 'rules') {
      const r = this.ruleAt(cell);
      if (r === null) return;
      this.rule = r;
      this.sync();
      this.render();
      return;
    }
    if (cell.y === 0) {
      const first = this.rows[0].slice();
      first[cell.x] = 1 - first[cell.x];
      this.pause();
      this.start = 'drawn';
      this.newLine(first);
      this.sync();
    }
    this.moveCursor(cell);
  }

  private moveCursor(cell: { x: number; y: number } | null, say = false) {
    if (cell?.x === this.cursor?.x && cell?.y === this.cursor?.y && !say) return;
    this.cursor = cell;
    this.updateCaption();
    this.updateCards();
    if (say && cell) this.announce(this.explain(cell) ?? '', true);
    this.render();
  }

  /** Bring every control in line with the state. */
  private sync() {
    const show = (cls: string, on: boolean) => this.root.querySelectorAll<HTMLElement>(cls).forEach((el) => (el.hidden = !on));
    for (const m of ['line', 'rules', 'life'] as Mode[]) show(`.for-${m}`, false);
    show(`.for-${this.mode}`, true);
    this.setRadio('mode', this.mode);
    this.setRadio('start', this.start);
    this.setRadio('width', String(this.width));
    this.setRadio('filter', String(this.filter));
    this.setRange('density', this.density, `${this.density}%`);
    this.setChecked('twin', this.twin);
    (this.$('.rule') as HTMLInputElement).value = String(this.rule);
    (this.$('.speed') as HTMLSelectElement).value = String(this.speed);
    for (const cls of ['.play', '.step', '.reset', '.speed']) (this.$(cls) as HTMLElement).hidden = this.mode === 'rules';
    this.root.querySelectorAll<HTMLElement>('.counts').forEach((box) => {
      const mask = this.world.rule[box.dataset.kind as 'birth' | 'survive'];
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(!!((mask >> Number(b.dataset.d)) & 1))));
    });
    this.text('.law', `Now: ${formatLifeRule(this.world.rule)}`);
    this.canvas.classList.toggle('paint', this.mode === 'life');
    this.canvas.style.aspectRatio = this.mode === 'rules' ? '' : this.mode === 'life' ? `${LIFE_W} / ${LIFE_H}` : '16 / 10';
    this.canvas.setAttribute(
      'aria-label',
      this.mode === 'life'
        ? 'A grid of living and dead cells. Use the arrow keys to move over the cells and Enter to switch one.'
        : this.mode === 'rules'
          ? 'Small pictures of all 256 rules. Use the arrow keys to move over the rules and Enter to choose one.'
          : `Rows of cells made by rule ${this.rule}, with time running downwards. Use the arrow keys to move over the cells. Enter switches a cell in the top row.`,
    );
    this.$('.legend').innerHTML =
      this.mode === 'life'
        ? '<span><i style="background: var(--warn)"></i>Just born</span><span><i style="background: var(--accent)"></i>Alive for longer</span><span>Eight neighbours each, diagonals included</span>'
        : this.mode === 'rules'
          ? '<span>Rule 0 is top left, rule 255 bottom right</span>'
          : `<span><i style="background: var(--accent)"></i>On</span>${this.twin ? '<span><i style="background: var(--warn)"></i>Differs between the two copies</span>' : ''}<span>Time runs downwards, one row per step</span>`;
    this.updateCards();
    this.updateReadouts();
    this.updateCaption();
  }

  private updateCards() {
    const t = ruleTable(this.rule);
    const hit = this.mode === 'line' && this.cursor ? this.neighbourhood(this.cursor) : null;
    const word = (i: number) => (i ? 'on' : 'off');
    this.root.querySelectorAll<HTMLButtonElement>('.cards button').forEach((b) => {
      const i = Number(b.dataset.i);
      b.querySelector('.out')!.classList.toggle('on', !!t[i]);
      b.querySelector('.word')!.textContent = word(t[i]);
      b.classList.toggle('hit', hit === i);
      b.setAttribute('aria-label', `Left ${word(i & 4)}, itself ${word(i & 2)}, right ${word(i & 1)}: next is ${word(t[i])}. Click to change.`);
    });
  }

  private onCount(): number {
    return this.mode === 'life' ? this.world.alive() : this.rows[this.rows.length - 1].reduce((a, b) => a + b, 0);
  }

  private updateReadouts() {
    const rules = this.mode === 'rules';
    this.text('.k-a', rules ? 'Rule' : 'Step');
    this.text('.k-b', this.mode === 'life' ? 'Alive' : rules ? 'Class' : 'Cells on');
    this.text('.k-c', this.mode === 'life' ? 'The world is' : 'Behaviour');
    const b = behaviour(this.rule);
    this.text('.r-step', rules ? String(this.rule) : String(this.step));
    if (rules) this.text('.r-on', String(b));
    else if (this.mode === 'line' && this.twin) {
      const last = this.rows.length - 1;
      const diff = this.rows[last].reduce((s, v, i) => s + (v !== this.twinRows[last][i] ? 1 : 0), 0);
      this.text('.r-on', `${this.onCount()} (${diff} differ)`);
    } else this.text('.r-on', String(this.onCount()));
    this.text('.r-state', this.mode === 'life' ? this.lifeState : CLASS_TEXT[b].short.toLowerCase());
  }

  // ---------- Explaining ----------

  private neighbourhood(c: { x: number; y: number }): number | null {
    const prev = this.rows[c.y - this.firstRow - 1];
    if (!prev || c.y - this.firstRow >= this.rows.length) return null;
    const n = prev.length;
    return (prev[(c.x - 1 + n) % n] << 2) | (prev[c.x] << 1) | prev[(c.x + 1) % n];
  }

  private explain(c: { x: number; y: number }): string | null {
    if (this.mode === 'rules') {
      const r = this.ruleAt(c);
      return r === null ? null : `Rule ${r}, class ${behaviour(r)}: ${CLASS_TEXT[behaviour(r)].long}.`;
    }
    if (this.mode === 'life') {
      const { x, y } = c;
      const alive = this.world.get(x, y);
      const n = this.world.neighbours(x, y);
      const mask = alive ? this.world.rule.survive : this.world.rule.birth;
      const on = (mask >> n) & 1;
      const who = `${alive ? 'This cell is alive' : 'This cell is dead'} and has ${n} living ${n === 1 ? 'neighbour' : 'neighbours'}`;
      return `${who}, so in the next step it ${alive ? (on ? 'survives' : 'dies') : on ? 'comes alive' : 'stays dead'}.`;
    }
    if (c.y === 0) return `The first row. This cell is ${this.rows[0]?.[c.x] ? 'on' : 'off'}. Click to switch it.`;
    const i = this.neighbourhood(c);
    if (i === null) return null;
    const on = (b: number) => (i & b ? 'on' : 'off');
    return `Step ${c.y}. In the row above, the left neighbour was ${on(4)}, the cell itself ${on(2)} and the right neighbour ${on(1)}. The rule says: ${ruleTable(this.rule)[i] ? 'on' : 'off'}.`;
  }

  private updateCaption() {
    const why = this.cursor ? this.explain(this.cursor) : null;
    let text = why ?? this.basic;
    if (!text) {
      const b = behaviour(this.rule);
      text =
        this.mode === 'life'
          ? 'Point at a cell to see how many living neighbours it has and what happens to it next.'
          : `Rule ${this.rule} belongs to class ${b}: ${CLASS_TEXT[b].long}.`;
    }
    this.text('.caption', text);
  }

  // ---------- Geometry ----------

  /** Columns, visible rows and the number of the first visible row. */
  private grid(): { cols: number; rows: number; top: number; cell: number } {
    const r = this.canvas.getBoundingClientRect();
    if (this.mode === 'life') return { cols: LIFE_W, rows: LIFE_H, top: 0, cell: r.width / LIFE_W };
    if (this.mode === 'rules') {
      const cols = r.width >= 560 ? 16 : 11;
      return { cols, rows: Math.ceil(256 / cols), top: 0, cell: r.width / cols };
    }
    const cell = r.width / this.width;
    const rows = Math.max(1, Math.floor(r.height / cell));
    const last = this.firstRow + this.rows.length - 1;
    return { cols: this.width, rows, top: Math.max(0, last - rows + 1), cell };
  }

  private cellAt(e: PointerEvent): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const g = this.grid();
    const x = Math.floor((e.clientX - r.left) / g.cell);
    const y = Math.floor((e.clientY - r.top) / g.cell);
    if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) return null;
    return { x, y: y + g.top };
  }

  private ruleAt(c: { x: number; y: number }): number | null {
    const r = c.y * this.grid().cols + c.x;
    return r < 256 ? r : null;
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.canvas) return;
    if (this.mode === 'rules') {
      const w = this.canvas.getBoundingClientRect().width;
      const cols = w >= 560 ? 16 : 11;
      this.canvas.style.aspectRatio = `${cols} / ${Math.ceil(256 / cols)}`;
    }
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', on: '--accent', born: '--warn', grid: '--grid', text: '--text', faint: '--text-faint', focus: '--warn', border: '--border-strong' });
    ctx.clearRect(0, 0, w, h);
    if (this.mode === 'rules') this.drawAtlas(ctx, w, pal);
    else if (this.mode === 'life') this.drawLife(ctx, w, h, pal);
    else this.drawLine(ctx, w, h, pal);
  }

  private drawLine(ctx: CanvasRenderingContext2D, w: number, h: number, pal: Record<string, string>) {
    const g = this.grid();
    const { cell } = g;
    const gap = cell > 9 ? 1.5 : cell > 5 ? 0.6 : 0;
    const rad = cell > 9 ? 3 : 0;
    if (cell > 9) {
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < g.cols; x++) {
        ctx.moveTo(x * cell, 0);
        ctx.lineTo(x * cell, h);
      }
      for (let y = 1; y <= g.rows; y++) {
        ctx.moveTo(0, y * cell);
        ctx.lineTo(w, y * cell);
      }
      ctx.stroke();
    }
    const last = this.firstRow + this.rows.length - 1;
    for (let v = 0; v < g.rows; v++) {
      const n = g.top + v;
      const row = this.rows[n - this.firstRow];
      if (!row || n > last) break;
      const twin = this.twin ? this.twinRows[n - this.firstRow] : null;
      for (let x = 0; x < g.cols; x++) {
        const differs = twin && twin[x] !== row[x];
        if (!row[x] && !differs) continue;
        ctx.fillStyle = differs ? withAlpha(pal.born, row[x] ? 1 : 0.55) : twin ? withAlpha(pal.on, 0.45) : pal.on;
        if (rad) {
          roundRect(ctx, x * cell + gap, v * cell + gap, cell - 2 * gap, cell - 2 * gap, rad);
          ctx.fill();
        } else ctx.fillRect(x * cell + gap / 2, v * cell + gap / 2, cell - gap + 0.3, cell - gap + 0.3);
      }
    }
    // The row being written, and the cell under the cursor with its three parents.
    ctx.lineWidth = 2;
    if (cell > 9 && last - g.top + 1 < g.rows) {
      ctx.strokeStyle = withAlpha(pal.text, 0.35);
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(1, (last - g.top + 1) * cell + 1, w - 2, cell - 2);
      ctx.setLineDash([]);
    }
    const c = this.cursor;
    if (c && c.y >= g.top && c.y <= last) {
      const y = (c.y - g.top) * cell;
      ctx.strokeStyle = pal.focus;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(c.x * cell, y, cell, cell);
      if (c.y > g.top) {
        ctx.lineWidth = 2;
        if (c.x > 0 && c.x < g.cols - 1) ctx.strokeRect((c.x - 1) * cell, y - cell, 3 * cell, cell);
        else for (const dx of [-1, 0, 1]) ctx.strokeRect(((c.x + dx + g.cols) % g.cols) * cell, y - cell, cell, cell);
      }
    }
  }

  private drawLife(ctx: CanvasRenderingContext2D, w: number, h: number, pal: Record<string, string>) {
    const cell = w / LIFE_W;
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    for (let x = 1; x < LIFE_W; x++) {
      ctx.moveTo(x * cell, 0);
      ctx.lineTo(x * cell, h);
    }
    for (let y = 1; y < LIFE_H; y++) {
      ctx.moveTo(0, y * cell);
      ctx.lineTo(w, y * cell);
    }
    ctx.stroke();
    const gap = cell > 9 ? 1.2 : 0.5;
    for (let y = 0; y < LIFE_H; y++)
      for (let x = 0; x < LIFE_W; x++) {
        if (!this.world.get(x, y)) continue;
        const age = this.world.ageAt(x, y);
        ctx.fillStyle = age === 0 && this.world.t > 0 ? pal.born : pal.on;
        roundRect(ctx, x * cell + gap, y * cell + gap, cell - 2 * gap, cell - 2 * gap, cell * 0.28);
        ctx.fill();
      }
    const c = this.cursor;
    if (c) {
      ctx.strokeStyle = withAlpha(pal.focus, 0.5);
      ctx.lineWidth = 1.5;
      ctx.strokeRect((c.x - 1) * cell, (c.y - 1) * cell, 3 * cell, 3 * cell);
      ctx.strokeStyle = pal.focus;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(c.x * cell, c.y * cell, cell, cell);
    }
  }

  private drawAtlas(ctx: CanvasRenderingContext2D, w: number, pal: Record<string, string>) {
    const { cols } = this.grid();
    const size = w / cols;
    const px = 37;
    const key = `${pal.on}`;
    if (!this.thumbs || this.thumbKey !== key) {
      // One 37 × 37 picture per rule, drawn once: the middle 37 cells of a wider line, 37 steps.
      const wide = 2 * px + 1;
      this.thumbKey = key;
      const c = document.createElement('canvas');
      c.width = px * 256;
      c.height = px;
      const t = c.getContext('2d')!;
      t.fillStyle = pal.on;
      for (let r = 0; r < 256; r++)
        runRule(singleCell(wide), r, px - 1).forEach((row, y) => {
          for (let x = 0; x < px; x++) if (row[x + (wide - px) / 2]) t.fillRect(r * px + x, y, 1, 1);
        });
      this.thumbs = c;
    }
    const pad = Math.max(1.5, size * 0.06);
    ctx.imageSmoothingEnabled = size < 44;
    for (let r = 0; r < 256; r++) {
      const x = (r % cols) * size;
      const y = Math.floor(r / cols) * size;
      const dim = this.filter !== 0 && behaviour(r) !== this.filter;
      ctx.globalAlpha = dim ? 0.13 : 1;
      ctx.drawImage(this.thumbs, r * px, 0, px, px, x + pad, y + pad, size - 2 * pad, size - 2 * pad);
      ctx.strokeStyle = r === this.rule ? pal.born : pal.grid;
      ctx.lineWidth = r === this.rule ? 3 : 1;
      if (r === this.rule) ctx.globalAlpha = 1;
      ctx.strokeRect(x + pad / 2, y + pad / 2, size - pad, size - pad);
    }
    ctx.globalAlpha = 1;
    if (this.cursor) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(this.cursor.x * size + 1, this.cursor.y * size + 1, size - 2, size - 2);
    }
  }
}

if (!customElements.get('nc-cellular-automaton')) customElements.define('nc-cellular-automaton', CellularAutomatonElement);
