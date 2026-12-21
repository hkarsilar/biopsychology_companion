import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { clamp, footer, head, seg, toggle } from '../shared/kit';
import { NET_PALETTE, fontsOf, type NetPal } from '../shared/net-draw';
import { MATERIALS, METHODS, METHOD_IDS, ask, carries, clock, hide, trace, type Material, type Method, type Trial } from './model';

/**
 * <nc-black-boxes>: three closed machines that add two numbers. Ask them sums, measure how long
 * they need, and find out which method each of them uses before you open the lids.
 *
 * Attributes: preset, seed, material (neurons | marbles | chip), hurry, open, present, lab-href.
 */

interface BoxPreset {
  material: Material;
  hurry?: boolean;
  open?: boolean;
  axis?: Axis;
  trials?: number;
}

type Axis = 'smaller' | 'carries' | 'sum';
const AXES: Record<Axis, string> = { smaller: 'the smaller number', carries: 'the number of carries', sum: 'the answer' };

export const BOX_PRESETS: Record<string, BoxPreset> = {
  start: { material: 'neurons' },
  small: { material: 'neurons', axis: 'smaller', trials: 25 },
  carries: { material: 'neurons', axis: 'carries', trials: 25 },
  marbles: { material: 'marbles', axis: 'smaller', trials: 25, open: true },
  hurry: { material: 'neurons', hurry: true, axis: 'smaller', trials: 25 },
};

const BOXES = ['A', 'B', 'C'];

export class BlackBoxesElement extends SimElement {
  private seed = 1;
  private methods: Method[] = hide(1);
  private guess: (Method | '')[] = ['', '', ''];
  private material: Material = 'neurons';
  private hurry = false;
  private open = false;
  private axis: Axis = 'smaller';
  private a = 38;
  private b = 17;
  private trials: Trial[][] = [[], [], []];
  private shownBox = [true, true, true];
  private r = rng(1);
  private chart!: HTMLCanvasElement;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.chart) this.render();
  }

  protected build(): void {
    const box = (n: string, i: number) => `<section class="box" data-box="${i}" aria-label="Machine ${n}">
        <h4><svg viewBox="0 0 20 20" aria-hidden="true">${MARKS[i]}</svg>Machine ${n}</h4>
        <p class="answer">?</p><p class="time">no question yet</p>
        <label>I think it uses<select class="guess" data-g="${i}"><option value="">…</option>${METHOD_IDS.map((m) => `<option value="${m}">${METHODS[m].name}</option>`).join('')}</select></label>
        <p class="fb"></p>
        <div class="inside" hidden><p class="how"></p><p class="trace"></p></div>
      </section>`;
    this.html(`
      <style>
        .ask { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.8rem; }
        .ask input { width: 4.6rem; font: 700 1.3rem var(--font-mono); text-align: center; min-height: 2.75rem; border-radius: var(--radius); border: 1px solid var(--border-strong); background: var(--bg); color: var(--text); }
        .ask .plus { font: 700 1.5rem var(--font-mono); }
        .boxes { display: grid; gap: var(--sim-gap); }
        @container (min-width: 640px) { .boxes { grid-template-columns: repeat(3, 1fr); } }
        .box { border: 2px solid var(--border-strong); border-radius: var(--radius); padding: 0.75rem 0.9rem; background: var(--surface-2); }
        .box h4 { margin: 0; font: 700 1em var(--font-display); display: flex; align-items: center; gap: 0.45rem; }
        .box h4 svg { width: 1.1rem; height: 1.1rem; }
        .answer { margin: 0.35rem 0 0; font: 700 2rem/1.1 var(--font-mono); }
        .answer.wrong { color: var(--bad); }
        .time { margin: 0 0 0.55rem; font-family: var(--font-mono); color: var(--text-muted); }
        .box label { display: grid; gap: 0.25rem; font-size: 0.9em; }
        .box select { width: 100%; }
        .fb { margin: 0.4rem 0 0; font-weight: 700; min-height: 1.6em; }
        .fb.good { color: var(--good); }
        .fb.bad { color: var(--bad); }
        .inside { border-top: 1px solid var(--border-strong); margin-top: 0.3rem; padding-top: 0.55rem; font-size: 0.92em; }
        .inside p { margin: 0 0 0.45rem; }
        .trace { font-family: var(--font-mono); font-size: 0.9em; }
        .chart { aspect-ratio: 16 / 6.6; }
        @container (max-width: 560px) { .chart { aspect-ratio: 4 / 3.4; } }
        .axis { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: var(--sim-gap) 0 0.5rem; }
        .axis strong { font-family: var(--font-display); }
        .axis select { flex: 0 1 15rem; min-width: 0; }
        .mk-0 { fill: var(--accent); } .mk-1 { fill: var(--warn); } .mk-2 { fill: var(--good); }
        .verdict { min-height: 1.6em; margin: 0.6rem 0 0; font-weight: 600; }
      </style>
      <div class="sim" part="sim">
        ${head('Three closed boxes', 'All of them can add. But how do they do it?', `<div class="transport"><button class="new" type="button">Three new machines</button><button class="reset" type="button" aria-label="Throw the measurements away" title="Throw the measurements away">↺</button></div>`)}
        <form class="ask">
          <input class="a" type="text" inputmode="numeric" aria-label="First number, 0 to 99" maxlength="2" />
          <span class="plus" aria-hidden="true">+</span>
          <input class="b" type="text" inputmode="numeric" aria-label="Second number, 0 to 99" maxlength="2" />
          <button class="primary" type="submit">Ask all three</button>
          <button class="twenty" type="button">Ask 25 other sums</button>
        </form>
        <div class="boxes">${BOXES.map(box).join('')}</div>
        <div class="row"><button class="check primary" type="button">Check my guesses</button><button class="lid" type="button" aria-expanded="false">Open the boxes</button></div>
        <p class="verdict" aria-live="polite"></p>
        <div class="axis"><strong>Time needed, against</strong>
          <select class="ax" aria-label="What to put on the horizontal axis">${(Object.keys(AXES) as Axis[]).map((k) => `<option value="${k}">${AXES[k]}</option>`).join('')}</select>
          <span class="seg">${BOXES.map((n, i) => `<label><input type="checkbox" data-show="${i}" checked /><svg width="14" height="14" viewBox="0 0 20 20" aria-hidden="true">${MARKS[i]}</svg>${n}</label>`).join('')}</span>
        </div>
        <figure><canvas class="chart" role="img"></canvas></figure>
        <div class="controls" style="margin-top: var(--sim-gap)">
          <div><strong>What the machines are made of</strong>${seg('material', 'What the machines are made of', (Object.keys(MATERIALS) as Material[]).map((k) => [k, MATERIALS[k].name]))}</div>
          <div>${toggle('hurry', 'Put them under time pressure', 'They answer faster and make mistakes')}</div>
        </div>
        ${footer([['Enter', 'ask all three']])}
      </div>`);
    this.chart = this.$('.chart') as HTMLCanvasElement;
    const p = BOX_PRESETS[this.getAttribute('preset') ?? ''] ?? BOX_PRESETS.start;
    this.seed = this.numAttr('seed', 1, 9999, 1);
    const m = this.getAttribute('material') as Material;
    this.load({ ...p, material: m in MATERIALS ? m : p.material, hurry: this.hasAttribute('hurry') || p.hurry, open: this.hasAttribute('open') || p.open });
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = BOX_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    this.render();
  }

  private load(p: BoxPreset) {
    this.methods = hide(this.seed);
    this.r = rng(this.seed * 31 + 7);
    this.guess = ['', '', ''];
    this.material = p.material;
    this.hurry = p.hurry ?? false;
    this.open = p.open ?? false;
    this.axis = p.axis ?? 'smaller';
    this.trials = [[], [], []];
    this.shownBox = [true, true, true];
    this.checked = false;
    if (p.trials) this.many(p.trials);
  }

  private checked = false;

  // ---------- Contract (nothing here runs by itself) ----------

  protected tick(): void {}
  stepOnce(): void {}
  reset(): void {
    this.trials = [[], [], []];
    this.checked = false;
    this.sync();
  }

  private question(a: number, b: number) {
    this.a = a;
    this.b = b;
    this.methods.forEach((m, i) => {
      this.trials[i].push(ask(m, a, b, this.material, this.hurry, this.r));
      if (this.trials[i].length > 200) this.trials[i].shift();
    });
  }

  private many(n: number) {
    const pick = () => Math.floor(this.r() * (this.r() < 0.3 ? 10 : 100));
    for (let i = 0; i < n; i++) this.question(pick(), pick());
  }

  private change(fn: () => void) {
    fn();
    this.sync();
    this.render();
  }

  private wire() {
    this.wireTransport();
    this.on('.ask', 'submit', (e) => {
      e.preventDefault();
      const read = (sel: string) => {
        const v = Number((this.$(sel) as HTMLInputElement).value.trim());
        return Number.isInteger(v) ? clamp(v, 0, 99) : 0;
      };
      this.change(() => this.question(read('.a'), read('.b')));
      const t = this.trials.map((x, i) => `Machine ${BOXES[i]}: ${x[x.length - 1].answer} after ${clock(x[x.length - 1].time)}`);
      this.announce(t.join('. '), true);
    });
    this.on('.twenty', 'click', () => this.change(() => this.many(25)));
    this.on('.new', 'click', () =>
      this.change(() => {
        const old = this.methods.join();
        do this.seed = (this.seed % 9999) + 1;
        while (hide(this.seed).join() === old);
        this.load({ material: this.material, hurry: this.hurry, axis: this.axis });
      }),
    );
    this.root.querySelectorAll<HTMLSelectElement>('[data-g]').forEach((s) =>
      s.addEventListener('change', () => {
        this.guess[Number(s.dataset.g)] = s.value as Method | '';
        this.checked = false;
        this.sync();
      }),
    );
    this.on('.check', 'click', () => {
      this.checked = true;
      this.sync();
    });
    this.on('.lid', 'click', () => {
      this.open = !this.open;
      this.sync();
    });
    this.on('.ax', 'change', (e) => this.change(() => (this.axis = (e.target as HTMLSelectElement).value as Axis)));
    this.root.querySelectorAll<HTMLInputElement>('[data-show]').forEach((c) =>
      c.addEventListener('change', () => {
        this.shownBox[Number(c.dataset.show)] = c.checked;
        this.render();
      }),
    );
    // New material or time pressure: old and new measurements cannot be compared, so ask the same sums again.
    const again = () => {
      const sums = this.trials[0].map((t) => [t.a, t.b]);
      this.trials = [[], [], []];
      sums.forEach(([a, b]) => this.question(a, b));
    };
    this.onRadio('material', (v) =>
      this.change(() => {
        this.material = v as Material;
        again();
      }),
    );
    this.on('.hurry', 'change', (e) =>
      this.change(() => {
        this.hurry = (e.target as HTMLInputElement).checked;
        again();
      }),
    );
    this.on('.png', 'click', () => this.savePng([this.chart], `Time needed, against ${AXES[this.axis]}`, 'three-boxes.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ seed: String(this.seed), material: this.material, hurry: this.hurry }));
  }

  private sync() {
    (this.$('.a') as HTMLInputElement).value = String(this.a);
    (this.$('.b') as HTMLInputElement).value = String(this.b);
    (this.$('.ax') as HTMLSelectElement).value = this.axis;
    this.setRadio('material', this.material);
    this.setChecked('hurry', this.hurry);
    this.root.querySelectorAll<HTMLInputElement>('[data-show]').forEach((c, i) => (c.checked = this.shownBox[i]));
    let right = 0;
    BOXES.forEach((_, i) => {
      const el = this.$(`[data-box="${i}"]`);
      const t = this.trials[i][this.trials[i].length - 1];
      const ans = el.querySelector('.answer')!;
      ans.textContent = t ? String(t.answer) + (t.right ? '' : ' ✗') : '?';
      ans.classList.toggle('wrong', !!t && !t.right);
      el.querySelector('.time')!.textContent = t ? `after ${clock(t.time)}` : 'no question yet';
      (el.querySelector('select') as HTMLSelectElement).value = this.guess[i];
      const ok = this.guess[i] === this.methods[i];
      if (ok) right++;
      const fb = el.querySelector('.fb')!;
      fb.textContent = !this.checked ? '' : !this.guess[i] ? 'No guess' : ok ? 'Right ✓' : 'No ✗';
      fb.className = `fb ${this.checked && this.guess[i] ? (ok ? 'good' : 'bad') : ''}`;
      const inside = el.querySelector('.inside') as HTMLElement;
      inside.hidden = !this.open;
      const m = this.methods[i];
      inside.querySelector('.how')!.innerHTML = `<strong>${METHODS[m].name}.</strong> ${METHODS[m].how}`;
      inside.querySelector('.trace')!.textContent = `${this.a} + ${this.b}: ${trace(m, this.a, this.b)}`;
    });
    this.text('.lid', this.open ? 'Close the boxes' : 'Open the boxes');
    this.$('.lid').setAttribute('aria-expanded', String(this.open));
    const n = this.trials[0].length;
    this.text(
      '.verdict',
      this.checked
        ? right === 3
          ? 'All three are right. You found the methods without opening a box.'
          : `${right} of 3 right. ${n < 10 ? 'Collect more measurements first.' : 'Which machine gets slower and slower when both numbers grow? Which one with every carry? Which one never?'}`
        : n
          ? `${n} ${n === 1 ? 'sum' : 'sums'} measured.${this.hurry ? ` Mistakes: ${BOXES.map((b, i) => `${b} ${this.trials[i].filter((t) => !t.right).length}`).join(', ')}. ${this.typical()}` : ''}`
          : 'Ask a sum, and look at the time.',
    );
    this.chart.setAttribute(
      'aria-label',
      n
        ? `Time needed against ${AXES[this.axis]}. ${BOXES.map((b, i) => `Machine ${b}: from ${clock(Math.min(...this.trials[i].map((t) => t.time)))} to ${clock(Math.max(...this.trials[i].map((t) => t.time)))}`).join('. ')}.`
        : 'An empty chart: nothing has been measured yet.',
    );
  }

  /** The last mistakes, so that students can see their pattern. */
  private typical(): string {
    return BOXES.map((b, i) => {
      const w = this.trials[i].filter((t) => !t.right).slice(-2);
      return w.length ? `${b} said ${w.map((t) => `${t.a} + ${t.b} = ${t.answer}`).join(' and ')}.` : '';
    })
      .filter(Boolean)
      .join(' ');
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.chart) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    const f = fontsOf(this);
    const { w, h } = fitCanvas(this.chart);
    const ctx = this.chart.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const L = 70;
    const R = w - 14;
    const T = 14;
    const B = h - 40;
    const visible = this.trials.filter((_, i) => this.shownBox[i]).flat();
    const top = Math.max(...visible.map((t) => t.time), MATERIALS[this.material].ms * 1000) * 1.08;
    const span = this.axis === 'carries' ? 2.6 : this.axis === 'sum' ? 200 : 100;
    const x0 = this.axis === 'carries' ? 0.5 : 0;
    const X = (v: number) => L + 8 + ((v + x0) / span) * (R - L - 16) * (this.axis === 'carries' ? 0.92 : 1);
    const Y = (v: number) => B - (v / top) * (B - T);
    const step = nice(top / 4);
    ctx.font = `400 12px ${f.mono}`;
    ctx.textAlign = 'right';
    for (let v = 0; v <= top; v += step) {
      ctx.strokeStyle = withAlpha(p.muted, 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(L, Y(v));
      ctx.lineTo(R, Y(v));
      ctx.stroke();
      ctx.fillStyle = p.muted;
      ctx.fillText(v ? tick(v) : '0', L - 7, Y(v) + 4);
    }
    ctx.textAlign = 'center';
    const ticks = this.axis === 'carries' ? [0, 1, 2] : this.axis === 'sum' ? [0, 50, 100, 150, 200] : [0, 25, 50, 75, 100];
    for (const v of ticks) ctx.fillText(String(v), X(v), B + 16);
    ctx.font = `600 13px ${f.body}`;
    ctx.fillText(AXES[this.axis], (L + R) / 2, h - 6);
    const colours = [p.accent, p.warn, p.good];
    this.trials.forEach((list, i) => {
      if (!this.shownBox[i]) return;
      list.forEach((t, k) => {
        const v = this.axis === 'smaller' ? Math.min(t.a, t.b) : this.axis === 'sum' ? t.a + t.b : carries(t.a, t.b) + (i - 1) * 0.16 + (((t.a * 7 + t.b * 13) % 11) - 5) * 0.012;
        mark(ctx, i, X(v), Y(t.time), k === list.length - 1 ? 8 : 5.5, colours[i], t.right ? p.bg : p.bad, t.right ? 1.2 : 2.6);
      });
    });
    ctx.textAlign = 'left';
  }
}

const MARKS = [
  '<circle class="mk-0" cx="10" cy="10" r="8" />',
  '<rect class="mk-1" x="3" y="3" width="14" height="14" />',
  '<path class="mk-2" d="M10 1.5 L19 17.5 L1 17.5 Z" />',
];

function mark(ctx: CanvasRenderingContext2D, kind: number, x: number, y: number, r: number, fill: string, stroke: string, width: number) {
  ctx.beginPath();
  if (kind === 0) ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (kind === 1) ctx.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  else {
    ctx.moveTo(x, y - r * 1.15);
    ctx.lineTo(x + r * 1.05, y + r * 0.8);
    ctx.lineTo(x - r * 1.05, y + r * 0.8);
    ctx.closePath();
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function nice(x: number): number {
  const e = 10 ** Math.floor(Math.log10(x));
  const m = x / e;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * e;
}
function tick(ms: number): string {
  const [v, u] = ms >= 1000 ? [ms / 1000, 's'] : ms >= 1 ? [ms, 'ms'] : ms >= 1e-3 ? [ms * 1e3, 'µs'] : [ms * 1e6, 'ns'];
  return `${Number(v.toFixed(2))} ${u}`;
}

if (!customElements.get('nc-black-boxes')) customElements.define('nc-black-boxes', BlackBoxesElement);
