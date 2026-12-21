import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { capyHead, type Mood } from '../shared/capy-head';
import { clamp, footer, head, seg, slider, transport } from '../shared/kit';
import { NET_PALETTE, fontsOf, link, node, type Fonts, type NetPal } from '../shared/net-draw';
import { fire, num, type Unit } from '../shared/unit';
import { SETS, School, makeSet, newborn, separable, type Berry, type SetId } from './model';

/**
 * <nc-perceptron>: berry school. A neuron with two inputs learns from its mistakes which berries
 * are good to eat, and its border moves across the map with every correction.
 *
 * Attributes: preset, set, seed, rate, berries (x-y-want in steps of 0.05), present, lab-href.
 */

interface SchoolPreset {
  set: SetId;
  seed: number;
  rate: number;
}

export const PERCEPTRON_PRESETS: Record<string, SchoolPreset> = {
  start: { set: 'easy', seed: 1, rate: 0.2 },
  close: { set: 'close', seed: 2, rate: 0.2 },
  misfit: { set: 'misfit', seed: 1, rate: 0.2 },
  crossed: { set: 'crossed', seed: 1, rate: 0.2 },
  own: { set: 'own', seed: 1, rate: 0.2 },
};

type Tool = 'good' | 'bad' | 'erase';
const PALE = [221, 219, 160];
const RED = [200, 32, 52];

export class PerceptronElement extends SimElement {
  private set: SetId = 'easy';
  private seed = 1;
  private school = new School(makeSet('easy', 1), newborn(1), 0.2);
  /** The border on screen follows the real one with a small delay */
  private shown: Unit = newborn(1);
  private tool: Tool = 'good';
  private speed = 1.5;
  private due = 0;
  private t = 0;
  private map!: HTMLCanvasElement;
  private cell!: HTMLCanvasElement;
  private chart!: HTMLCanvasElement;
  /** Keyboard cross on the map */
  private cross: [number, number] | null = null;
  private box = { x: 0, y: 0, s: 1 };

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.map) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .sets { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.6rem; }
        .bench { display: grid; gap: var(--sim-gap); }
        @container (min-width: 720px) { .bench { grid-template-columns: 1fr 1.1fr; align-items: start; } }
        .map { aspect-ratio: 1 / 1; cursor: crosshair; touch-action: manipulation; }
        .cell { aspect-ratio: 16 / 8; }
        .chart { height: 92px; }
        table { border-collapse: collapse; width: 100%; font-size: 0.9em; margin-top: 0.6rem; }
        th, td { padding: 0.25rem 0.35rem; text-align: right; border-bottom: 1px solid var(--border); }
        th { font-weight: 600; color: var(--text-muted); font-size: 0.9em; }
        th:first-child { text-align: left; color: var(--text); }
        td { font-family: var(--font-mono); }
        .moved { font-weight: 700; }
        .verdict { margin: 0.7rem 0 0; font-weight: 600; min-height: 3em; }
        .verdict.good { color: var(--good); }
        .verdict.bad { color: var(--bad); }
        .state { margin: 0.4rem 0 0.6rem; min-height: 3em; }
      </style>
      <div class="sim" part="sim">
        ${head(
          'Berry school',
          'One neuron learns which berries to eat',
          transport({
            step: 'Next berry',
            reset: 'Forget everything and start again',
            speeds: [
              ['1.5', 'Slow'],
              ['6', 'Normal'],
              ['60', 'Fast'],
            ],
          }),
        )}
        <div class="sets" role="group" aria-label="Berries to learn from">
          ${(Object.keys(SETS) as SetId[]).map((k) => `<button type="button" data-set="${k}" aria-pressed="false">${SETS[k].name}</button>`).join('')}
        </div>
        <p class="caption"></p>
        <div class="bench">
          <div>
            <figure><canvas class="map" role="application" tabindex="0"></canvas>
              <figcaption>Berries with a leaf are good. Berries with a cross are poisonous. The neuron eats everything on the coloured side of the border. A red ring means: wrong.</figcaption></figure>
            ${seg('tool', 'What a click on the map does', [
              ['good', 'Add a good berry'],
              ['bad', 'Add a poisonous one'],
              ['erase', 'Remove'],
            ])}
          </div>
          <div>
            <figure><canvas class="cell" role="img"></canvas></figure>
            <p class="verdict"></p>
            <table>
              <thead><tr><th scope="col">What the mistake changes</th><th scope="col">Input</th><th scope="col">Old</th><th scope="col">Change</th><th scope="col">New</th></tr></thead>
              <tbody>
                ${['Weight of redness', 'Weight of size', 'Threshold'].map((n, i) => `<tr data-k="${i}"><th scope="row">${n}</th><td class="in"></td><td class="old"></td><td class="ch"></td><td class="new"></td></tr>`).join('')}
              </tbody>
            </table>
            <p class="state"></p>
            <figure><canvas class="chart" role="img"></canvas><figcaption>Mistakes in each round</figcaption></figure>
          </div>
        </div>
        <div class="controls" style="margin-top: var(--sim-gap)">
          ${slider('rate', 'Learning rate: how much one mistake counts', 0.05, 1, 0.05)}
        </div>
        <div class="row">
          <button class="round" type="button">One whole round</button>
          <button class="many" type="button">50 rounds</button>
          <button class="other" type="button">Another untrained neuron</button>
        </div>
        ${footer([
          ['Space', 'play or pause'],
          ['S', 'next berry'],
          ['Arrows, Enter', 'on the map: add a berry'],
        ])}
      </div>`);
    this.map = this.$('.map') as HTMLCanvasElement;
    this.cell = this.$('.cell') as HTMLCanvasElement;
    this.chart = this.$('.chart') as HTMLCanvasElement;
    this.setRadio('tool', 'good');
    const p = PERCEPTRON_PRESETS[this.getAttribute('preset') ?? ''] ?? PERCEPTRON_PRESETS.start;
    const set = this.getAttribute('set') as SetId;
    this.load({
      set: set in SETS ? set : p.set,
      seed: this.numAttr('seed', 1, 9999, p.seed),
      rate: this.numAttr('rate', 0.05, 1, p.rate),
    });
    const own = readBerries(this.getAttribute('berries'));
    if (own) {
      this.set = 'own';
      this.school = new School(own, newborn(this.seed), this.school.rate);
    }
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = PERCEPTRON_PRESETS[name];
    if (!p) return;
    this.pause();
    this.load(p);
    this.sync();
    this.render();
  }

  private load(p: SchoolPreset) {
    this.set = p.set;
    this.seed = p.seed;
    this.start(p.set === 'own' ? [] : makeSet(p.set, p.seed), p.rate);
  }

  private start(berries: Berry[], rate = this.school.rate) {
    this.school = new School(berries, newborn(this.seed), rate);
    this.shown = this.school.unit;
    this.due = 0;
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
    this.due += dt * this.speed;
    let n = 0;
    while (this.due >= 1 && n++ < 20) {
      this.due -= 1;
      this.advance();
      if (!this.playing) break;
    }
    if (n) this.sync();
    const k = this.speed > 10 ? 1 : 1 - Math.exp(-dt * 9);
    const u = this.school.unit;
    const mix = (a: number, b: number) => a + (b - a) * k;
    this.shown = { weights: this.shown.weights.map((w, i) => mix(w, u.weights[i])), threshold: mix(this.shown.threshold, u.threshold) };
  }

  /** One berry; stops by itself after a round without mistakes. */
  private advance() {
    this.school.next();
    if (this.settled) this.pause();
  }

  private get settled(): boolean {
    const r = this.school.rounds;
    return this.school.at === 0 && r.length > 0 && r[r.length - 1] === 0;
  }

  stepOnce(): void {
    this.school.next();
    this.shown = this.school.unit;
    this.sync();
  }
  reset(): void {
    this.pause();
    this.start(this.school.berries);
    this.sync();
  }

  private rounds(n: number) {
    this.pause();
    for (let i = 0; i < n; i++) {
      this.school.round();
      if (this.settled) break;
    }
    this.shown = this.school.unit;
    this.sync();
    this.render();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((b) =>
      b.addEventListener('click', () => {
        this.pause();
        this.load({ set: b.dataset.set as SetId, seed: this.seed, rate: this.school.rate });
        this.sync();
        this.render();
      }),
    );
    this.onRadio('tool', (v) => (this.tool = v as Tool));
    this.onRange('rate', (v) => {
      this.school.rate = v;
      this.sync();
    });
    this.on('.round', 'click', () => this.rounds(1));
    this.on('.many', 'click', () => this.rounds(50));
    this.on('.other', 'click', () => {
      this.pause();
      this.seed = (this.seed % 9999) + 1;
      this.start(this.school.berries);
      this.sync();
      this.render();
    });
    this.map.addEventListener('click', (e) => {
      const r = this.map.getBoundingClientRect();
      const x = (e.clientX - r.left - this.box.x) / this.box.s;
      const y = 1 - (e.clientY - r.top - this.box.y) / this.box.s;
      if (x < 0 || x > 1 || y < 0 || y > 1) return;
      this.cross = null;
      this.edit(x, y);
    });
    this.map.addEventListener('blur', () => {
      this.cross = null;
      this.render();
    });
    this.map.addEventListener('keydown', (e) => {
      const step: Record<string, [number, number]> = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] };
      const c: [number, number] = this.cross ?? [0.5, 0.5];
      if (step[e.key]) {
        this.cross = [clamp(c[0] + step[e.key][0], 0.05, 0.95), clamp(c[1] + step[e.key][1], 0.05, 0.95)];
        this.announce(`Redness ${num(this.cross[0])}, size ${num(this.cross[1])}`, true);
      } else if (e.key === 'Enter') this.edit(c[0], c[1]);
      else return;
      e.preventDefault();
      e.stopPropagation();
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([this.map, this.cell], `Berry school: ${SETS[this.set].name}`, 'berry-school.png'));
    this.on('.link', 'click', () =>
      void this.copyLinkWith(
        this.set === 'own'
          ? { berries: this.school.berries.map((b) => `${Math.round(b.inputs[0] * 20)}-${Math.round(b.inputs[1] * 20)}-${b.want}`).join('_'), seed: String(this.seed), rate: num(this.school.rate) }
          : { set: this.set, seed: String(this.seed), rate: num(this.school.rate) },
      ),
    );
  }

  /** Add or remove a berry. The neuron keeps what it has learned so far. */
  private edit(x: number, y: number) {
    const at: [number, number] = [clamp(Math.round(x * 20) / 20, 0.05, 0.95), clamp(Math.round(y * 20) / 20, 0.05, 0.95)];
    const near = (b: Berry) => Math.hypot(b.inputs[0] - x, b.inputs[1] - y);
    const list = [...this.school.berries];
    if (this.tool === 'erase') {
      const best = list.reduce((m, b, i) => (near(b) < near(list[m]) ? i : m), 0);
      if (!list.length || near(list[best]) > 0.08) return;
      list.splice(best, 1);
    } else {
      const i = list.findIndex((b) => Math.hypot(b.inputs[0] - at[0], b.inputs[1] - at[1]) < 0.01);
      if (i >= 0) list.splice(i, 1);
      if (list.length >= 60) return;
      list.push({ inputs: at, want: this.tool === 'good' ? 1 : 0 });
    }
    const unit = this.school.unit;
    this.set = 'own';
    this.school = new School(list, unit, this.school.rate);
    this.sync();
    this.render();
  }

  private sync() {
    const s = this.school;
    const n = s.berries.length;
    this.root.querySelectorAll<HTMLButtonElement>('[data-set]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.set === this.set)));
    this.text('.caption', SETS[this.set].story);
    this.setRange('rate', s.rate, num(s.rate));
    const l = s.last;
    const v = this.$('.verdict');
    v.className = `verdict ${!l ? '' : l.error ? 'bad' : 'good'}`;
    this.text(
      '.verdict',
      !n
        ? 'There are no berries yet. Click on the map to add some.'
        : !l
          ? 'This neuron has not learned anything yet. Show it the first berry.'
          : l.error === -1
            ? 'It ate a poisonous berry. It was too eager: the weights go down and the threshold goes up.'
            : l.error === 1
              ? 'It left a good berry. It was too careful: the weights go up and the threshold goes down.'
              : l.fired
                ? 'It ate a good berry. Right, so nothing changes.'
                : 'It left a poisonous berry. Right, so nothing changes.',
    );
    const rows = l
      ? [0, 1, 2].map((k) => (k < 2 ? [num(s.berries[l.berry]?.inputs[k] ?? 0), l.before.weights[k], l.after.weights[k]] : ['', l.before.threshold, l.after.threshold]) as [string, number, number])
      : [0, 1, 2].map((k) => ['', k < 2 ? s.unit.weights[k] : s.unit.threshold, NaN] as [string, number, number]);
    rows.forEach(([inp, a, b], k) => {
      const tr = this.$(`[data-k="${k}"]`);
      tr.querySelector('.in')!.textContent = inp;
      tr.querySelector('.old')!.textContent = num(a);
      const d = b - a;
      const ch = tr.querySelector('.ch')!;
      ch.textContent = Number.isNaN(d) ? '' : Math.abs(d) < 1e-9 ? '0' : `${d > 0 ? '▲ +' : '▼ '}${num(d)}`;
      ch.className = `ch ${Math.abs(d) > 1e-9 ? 'moved' : ''}`;
      tr.querySelector('.new')!.textContent = Number.isNaN(b) ? '' : num(b);
    });
    const wrong = s.wrong;
    const round = s.rounds.length + (s.at > 0 ? 1 : 0);
    const where = !s.seen ? '' : `Round ${round}, berry ${s.at === 0 ? n : s.at} of ${n}. `;
    let more = n ? `At this moment it is right about ${n - wrong} of ${n} berries.` : '';
    if (this.settled) more = `A whole round without a mistake. It has learned the difference, and nothing will change any more.`;
    else if (s.rounds.length >= 20 && !separable(s.berries)) more += ' No straight border can separate these berries, so it will never stop correcting itself.';
    this.text('.state', where + more);
    if (this.settled) this.announce(where + more, true);
    else if (l && !this.playing) this.announce(this.$('.verdict').textContent ?? '', true);
    this.map.setAttribute(
      'aria-label',
      `Map of ${n} berries. Redness goes from left to right, size from bottom to top. The neuron is right about ${n - wrong}. Use the arrow keys to choose a place and Enter to change it.`,
    );
    this.chart.setAttribute('aria-label', s.rounds.length ? `Mistakes per round: ${s.rounds.slice(-20).join(', ')}.` : 'No finished rounds yet.');
    const now = l ? s.berries[l.berry] : undefined;
    this.cell.setAttribute(
      'aria-label',
      l && now
        ? `The berry has redness ${num(now.inputs[0])} and size ${num(now.inputs[1])}. The sum is ${num(l.sum)}, the threshold was ${num(l.before.threshold)}. The capybara ${l.fired ? 'eats' : 'leaves'} it.`
        : `A neuron with weights ${num(s.unit.weights[0])} for redness and ${num(s.unit.weights[1])} for size, and threshold ${num(s.unit.threshold)}.`,
    );
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.map) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    const f = fontsOf(this);
    this.drawMap(p, f);
    this.drawCell(p, f);
    this.drawChart(p, f);
  }

  private drawMap(p: NetPal, f: Fonts) {
    const { w, h } = fitCanvas(this.map);
    const ctx = this.map.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const s = Math.min(w, h) - 34;
    const box = (this.box = { x: 26, y: 8, s });
    const X = (v: number) => box.x + v * s;
    const Y = (v: number) => box.y + s - v * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, s, s);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.clip();
    const u = this.shown;
    const side = eatSide(u);
    if (side.length) {
      ctx.fillStyle = withAlpha(p.excite, 0.22);
      ctx.beginPath();
      side.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.closePath();
      ctx.fill();
    }
    const l = this.school.last;
    if (l?.error) this.border(ctx, l.before, X, Y, withAlpha(p.text, 0.55), 2, [5, 6]);
    this.border(ctx, u, X, Y, p.text, 3, []);
    // Name both sides, in the corner that lies deepest inside each of them
    const corners: [number, number][] = [
      [0.03, 0.03],
      [0.97, 0.03],
      [0.03, 0.97],
      [0.97, 0.97],
    ];
    const depth = ([x, y]: [number, number]) => u.weights[0] * x + u.weights[1] * y - u.threshold;
    ctx.font = `700 13px ${f.body}`;
    for (const [word, sign] of [['eats', 1], ['leaves', -1]] as const) {
      const c = corners.reduce((m, k) => (sign * depth(k) > sign * depth(m) ? k : m));
      if (sign * depth(c) <= 0) continue;
      ctx.textAlign = c[0] < 0.5 ? 'left' : 'right';
      ctx.fillStyle = p.text;
      ctx.fillText(word, X(c[0]), Y(c[1]) + (c[1] > 0.5 ? 8 : 0));
    }
    this.school.berries.forEach((b, i) => {
      const bx = X(b.inputs[0]);
      const by = Y(b.inputs[1]);
      const r = (0.012 + 0.03 * b.inputs[1]) * s + 2;
      if (l && l.berry === i) ring(ctx, bx, by, r + 9, p.warn, 4);
      if (fire(this.school.unit, b.inputs) !== b.want) ring(ctx, bx, by, r + 4, p.bad, 3);
      drawBerry(ctx, bx, by, r, b.inputs[0], b.want === 1);
    });
    if (this.cross) {
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(this.cross[0]) - 14, Y(this.cross[1]));
      ctx.lineTo(X(this.cross[0]) + 14, Y(this.cross[1]));
      ctx.moveTo(X(this.cross[0]), Y(this.cross[1]) - 14);
      ctx.lineTo(X(this.cross[0]), Y(this.cross[1]) + 14);
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(box.x, box.y, s, s);
    ctx.font = `600 13px ${f.body}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'center';
    ctx.fillText('pale  ←  redness  →  red', X(0.5), box.y + s + 18);
    ctx.save();
    ctx.translate(box.x - 9, Y(0.5));
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('small  ←  size  →  large', 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  private border(ctx: CanvasRenderingContext2D, u: Unit, X: (v: number) => number, Y: (v: number) => number, colour: string, width: number, dash: number[]) {
    const [a, b] = u.weights;
    if (Math.abs(a) + Math.abs(b) < 1e-6) return;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    if (Math.abs(b) > Math.abs(a)) {
      ctx.moveTo(X(-0.1), Y((u.threshold + 0.1 * a) / b));
      ctx.lineTo(X(1.1), Y((u.threshold - 1.1 * a) / b));
    } else {
      ctx.moveTo(X((u.threshold + 0.1 * b) / a), Y(-0.1));
      ctx.lineTo(X((u.threshold - 1.1 * b) / a), Y(1.1));
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawCell(p: NetPal, f: Fonts) {
    const { w, h } = fitCanvas(this.cell);
    const ctx = this.cell.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const l = this.school.last;
    const berry = l ? this.school.berries[l.berry] : undefined;
    const u = l ? l.before : this.school.unit;
    const r = Math.min(w * 0.062, h * 0.14);
    const R = r * 1.35;
    const inputs: [number, number, number][] = [
      [w * 0.15, h * 0.27, r],
      [w * 0.15, h * 0.75, r],
    ];
    const cell: [number, number, number] = [w * 0.55, h * 0.51, R];
    const face: [number, number] = [w * 0.86, h * 0.47];
    inputs.forEach((a, i) => link(ctx, a, cell, u.weights[i], !!berry, this.t, p, f, { at: 0.42 }));
    // The way out
    ctx.strokeStyle = l?.fired ? p.excite : p.line;
    ctx.lineWidth = l?.fired ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cell[0] + R, cell[1]);
    ctx.lineTo(face[0] - r * 2, cell[1]);
    ctx.stroke();
    ['redness', 'size'].forEach((name, i) =>
      node(ctx, inputs[i][0], inputs[i][1], r, { on: !!berry, text: berry ? num(berry.inputs[i]) : '?', label: i === 0 ? name : undefined, below: i === 1 ? name : undefined }, p, f),
    );
    node(ctx, cell[0], cell[1], R, { on: !!l?.fired, text: l ? num(l.sum) : '?', label: 'sum', below: `threshold ${num(u.threshold)}` }, p, f);
    const mood: Mood = !l ? 'calm' : l.fired ? (l.want ? 'yum' : 'sick') : 'no';
    capyHead(ctx, face[0], face[1], r * 3.3, mood);
    ctx.fillStyle = p.text;
    ctx.font = `700 ${Math.max(12, Math.min(14, r * 0.5))}px ${f.body}`;
    ctx.textAlign = 'center';
    ctx.fillText(!l ? '' : l.fired ? 'eats it' : 'leaves it', face[0], face[1] + r * 2.1);
    ctx.textAlign = 'left';
  }

  private drawChart(p: NetPal, f: Fonts) {
    const { w, h } = fitCanvas(this.chart);
    const ctx = this.chart.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const all = this.school.rounds;
    const max = 30;
    const first = Math.max(0, all.length - max);
    const list = all.slice(first);
    const top = Math.max(4, ...list);
    const bw = Math.min(26, (w - 34) / max);
    const base = h - 18;
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(24, base + 0.5);
    ctx.lineTo(w - 4, base + 0.5);
    ctx.stroke();
    ctx.font = `400 11px ${f.mono}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'right';
    ctx.fillText(String(top), 20, 16);
    ctx.fillText('0', 20, base + 3);
    ctx.textAlign = 'center';
    list.forEach((m, i) => {
      const x = 28 + i * bw;
      const y = ((base - 10) * m) / top;
      ctx.fillStyle = m ? p.bad : p.good;
      if (m) {
        ctx.beginPath();
        ctx.roundRect(x, base - y, bw - 3, y, [3, 3, 0, 0]);
        ctx.fill();
      } else {
        ctx.font = `700 13px ${f.body}`;
        ctx.fillText('✓', x + bw / 2 - 1, base - 4);
      }
      const no = first + i + 1;
      if (no === 1 || no % 5 === 0) {
        ctx.font = `400 11px ${f.mono}`;
        ctx.fillStyle = p.muted;
        ctx.fillText(String(no), x + bw / 2 - 1, h - 4);
      }
    });
    ctx.textAlign = 'left';
  }
}

/** The part of the unit square in which the neuron fires. */
function eatSide(u: Unit): [number, number][] {
  const sq: [number, number][] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const d = ([x, y]: [number, number]) => u.weights[0] * x + u.weights[1] * y - u.threshold;
  const out: [number, number][] = [];
  sq.forEach((a, i) => {
    const b = sq[(i + 1) % 4];
    const da = d(a);
    const db = d(b);
    if (da >= 0) out.push(a);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string, width: number) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBerry(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, red: number, good: boolean) {
  const c = PALE.map((v, i) => Math.round(v + (RED[i] - v) * red));
  ctx.fillStyle = `rgb(${c.join()})`;
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (good) {
    ctx.fillStyle = '#3fae5a';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.45, y - r * 1.02, Math.max(4.5, r * 0.5), Math.max(2.4, r * 0.26), -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const k = Math.max(3.5, r * 0.5);
    ctx.strokeStyle = '#17130c';
    ctx.lineWidth = Math.max(2.2, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - k, y - k);
    ctx.lineTo(x + k, y + k);
    ctx.moveTo(x + k, y - k);
    ctx.lineTo(x - k, y + k);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

function readBerries(text: string | null): Berry[] | null {
  if (!text) return null;
  const out: Berry[] = [];
  for (const part of text.split('_').slice(0, 60)) {
    const m = /^(\d{1,2})-(\d{1,2})-([01])$/.exec(part);
    if (!m) return null;
    const x = Number(m[1]) / 20;
    const y = Number(m[2]) / 20;
    if (x < 0.05 || x > 0.95 || y < 0.05 || y > 0.95) return null;
    out.push({ inputs: [x, y], want: Number(m[3]) as 0 | 1 });
  }
  return out;
}

if (!customElements.get('nc-perceptron')) customElements.define('nc-perceptron', PerceptronElement);
