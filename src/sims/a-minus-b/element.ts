import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette } from '../shared/canvas';
import { hotHex } from '../shared/hot';
import { BrainPicture, rgb } from '../shared/brain/picture';
import { idOf, infoOf, codeOf } from '../shared/brain/regions';
import type { View } from '../shared/brain/views';
import { flow, minus, MISSIONS, solved, STEP_NAME, steps, TASKS, type Flow, type Task } from './model';

/**
 * <nc-a-minus-b>: choose two tasks and subtract one picture of the brain from the other.
 *
 * Attributes: preset, a, b (tasks), q (question 1 to 4), present, lab-href.
 */

export const MINUS_PRESETS: Record<string, { a: Task; b: Task; q: number }> = {
  start: { a: 'faces', b: 'cross', q: 0 },
  words: { a: 'words', b: 'cross', q: 1 },
  verb: { a: 'verb', b: 'cross', q: 2 },
  rest: { a: 'cross', b: 'cross', q: 3 },
};
const VIEWS: View[] = ['lateral', 'medial', 'bottom'];
const VIEW_NAME: Record<string, string> = { lateral: 'left side, from outside', medial: 'inner side', bottom: 'from below' };
const MORE = '#e2431f';
const LESS = '#2c74e0';
const GREY = '#cfc8c6';
/** Room for the name under a picture */
const LABEL = 20;
const options = (Object.keys(TASKS) as Task[]).map((k) => `<option value="${k}">${TASKS[k].name}</option>`).join('');

function blend(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((c, i) => Math.round(c + (y[i] - c) * t).toString(16).padStart(2, '0')).join('')}`;
}

export class AMinusBElement extends SimElement {
  private a: Task = 'faces';
  private b: Task = 'cross';
  private q = 0;
  private won = new Set<number>();
  private pics = new Map<View, BrainPicture>();
  private hover = '';

  protected build(): void {
    this.html(`
      <style>
        .ask { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.9rem; } .ask button { min-height: 2.3rem; padding: 0.25rem 0.8rem; white-space: normal; text-align: left; border-radius: var(--radius); }
        .pair { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); gap: 0.8rem; align-items: center; } .pair label { display: block; font-weight: 700; margin-bottom: 0.3rem; font-size: 0.95em; } .pair select { width: 100%; } .pair .minus { font-size: 2.4em; font-weight: 700; line-height: 1; } .pair canvas { aspect-ratio: 2.36; margin-top: 0.6rem; }
        .c-diff { aspect-ratio: 2.95; cursor: help; } h4 { margin: 1rem 0 0.4rem; font-size: 1em; }
        .steps { display: flex; flex-wrap: wrap; gap: 0.35rem 0.45rem; margin: 0.8rem 0 0; padding: 0; list-style: none; } .steps li { border-radius: 999px; border: 1px solid var(--border-strong); padding: 0.15rem 0.7rem; font-size: 0.9em; } .steps .both { text-decoration: line-through; color: var(--text-muted); } .steps .a { border-color: ${MORE}; background: color-mix(in srgb, ${MORE} 22%, transparent); } .steps .b { border-color: ${LESS}; background: color-mix(in srgb, ${LESS} 24%, transparent); }
        .say { min-height: 6em; margin-top: 0.8rem; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); } .legend i.m { background: ${MORE}; } .legend i.l { background: ${LESS}; }
        @container (max-width: 620px) { .c-diff { aspect-ratio: 0.5; } .pair { gap: 0.45rem; } .pair .minus { font-size: 1.6em; } .pair select { padding: 0.3rem 0.4rem; font-size: 0.9em; } }
      </style>
      <div class="sim" part="sim">
        ${head('A minus B', 'One picture alone tells you nothing. Choose two tasks and take the difference.', '<div class="transport"><button class="swap" type="button">Swap A and B</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="ask" role="group" aria-label="Questions">${MISSIONS.map((_, i) => `<button type="button" class="q${i}"></button>`).join('')}</div>
        <p class="wait">Loading the brain…</p>
        <div class="all" hidden>
          <div class="pair">
            <div><label for="a-task">Task A</label><select id="a-task" class="a-task">${options}</select><canvas class="c-a" role="img" aria-label="Blood flow during task A: all of the brain is busy"></canvas></div>
            <span class="minus" aria-hidden="true">−</span>
            <div><label for="b-task">Task B</label><select id="b-task" class="b-task">${options}</select><canvas class="c-b" role="img" aria-label="Blood flow during task B: all of the brain is busy"></canvas></div>
          </div>
          <h4>The difference</h4>
          <figure><canvas class="c-diff" role="img" aria-label="The difference between A and B on three views of the brain"></canvas><figcaption><span class="legend"><span><i class="m"></i>more blood in A</span><span><i class="l"></i>more blood in B</span><span class="spot">Point at a coloured area to learn its name.</span></span></figcaption></figure>
          <ul class="steps" aria-label="The steps of both tasks"></ul>
          <div class="caption say" aria-live="polite"></div>
        </div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    MISSIONS.forEach((_, i) =>
      this.on(`.q${i}`, 'click', () => {
        this.q = i;
        this.sync();
      }),
    );
    this.on('.a-task', 'change', (e) => {
      this.a = (e.target as HTMLSelectElement).value as Task;
      this.sync();
    });
    this.on('.b-task', 'change', (e) => {
      this.b = (e.target as HTMLSelectElement).value as Task;
      this.sync();
    });
    this.on('.swap', 'click', () => {
      [this.a, this.b] = [this.b, this.a];
      this.sync();
    });
    const cv = this.$('.c-diff') as HTMLCanvasElement;
    const point = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      for (const p of this.places(r.width, r.height)) {
        const pic = this.pics.get(p.view)!;
        const [u, v] = [(e.clientX - r.left - p.x) / p.w, (e.clientY - r.top - p.y) / (p.w / pic.aspect)];
        if (u < 0 || v < 0 || u > 1 || v > 1) continue;
        const code = pic.codeAt(u, v, 0);
        if (code) return this.name(code, p.view);
      }
      this.name(0, 'lateral');
    };
    cv.addEventListener('pointermove', point);
    cv.addEventListener('pointerdown', point);
    this.on('.png', 'click', () => this.savePng([cv], `${TASKS[this.a].name}, minus: ${TASKS[this.b].name}`, 'a-minus-b.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ a: this.a, b: this.b, q: this.q + 1 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    for (const k of ['a', 'b'] as const) {
      const t = this.getAttribute(k) as Task;
      if (t in TASKS) this[k] = t;
    }
    if (this.hasAttribute('q')) this.q = Math.round(this.numAttr('q', 1, MISSIONS.length, 1)) - 1;
    this.sync();
    void Promise.all(VIEWS.map((v) => BrainPicture.load(v))).then(
      (list) => {
        list.forEach((p) => this.pics.set(p.view, p));
        this.$('.wait').hidden = true;
        this.$('.all').hidden = false;
        this.sync();
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = MINUS_PRESETS[name] ?? MINUS_PRESETS.start;
    this.a = p.a;
    this.b = p.b;
    this.q = p.q;
    this.sync();
  }
  reset(): void {
    this.won.clear();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private name(code: number, view: View) {
    const id = code ? this.areaOf(code, view) : '';
    const d = minus(this.a, this.b)[id] ?? 0;
    const info = code ? infoOf(code) : null;
    const t = info && Math.abs(d) > 0.12 ? `${info.name}: more in ${d > 0 ? 'A' : 'B'}` : info ? `${info.name}: no clear difference` : 'Point at a coloured area to learn its name.';
    if (t !== this.hover) {
      this.hover = t;
      this.text('.spot', t);
    }
  }
  /** The inner side of the prefrontal cortex has a job of its own */
  private areaOf(code: number, view: View): string {
    return view === 'medial' && code === PRE ? 'middle' : (idOf(code) ?? '');
  }

  private sync() {
    (this.$('.a-task') as HTMLSelectElement).value = this.a;
    (this.$('.b-task') as HTMLSelectElement).value = this.b;
    const m = MISSIONS[this.q];
    const ok = solved(m, this.a, this.b);
    if (ok) this.won.add(this.q);
    MISSIONS.forEach((x, i) => {
      this.$(`.q${i}`).setAttribute('aria-pressed', String(i === this.q));
      this.text(`.q${i}`, `${this.won.has(i) ? '✓ ' : ''}${x.ask}`);
    });
    const st = steps(this.a, this.b);
    this.$('.steps').innerHTML = st.map((x) => `<li class="${x.where}">${STEP_NAME[x.step]}<span class="visually-hidden">${x.where === 'both' ? ' (in both)' : x.where === 'a' ? ' (only in A)' : ' (only in B)'}</span></li>`).join('');
    const left = st.filter((x) => x.where === 'a').map((x) => STEP_NAME[x.step]);
    let s: string;
    if (this.a === this.b) s = '<strong>The same task twice.</strong> Nothing is left. Choose something else for B.';
    else if (ok) s = `<strong>Yes.</strong> ${m.done}`;
    else if (!st.some((x) => x.step === m.step)) s = `<strong>${m.ask}</strong> Neither of your tasks needs that. Which one does?`;
    else if (left.includes(STEP_NAME[m.step])) s = `<strong>Not yet.</strong> It is in A and not in B, good. But A also has more ${left.filter((x) => x !== STEP_NAME[m.step]).join(' and ')}. Find a B that has all of A, except for the one step.`;
    else if (st.find((x) => x.step === m.step)?.where === 'both') s = '<strong>Not yet.</strong> The step that you are looking for is in both tasks, so it has disappeared.';
    else s = '<strong>The wrong way round.</strong> What you are looking for is in B, so it shows up in blue. Swap A and B.';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  /** Where the three views lie in the large picture */
  private places(w: number, h: number): { view: View; x: number; y: number; w: number }[] {
    const asp = VIEWS.map((v) => this.pics.get(v)!.aspect);
    if (h > w) {
      const pad = 8;
      let y = pad;
      const room = h - 2 * pad - 3 * LABEL;
      const total = 1 / asp[0] + 1 / asp[1] + 0.82 / asp[2];
      const k = Math.min(w - 2 * pad, room / total);
      return VIEWS.map((view, i) => {
        const ww = i === 2 ? k * 0.82 : k;
        const p = { view, x: (w - ww) / 2, y, w: ww };
        y += ww / asp[i] + LABEL;
        return p;
      });
    }
    // Same scale for all three: the pictures cover 192 mm, 192 mm and 160 mm
    const mm = [192, 192, 160];
    const k = Math.min((w - 24) / (mm[0] + mm[1] + mm[2]), ...mm.map((m, i) => ((h - LABEL - 8) * asp[i]) / m));
    let x = (w - k * (mm[0] + mm[1] + mm[2])) / 2;
    return VIEWS.map((view, i) => {
      const ww = mm[i] * k;
      const p = { view, x, y: (h - LABEL - ww / asp[i]) / 2, w: ww };
      x += ww;
      return p;
    });
  }

  protected render(): void {
    const cv = this.$('.c-diff') as HTMLCanvasElement;
    if (this.pics.size < 3 || !cv.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', muted: '--text-muted', font: '--font-body' });
    const raw = (sel: string, f: Flow) => {
      const c = this.$(sel) as HTMLCanvasElement;
      const { w, h } = fitCanvas(c);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);
      for (const [i, view] of (['lateral', 'medial'] as View[]).entries()) {
        const pic = this.pics.get(view)!;
        // At rest an area gets 50 units of blood; hard work adds four or five
        pic.paint(hotHex(0.6), (code) => hotHex(0.68 + 0.11 * (f[this.areaOf(code, view)] ?? 0)));
        const ww = Math.min(w / 2, h * pic.aspect) * 0.98;
        pic.draw(ctx, (w / 2) * i + (w / 2 - ww) / 2, (h - ww / pic.aspect) / 2, ww);
      }
    };
    raw('.c-a', flow(this.a));
    raw('.c-b', flow(this.b));
    const d = minus(this.a, this.b);
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.font = `600 12px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of this.places(w, h)) {
      const pic = this.pics.get(p.view)!;
      pic.paint(GREY, (code) => {
        const v = d[this.areaOf(code, p.view)] ?? 0;
        const t = Math.min(1, Math.max(0, (Math.abs(v) - 0.1) / 0.75));
        return t > 0 ? blend(GREY, v > 0 ? MORE : LESS, 0.25 + 0.75 * t) : null;
      });
      pic.draw(ctx, p.x, p.y, p.w);
      ctx.fillText(VIEW_NAME[p.view], p.x + p.w / 2, h > w ? p.y + p.w / pic.aspect + 8 : h - 11);
    }
  }
}
const PRE = codeOf('prefrontal');

if (!customElements.get('nc-a-minus-b')) customElements.define('nc-a-minus-b', AMinusBElement);
