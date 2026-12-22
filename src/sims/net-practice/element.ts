import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette } from '../shared/canvas';
import { head, seg } from '../shared/kit';
import { NET_PALETTE, fontsOf, link, node, type NetPal } from '../shared/net-draw';
import { num } from '../shared/unit';
import { LEVELS, makeProblem, parse, solve, type Level, type Problem, type Step } from './model';

/**
 * <nc-net-practice>: an endless supply of small networks to work out by hand, with checking and
 * worked solutions.
 *
 * Attributes: preset (one | three | hidden), level, seed, present, lab-href.
 */

export const PRACTICE_PRESETS: Record<string, { level: Level }> = {
  one: { level: 'one' },
  three: { level: 'three' },
  hidden: { level: 'hidden' },
};

export class NetPracticeElement extends SimElement {
  private level: Level = 'one';
  private problem!: Problem;
  private steps: Step[] = [];
  /** Units whose value is shown in the drawing */
  private known: boolean[] = [];
  private solved = 0;
  private counted = false;
  private canvas!: HTMLCanvasElement;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .board { display: grid; gap: var(--sim-gap); margin-top: 0.7rem; }
        @container (min-width: 760px) { .board { grid-template-columns: 1.25fr 1fr; align-items: start; } }
        .pic { aspect-ratio: 16 / 9.5; }
        form { display: grid; gap: 0.7rem; }
        .step { border: 1px solid var(--border); border-radius: var(--radius); padding: 0.55rem 0.8rem 0.7rem; display: grid; gap: 0.45rem; }
        .step h4 { margin: 0; font: 700 1em var(--font-display); }
        .step .line { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.9rem; }
        .step label.sum { display: inline-flex; align-items: center; gap: 0.5rem; }
        .step input[type='text'] { width: 5.2rem; min-height: 2.3rem; border-radius: var(--radius-s); border: 1px solid var(--border-strong); background: var(--bg); padding: 0.2rem 0.6rem; font-family: var(--font-mono); }
        .step .seg { margin: 0; }
        .step .fb { margin: 0; font-size: 0.93em; }
        .step .fb.good { color: var(--good); font-weight: 600; }
        .step .fb.bad { color: var(--bad); font-weight: 600; }
        .work { font-family: var(--font-mono); font-size: 0.86em; margin: 0; color: var(--text); overflow-wrap: anywhere; }
        .score { margin: 0; color: var(--text-muted); font-size: 0.92em; }
      </style>
      <div class="sim" part="sim">
        ${head('Practice: work it out', 'A new network every time. Paper and a pen are enough.', `<div class="transport"><button class="next primary" type="button">New problem</button></div>`)}
        ${seg('level', 'Kind of problem', Object.entries(LEVELS) as [string, string][])}
        <div class="board">
          <figure><canvas class="pic" role="img"></canvas><figcaption>Rule: a neuron fires (1) if its sum is at least its threshold. Otherwise it is silent (0).</figcaption></figure>
          <form novalidate>
            <div class="steps"></div>
            <div class="row" style="margin: 0"><button class="primary" type="submit">Check</button><button class="show" type="button">Show the solution</button><button class="link" type="button">Copy link</button></div>
            <p class="score" aria-live="polite"></p>
          </form>
        </div>
      </div>`);
    this.canvas = this.$('.pic') as HTMLCanvasElement;
    const p = PRACTICE_PRESETS[this.getAttribute('level') ?? ''] ?? PRACTICE_PRESETS[this.getAttribute('preset') ?? ''] ?? PRACTICE_PRESETS.one;
    this.level = p.level;
    this.wire();
    this.fresh(this.numAttr('seed', 1, 99999, 0) || undefined);
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = PRACTICE_PRESETS[name];
    if (!p) return;
    this.level = p.level;
    this.fresh();
  }

  private fresh(seed = 1 + Math.floor(Math.random() * 99998)) {
    this.problem = makeProblem(this.level, seed);
    this.steps = solve(this.problem);
    this.known = this.steps.map(() => false);
    this.counted = false;
    this.setRadio('level', this.level);
    const what = (s: Step) => (s.name === 'N' ? 'The neuron' : s.name === 'Output' ? 'The output neuron' : `Hidden neuron ${s.name}`);
    this.$('.steps').innerHTML = this.steps
      .map(
        (s, i) => `<div class="step" data-i="${i}" ${i ? 'style="margin-top: 0.6rem"' : ''}>
          <h4>${what(s)}</h4>
          <div class="line">
            <label class="sum">Sum <input type="text" inputmode="text" autocomplete="off" class="in-${i}" /></label>
            ${seg(`f-${i}`, `${what(s)} fires or is silent`, [['1', 'fires'], ['0', 'silent']])}
          </div>
          <p class="fb" aria-live="polite" hidden></p>
          <p class="work" hidden></p>
        </div>`,
      )
      .join('');
    this.syncScore();
    this.describe();
    this.render();
  }

  // ---------- Contract ----------

  protected tick(): void {}
  stepOnce(): void {}
  reset(): void {
    this.fresh();
  }

  // ---------- Controls ----------

  private wire() {
    this.on('.next', 'click', () => {
      this.fresh();
      (this.$('.in-0') as HTMLInputElement).focus();
    });
    this.onRadio('level', (v) => {
      this.level = v as Level;
      this.fresh();
    });
    this.on('form', 'submit', (e) => {
      e.preventDefault();
      this.check();
    });
    this.on('.show', 'click', () => {
      this.counted = true;
      this.steps.forEach((s, i) => {
        this.known[i] = true;
        this.feedback(i, '', '');
        this.showWork(i, s);
      });
      this.describe();
      this.render();
    });
    this.on('.link', 'click', () => void this.copyLinkWith({ level: this.level, seed: String(this.problem.seed) }));
  }

  private feedback(i: number, mood: '' | 'good' | 'bad', text: string) {
    const fb = this.$(`[data-i="${i}"] .fb`);
    fb.hidden = !text;
    fb.className = `fb ${mood}`;
    fb.textContent = text;
  }

  private showWork(i: number, s: Step) {
    const w = this.$(`[data-i="${i}"] .work`);
    w.hidden = false;
    const terms = s.weights.map((x, k) => `${num(x)} × ${s.from[k]}`).join(' + ');
    w.textContent = `${terms} = ${num(s.sum)}. ${num(s.sum)} is ${s.fires ? 'at least' : 'less than'} ${num(s.threshold)}, so it ${s.fires ? 'fires: 1' : 'is silent: 0'}.`;
  }

  private check() {
    let all = true;
    this.steps.forEach((s, i) => {
      const typed = parse((this.$(`.in-${i}`) as HTMLInputElement).value);
      const radio = this.root.querySelector<HTMLInputElement>(`input[name="f-${i}"]:checked`);
      const sumOk = typed !== null && Math.abs(typed - s.sum) < 0.005;
      const fireOk = radio !== null && Number(radio.value) === s.fires;
      if (sumOk && fireOk) {
        this.feedback(i, 'good', 'Right.');
        this.known[i] = true;
        return;
      }
      all = false;
      const parts: string[] = [];
      if (typed === null) parts.push('Type the sum as a number, such as 0.7.');
      else if (!sumOk) {
        const noZero = s.weights.reduce((a, w) => a + w, 0);
        parts.push(Math.abs(typed - noZero) < 0.005 && s.from.includes(0) ? 'Leave out the inputs that are silent: they add nothing.' : 'Check the sum again: weight times input, for every connection.');
      } else parts.push('The sum is right.');
      if (!radio) parts.push('Does it fire?');
      else if (!fireOk) parts.push(sumOk ? 'But compare it with the threshold again.' : '');
      this.feedback(i, 'bad', parts.filter(Boolean).join(' '));
    });
    if (all && !this.counted) {
      this.counted = true;
      this.solved++;
    }
    this.syncScore(all);
    this.describe();
    this.render();
  }

  private syncScore(all = false) {
    this.text('.score', all ? `All correct. Problems solved: ${this.solved}.` : this.solved ? `Problems solved: ${this.solved}.` : '');
  }

  private describe() {
    const names = ['A', 'B', 'C'];
    const ins = this.problem.inputs.map((x, i) => `${names[i]} is ${x}`).join(', ');
    const parts = this.steps.map((s) => {
      const from = s.name === 'Output' ? ['H1', 'H2'] : names;
      return `${s.name === 'N' ? 'The neuron' : s.name} has weights ${s.weights.map((w, i) => `${num(w)} from ${from[i]}`).join(', ')} and threshold ${num(s.threshold)}`;
    });
    this.canvas.setAttribute('aria-label', `Inputs: ${ins}. ${parts.join('. ')}.`);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.canvas || !this.problem) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    const f = fontsOf(this);
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const { inputs, units, level } = this.problem;
    const r = Math.min(w * 0.055, h * 0.095);
    const R = r * 1.35;
    const x0 = w * 0.12;
    const ys = inputs.length === 3 ? [0.2, 0.5, 0.8] : [0.27, 0.74];
    const ins = inputs.map((_, i): [number, number, number] => [x0, h * ys[i], r]);
    const names = ['A', 'B', 'C'];
    const show = (i: number) => (this.known[i] ? num(this.steps[i].sum) : '?');
    const lit = (i: number) => this.known[i] && this.steps[i].fires === 1;
    if (level !== 'hidden') {
      const O: [number, number, number] = [w * 0.66, h * 0.5, R * 1.15];
      ins.forEach((a, i) => link(ctx, a, O, units[0].weights[i], false, 0, p, f, { at: 0.42 }));
      this.axon(ctx, O, w, lit(0), p);
      ins.forEach((a, i) => node(ctx, ...a, { on: inputs[i] === 1, text: String(inputs[i]), label: names[i] }, p, f));
      node(ctx, ...O, { on: lit(0), text: show(0), below: `threshold ${num(units[0].threshold)}` }, p, f);
      return;
    }
    const H: [number, number, number][] = [
      [w * 0.47, h * 0.24, R],
      [w * 0.47, h * 0.74, R],
    ];
    const O: [number, number, number] = [w * 0.8, h * 0.49, R];
    H.forEach((b, k) => ins.forEach((a, i) => link(ctx, a, b, units[k].weights[i], false, 0, p, f, { at: i === k ? 0.52 : 0.24 })));
    H.forEach((a, k) => link(ctx, a, O, units[2].weights[k], false, 0, p, f, { at: 0.45 }));
    this.axon(ctx, O, w, lit(2), p);
    ins.forEach((a, i) => node(ctx, ...a, { on: inputs[i] === 1, text: String(inputs[i]), label: names[i] }, p, f));
    H.forEach((b, k) => node(ctx, ...b, { on: lit(k), text: show(k), label: `H${k + 1}`, below: `threshold ${num(units[k].threshold)}` }, p, f));
    node(ctx, ...O, { on: lit(2), text: show(2), label: 'Output', below: `threshold ${num(units[2].threshold)}` }, p, f);
  }

  private axon(ctx: CanvasRenderingContext2D, o: [number, number, number], w: number, on: boolean, p: NetPal) {
    ctx.strokeStyle = on ? p.excite : p.membrane;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(o[0] + o[2], o[1]);
    ctx.lineTo(w * 0.985, o[1]);
    ctx.stroke();
  }
}

if (!customElements.get('nc-net-practice')) customElements.define('nc-net-practice', NetPracticeElement);
