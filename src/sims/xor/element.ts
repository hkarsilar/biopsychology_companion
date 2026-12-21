import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, smoothstep } from '../shared/canvas';
import { footer, head, slider, transport } from '../shared/kit';
import { NET_PALETTE, fontsOf, link, node, plane, type Corner, type NetPal } from '../shared/net-draw';
import { ROWS, num, type Task, type Unit } from '../shared/unit';
import { BLANK, RECIPES, XOR, hiddenVerdict, run, scoreNetwork, type Network } from './model';

/**
 * <nc-xor>: two inputs, two hidden units and an output. Watch how the hidden layer moves the four
 * points of a problem until one straight line is enough.
 *
 * Attributes: preset, task (xor | same), net (nine numbers separated by commas), present, lab-href.
 */

const SAME: Task = { id: 'same', name: 'Both the same', story: 'Fire if both inputs are on or both are off.', wants: [1, 0, 0, 1] };
const GOALS = [XOR, SAME];

interface XorPreset {
  network: Network;
  task: Task;
  input: [number, number];
}

const copy = (n: Network): Network => ({
  h1: { weights: [...n.h1.weights], threshold: n.h1.threshold },
  h2: { weights: [...n.h2.weights], threshold: n.h2.threshold },
  out: { weights: [...n.out.weights], threshold: n.out.threshold },
});

export const XOR_PRESETS: Record<string, XorPreset> = {
  start: { network: BLANK, task: XOR, input: [1, 1] },
  veto: { network: RECIPES.veto.network, task: XOR, input: [1, 1] },
  specialists: { network: RECIPES.specialists.network, task: XOR, input: [1, 0] },
  nand: { network: RECIPES.nand.network, task: XOR, input: [0, 1] },
  almost: { network: { ...RECIPES.veto.network, out: { weights: [1, 0], threshold: 0.5 } }, task: XOR, input: [1, 1] },
  same: { network: BLANK, task: SAME, input: [0, 0] },
};

const UNITS = ['h1', 'h2', 'out'] as const;
type UnitId = (typeof UNITS)[number];

export class XorElement extends SimElement {
  private net: Network = copy(BLANK);
  private task: Task = XOR;
  private input: [number, number] = [1, 1];
  private t = 0;
  /** 0: points where the inputs put them, 1: where the hidden layer puts them */
  private fold = 1;
  private folding = 0;
  private netView!: HTMLCanvasElement;
  private mapIn!: HTMLCanvasElement;
  private mapHid!: HTMLCanvasElement;
  private solvedOnce = false;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.netView) this.render();
  }

  protected build(): void {
    const box = (id: UnitId, title: string, a: string, b: string) => `<fieldset class="u-${id}"><legend>${title}</legend>
      ${slider(`${id}-a`, `Weight of ${a}`, -2, 2, 0.1)}${slider(`${id}-b`, `Weight of ${b}`, -2, 2, 0.1)}${slider(`${id}-t`, 'Threshold', -3, 3, 0.1)}</fieldset>`;
    this.html(`
      <style>
        .goals { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.6rem; }
        .netview { aspect-ratio: 16 / 7.4; cursor: pointer; }
        @container (max-width: 620px) { .netview { aspect-ratio: 16 / 11; } }
        .maps { display: grid; gap: var(--sim-gap); grid-template-columns: 1fr 1fr; margin: var(--sim-gap) 0; }
        .maps canvas { aspect-ratio: 1 / 1; }
        .maps h4 { margin: 0 0 0.35rem; font: 700 1em var(--font-display); }
        .maps h4 small { display: block; font: 400 0.84em var(--font-body); color: var(--text-muted); min-height: 2.7em; }
        .u-h1 legend { color: var(--accent); }
        .u-h2 legend { color: var(--good); }
        .lower { display: grid; gap: var(--sim-gap); }
        @container (min-width: 760px) { .lower { grid-template-columns: 1.1fr 1fr; align-items: start; } .maps { margin: 0; } }
        table { border-collapse: collapse; width: 100%; font-size: 0.92em; }
        th, td { padding: 0.28rem 0.3rem; text-align: center; border-bottom: 1px solid var(--border); }
        th { font-weight: 600; color: var(--text-muted); font-size: 0.88em; }
        td { font-family: var(--font-mono); }
        td button { min-height: 1.9rem; padding: 0.1rem 0.6rem; font-size: 0.95em; }
        tr.here td { background: var(--accent-soft); }
        .g { color: var(--good); font-weight: 700; }
        .b { color: var(--bad); font-weight: 700; }
        .result { margin: 0.6rem 0 0; font-weight: 600; min-height: 3em; }
        .result.solved { color: var(--good); }
      </style>
      <div class="sim" part="sim">
        ${head('A hidden layer', 'Two inputs, two hidden neurons, one output', transport({ reset: 'Start again' }))}
        <div class="goals" role="group" aria-label="What the network should do">
          ${GOALS.map((g) => `<button type="button" data-goal="${g.id}" aria-pressed="false">${g.name}</button>`).join('')}
        </div>
        <p class="caption"></p>
        <figure><canvas class="netview" role="img"></canvas></figure>
        <div class="lower" style="margin-top: var(--sim-gap)">
          <div class="maps">
            <div><h4>What comes in <small>The four situations, and the borders of H1 and H2</small></h4><figure><canvas class="map-in" role="img"></canvas></figure></div>
            <div><h4>What the output sees <small>The same four, after the hidden layer</small></h4><figure><canvas class="map-hid" role="img"></canvas></figure></div>
          </div>
          <div>
            <table>
              <thead><tr><th scope="col">A, B</th><th scope="col">H1</th><th scope="col">H2</th><th scope="col">Output</th><th scope="col">Wanted</th></tr></thead>
              <tbody>${ROWS.map((r, i) => `<tr data-row="${i}"><td><button type="button" aria-label="${r[0]}, ${r[1]}: set A to ${r[0]} and B to ${r[1]}">${r[0]}, ${r[1]}</button></td><td class="h1"></td><td class="h2"></td><td class="o"></td><td class="w"></td></tr>`).join('')}</tbody>
            </table>
            <p class="result" aria-live="polite"></p>
            <div class="row"><button class="move" type="button">Watch the points move</button></div>
          </div>
        </div>
        <div class="controls" style="margin-top: var(--sim-gap)">
          ${box('h1', 'Hidden neuron H1', 'A', 'B')}
          ${box('h2', 'Hidden neuron H2', 'A', 'B')}
          ${box('out', 'Output', 'H1', 'H2')}
        </div>
        <div class="row recipes">${Object.entries(RECIPES).map(([k, r]) => `<button type="button" data-recipe="${k}">Show “${r.name}”</button>`).join('')}</div>
        ${footer([
          ['A', 'switch input A'],
          ['B', 'switch input B'],
          ['M', 'move the points'],
        ])}
      </div>`);
    this.netView = this.$('.netview') as HTMLCanvasElement;
    this.mapIn = this.$('.map-in') as HTMLCanvasElement;
    this.mapHid = this.$('.map-hid') as HTMLCanvasElement;
    this.load(XOR_PRESETS[this.getAttribute('preset') ?? ''] ?? XOR_PRESETS.start);
    const g = GOALS.find((x) => x.id === this.getAttribute('task'));
    if (g) this.task = g;
    const v = (this.getAttribute('net') ?? '').split(',').map(Number);
    if (v.length === 9 && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 3)) {
      UNITS.forEach((id, k) => (this.net[id] = { weights: [v[k * 3], v[k * 3 + 1]], threshold: v[k * 3 + 2] }));
    }
    this.wire();
    this.sync();
    if (!this.reducedMotion) this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = XOR_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    if (name !== 'start' && name !== 'same') this.startFold();
    this.render();
  }

  private load(p: XorPreset) {
    this.net = copy(p.network);
    this.task = p.task;
    this.input = [...p.input];
    this.note = '';
    this.solvedOnce = false;
    this.fold = 1;
    this.folding = 0;
  }

  private note = '';

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
    if (this.folding > 0) {
      this.folding = Math.max(0, this.folding - dt);
      this.fold = smoothstep(0, 1, 1 - Math.max(0, this.folding - 0.3) / 2);
    }
  }
  stepOnce(): void {
    this.t += 0.1;
  }
  reset(): void {
    this.load(XOR_PRESETS.start);
    this.sync();
  }

  private startFold() {
    if (this.reducedMotion) return;
    this.fold = 0;
    this.folding = 2.9;
    this.play();
  }

  // ---------- Controls ----------

  private set(fn: () => void) {
    this.note = '';
    fn();
    this.sync();
    this.render();
  }

  private wire() {
    this.wireTransport({
      a: () => this.set(() => (this.input[0] = 1 - this.input[0])),
      b: () => this.set(() => (this.input[1] = 1 - this.input[1])),
      m: () => this.startFold(),
    });
    for (const id of UNITS) {
      this.onRange(`${id}-a`, (v) => this.set(() => (this.net[id].weights[0] = v)));
      this.onRange(`${id}-b`, (v) => this.set(() => (this.net[id].weights[1] = v)));
      this.onRange(`${id}-t`, (v) => this.set(() => (this.net[id].threshold = v)));
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-goal]').forEach((b) => b.addEventListener('click', () => this.set(() => (this.task = GOALS.find((g) => g.id === b.dataset.goal)!))));
    this.root.querySelectorAll<HTMLElement>('[data-row] button').forEach((b, i) => b.addEventListener('click', () => this.set(() => (this.input = [...ROWS[i]]))));
    this.root.querySelectorAll<HTMLButtonElement>('[data-recipe]').forEach((b) =>
      b.addEventListener('click', () => {
        const r = RECIPES[b.dataset.recipe!];
        this.set(() => {
          this.net = copy(r.network);
          this.task = XOR;
        });
        this.note = r.how;
        this.sync();
        this.startFold();
      }),
    );
    this.on('.move', 'click', () => this.startFold());
    this.netView.addEventListener('click', (e) => {
      const r = this.netView.getBoundingClientRect();
      if ((e.clientX - r.left) / r.width < 0.25) this.set(() => {
        const k = (e.clientY - r.top) / r.height < 0.5 ? 0 : 1;
        this.input[k] = 1 - this.input[k];
      });
    });
    this.on('.png', 'click', () => this.savePng([this.netView, this.mapIn, this.mapHid], this.task.name, 'hidden-layer.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ task: this.task.id, net: UNITS.flatMap((id) => [...this.net[id].weights, this.net[id].threshold]).join(',') }));
  }

  private sync() {
    const { rows, right, solved } = scoreNetwork(this.net, this.task);
    this.root.querySelectorAll<HTMLButtonElement>('[data-goal]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.goal === this.task.id)));
    this.text('.caption', `${this.task.name}. ${this.task.story}`);
    for (const id of UNITS) {
      const u: Unit = this.net[id];
      this.setRange(`${id}-a`, u.weights[0], num(u.weights[0]));
      this.setRange(`${id}-b`, u.weights[1], num(u.weights[1]));
      this.setRange(`${id}-t`, u.threshold, num(u.threshold));
    }
    rows.forEach((r, i) => {
      const tr = this.$(`[data-row="${i}"]`);
      tr.classList.toggle('here', r.input[0] === this.input[0] && r.input[1] === this.input[1]);
      tr.querySelector('.h1')!.textContent = String(r.hidden[0]);
      tr.querySelector('.h2')!.textContent = String(r.hidden[1]);
      const ok = r.output === this.task.wants[i];
      tr.querySelector('.o')!.innerHTML = `${r.output} <span class="${ok ? 'g' : 'b'}">${ok ? '✓' : '✗'}</span>`;
      tr.querySelector('.w')!.textContent = String(this.task.wants[i]);
    });
    const v = hiddenVerdict(this.net, this.task);
    const tip = {
      mixed: 'For the output, two situations that need different answers look exactly the same. Change H1 or H2.',
      crossed: 'The hidden neurons only copy the inputs, so the corners are still crossed.',
      separable: 'The hidden layer has done its job: one line is now enough. Set the output neuron.',
    }[v];
    this.text('.result', solved ? `Four out of four. ${this.note}` : `${right} of 4 right. ${tip}`);
    this.$('.result').classList.toggle('solved', solved);
    if (solved && !this.solvedOnce) this.announce('Solved.', true);
    this.solvedOnce = solved;
    const now = run(this.net, this.input);
    this.netView.setAttribute(
      'aria-label',
      `A is ${now.input[0]}, B is ${now.input[1]}. H1 gets ${num(now.sums[0])} and ${now.hidden[0] ? 'fires' : 'is silent'}. H2 gets ${num(now.sums[1])} and ${now.hidden[1] ? 'fires' : 'is silent'}. The output gets ${num(now.sums[2])} and ${now.output ? 'fires' : 'is silent'}.`,
    );
    this.mapIn.setAttribute('aria-label', 'A map of the inputs A and B, with the four situations in the corners and one straight border for each hidden neuron.');
    this.mapHid.setAttribute('aria-label', `A map of the hidden neurons H1 and H2. ${rows.map((r) => `${r.input.join()} lies at ${r.hidden.join()}`).join('; ')}.`);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.netView) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    const f = fontsOf(this);
    this.drawNet(p, f);
    const here = this.input;
    {
      const { w, h } = fitCanvas(this.mapIn);
      const ctx = this.mapIn.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      const s = Math.min(w, h) - 42;
      plane(ctx, { x: 28, y: 10, s }, {
        units: [
          { unit: this.net.h1, colour: p.accent },
          { unit: this.net.h2, colour: p.good },
        ],
        corners: ROWS.map((r, i) => ({ x: r[0], y: r[1], want: this.task.wants[i], tag: `${r[0]},${r[1]}` })),
        here: [here[0], here[1]],
        labels: ['input A', 'input B'],
      }, p, f);
    }
    {
      const { w, h } = fitCanvas(this.mapHid);
      const ctx = this.mapHid.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      const s = Math.min(w, h) - 42;
      const rows = scoreNetwork(this.net, this.task).rows;
      const at = (i: number): [number, number] => {
        const from = ROWS[i];
        const to = rows[i].hidden;
        return [from[0] + (to[0] - from[0]) * this.fold, from[1] + (to[1] - from[1]) * this.fold];
      };
      // Situations that ended up at the same place share a label and sit side by side
      const corners: Corner[] = ROWS.map((_, i) => {
        const [x, y] = at(i);
        const mates = this.fold > 0.98 ? ROWS.map((_, j) => j).filter((j) => rows[j].hidden.join() === rows[i].hidden.join()) : [i];
        const k = mates.indexOf(i);
        return { x: x + (k - (mates.length - 1) / 2) * 0.15, y, want: this.task.wants[i], tag: k === 0 ? mates.map((j) => ROWS[j].join()).join(' ') : undefined };
      });
      const now = rows.findIndex((r) => r.input[0] === here[0] && r.input[1] === here[1]);
      plane(ctx, { x: 28, y: 10, s }, {
        units: this.fold > 0.6 ? [{ unit: this.net.out, colour: p.excite }] : [],
        corners,
        here: [corners[now].x, corners[now].y],
        labels: this.fold > 0.5 ? ['hidden neuron H1', 'hidden neuron H2'] : ['input A', 'input B'],
      }, p, f);
    }
  }

  private drawNet(p: NetPal, f: ReturnType<typeof fontsOf>) {
    const { w, h } = fitCanvas(this.netView);
    const ctx = this.netView.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const now = run(this.net, this.input);
    const r = Math.min(w * 0.05, h * 0.12);
    const R = r * 1.3;
    const A: [number, number, number] = [w * 0.1, h * 0.25, r];
    const B: [number, number, number] = [w * 0.1, h * 0.77, r];
    const H1: [number, number, number] = [w * 0.47, h * 0.25, R];
    const H2: [number, number, number] = [w * 0.47, h * 0.77, R];
    const O: [number, number, number] = [w * 0.8, h * 0.5, R];
    const on = (x: number) => x === 1;
    link(ctx, A, H1, this.net.h1.weights[0], on(now.input[0]), this.t, p, f, { at: 0.5 });
    link(ctx, B, H1, this.net.h1.weights[1], on(now.input[1]), this.t, p, f, { at: 0.24 });
    link(ctx, A, H2, this.net.h2.weights[0], on(now.input[0]), this.t, p, f, { at: 0.24 });
    link(ctx, B, H2, this.net.h2.weights[1], on(now.input[1]), this.t, p, f, { at: 0.5 });
    link(ctx, H1, O, this.net.out.weights[0], on(now.hidden[0]), this.t, p, f, { at: 0.45 });
    link(ctx, H2, O, this.net.out.weights[1], on(now.hidden[1]), this.t, p, f, { at: 0.45 });
    ctx.strokeStyle = now.output ? p.excite : p.membrane;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(O[0] + R, O[1]);
    ctx.lineTo(w * 0.985, O[1]);
    ctx.stroke();
    node(ctx, ...A, { on: on(now.input[0]), text: String(now.input[0]), label: 'A' }, p, f);
    node(ctx, ...B, { on: on(now.input[1]), text: String(now.input[1]), label: 'B' }, p, f);
    node(ctx, ...H1, { on: on(now.hidden[0]), text: num(now.sums[0]), label: 'H1', below: `threshold ${num(this.net.h1.threshold)}` }, p, f);
    node(ctx, ...H2, { on: on(now.hidden[1]), text: num(now.sums[1]), label: 'H2', below: `threshold ${num(this.net.h2.threshold)}` }, p, f);
    node(ctx, ...O, { on: on(now.output), text: num(now.sums[2]), label: 'Output', below: `threshold ${num(this.net.out.threshold)}` }, p, f);
    ctx.fillStyle = now.output ? p.text : p.muted;
    ctx.font = `700 14px ${f.body}`;
    ctx.textAlign = 'right';
    ctx.fillText(now.output ? 'fires' : 'silent', w * 0.985, O[1] - 12);
    ctx.textAlign = 'left';
  }
}

if (!customElements.get('nc-xor')) customElements.define('nc-xor', XorElement);
