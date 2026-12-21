import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { clamp, footer, head, slider } from '../shared/kit';
import { CELLS, GOALS, N, PATTERNS, decode, encode, fires, judge, sum, weightsFor, type Goal, type Weight } from './model';

/**
 * <nc-detector>: a neuron that looks at 25 points of light. Paint its weights, set its threshold,
 * and find out which of ten pictures make it fire.
 *
 * Attributes: preset, weights (25 letters p, n or 0), threshold, goal, picture, present, lab-href.
 */

interface DetectorPreset {
  weights: Parameters<typeof weightsFor>[0];
  threshold: number;
  picture: string;
  goal: string;
}

export const DETECTOR_PRESETS: Record<string, DetectorPreset> = {
  start: { weights: 'upright-plain', threshold: 5, picture: 'upright', goal: 'upright' },
  greedy: { weights: 'upright-plain', threshold: 5, picture: 'full', goal: 'upright' },
  sharp: { weights: 'upright', threshold: 5, picture: 'plus', goal: 'upright' },
  careless: { weights: 'upright', threshold: 1, picture: 'dot', goal: 'upright' },
  gap: { weights: 'upright', threshold: 5, picture: 'broken', goal: 'sloppy' },
  empty: { weights: 'none', threshold: 5, picture: 'rising', goal: 'rising' },
  plus: { weights: 'none', threshold: 5, picture: 'plus', goal: 'plus' },
};

const SYMBOL = { '1': '+', '0': '', '-1': '−' } as const;
const WORD = { '1': 'excites', '0': 'not connected', '-1': 'inhibits' } as const;

export class DetectorElement extends SimElement {
  private weights: Weight[] = weightsFor('none');
  private light: boolean[] = new Array(CELLS).fill(false);
  private threshold = 5;
  private goal: Goal = GOALS[0];
  private canvas!: HTMLCanvasElement;
  private t = 0;
  private wasSolved = false;
  /** What a drag paints */
  private brush: Weight | boolean | null = null;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    const grid = (cls: string, label: string) =>
      `<div class="grid ${cls}" role="group" aria-label="${label}">${Array.from({ length: CELLS }, (_, i) => `<button type="button" data-i="${i}" tabindex="${i ? -1 : 0}"></button>`).join('')}</div>`;
    this.html(`
      <style>
        .bench { display: grid; gap: var(--sim-gap); }
        @container (min-width: 760px) { .bench { grid-template-columns: 1fr 1fr 1.35fr; align-items: start; } }
        @container (max-width: 759px) { .bench { grid-template-columns: 1fr 1fr; } .bench .cell { grid-column: 1 / -1; } }
        .bench h4 { margin: 0 0 0.4rem; font: 700 1em var(--font-display); }
        .bench h4 small { display: block; font: 400 0.82em var(--font-body); color: var(--text-muted); min-height: 2.6em; }
        .grid { display: grid; grid-template-columns: repeat(${N}, 1fr); gap: 4px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .grid button { min-width: 0; min-height: 0; width: 100%; aspect-ratio: 1; padding: 0; border-radius: 6px; font: 700 1.2em var(--font-mono); line-height: 1; }
        .light button { background: var(--bg); }
        .light button[aria-pressed='true'] { background: #ffc93c; border-color: #e0a100; box-shadow: 0 0 12px rgba(255, 201, 60, 0.55); }
        .weights button { background: var(--bg); }
        .weights button[data-w='1'] { background: color-mix(in srgb, var(--excite) 26%, var(--bg)); border-color: var(--excite); color: var(--text); }
        .weights button[data-w='-1'] { background: color-mix(in srgb, var(--inhibit) 28%, var(--bg)); border-color: var(--inhibit); color: var(--text); }
        .weights button.hot { box-shadow: inset 0 0 0 3px #ffc93c; }
        .cell canvas { aspect-ratio: 16 / 10; }
        .sum { font-family: var(--font-mono); font-size: 0.92em; margin: 0.5rem 0 0; }
        .goals { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
        .goals select { flex: 1 1 14rem; min-width: 0; max-width: 100%; }
        .tests { display: grid; grid-template-columns: repeat(auto-fill, minmax(6.2rem, 1fr)); gap: 0.45rem; margin-top: 0.7rem; }
        .tests button { flex-direction: column; gap: 0.25rem; padding: 0.45rem 0.35rem; border-radius: var(--radius); white-space: normal; font-weight: 400; font-size: 0.8em; line-height: 1.25; }
        .tests .mini { display: grid; grid-template-columns: repeat(${N}, 7px); gap: 2px; }
        .tests .mini i { width: 7px; height: 7px; border-radius: 2px; background: var(--surface-3); }
        .tests .mini i.on { background: #ffc93c; box-shadow: 0 0 0 1px #b98500; }
        .tests .res { font-weight: 700; }
        .tests .right .res { color: var(--good); }
        .tests .wrong .res { color: var(--bad); }
        .result { margin: 0.7rem 0 0; font-weight: 600; }
        .result.solved { color: var(--good); }
        .hint { margin: 0.4rem 0 0; }
      </style>
      <div class="sim" part="sim">
        ${head('Build a detector', 'One neuron, 25 points of light', `<div class="transport"><button class="clear" type="button">Clear the weights</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>`)}
        <div class="bench">
          <div>
            <h4>1. The light <small>Click or drag to switch points on and off</small></h4>
            ${grid('light', 'Points of light')}
          </div>
          <div>
            <h4>2. The weights <small>Click to change: + excites, − inhibits, empty does nothing</small></h4>
            ${grid('weights', 'Weights')}
          </div>
          <div class="cell">
            <h4>3. The neuron <small>It fires if the sum reaches the threshold</small></h4>
            <figure><canvas class="view" role="img"></canvas></figure>
            <p class="sum"></p>
            ${slider('threshold', 'Threshold', 1, 10, 1)}
          </div>
        </div>
        <fieldset style="margin-top: var(--sim-gap)">
          <legend>Test it with ten pictures</legend>
          <div class="goals"><label for="goal-pick">This neuron should detect</label>
            <select id="goal-pick" class="goal">${GOALS.map((g) => `<option value="${g.id}">${g.name}</option>`).join('')}</select>
          </div>
          <div class="tests">
            ${PATTERNS.map((p) => `<button type="button" data-p="${p.id}"><span class="mini" aria-hidden="true">${p.light.map((l) => `<i${l ? ' class="on"' : ''}></i>`).join('')}</span><span>${p.name}</span><span class="res"></span></button>`).join('')}
          </div>
          <p class="result" aria-live="polite"></p>
          <div class="row"><button class="tip" type="button">Give me a hint</button></div>
          <p class="note hint" hidden></p>
        </fieldset>
        ${footer([
          ['Arrows', 'move over a grid'],
          ['Enter', 'change a point'],
        ])}
      </div>`);
    this.canvas = this.$('.view') as HTMLCanvasElement;
    this.load(DETECTOR_PRESETS[this.getAttribute('preset') ?? ''] ?? DETECTOR_PRESETS.start);
    const w = decode(this.getAttribute('weights'));
    if (w) this.weights = w;
    this.threshold = this.numAttr('threshold', 1, 10, this.threshold);
    const g = GOALS.find((x) => x.id === this.getAttribute('goal'));
    if (g) this.goal = g;
    const pic = PATTERNS.find((p) => p.id === this.getAttribute('picture'));
    if (pic) this.light = [...pic.light];
    this.wire();
    this.sync();
    if (!this.reducedMotion) this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = DETECTOR_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    this.render();
  }

  private load(p: DetectorPreset) {
    this.weights = weightsFor(p.weights);
    this.threshold = p.threshold;
    this.light = [...PATTERNS.find((x) => x.id === p.picture)!.light];
    this.goal = GOALS.find((g) => g.id === p.goal)!;
    this.wasSolved = false;
    this.$('.hint').hidden = true;
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
  }
  stepOnce(): void {
    this.t += 0.05;
  }
  reset(): void {
    this.load(DETECTOR_PRESETS[this.getAttribute('preset') ?? ''] ?? DETECTOR_PRESETS.start);
    this.sync();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport();
    this.wireGrid('.light', (i, start) => {
      if (start) this.brush = !this.light[i];
      this.light[i] = this.brush as boolean;
    });
    this.wireGrid('.weights', (i, start) => {
      if (start) this.brush = this.weights[i] === 0 ? 1 : this.weights[i] === 1 ? -1 : 0;
      this.weights[i] = this.brush as Weight;
    });
    this.onRange('threshold', (v) => {
      this.threshold = v;
      this.sync();
      this.render();
    });
    this.on('.clear', 'click', () => {
      this.weights = weightsFor('none');
      this.sync();
      this.render();
    });
    this.on('.goal', 'change', (e) => {
      this.goal = GOALS.find((g) => g.id === (e.target as HTMLSelectElement).value)!;
      this.wasSolved = false;
      this.$('.hint').hidden = true;
      this.sync();
    });
    this.on('.tip', 'click', () => {
      this.$('.hint').hidden = false;
      this.text('.hint', this.goal.hint);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-p]').forEach((b) =>
      b.addEventListener('click', () => {
        this.light = [...PATTERNS.find((p) => p.id === b.dataset.p)!.light];
        this.sync();
        this.render();
      }),
    );
    this.on('.png', 'click', () => this.savePng([this.canvas], `A neuron for: ${this.goal.name.toLowerCase()}`, 'detector.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ weights: encode(this.weights), threshold: String(this.threshold), goal: this.goal.id }));
  }

  /** Painting with the pointer, and arrow keys with one tab stop per grid. */
  private wireGrid(sel: string, paint: (i: number, start: boolean) => void) {
    const grid = this.$(sel);
    const cells = [...grid.querySelectorAll<HTMLButtonElement>('button')];
    const act = (i: number, start: boolean) => {
      paint(i, start);
      this.sync();
      this.render();
    };
    let painting = false;
    let last = -1;
    grid.addEventListener('pointerdown', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!b) return;
      painting = true;
      last = Number(b.dataset.i);
      act(last, true);
    });
    grid.addEventListener('pointermove', (e) => {
      if (!painting) return;
      const b = this.root.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>(`${sel} button`);
      const i = b ? Number(b.dataset.i) : -1;
      if (i < 0 || i === last) return;
      last = i;
      act(i, false);
    });
    const stop = () => (painting = false);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    grid.addEventListener('click', (e) => {
      // Pointer clicks were handled on pointerdown; this is for the keyboard.
      if ((e as MouseEvent).detail !== 0) return;
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (b) act(Number(b.dataset.i), true);
    });
    grid.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[(e as KeyboardEvent).key];
      if (!step) return;
      e.preventDefault();
      const i = cells.indexOf(this.root.activeElement as HTMLButtonElement);
      const j = i + step;
      if (j < 0 || j >= CELLS || (Math.abs(step) === 1 && Math.floor(i / N) !== Math.floor(j / N))) return;
      cells[i].tabIndex = -1;
      cells[j].tabIndex = 0;
      cells[j].focus();
    });
  }

  private sync() {
    const place = (i: number) => `row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`;
    this.root.querySelectorAll<HTMLButtonElement>('.light button').forEach((b, i) => {
      b.setAttribute('aria-pressed', String(this.light[i]));
      b.setAttribute('aria-label', `Light, ${place(i)}`);
    });
    this.root.querySelectorAll<HTMLButtonElement>('.weights button').forEach((b, i) => {
      const k = String(this.weights[i]) as keyof typeof SYMBOL;
      b.dataset.w = k;
      if (b.textContent !== SYMBOL[k]) b.textContent = SYMBOL[k];
      b.setAttribute('aria-label', `Weight, ${place(i)}: ${WORD[k]}`);
      b.classList.toggle('hot', this.light[i] && this.weights[i] !== 0);
    });
    this.setRange('threshold', this.threshold, String(this.threshold));
    (this.$('.goal') as HTMLSelectElement).value = this.goal.id;
    const s = sum(this.weights, this.light);
    const yes = fires(this.weights, this.threshold, this.light);
    this.text('.sum', `${s.excitation} − ${s.inhibition} = ${s.total}, ${yes ? 'at or above' : 'below'} ${this.threshold}: ${yes ? 'it fires' : 'silent'}`);
    this.canvas.setAttribute('aria-label', `A neuron. Excitation ${s.excitation}, inhibition ${s.inhibition}, sum ${s.total}, threshold ${this.threshold}. It ${yes ? 'fires' : 'stays silent'}.`);
    const j = judge(this.weights, this.threshold, this.goal);
    for (const r of j.rows) {
      const b = this.$(`[data-p="${r.pattern.id}"]`);
      b.classList.toggle('right', r.right);
      b.classList.toggle('wrong', !r.right);
      b.querySelector('.res')!.textContent = `${r.fires ? 'fires' : 'silent'} ${r.right ? '✓' : '✗'}`;
    }
    this.text('.result', j.solved ? 'Ten out of ten. This neuron is a detector.' : `${j.right} out of 10 right.`);
    this.$('.result').classList.toggle('solved', j.solved);
    if (j.solved && !this.wasSolved) this.announce('Solved. The neuron gives the right answer for all ten pictures.', true);
    this.wasSolved = j.solved;
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.canvas) return;
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    const p = readPalette(this, { text: '--text', muted: '--text-muted', excite: '--excite', inhibit: '--inhibit', membrane: '--membrane', edge: '--membrane-edge', warn: '--warn', line: '--border-strong', trace: '--trace' });
    ctx.clearRect(0, 0, w, h);
    const s = sum(this.weights, this.light);
    const yes = s.total >= this.threshold;
    const css = getComputedStyle(this);
    const px = clamp(w * 0.036, 11, 15);
    ctx.lineCap = 'round';

    // Dendrites from the weights grid, one bundle per row
    const cx = w * 0.4;
    const cy = h * 0.42;
    const R = h * 0.17;
    for (let r = 0; r < N; r++) {
      const y = h * (0.1 + 0.16 * r);
      let e = 0;
      let i2 = 0;
      for (let c = 0; c < N; c++) {
        const k = r * N + c;
        if (this.light[k] && this.weights[k] > 0) e++;
        if (this.light[k] && this.weights[k] < 0) i2++;
      }
      ctx.strokeStyle = p.membrane;
      ctx.lineWidth = h * 0.022;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.16, y, w * 0.18, cy, cx, cy);
      ctx.stroke();
      // Pulses along the dendrite, one colour for each kind of input
      const pulse = (n: number, colour: string, phase: number) => {
        for (let q = 0; q < n; q++) {
          const u = (this.t * 0.9 + phase + q * 0.19) % 1;
          const m = 1 - u;
          const x = 3 * m * m * u * w * 0.16 + 3 * m * u * u * w * 0.18 + u * u * u * (cx - R * 0.6);
          const yy = m * m * m * y + 3 * m * m * u * y + 3 * m * u * u * cy + u * u * u * cy;
          ctx.fillStyle = colour;
          ctx.beginPath();
          ctx.arc(x, yy, h * 0.017, 0, Math.PI * 2);
          ctx.fill();
        }
      };
      pulse(e, p.excite, r * 0.13);
      pulse(i2, p.inhibit, r * 0.13 + 0.09);
    }
    // Axon
    ctx.strokeStyle = p.membrane;
    ctx.lineWidth = h * 0.04;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();
    if (yes) {
      const rate = 1.6 + 0.35 * Math.min(5, s.total - this.threshold);
      for (let k = 0; k < 4; k++) {
        const u = ((this.t * rate * 0.5 + k / 4) % 1) * 1.1;
        const x = cx + R + (w - cx - R) * u;
        const g = ctx.createRadialGradient(x, cy, 0, x, cy, h * 0.07);
        g.addColorStop(0, p.excite);
        g.addColorStop(1, withAlpha(p.excite, 0));
        ctx.fillStyle = g;
        ctx.fillRect(x - h * 0.07, cy - h * 0.07, h * 0.14, h * 0.14);
      }
    }
    // Cell body
    ctx.fillStyle = p.membrane;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = yes ? withAlpha(p.excite, 0.55 + 0.35 * Math.sin(this.t * 14) ** 2) : withAlpha(p.edge, 0.25);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.86, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14100a';
    ctx.font = `700 ${R * 0.8}px ${css.getPropertyValue('--font-mono')}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(s.total).replace('-', '−'), cx, cy + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${px}px ${css.getPropertyValue('--font-body')}`;
    ctx.fillStyle = yes ? p.text : p.muted;
    ctx.fillText(yes ? 'fires' : 'silent', cx + R + (w - cx - R) / 2, cy - h * 0.1);

    // Scale of the sum with the threshold
    const x0 = w * 0.07;
    const x1 = w * 0.93;
    const y = h * 0.89;
    const [lo, hi] = [-10, 10];
    const X = (v: number) => x0 + ((clamp(v, lo, hi) - lo) / (hi - lo)) * (x1 - x0);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.stroke();
    ctx.strokeStyle = s.total >= 0 ? p.excite : p.inhibit;
    ctx.lineWidth = h * 0.05;
    ctx.beginPath();
    ctx.moveTo(X(0), y);
    ctx.lineTo(X(s.total), y);
    ctx.stroke();
    ctx.strokeStyle = p.warn;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X(this.threshold - 0.5), y - h * 0.06);
    ctx.lineTo(X(this.threshold - 0.5), y + h * 0.06);
    ctx.stroke();
    ctx.font = `400 ${px * 0.92}px ${css.getPropertyValue('--font-body')}`;
    ctx.fillStyle = p.muted;
    ctx.fillText('0', X(0), y - h * 0.045);
    ctx.fillStyle = p.warn;
    ctx.fillText('threshold', clamp(X(this.threshold - 0.5), x0 + px * 2.5, x1 - px * 2), y - h * 0.08);
    ctx.textAlign = 'left';
  }
}

if (!customElements.get('nc-detector')) customElements.define('nc-detector', DetectorElement);
