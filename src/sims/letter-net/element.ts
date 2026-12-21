import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { footer, head, slider } from '../shared/kit';
import { NET_PALETTE, fontsOf, type NetPal } from '../shared/net-draw';
import { num } from '../shared/unit';
import { LETTERS, PIXELS, SIZE, STILL, drawLetter, rasterise, transform, type Letter, type Move, type Point, type Stroke } from './letters';
import { HIDDEN, average, best, decide, look, makeSheets, match, orderOfLoss, scoreNet, scoreTemplates, votesOf, weightsOf, type Sheet } from './model';

/**
 * <nc-letter-net>: draw a letter and let two machines read it. One compares it with ten templates,
 * the other has a hidden layer that learned its own features. Then destroy cells in both.
 *
 * Attributes: preset, letter, seed, dx, dy, turn, size, lost, present, lab-href.
 */

interface LetterPreset extends Partial<Move> {
  letter: Letter | 'zigzag';
  seed: number;
  lost?: number;
}

export const LETTER_PRESETS: Record<string, LetterPreset> = {
  start: { letter: 'A', seed: 3 },
  moved: { letter: 'H', seed: 2, dx: 0.12 },
  small: { letter: 'K', seed: 3, size: 0.7 },
  wrong: { letter: 'X', seed: 1, dx: 0.12 },
  nonsense: { letter: 'zigzag', seed: 1 },
  one: { letter: 'E', seed: 1, lost: 1 },
  damage: { letter: 'E', seed: 1, lost: 8 },
};

const ZIGZAG: Stroke[] = [[[0.15, 0.3], [0.3, 0.75], [0.42, 0.25], [0.55, 0.75], [0.68, 0.25], [0.85, 0.7]]];
const COLS = 6;
const PEN = 1.6;
const PAPER = 30;

export class LetterNetElement extends SimElement {
  private strokes: Stroke[] = [];
  private name = '';
  private seed = 1;
  private move: Move = { ...STILL };
  private x = new Float32Array(PIXELS);
  private h: Float32Array = new Float32Array(HIDDEN);
  private chosen = 0;
  /** Destroyed hidden neurons, in the order in which they died */
  private dead: number[] = [];
  private readonly order = orderOfLoss(HIDDEN, 2);
  private readonly orderT = orderOfLoss(LETTERS.length, 5);
  private sheets: Sheet[] | null = null;
  private curve: number[] = [];
  private pad!: HTMLCanvasElement;
  private tiles!: HTMLCanvasElement;
  private big!: HTMLCanvasElement;
  private chart!: HTMLCanvasElement;
  private byLetter!: HTMLCanvasElement;
  private maps: { key: string; list: HTMLCanvasElement[] } = { key: '', list: [] };
  private drawing: Stroke | null = null;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.pad) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .letters { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.7rem; align-items: center; }
        .letters button { min-width: 2.6rem; font-weight: 700; }
        .bench { display: grid; gap: var(--sim-gap); grid-template-columns: 1fr; }
        @container (min-width: 520px) { .bench { grid-template-columns: 1fr 1fr; } }
        @container (min-width: 860px) { .bench { grid-template-columns: 1fr 1.32fr 1fr; } }
        h4 { margin: 0 0 0.4rem; font: 700 1em var(--font-display); }
        h4 small { display: block; font: 400 0.82em var(--font-body); color: var(--text-muted); min-height: 2.6em; }
        .pad { aspect-ratio: 1 / 1; cursor: crosshair; touch-action: none; }
        .tiles { aspect-ratio: 6 / 4.4; cursor: pointer; }
        .votes { display: grid; grid-template-columns: 1.4rem 1fr 1fr; gap: 0.28rem 0.6rem; align-items: center; font-size: 0.92em; }
        .votes .h { font: 700 0.92em var(--font-body); }
        .votes b { font-family: var(--font-mono); }
        .meter { height: 0.85rem; border-radius: 4px; background: var(--surface-3); overflow: hidden; }
        .meter i { display: block; height: 100%; width: 0; }
        .meter.n i { background: var(--accent); }
        .meter.t i { background: var(--warn); }
        .win { outline: 2px solid var(--text); outline-offset: 1px; }
        .says { margin: 0.7rem 0 0; font-weight: 600; min-height: 4.4em; }
        .detail { display: grid; gap: var(--sim-gap); grid-template-columns: 9.5rem 1fr; align-items: start; }
        @container (max-width: 480px) { .detail { grid-template-columns: 7rem 1fr; } }
        .big { aspect-ratio: 1 / 1; }
        .detail p { margin: 0 0 0.5rem; }
        @container (min-width: 860px) { .four { grid-template-columns: repeat(4, 1fr); } }
        .lower { display: grid; gap: var(--sim-gap); margin-top: var(--sim-gap); }
        @container (min-width: 860px) { .lower { grid-template-columns: 1fr 1.5fr; align-items: start; } }
        .chart { height: 190px; }
        .by-letter { height: 130px; }
        .graphs { display: grid; gap: var(--sim-gap); margin-top: 0.7rem; }
        @container (min-width: 620px) { .graphs { grid-template-columns: 1fr 1fr; } }
        .loss { margin: 0.6rem 0 0; min-height: 3em; }
        .key { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; vertical-align: -0.05em; margin-right: 0.3em; }
        .key.n { background: var(--accent); }
        .key.t { background: var(--warn); }
      </style>
      <div class="sim" part="sim">
        ${head('The letter reader', 'Two machines, one drawing', `<div class="transport"><button class="clear" type="button">Empty the pad</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>`)}
        <div class="letters" role="group" aria-label="Get a drawing of a letter">
          <span>Draw one yourself, or get one:</span>
          ${LETTERS.map((l) => `<button type="button" data-l="${l}">${l}</button>`).join('')}
        </div>
        <div class="bench">
          <div>
            <h4>1. The input <small>${SIZE} × ${SIZE} points. Draw with a finger or the mouse</small></h4>
            <figure><canvas class="pad" role="img"></canvas></figure>
          </div>
          <div>
            <h4>2. The hidden layer <small>${HIDDEN} neurons and what they look for. The bar shows how active each of them is. Click on one</small></h4>
            <figure><canvas class="tiles" role="group" tabindex="0"></canvas></figure>
          </div>
          <div>
            <h4>3. The answers <small>Which letter is it?</small></h4>
            <div class="votes">
              <span></span><span class="h"><span class="key n"></span>Hidden layer</span><span class="h"><span class="key t"></span>Templates</span>
              ${LETTERS.map((l, k) => `<b>${l}</b><div class="meter n" data-n="${k}"><i></i></div><div class="meter t" data-t="${k}"><i></i></div>`).join('')}
            </div>
            <p class="says" aria-live="polite"></p>
          </div>
        </div>
        <div class="controls four" style="margin-top: var(--sim-gap)">
          ${slider('dx', 'Move left or right', -0.25, 0.25, 0.01)}
          ${slider('dy', 'Move up or down', -0.25, 0.25, 0.01)}
          ${slider('turn', 'Turn', -60, 60, 1)}
          ${slider('size', 'Size', 0.4, 1.4, 0.05)}
        </div>
        <div class="lower">
          <fieldset>
            <legend class="who">One hidden neuron</legend>
            <div class="detail">
              <figure><canvas class="big" role="img"></canvas></figure>
              <div><p class="act"></p><p class="speaks"></p><button class="kill" type="button">Destroy it</button></div>
            </div>
            <p class="note" style="margin: 0.6rem 0 0">Light on an orange point excites this neuron, on a blue point it inhibits.</p>
          </fieldset>
          <fieldset>
            <legend>Brain damage</legend>
            ${slider('lost', 'Hidden neurons destroyed', 0, HIDDEN, 1)}
            <p class="note" style="margin: 0.3rem 0 0">The template machine loses the same share of its ten templates. Both then read ${PAPER * LETTERS.length} new drawings.</p>
            <div class="graphs">
              <figure><canvas class="chart" role="img"></canvas><figcaption>All letters together</figcaption></figure>
              <figure><canvas class="by-letter" role="img" style="height: 190px"></canvas><figcaption>Every letter, at this moment</figcaption></figure>
            </div>
            <p class="loss"></p>
          </fieldset>
        </div>
        ${footer([['Arrows', 'on the hidden layer: choose a neuron']])}
      </div>`);
    this.pad = this.$('.pad') as HTMLCanvasElement;
    this.tiles = this.$('.tiles') as HTMLCanvasElement;
    this.big = this.$('.big') as HTMLCanvasElement;
    this.chart = this.$('.chart') as HTMLCanvasElement;
    this.byLetter = this.$('.by-letter') as HTMLCanvasElement;
    const p = LETTER_PRESETS[this.getAttribute('preset') ?? ''] ?? LETTER_PRESETS.start;
    const letter = LETTERS.find((l) => l === this.getAttribute('letter')?.toUpperCase());
    this.load({
      letter: letter ?? p.letter,
      seed: this.numAttr('seed', 1, 99999, p.seed),
      dx: this.numAttr('dx', -0.25, 0.25, p.dx ?? 0),
      dy: this.numAttr('dy', -0.25, 0.25, p.dy ?? 0),
      turn: this.numAttr('turn', -60, 60, p.turn ?? 0),
      size: this.numAttr('size', 0.4, 1.4, p.size ?? 1),
      lost: this.numAttr('lost', 0, HIDDEN, p.lost ?? 0),
    });
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = LETTER_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    this.render();
  }

  private load(p: LetterPreset) {
    this.seed = p.seed;
    this.get(p.letter);
    this.move = { dx: p.dx ?? 0, dy: p.dy ?? 0, turn: p.turn ?? 0, size: p.size ?? 1 };
    this.dead = [];
    this.lose(p.lost ?? 0);
  }

  private get(letter: Letter | 'zigzag') {
    this.name = letter === 'zigzag' ? '' : letter;
    this.strokes = letter === 'zigzag' ? ZIGZAG : drawLetter(letter, rng(this.seed * 1009 + letter.charCodeAt(0)), 0.8);
  }

  /** Destroy or repair neurons until `k` are gone. */
  private lose(k: number) {
    while (this.dead.length > k) this.dead.pop();
    for (const j of this.order) {
      if (this.dead.length >= k) break;
      if (!this.dead.includes(j)) this.dead.push(j);
    }
    this.curve = [];
  }

  // ---------- Contract (nothing here runs by itself) ----------

  protected tick(): void {}
  stepOnce(): void {}
  reset(): void {
    this.load(LETTER_PRESETS[this.getAttribute('preset') ?? ''] ?? LETTER_PRESETS.start);
    this.chosen = 0;
    this.sync();
  }

  // ---------- Controls ----------

  private change(fn: () => void) {
    fn();
    this.sync();
    this.render();
  }

  private wire() {
    this.wireTransport();
    this.root.querySelectorAll<HTMLButtonElement>('[data-l]').forEach((b) =>
      b.addEventListener('click', () =>
        this.change(() => {
          this.seed = (this.seed % 99999) + 1;
          this.move = { ...STILL };
          this.get(b.dataset.l as Letter);
        }),
      ),
    );
    this.on('.clear', 'click', () =>
      this.change(() => {
        this.strokes = [];
        this.name = '';
        this.move = { ...STILL };
      }),
    );
    for (const k of ['dx', 'dy', 'turn', 'size'] as const) this.onRange(k, (v) => this.change(() => (this.move[k] = v)));
    this.onRange('lost', (v) => this.change(() => this.lose(v)));
    this.on('.kill', 'click', () =>
      this.change(() => {
        const at = this.dead.indexOf(this.chosen);
        if (at >= 0) this.dead.splice(at, 1);
        else this.dead.push(this.chosen);
        this.curve = [];
      }),
    );
    this.tiles.addEventListener('click', (e) => {
      const r = this.tiles.getBoundingClientRect();
      const c = Math.floor(((e.clientX - r.left) / r.width) * COLS);
      const row = Math.floor(((e.clientY - r.top) / r.height) * (HIDDEN / COLS));
      const j = row * COLS + c;
      if (j >= 0 && j < HIDDEN) this.change(() => (this.chosen = j));
    });
    this.tiles.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLS, ArrowDown: COLS }[e.key];
      if (!d) return;
      e.preventDefault();
      const j = this.chosen + d;
      if (j < 0 || j >= HIDDEN) return;
      this.change(() => (this.chosen = j));
      this.announce(`${this.$('.who').textContent}. ${this.$('.act').textContent} ${this.$('.speaks').textContent}`, true);
    });
    const at = (e: PointerEvent): Point => {
      const r = this.pad.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    this.pad.addEventListener('pointerdown', (e) => {
      this.pad.setPointerCapture(e.pointerId);
      this.change(() => {
        // A drawing that was moved stays where it is now, and the sliders go back to the middle.
        // A finished letter from the machine gives way to your own drawing.
        this.strokes = this.name ? [] : transform(this.strokes, this.move);
        this.move = { ...STILL };
        this.name = '';
        this.drawing = [at(e)];
        this.strokes.push(this.drawing);
      });
    });
    this.pad.addEventListener('pointermove', (e) => {
      if (!this.drawing) return;
      const p = at(e);
      const q = this.drawing[this.drawing.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.012 || this.drawing.length > 400) return;
      this.drawing.push(p);
      this.sync();
      this.render();
    });
    const stop = () => (this.drawing = null);
    this.pad.addEventListener('pointerup', stop);
    this.pad.addEventListener('pointercancel', stop);
    this.on('.png', 'click', () => this.savePng([this.pad, this.tiles, this.chart], 'The letter reader', 'letter-reader.png'));
    this.on('.link', 'click', () =>
      void this.copyLinkWith({
        letter: this.name,
        seed: this.name ? String(this.seed) : '',
        dx: this.move.dx || '',
        dy: this.move.dy || '',
        turn: this.move.turn || '',
        size: this.move.size === 1 ? '' : num(this.move.size),
        lost: this.dead.length || '',
      }),
    );
  }

  private sync() {
    this.x = rasterise(transform(this.strokes, this.move), PEN) as Float32Array<ArrayBuffer>;
    this.h = look(this.x);
    const empty = !this.x.some((v) => v > 0.2);
    const dead = new Set(this.dead);
    const deadT = this.deadTemplates();
    const y = decide(this.h, dead);
    const m = match(this.x);
    const yn = best(y);
    const mt = best(m, deadT);
    LETTERS.forEach((_, k) => {
      const n = this.$(`[data-n="${k}"]`);
      const t = this.$(`[data-t="${k}"]`);
      (n.firstElementChild as HTMLElement).style.width = empty ? '0' : `${Math.round(y[k] * 100)}%`;
      (t.firstElementChild as HTMLElement).style.width = empty || deadT.has(k) ? '0' : `${Math.round(Math.max(0, m[k]) * 100)}%`;
      n.classList.toggle('win', !empty && k === yn);
      t.classList.toggle('win', !empty && k === mt);
    });
    const said = (k: number) => `${LETTERS[k]}${this.name ? (LETTERS[k] === this.name ? ' ✓' : ' ✗') : ''}`;
    this.text(
      '.says',
      empty
        ? 'The pad is empty.'
        : `${this.name ? `This is ${/[AEHLX]/.test(this.name) ? 'an' : 'a'} ${this.name}. ` : ''}Hidden layer: ${said(yn)} (${Math.round(y[yn] * 100)}% sure). Templates: ${mt < 0 ? 'none left' : `${said(mt)} (overlap ${Math.round(Math.max(0, m[mt]) * 100)}%)`}.`,
    );
    this.setRange('dx', this.move.dx, num(this.move.dx));
    this.setRange('dy', this.move.dy, num(this.move.dy));
    this.setRange('turn', this.move.turn, `${num(this.move.turn)}°`);
    this.setRange('size', this.move.size, `${num(this.move.size)}×`);
    this.setRange('lost', this.dead.length, `${this.dead.length} of ${HIDDEN}`);
    // The chosen neuron
    const j = this.chosen;
    const gone = dead.has(j);
    this.text('.who', `Hidden neuron ${j + 1}`);
    this.text('.act', gone ? 'This neuron is dead. Its activity is 0.' : empty ? 'There is nothing to see.' : `Activity: ${Math.round(this.h[j] * 100)}% of its maximum.`);
    const v = votesOf(j);
    const rank = LETTERS.map((_, k) => k).sort((a, b) => v[b] - v[a]);
    const names = (ks: number[]) => ks.map((k) => LETTERS[k]).join(', ');
    this.text('.speaks', `When it is active, it speaks for ${names(rank.slice(0, 3))} and against ${names(rank.slice(-3).reverse())}.`);
    this.text('.kill', gone ? 'Bring it back' : 'Destroy it');
    this.pad.setAttribute('aria-label', empty ? 'An empty pad.' : `A drawing${this.name ? ` of the letter ${this.name}` : ''} in ${SIZE} by ${SIZE} points.`);
    this.tiles.setAttribute('aria-label', `The ${HIDDEN} hidden neurons. ${Array.from(this.h).filter((a, i) => a > 0.5 && !dead.has(i)).length} are more than half active. Neuron ${j + 1} is chosen. Use the arrow keys to choose another one.`);
    this.big.setAttribute('aria-label', `The weights of hidden neuron ${j + 1}, one for every point of the pad.`);
    this.score();
  }

  private deadTemplates(): Set<number> {
    return new Set(this.orderT.slice(0, Math.round((this.dead.length / HIDDEN) * LETTERS.length)));
  }

  private now: { net: number[]; tpl: number[] } = { net: [], tpl: [] };

  /** Only recalculated when neurons were destroyed or repaired. */
  private score() {
    if (this.curve.length) return;
    this.sheets ??= makeSheets(PAPER, 1);
    const all = [...this.dead, ...this.order.filter((j) => !this.dead.includes(j))];
    this.curve = Array.from({ length: HIDDEN + 1 }, (_, k) => average(scoreNet(this.sheets!, new Set(all.slice(0, k)))));
    this.now = { net: scoreNet(this.sheets, new Set(this.dead)), tpl: scoreTemplates(this.sheets, this.deadTemplates()) };
    const pc = (v: number) => `${Math.round(v * 100)}%`;
    const lost = [...this.deadTemplates()].map((k) => LETTERS[k]).sort();
    this.text(
      '.loss',
      `Hidden layer: ${pc(average(this.now.net))} of the new drawings right. Templates: ${pc(average(this.now.tpl))} right.${lost.length ? ` The template machine has completely lost ${lost.length === 1 ? 'the letter' : 'the letters'} ${lost.join(', ')}.` : ''}`,
    );
    this.chart.setAttribute('aria-label', `Share of right answers when more and more cells are destroyed. Hidden layer: ${[0, 6, 12, 18, 24].map((k) => `${pc(this.curve[k])} with ${k} of ${HIDDEN} destroyed`).join(', ')}.`);
    this.byLetter.setAttribute('aria-label', `Right answers per letter. ${LETTERS.map((l, k) => `${l}: ${pc(this.now.net[k])} and ${pc(this.now.tpl[k])}`).join('; ')}.`);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.pad) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    this.prepare(p);
    this.drawPad(p);
    this.drawTiles(p);
    this.drawBig(p);
    this.drawChart(p);
    this.drawByLetter(p);
  }

  /** Weight maps as tiny pictures, drawn once per theme. */
  private prepare(p: NetPal) {
    const key = p.excite + p.inhibit + p.bg;
    if (this.maps.key === key) return;
    this.maps = {
      key,
      list: Array.from({ length: HIDDEN }, (_, j) => {
        const c = document.createElement('canvas');
        c.width = c.height = SIZE;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = p.bg;
        ctx.fillRect(0, 0, SIZE, SIZE);
        const w = weightsOf(j);
        const max = w.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        w.forEach((v, i) => {
          ctx.fillStyle = withAlpha(v > 0 ? p.excite : p.inhibit, Math.min(1, Math.abs(v) / max) ** 0.8);
          ctx.fillRect(i % SIZE, Math.floor(i / SIZE), 1, 1);
        });
        return c;
      }),
    };
  }

  private ink(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, colour: string, alpha = 1) {
    const u = s / SIZE;
    this.x.forEach((v, i) => {
      if (v < 0.04) return;
      ctx.fillStyle = withAlpha(colour, v * alpha);
      ctx.fillRect(x + (i % SIZE) * u, y + Math.floor(i / SIZE) * u, u + 0.4, u + 0.4);
    });
  }

  private drawPad(p: NetPal) {
    const { w, h } = fitCanvas(this.pad);
    const ctx = this.pad.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    this.ink(ctx, 0, 0, Math.min(w, h), p.text);
    ctx.strokeStyle = withAlpha(p.muted, 0.18);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < SIZE; i++) {
      const v = (i / SIZE) * w;
      ctx.moveTo(v, 0);
      ctx.lineTo(v, h);
      ctx.moveTo(0, v);
      ctx.lineTo(w, v);
    }
    ctx.stroke();
  }

  private drawTiles(p: NetPal) {
    const { w, h } = fitCanvas(this.tiles);
    const ctx = this.tiles.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const cw = w / COLS;
    const ch = h / (HIDDEN / COLS);
    const s = Math.min(cw - 14, ch - 8);
    ctx.imageSmoothingEnabled = false;
    for (let j = 0; j < HIDDEN; j++) {
      const x = (j % COLS) * cw + (cw - s - 8) / 2;
      const y = Math.floor(j / COLS) * ch + (ch - s) / 2;
      const gone = this.dead.includes(j);
      const a = gone ? 0 : this.h[j];
      ctx.globalAlpha = gone ? 0.18 : 1;
      ctx.drawImage(this.maps.list[j], x, y, s, s);
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.surface;
      ctx.fillRect(x + s + 2, y, 6, s);
      ctx.fillStyle = p.accent;
      ctx.fillRect(x + s + 2, y + s * (1 - a), 6, s * a);
      if (gone) {
        ctx.strokeStyle = p.bad;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + s * 0.25, y + s * 0.25);
        ctx.lineTo(x + s * 0.75, y + s * 0.75);
        ctx.moveTo(x + s * 0.75, y + s * 0.25);
        ctx.lineTo(x + s * 0.25, y + s * 0.75);
        ctx.stroke();
      }
      if (j === this.chosen) {
        ctx.strokeStyle = p.text;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x - 2, y - 2, s + 12, s + 4);
      }
    }
  }

  private drawBig(p: NetPal) {
    const { w, h } = fitCanvas(this.big);
    const ctx = this.big.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.maps.list[this.chosen], 0, 0, w, h);
    // The drawing as small dots on top of the weights
    const u = w / SIZE;
    ctx.fillStyle = p.text;
    this.x.forEach((v, i) => {
      if (v < 0.3) return;
      ctx.beginPath();
      ctx.arc(((i % SIZE) + 0.5) * u, (Math.floor(i / SIZE) + 0.5) * u, u * 0.26, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  private drawChart(p: NetPal) {
    const { w, h } = fitCanvas(this.chart);
    const ctx = this.chart.getContext('2d')!;
    const f = fontsOf(this);
    ctx.clearRect(0, 0, w, h);
    const L = 44;
    const R = w - 10;
    const T = 12;
    const B = h - 36;
    const X = (v: number) => L + v * (R - L);
    const Y = (v: number) => B - v * (B - T);
    ctx.font = `400 11px ${f.mono}`;
    ctx.fillStyle = p.muted;
    ctx.strokeStyle = withAlpha(p.muted, 0.3);
    ctx.lineWidth = 1;
    for (const v of [0, 0.5, 1]) {
      ctx.textAlign = 'right';
      ctx.fillText(`${v * 100}%`, L - 6, Y(v) + 4);
      ctx.textAlign = v === 1 ? 'right' : 'center';
      ctx.fillText(`${v * 100}%`, X(v), B + 15);
      ctx.beginPath();
      ctx.moveTo(L, Y(v));
      ctx.lineTo(R, Y(v));
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = `600 12px ${f.body}`;
    ctx.fillText('cells destroyed', X(0.5), h - 5);
    const at = this.dead.length / HIDDEN;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = p.text;
    ctx.beginPath();
    ctx.moveTo(X(at), T);
    ctx.lineTo(X(at), B);
    ctx.stroke();
    ctx.setLineDash([]);
    const line = (pts: [number, number][], colour: string) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 3;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
    };
    const tpl = this.templateCurve();
    line(tpl.map((v, k) => [k / LETTERS.length, v]), p.warn);
    line(this.curve.map((v, k) => [k / HIDDEN, v]), p.accent);
    const dot = (x: number, y: number, colour: string) => {
      ctx.fillStyle = colour;
      ctx.strokeStyle = p.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(x), Y(y), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    const kt = this.deadTemplates().size;
    dot(kt / LETTERS.length, tpl[kt], p.warn);
    dot(at, this.curve[this.dead.length], p.accent);
    ctx.textAlign = 'left';
  }

  private tplCache: number[] | null = null;
  private templateCurve(): number[] {
    return (this.tplCache ??= Array.from({ length: LETTERS.length + 1 }, (_, k) => average(scoreTemplates(this.sheets!, new Set(this.orderT.slice(0, k))))));
  }

  private drawByLetter(p: NetPal) {
    const { w, h } = fitCanvas(this.byLetter);
    const ctx = this.byLetter.getContext('2d')!;
    const f = fontsOf(this);
    ctx.clearRect(0, 0, w, h);
    const T = 12;
    const B = h - 24;
    const cw = (w - 16) / LETTERS.length;
    const bw = Math.min(11, cw * 0.36);
    ctx.textAlign = 'center';
    LETTERS.forEach((l, k) => {
      const x = 8 + (k + 0.5) * cw;
      for (const [v, dx, colour] of [
        [this.now.net[k], -bw - 1, p.accent],
        [this.now.tpl[k], 1, p.warn],
      ] as const) {
        ctx.fillStyle = p.surface;
        ctx.fillRect(x + dx, T, bw, B - T);
        ctx.fillStyle = colour;
        ctx.fillRect(x + dx, B - (B - T) * v, bw, (B - T) * v);
      }
      ctx.fillStyle = p.text;
      ctx.font = `700 13px ${f.mono}`;
      ctx.fillText(l, x, h - 7);
    });
    ctx.textAlign = 'left';
  }
}

if (!customElements.get('nc-letter-net')) customElements.define('nc-letter-net', LetterNetElement);
