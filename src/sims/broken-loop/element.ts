import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas } from '../shared/canvas';
import { BODY_H, BODY_W, drawStressBody } from '../shared/stress-body';
import { ACTH, CORTISOL } from '../shared/hpa';
import { EXAMS, FAULTS, PATIENTS, values, verdict, type Exam, type Fault } from './model';

/**
 * <nc-broken-loop>: six people, four blood tests, and one question: where is the stress loop broken?
 *
 * Attributes: preset (start | second | third | fourth | fifth | sixth), lab-href.
 */
export const BROKEN_PRESETS = ['start', 'second', 'third', 'fourth', 'fifth', 'sixth'];
const WORD = { low: 'too low', normal: 'normal', high: 'too high' };

export class BrokenLoopElement extends SimElement {
  private who = 0;
  private open = PATIENTS.map(() => new Set<Exam>());
  private answers: (Fault | null)[] = PATIENTS.map(() => null);
  private wall = 0;

  protected build(): void {
    this.html(`
      <style>
        .cols { display: grid; grid-template-columns: minmax(0, 0.55fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .c-body { aspect-ratio: ${BODY_W} / ${BODY_H}; border-radius: 12px; } .people { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; } .people button { min-width: 2.7rem; } .people .ok { border-color: var(--good, #3ecf8e); } .story { margin: 0 0 0.7rem; min-height: 4.6em; } .story b { display: block; } h4 { margin: 0 0 0.4rem; font-size: 0.9em; color: var(--text-muted); font-weight: 600; } .tests { display: grid; gap: 0.35rem; margin-bottom: 0.9rem; } .test { display: grid; grid-template-columns: minmax(0, 1fr) 8.2rem; gap: 0.6rem; align-items: center; min-height: 2.6rem; padding: 0.15rem 0.2rem 0.15rem 0.7rem; background: var(--surface-2); border-radius: 10px; font-size: 0.92em; } .test small { display: block; color: var(--text-muted); font-size: 0.86em; } .cell { text-align: right; } .test button { min-height: 2.2rem; } .val { text-align: right; padding-right: 0.5rem; line-height: 1.25; } .val b { font-variant-numeric: tabular-nums; } .val span { display: block; font-size: 0.9em; } .val .high { color: var(--bad, #ff6b6b); } .val .low { color: var(--accent, #b69cff); }
        .faults { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem; } .faults button { white-space: normal; text-align: left; justify-content: flex-start; font-weight: 500; font-size: 0.92em; line-height: 1.25; border-radius: 12px; min-height: 2.9rem; } .faults .right { outline: 3px solid var(--good, #3ecf8e); } .faults .wrong { outline: 3px solid var(--bad, #ff6b6b); } .say { min-height: 5em; margin: 0.8rem 0 0; } .say p { margin: 0 0 0.4rem; }
        @container (max-width: 640px) { .cols { grid-template-columns: minmax(0, 1fr); } .c-body { max-width: 300px; margin: 0 auto; } .side { order: -1; } .faults { grid-template-columns: minmax(0, 1fr); } .test { grid-template-columns: minmax(0, 1fr) 6.6rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Where is the loop broken?', 'Six people, four blood tests. Order as few as you can', '<div class="transport"><button class="next" type="button">Next person</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="people" role="group" aria-label="Choose a person">${PATIENTS.map((_, i) => `<button type="button" data-i="${i}" aria-label="${i + 1}, person">${i + 1}</button>`).join('')}</div>
        <div class="cols">
          <canvas class="c-body" role="img"></canvas>
          <div class="side">
            <p class="story"></p>
            <h4>Blood tests</h4>
            <div class="tests" aria-live="polite">${EXAMS.map(([e, n, u, [lo, hi]]) => `<div class="test"><div>${n}<small>normal: ${lo ? `${lo} to ${hi}` : `below ${hi}`} ${u}</small></div><div class="cell c-${e}"></div></div>`).join('')}</div>
            <h4>Where is it broken?</h4>
            <div class="faults">${FAULTS.map(([f, n]) => `<button type="button" data-f="${f}">${n}</button>`).join('')}</div>
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        ${footer([['1 to 4', 'order a test'], ['N', 'next person'], ['R', 'start again']], { png: true })}
      </div>`);
    const keys: Record<string, () => void> = { n: () => this.meet((this.who + 1) % PATIENTS.length) };
    EXAMS.forEach(([e], i) => (keys[String(i + 1)] = () => this.order(e)));
    this.wireTransport(keys);
    this.on('.next', 'click', () => this.meet((this.who + 1) % PATIENTS.length));
    this.root.querySelectorAll<HTMLButtonElement>('.people button').forEach((b) => b.addEventListener('click', () => this.meet(Number(b.dataset.i))));
    this.root.querySelectorAll<HTMLButtonElement>('.faults button').forEach((b) => b.addEventListener('click', () => this.answer(b.dataset.f as Fault)));
    this.on('.tests', 'click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-e]');
      if (b) this.order(b.dataset.e as Exam);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-body') as HTMLCanvasElement], PATIENTS[this.who].name, 'broken-loop.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: BROKEN_PRESETS[this.who] }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.meet(Math.max(0, BROKEN_PRESETS.indexOf(name)));
    if (!this.reducedMotion) this.play();
  }
  reset(): void {
    this.open = PATIENTS.map(() => new Set<Exam>());
    this.answers = PATIENTS.map(() => null);
    this.meet(0);
  }
  stepOnce(): void {}
  protected onSettings(): void {
    if (!this.reducedMotion && !this.playing) this.play();
  }
  protected tick(dt: number): void {
    this.wall += dt;
    this.render();
  }
  private meet(i: number) {
    this.who = i;
    this.sync();
  }
  private order(e: Exam) {
    this.open[this.who].add(e);
    const had = this.root.activeElement?.closest('.cell');
    this.sync();
    // The button is gone now: keep the keyboard where it was
    if (had) (this.root.querySelector<HTMLElement>('.cell button') ?? this.root.querySelector<HTMLElement>('.faults button'))?.focus();
  }
  private answer(f: Fault) {
    if (this.answers[this.who] === PATIENTS[this.who].fault) return;
    this.answers[this.who] = f;
    this.sync();
  }

  private words(): string {
    const p = PATIENTS[this.who];
    const n = this.open[this.who].size;
    const a = this.answers[this.who];
    if (a === p.fault) {
      const done = this.answers.filter((q, i) => q === PATIENTS[i].fault).length;
      const sum = this.open.reduce((s, o) => s + o.size, 0);
      const end = done === PATIENTS.length ? `<p><strong>All six solved, with ${sum} tests.</strong> Twelve is good. Fewer than ten is very good, or lucky.</p>` : '';
      return `<p><strong>Yes, with ${n} ${n === 1 ? 'test' : 'tests'}.</strong> ${p.because}</p>${end}`;
    }
    if (a) {
      const v = values(this.who);
      const low = verdict('acth', v.acth);
      const hint = this.open[this.who].has('acth')
        ? low === 'low' ? 'ACTH is low. So who is telling the pituitary gland to be quiet, or can it not speak?' : low === 'high' ? 'ACTH is high. The pituitary gland is shouting. Because nobody answers, or because it does not listen?' : 'ACTH is normal. Does the rest of the loop behave?'
        : 'What does the pituitary gland say? Without ACTH, you see only half of the loop.';
      return `<p><strong>No, that does not fit.</strong> ${hint}</p>`;
    }
    if (!n) return '<p><strong>Read the story, then choose a test.</strong> Every test tells you about another place in the loop.</p>';
    const o = this.open[this.who];
    const v = values(this.who);
    if (o.has('morning') && o.has('acth')) return '<p><strong>Read the two together.</strong> If cortisol goes up, a healthy brain lets ACTH go down, and the other way round. Does it do that here?</p>';
    if (o.has('morning') && verdict('morning', v.morning) === 'normal') return '<p>A normal value in the morning is not yet a healthy loop. Mornings are high in everybody.</p>';
    return '<p>One number is only one place in the loop. Can you already say who is wrong?</p>';
  }
  private sync() {
    const p = PATIENTS[this.who];
    const a = this.answers[this.who];
    const solved = a === p.fault;
    const v = values(this.who);
    this.root.querySelectorAll<HTMLButtonElement>('.people button').forEach((b, i) => {
      const ok = this.answers[i] === PATIENTS[i].fault;
      b.setAttribute('aria-pressed', String(i === this.who));
      b.classList.toggle('ok', ok);
      b.textContent = ok ? `${i + 1} ✓` : `${i + 1}`;
      b.setAttribute('aria-label', `${b.textContent} ${PATIENTS[i].name}`);
    });
    this.$('.story').innerHTML = `<b>${p.name}</b>${p.story}`;
    for (const [e, , u] of EXAMS) {
      const shown = this.open[this.who].has(e) || solved;
      const k = verdict(e, v[e]);
      const s = shown ? `<div class="val"><b>${v[e] < 10 ? Math.round(v[e]) : Math.round(v[e] / (e === 'acth' ? 1 : 5)) * (e === 'acth' ? 1 : 5)}</b> ${u}<span class="${k}">${WORD[k]}</span></div>` : `<button type="button" data-e="${e}" aria-label="Order: ${EXAMS.find((q) => q[0] === e)![1]}">Order</button>`;
      const cell = this.$(`.c-${e}`);
      if (cell.innerHTML !== s) cell.innerHTML = s;
    }
    this.root.querySelectorAll<HTMLButtonElement>('.faults button').forEach((b) => {
      b.classList.toggle('right', solved && b.dataset.f === p.fault);
      b.classList.toggle('wrong', !solved && b.dataset.f === a);
      b.disabled = solved && b.dataset.f !== p.fault;
    });
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-body').setAttribute('aria-label', solved ? `The loop of ${p.name}: ${FAULTS.find((f) => f[0] === p.fault)![1]}.` : `The loop of ${p.name}. What you have measured appears as dots in the blood.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / BODY_W;
    const p = PATIENTS[this.who];
    const solved = this.answers[this.who] === p.fault;
    const o = this.open[this.who];
    const v = values(this.who);
    c.save();
    c.scale(z, z);
    drawStressBody(
      c,
      {
        acth: o.has('acth') || solved ? Math.min(1, v.acth / ACTH / 5) : 0,
        cortisol: o.has('morning') || solved ? Math.min(1, v.morning / CORTISOL / 3) : 0,
        broken: !solved || p.fault === 'none' ? null : p.fault === 'medicine' ? 'medicine' : p.fault.startsWith('pituitary') ? 'pituitary' : p.fault === 'adrenal-much' ? 'one-adrenal' : 'adrenal',
        labels: { hypothalamus: 'hypothalamus', pituitary: `ACTH: ${o.has('acth') || solved ? Math.round(v.acth) : '?'}`, medulla: `cortisol:|${o.has('morning') || solved ? (v.morning < 10 ? Math.round(v.morning) : Math.round(v.morning / 5) * 5) : '?'}` },
      },
      this.wall,
      Math.max(13.5, 11.5 / z),
    );
    c.restore();
  }
}

if (!customElements.get('nc-broken-loop')) customElements.define('nc-broken-loop', BrokenLoopElement);
