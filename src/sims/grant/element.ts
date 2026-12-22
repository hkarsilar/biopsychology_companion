import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { capyHead, type Mood } from '../shared/capy-head';
import { QUESTIONS, review, TOOLS, type Review, type Tool } from './model';

/**
 * <nc-grant>: seven research questions. Choose a method and a comparison, and convince a committee of capybaras.
 *
 * Attributes: preset, q (question 1 to 7), present, lab-href.
 */

export const GRANT_PRESETS: Record<string, { q: number }> = { start: { q: 0 }, street: { q: 3 }, food: { q: 4 }, memory: { q: 6 } };
const IDS = Object.keys(TOOLS) as Tool[];

export class GrantElement extends SimElement {
  private q = 0;
  private tool: Tool | null = null;
  private compare = -1;
  private result: Review | null = null;
  private tries = QUESTIONS.map(() => 0);
  private won = QUESTIONS.map(() => false);
  private order: number[] = [0, 1, 2];

  protected build(): void {
    this.html(`
      <style>
        .steps { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.9rem; } .steps button { min-width: 2.5rem; padding: 0.2rem 0.6rem; min-height: 2.2rem; }
        .ask { border: 1px solid var(--border-strong); border-radius: var(--radius); padding: 0.8rem 1rem; margin-bottom: 1rem; } .ask p { margin: 0; } .ask .who { font-size: 0.88em; color: var(--text-muted); } .ask .what { font-size: 1.15em; font-weight: 650; line-height: 1.4; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem 1.6rem; } h4 { margin: 0 0 0.45rem; font-size: 1em; } .tools { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.35rem; } .tools button, .cmp button { display: block; width: 100%; text-align: left; white-space: normal; border-radius: var(--radius); padding: 0.4rem 0.75rem; min-height: 2.6rem; line-height: 1.3; } .tools small { display: block; font-weight: 400; color: var(--text-muted); } .cmp { display: grid; gap: 0.35rem; }
        .send { margin: 1rem 0; } .court { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 1rem; align-items: center; } canvas { aspect-ratio: 1.9; } .says { min-height: 9em; } .says p { margin: 0 0 0.45rem; } .says p:last-child { margin: 0; } .good { color: var(--good); } .bad { color: var(--bad); }
        @container (max-width: 640px) { .main, .court { grid-template-columns: minmax(0, 1fr); } canvas { aspect-ratio: 2.6; } }
      </style>
      <div class="sim" part="sim">
        ${head('The committee', 'Seven people want to know something. Choose a method and a comparison, and get the money.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="steps" role="group" aria-label="Questions">${QUESTIONS.map((q, i) => `<button type="button" class="s${i}" aria-label="${i + 1}: ${q.who}"></button>`).join('')}</div>
        <div class="ask"><p class="who"></p><p class="what"></p></div>
        <div class="main">
          <div><h4>1. Your method</h4><div class="tools" role="group" aria-label="Method">${IDS.map((t) => `<button type="button" class="t-${t}">${TOOLS[t].name}<small>${TOOLS[t].price.toLocaleString('en')} euros per person</small></button>`).join('')}</div></div>
          <div><h4>2. You compare</h4><div class="cmp" role="group" aria-label="Comparison"><button type="button" class="c0"></button><button type="button" class="c1"></button><button type="button" class="c2"></button></div></div>
        </div>
        <button type="button" class="send primary">Send it to the committee</button>
        <div class="court"><canvas role="img"></canvas><div class="caption says" aria-live="polite"></div></div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    QUESTIONS.forEach((_, i) => this.on(`.s${i}`, 'click', () => this.open(i)));
    for (const t of IDS)
      this.on(`.t-${t}`, 'click', () => {
        this.tool = t;
        this.result = null;
        this.sync();
      });
    [0, 1, 2].forEach((k) =>
      this.on(`.c${k}`, 'click', () => {
        this.compare = this.order[k];
        this.result = null;
        this.sync();
      }),
    );
    this.on('.send', 'click', () => {
      if (this.result?.ok) return this.open(this.nextOpen());
      if (!this.tool || this.compare < 0) return;
      this.result = review(QUESTIONS[this.q], this.tool, this.compare);
      if (!this.won[this.q]) this.tries[this.q]++;
      if (this.result.ok) this.won[this.q] = true;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('canvas') as HTMLCanvasElement], 'The committee', 'committee.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ q: this.q + 1 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('q')) this.open(Math.round(this.numAttr('q', 1, QUESTIONS.length, 1)) - 1);
  }

  applyPreset(name: string): void {
    this.open((GRANT_PRESETS[name] ?? GRANT_PRESETS.start).q);
  }
  reset(): void {
    this.tries.fill(0);
    this.won.fill(false);
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private nextOpen(): number {
    for (let k = 1; k <= QUESTIONS.length; k++) {
      const i = (this.q + k) % QUESTIONS.length;
      if (!this.won[i]) return i;
    }
    return (this.q + 1) % QUESTIONS.length;
  }
  private open(i: number) {
    this.q = i;
    this.tool = null;
    this.compare = -1;
    this.result = null;
    const r = rng(41 + i * 5);
    this.order = [0, 1, 2].map((k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    this.sync();
  }

  private sync() {
    const q = QUESTIONS[this.q];
    QUESTIONS.forEach((_, i) => {
      this.$(`.s${i}`).textContent = this.won[i] ? `${i + 1} ✓` : String(i + 1);
      this.$(`.s${i}`).setAttribute('aria-pressed', String(i === this.q));
      this.$(`.s${i}`).setAttribute('aria-label', `${i + 1}${this.won[i] ? ' ✓' : ''}: ${QUESTIONS[i].who}`);
    });
    this.text('.who', `${q.who} asks:`);
    this.text('.what', q.ask);
    for (const t of IDS) this.$(`.t-${t}`).setAttribute('aria-pressed', String(t === this.tool));
    [0, 1, 2].forEach((k) => {
      this.text(`.c${k}`, q.compare[this.order[k]].text);
      this.$(`.c${k}`).setAttribute('aria-pressed', String(this.order[k] === this.compare));
    });
    const r = this.result;
    const send = this.$('.send') as HTMLButtonElement;
    send.disabled = !this.tool || this.compare < 0;
    const all = this.won.every(Boolean);
    send.textContent = r?.ok ? (all ? 'Look at them again' : 'Next question') : 'Send it to the committee';
    let s: string;
    if (!r) s = this.tool && this.compare >= 0 ? '<p>The committee is waiting.</p>' : '<p>Read the question. Is it about <em>when</em>, <em>where</em>, <em>what is there</em> or <em>what is needed</em>?</p>';
    else {
      const m = r.method.length ? `<strong class="bad">Method:</strong> ${r.method.join(' ')}` : `<strong class="good">Method:</strong> ${TOOLS[this.tool!].name} can answer this.${r.cheaper ? ` But ${TOOLS[r.cheaper].name} would be cheaper and easier to get.` : ''}`;
      const d = `<strong class="${r.design.ok ? 'good' : 'bad'}">Comparison:</strong> ${r.design.why}`;
      const v = r.ok ? `<strong>You get the money.</strong> ${q.win}` : '<strong>Not yet.</strong> Change your plan and send it again.';
      s = `<p>${m}</p><p>${d}</p><p>${v}</p>`;
      if (all && r.ok) {
        const first = this.tries.filter((n) => n === 1).length;
        s += `<p>All seven studies are paid, ${first === 7 ? 'and each of them at the first try. You could sit on this committee.' : `${first} of them at the first try.`}</p>`;
      }
    }
    const el = this.$('.says');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const cv = this.$('canvas') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', table: '--border-strong', muted: '--text-muted', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const r = this.result;
    const moods: Mood[] = !r ? ['calm', 'calm', 'calm'] : [r.method.length ? 'no' : 'yum', r.design.ok ? 'yum' : 'no', r.ok ? 'yum' : 'no'];
    cv.setAttribute('aria-label', !r ? 'Three capybaras behind a table, waiting' : `Three capybaras. Method: ${r.method.length ? 'not happy' : 'happy'}. Comparison: ${r.design.ok ? 'happy' : 'not happy'}. Verdict: ${r.ok ? 'yes' : 'no'}.`);
    const names = ['method', 'comparison', 'money'];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    moods.forEach((m, i) => {
      const x = w * (0.18 + 0.32 * i);
      const s = Math.min(w * 0.25, h * 0.62);
      // Shoulders, then the head
      ctx.fillStyle = '#8a5a3b';
      ctx.beginPath();
      ctx.ellipse(x + s * 0.12, h * 0.78, s * 0.46, h * 0.26, 0, Math.PI, 0);
      ctx.fill();
      capyHead(ctx, x, h * 0.38, s, m);
    });
    ctx.fillStyle = pal.table;
    ctx.fillRect(0, h * 0.74, w, h * 0.26);
    ctx.font = `600 ${Math.max(11, Math.min(14, w / 24))}px ${pal.font}`;
    ctx.fillStyle = pal.text;
    names.forEach((n, i) => ctx.fillText(n, w * (0.18 + 0.32 * i), h * 0.875));
  }
}

if (!customElements.get('nc-grant')) customElements.define('nc-grant', GrantElement);
