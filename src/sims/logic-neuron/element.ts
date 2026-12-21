import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette } from '../shared/canvas';
import { footer, head, slider, transport } from '../shared/kit';
import { NET_PALETTE, fontsOf, link, node, plane, type NetPal } from '../shared/net-draw';
import { ROWS, TASKS, fire, net, num, type Task, type Unit } from '../shared/unit';
import { SOLUTIONS, nameOf, score, search } from './model';

/**
 * <nc-logic-neuron>: one neuron with two inputs. Set two weights and a threshold so that it computes
 * AND, OR, NOT and more, and see the decision as a straight line on a map of the two inputs.
 *
 * Attributes: preset, task, wa, wb, threshold, present, lab-href.
 */

interface LogicPreset {
  task: string;
  unit: Unit;
  input: [number, number];
}

const FLAT: Unit = { weights: [1, 1], threshold: 0.5 };

export const LOGIC_PRESETS: Record<string, LogicPreset> = {
  start: { task: 'and', unit: FLAT, input: [1, 0] },
  and: { task: 'and', unit: SOLUTIONS.and!, input: [1, 1] },
  or: { task: 'or', unit: { weights: [1, 1], threshold: 1.5 }, input: [1, 0] },
  not: { task: 'not', unit: { weights: [1, 0], threshold: 0.5 }, input: [0, 0] },
  'but-not': { task: 'but-not', unit: { weights: [1, 0], threshold: 0.5 }, input: [1, 1] },
  nand: { task: 'nand', unit: FLAT, input: [0, 0] },
  xor: { task: 'xor', unit: FLAT, input: [1, 1] },
};

export class LogicNeuronElement extends SimElement {
  private unit: Unit = { weights: [1, 1], threshold: 0.5 };
  private task: Task = TASKS[0];
  private input: [number, number] = [1, 0];
  private solved = new Set<string>();
  private t = 0;
  private netView!: HTMLCanvasElement;
  private map!: HTMLCanvasElement;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.netView) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .tasks { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.6rem; }
        .tasks button { min-height: 2.2rem; padding: 0.2rem 0.8rem; font-size: 0.93em; }
        .tasks button .ok { color: var(--good); }
        .two { display: grid; gap: var(--sim-gap); }
        @container (min-width: 720px) { .two { grid-template-columns: 1.5fr 1fr; } }
        .netview { aspect-ratio: 16 / 10.4; cursor: pointer; }
        .map { aspect-ratio: 1 / 1.05; cursor: pointer; }
        @container (min-width: 720px) { .map { aspect-ratio: auto; height: 100%; min-height: 16rem; } .two figure { min-height: 0; } }
        table { border-collapse: collapse; width: 100%; font-size: 0.95em; }
        th, td { padding: 0.3rem 0.5rem; text-align: center; border-bottom: 1px solid var(--border); }
        th { font-weight: 600; color: var(--text-muted); font-size: 0.88em; }
        td.s { font-family: var(--font-mono); }
        tr.here td, tr.here th { background: var(--accent-soft); }
        td button { min-height: 1.9rem; padding: 0.1rem 0.7rem; font-family: var(--font-mono); font-size: 0.95em; }
        td .g { color: var(--good); font-weight: 700; }
        td .b { color: var(--bad); font-weight: 700; }
        .result { margin: 0.6rem 0 0; font-weight: 600; min-height: 3em; }
        .result.solved { color: var(--good); }
      </style>
      <div class="sim" part="sim">
        ${head('Logic with one neuron', 'Two inputs, two weights, one threshold', transport({ reset: 'Start again' }))}
        <div class="tasks" role="group" aria-label="What the neuron should do">
          ${TASKS.map((t) => `<button type="button" data-task="${t.id}" aria-pressed="false">${t.name}<span class="ok" hidden>&nbsp;✓</span></button>`).join('')}
        </div>
        <p class="caption"></p>
        <div class="two">
          <figure><canvas class="netview" role="img"></canvas></figure>
          <figure><canvas class="map" role="img"></canvas></figure>
        </div>
        <div class="controls" style="margin-top: var(--sim-gap)">
          <fieldset>
            <legend>Set the neuron</legend>
            ${slider('wa', 'Weight of input A', -2, 2, 0.1)}
            ${slider('wb', 'Weight of input B', -2, 2, 0.1)}
            ${slider('th', 'Threshold', -3, 3, 0.1)}
          </fieldset>
          <fieldset>
            <legend>Truth table</legend>
            <table>
              <thead><tr><th scope="col">A, B</th><th scope="col">Sum</th><th scope="col">Neuron</th><th scope="col">Wanted</th></tr></thead>
              <tbody>${ROWS.map((r, i) => `<tr data-row="${i}"><td><button type="button" aria-label="${r[0]}, ${r[1]}: set A to ${r[0]} and B to ${r[1]}">${r[0]}, ${r[1]}</button></td><td class="s"></td><td class="o"></td><td class="w"></td></tr>`).join('')}</tbody>
            </table>
            <p class="result" aria-live="polite"></p>
            <div class="row"><button class="hint" type="button">Show a solution</button><button class="search" type="button">Let the computer try everything</button></div>
          </fieldset>
        </div>
        ${footer([
          ['A', 'switch input A'],
          ['B', 'switch input B'],
        ])}
      </div>`);
    this.netView = this.$('.netview') as HTMLCanvasElement;
    this.map = this.$('.map') as HTMLCanvasElement;
    this.load(LOGIC_PRESETS[this.getAttribute('preset') ?? ''] ?? LOGIC_PRESETS.start);
    const t = TASKS.find((x) => x.id === this.getAttribute('task'));
    if (t) this.task = t;
    this.unit.weights = [this.numAttr('wa', -2, 2, this.unit.weights[0]), this.numAttr('wb', -2, 2, this.unit.weights[1])];
    this.unit.threshold = this.numAttr('threshold', -3, 3, this.unit.threshold);
    this.wire();
    this.sync();
    if (!this.reducedMotion) this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = LOGIC_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    this.render();
  }

  private load(p: LogicPreset) {
    this.task = TASKS.find((t) => t.id === p.task)!;
    this.unit = { weights: [...p.unit.weights], threshold: p.unit.threshold };
    this.input = [...p.input];
    this.note = '';
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
  }
  stepOnce(): void {
    this.t += 0.1;
  }
  reset(): void {
    this.solved.clear();
    this.load(LOGIC_PRESETS.start);
    this.sync();
  }

  // ---------- Controls ----------

  private note = '';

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
    });
    this.onRange('wa', (v) => this.set(() => (this.unit.weights[0] = v)));
    this.onRange('wb', (v) => this.set(() => (this.unit.weights[1] = v)));
    this.onRange('th', (v) => this.set(() => (this.unit.threshold = v)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-task]').forEach((b) => b.addEventListener('click', () => this.set(() => (this.task = TASKS.find((t) => t.id === b.dataset.task)!))));
    this.root.querySelectorAll<HTMLElement>('[data-row] button').forEach((b, i) => b.addEventListener('click', () => this.set(() => (this.input = [...ROWS[i]]))));
    this.on('.hint', 'click', () => {
      const s = SOLUTIONS[this.task.id];
      if (s) this.set(() => (this.unit = { weights: [...s.weights], threshold: s.threshold }));
      else {
        this.note = 'There is nothing to show: no setting of these three sliders does it.';
        this.sync();
      }
    });
    this.on('.search', 'click', () => {
      const r = search(this.task);
      this.note = r.found
        ? `The computer tried ${r.tried.toLocaleString('en')} settings. ${r.found} of them work.`
        : `The computer tried ${r.tried.toLocaleString('en')} settings. Not one works. The best get ${r.best} of 4 right.`;
      this.sync();
    });
    this.netView.addEventListener('click', (e) => {
      const r = this.netView.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      if (x < 0.32) this.set(() => (this.input[y < 0.5 ? 0 : 1] = 1 - this.input[y < 0.5 ? 0 : 1]));
    });
    this.map.addEventListener('click', (e) => {
      const r = this.map.getBoundingClientRect();
      const b = this.mapBox(r.width, r.height);
      const x = (e.clientX - r.left - b.x) / b.s;
      const y = 1 - (e.clientY - r.top - b.y) / b.s;
      this.set(() => (this.input = [x > 0.5 ? 1 : 0, y > 0.5 ? 1 : 0]));
    });
    this.on('.png', 'click', () => this.savePng([this.netView, this.map], this.task.name, `neuron-${this.task.id}.png`));
    this.on('.link', 'click', () => void this.copyLinkWith({ task: this.task.id, wa: String(this.unit.weights[0]), wb: String(this.unit.weights[1]), threshold: String(this.unit.threshold) }));
  }

  private sync() {
    const { got, right, solved } = score(this.unit, this.task);
    if (solved && !this.solved.has(this.task.id)) {
      this.solved.add(this.task.id);
      this.announce(`Solved: ${this.task.name}.`, true);
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-task]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.task === this.task.id));
      (b.querySelector('.ok') as HTMLElement).hidden = !this.solved.has(b.dataset.task!);
    });
    this.text('.caption', `${this.task.name}. ${this.task.story}`);
    this.setRange('wa', this.unit.weights[0], num(this.unit.weights[0]));
    this.setRange('wb', this.unit.weights[1], num(this.unit.weights[1]));
    this.setRange('th', this.unit.threshold, num(this.unit.threshold));
    ROWS.forEach((r, i) => {
      const tr = this.$(`[data-row="${i}"]`);
      tr.classList.toggle('here', r[0] === this.input[0] && r[1] === this.input[1]);
      tr.querySelector('.s')!.textContent = num(net(this.unit.weights, r));
      const ok = got[i] === this.task.wants[i];
      tr.querySelector('.o')!.innerHTML = `${got[i] ? 'fires' : 'silent'} <span class="${ok ? 'g' : 'b'}">${ok ? '✓' : '✗'}</span>`;
      tr.querySelector('.w')!.textContent = this.task.wants[i] ? 'fires' : 'silent';
    });
    const now = nameOf(this.unit);
    const other = now && now.id !== this.task.id ? ` Right now it computes “${now.name}”.` : '';
    this.text('.result', this.note || (solved ? `Four out of four. This neuron computes “${this.task.name}”.` : `${right} of 4 right.${other}`));
    this.$('.result').classList.toggle('solved', solved && !this.note);
    const s = net(this.unit.weights, this.input);
    const on = fire(this.unit, this.input);
    this.netView.setAttribute('aria-label', `Input A is ${this.input[0] ? 'on' : 'off'}, input B is ${this.input[1] ? 'on' : 'off'}. The sum is ${num(s)}, the threshold ${num(this.unit.threshold)}. The neuron ${on ? 'fires' : 'is silent'}.`);
    this.map.setAttribute('aria-label', `A map of the two inputs with a straight border between firing and silence. ${right} of the 4 corners are on the right side.`);
  }

  // ---------- Drawing ----------

  private mapBox(w: number, h: number) {
    const s = Math.min(w - 44, h - 44);
    return { x: (w - s) / 2 + 8, y: Math.max(10, (h - s) / 2 - 8), s };
  }

  protected render(): void {
    if (!this.netView) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    const f = fontsOf(this);
    {
      const { w, h } = fitCanvas(this.netView);
      const ctx = this.netView.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      const r = Math.min(w * 0.062, h * 0.12);
      const A: [number, number, number] = [w * 0.14, h * 0.27, r];
      const B: [number, number, number] = [w * 0.14, h * 0.75, r];
      const R = r * 1.55;
      const O: [number, number, number] = [w * 0.6, h * 0.48, R];
      const s = net(this.unit.weights, this.input);
      const on = fire(this.unit, this.input) === 1;
      link(ctx, A, O, this.unit.weights[0], this.input[0] === 1, this.t, p, f);
      link(ctx, B, O, this.unit.weights[1], this.input[1] === 1, this.t, p, f);
      // Axon
      ctx.strokeStyle = on ? p.excite : p.membrane;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(O[0] + R, O[1]);
      ctx.lineTo(w * 0.97, O[1]);
      ctx.stroke();
      if (on) {
        for (let k = 0; k < 3; k++) {
          const u = (this.t * 0.9 + k / 3) % 1;
          ctx.fillStyle = p.text;
          ctx.beginPath();
          ctx.arc(O[0] + R + (w * 0.97 - O[0] - R) * u, O[1], 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      node(ctx, ...A, { on: this.input[0] === 1, text: String(this.input[0]), label: 'A' }, p, f);
      node(ctx, ...B, { on: this.input[1] === 1, text: String(this.input[1]), label: 'B' }, p, f);
      node(ctx, ...O, { on, text: num(s), label: 'sum', below: `threshold ${num(this.unit.threshold)}` }, p, f);
      ctx.fillStyle = on ? p.text : p.muted;
      ctx.font = `700 15px ${f.body}`;
      ctx.textAlign = 'center';
      ctx.fillText(on ? 'fires: 1' : 'silent: 0', (O[0] + R + w * 0.97) / 2, O[1] - 16);
      ctx.font = `400 12px ${f.body}`;
      ctx.fillStyle = p.muted;
      ctx.fillText('click to switch', w * 0.14, h - 8);
      ctx.textAlign = 'left';
    }
    {
      const { w, h } = fitCanvas(this.map);
      const ctx = this.map.getContext('2d')!;
      ctx.clearRect(0, 0, w, h);
      plane(
        ctx,
        this.mapBox(w, h),
        {
          units: [{ unit: this.unit, colour: p.accent }],
          corners: ROWS.map((r, i) => ({ x: r[0], y: r[1], want: this.task.wants[i], tag: `${r[0]},${r[1]}` })),
          here: [this.input[0], this.input[1]],
          labels: ['input A', 'input B'],
        },
        p,
        f,
      );
    }
  }
}

if (!customElements.get('nc-logic-neuron')) customElements.define('nc-logic-neuron', LogicNeuronElement);
