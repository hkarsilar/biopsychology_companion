import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { finding, judge, NERVES, TESTS, type Patient, type Side, type Test } from './model';
import { drawPatient, LENGTH } from './patient';

/**
 * <nc-nerve-clinic>: examine a patient, and find out which of the twelve cranial nerves is damaged.
 *
 * Attributes: preset, nerve (0 to 12: switched off in the "learn" mode), side (left | right), present, lab-href.
 */

type Mode = 'learn' | 'clinic';
export const CLINIC_PRESETS: Record<string, { mode: Mode; nerve?: number; side?: Side; test?: Test }> = {
  start: { mode: 'learn', nerve: 0 },
  smile: { mode: 'learn', nerve: 7, side: 'left', test: 'smile' },
  light: { mode: 'learn', nerve: 2, side: 'right', test: 'light' },
  lid: { mode: 'learn', nerve: 3, side: 'right', test: 'light' },
  outwards: { mode: 'learn', nerve: 6, side: 'left', test: 'follow' },
  clinic: { mode: 'clinic' },
};
const KIND = { senses: 'senses', moves: 'moves', both: 'senses and moves' };

export class NerveClinicElement extends SimElement {
  private mode: Mode = 'learn';
  private patient: Patient = { nerve: 0, side: 'left' };
  private test: Test | null = null;
  private t = 0;
  private look: [number, number] = [0, 0];
  private done: Test[] = [];
  private verdict = '';
  private solved = false;
  private healed = 0;
  private number = 1;
  private queue: number[] = [];
  private random = rng(Math.floor(performance.now()) + 3);

  protected build(): void {
    this.html(`
      <style>
        .room { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0.9rem; margin-top: 0.8rem; }
        canvas { aspect-ratio: 1.1; background: linear-gradient(var(--bg-glow), var(--bg)); touch-action: pan-y; }
        .tests { display: grid; grid-template-columns: 1fr; gap: 0.3rem; align-content: start; }
        .tests button { justify-content: flex-start; border-radius: var(--radius-s); min-height: 2.25rem; padding: 0.2rem 0.7rem; font-weight: 500; }
        .tests button::before { content: '○'; width: 1.1em; color: var(--text-muted); }
        .tests button[data-r='fine']::before { content: '✓'; color: var(--good); font-weight: 700; }
        .tests button[data-r='bad']::before { content: '✗'; color: var(--bad); font-weight: 700; }
        .result { min-height: 3.6em; margin: var(--sim-gap) 0; }
        .nerves { display: grid; grid-template-columns: repeat(auto-fill, minmax(11.5rem, 1fr)); gap: 0.35rem; margin-top: 0.4rem; }
        .nerves button { justify-content: flex-start; text-align: left; white-space: normal; min-width: 0; border-radius: var(--radius-s); padding: 0.3rem 0.6rem; line-height: 1.2; }
        .nerves b { font-family: var(--font-mono); font-weight: 500; min-width: 2.6em; color: var(--text-muted); }
        .nerves small { display: block; font-weight: 400; color: var(--text-muted); font-size: 0.8em; }
        .ask { margin: 0.2rem 0 0; font-weight: 600; }
        .verdict { min-height: 3em; margin: 0.7rem 0 0; }
        .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1.2rem; }
        .count { font-family: var(--font-mono); font-size: 0.84em; color: var(--text-muted); }
        @container (max-width: 640px) { .room { grid-template-columns: 1fr; } .tests { grid-template-columns: 1fr 1fr; } .tests button { white-space: normal; text-align: left; line-height: 1.2; } .nerves { grid-template-columns: 1fr 1fr; } .nerves b { min-width: 2.2em; } .nerves button { padding: 0.3rem 0.45rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('The nerve clinic', 'Eleven simple tests for twelve pairs of nerves')}
        <div class="bar">
          ${seg('mode', 'What to do', [['learn', 'Switch off a nerve'], ['clinic', 'Find the damaged nerve']])}
          <span class="sides">${seg('side', 'Which side', [['right', 'right side'], ['left', 'left side']])}</span>
          <span class="count"></span>
        </div>
        <div class="room">
          <canvas role="img" aria-label="The patient, a capybara, seen from the front. The eyes follow your pointer."></canvas>
          <div class="tests" role="group" aria-label="Tests">${TESTS.map((x) => `<button type="button" data-t="${x.id}">${x.name}</button>`).join('')}</div>
        </div>
        <p class="caption result" aria-live="polite"></p>
        <p class="ask"></p>
        <div class="nerves" role="group" aria-label="The twelve cranial nerves">${NERVES.map((n) => `<button type="button" data-n="${n.n}"><b>${n.roman}</b><span>${n.name.replace(/(Vestibulo|Glosso)/, '$1&shy;')}<small>${KIND[n.kind]}</small></span></button>`).join('')}</div>
        <p class="verdict" aria-live="polite"></p>
        <div class="row"><button class="next primary" type="button">Next patient</button></div>
        ${footer([])}
      </div>`);
    this.onRadio('mode', (v) => this.start(v as Mode));
    this.onRadio('side', (v) => {
      this.patient.side = v as Side;
      this.done = this.test ? [this.test] : [];
      this.replay();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.tests button').forEach((b) => b.addEventListener('click', () => this.run(b.dataset.t as Test)));
    this.root.querySelectorAll<HTMLButtonElement>('.nerves button').forEach((b) => b.addEventListener('click', () => this.choose(Number(b.dataset.n))));
    this.on('.next', 'click', () => this.newPatient());
    const cv = this.$('canvas');
    const see = (e: Event) => {
      const m = e as PointerEvent;
      const r = cv.getBoundingClientRect();
      this.look = [clamp(((m.clientX - r.left) / r.width - 0.5) * 2.4, -1, 1), clamp(((m.clientY - r.top) / r.height - 0.36) * 2.6, -1, 1)];
      if (!this.playing) {
        this.test = null;
        this.render();
      }
    };
    cv.addEventListener('pointermove', see);
    cv.addEventListener('pointerdown', see);
    cv.addEventListener('pointerleave', () => {
      this.look = [0, 0];
      if (!this.playing && !this.test) this.render();
    });
    this.on('.png', 'click', () => this.savePng([cv as HTMLCanvasElement], 'The nerve clinic', 'nerve-clinic.png'));
    this.on('.link', 'click', () => void this.copyLinkWith(this.mode === 'clinic' ? { preset: 'clinic' } : { nerve: this.patient.nerve, side: this.patient.side }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('nerve') && this.mode === 'learn') {
      this.patient = { nerve: Math.round(this.numAttr('nerve', 0, 12, 0)), side: this.getAttribute('side') === 'right' ? 'right' : 'left' };
      this.sync();
    }
  }

  applyPreset(name: string): void {
    const p = CLINIC_PRESETS[name] ?? CLINIC_PRESETS.start;
    this.start(p.mode);
    if (p.mode === 'learn') {
      this.patient = { nerve: p.nerve ?? 0, side: p.side ?? 'left' };
      if (p.test) this.run(p.test);
      else this.sync();
    }
  }

  private start(mode: Mode) {
    this.mode = mode;
    this.pause();
    this.test = null;
    this.done = [];
    this.verdict = '';
    if (mode === 'clinic') {
      this.healed = 0;
      this.number = 0;
      this.newPatient();
    } else {
      this.patient = { nerve: 0, side: 'left' };
      this.sync();
    }
  }

  private newPatient() {
    if (!this.queue.length) {
      this.queue = NERVES.map((n) => n.n);
      for (let i = this.queue.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
      }
    }
    this.patient = { nerve: this.queue.pop()!, side: this.random() < 0.5 ? 'left' : 'right' };
    this.number++;
    this.solved = false;
    this.test = null;
    this.done = [];
    this.verdict = '';
    this.pause();
    this.sync();
  }

  private run(test: Test) {
    this.test = test;
    this.t = 0;
    if (!this.done.includes(test)) this.done.push(test);
    if (this.reducedMotion) {
      // The moment that shows the most, without the way to it
      const second = this.patient.side === 'left' || !this.patient.nerve;
      this.t = test === 'follow' ? LENGTH.follow : ['smile', 'aah', 'shrug', 'tongue'].includes(test) ? LENGTH[test] : LENGTH[test] * (second ? 0.8 : 0.3);
    } else this.play();
    this.sync();
  }
  private replay() {
    if (this.test) this.run(this.test);
    else this.sync();
  }

  private choose(n: number) {
    if (this.mode === 'learn') {
      this.patient.nerve = this.patient.nerve === n ? 0 : n;
      this.done = this.test ? [this.test] : [];
      this.replay();
      return;
    }
    if (this.solved) return;
    const v = judge(n, this.patient, this.done);
    this.verdict = v.text;
    if (v.right) {
      this.solved = true;
      this.healed++;
    }
    this.sync();
  }

  protected tick(dt: number): void {
    this.t += dt;
    if (this.test && this.t >= LENGTH[this.test]) {
      this.t = LENGTH[this.test] - 0.001;
      this.pause();
    }
  }
  stepOnce(): void {}
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  private sync() {
    const learn = this.mode === 'learn';
    const n = NERVES[this.patient.nerve - 1];
    this.setRadio('mode', this.mode);
    this.setRadio('side', this.patient.side);
    this.$('.sides').hidden = !learn;
    this.text('.count', learn ? '' : `Patient ${this.number} · solved: ${this.healed}`);
    this.root.querySelectorAll<HTMLElement>('.tests button').forEach((b) => {
      const id = b.dataset.t as Test;
      if (this.done.includes(id)) b.dataset.r = finding(id, this.patient).bad ? 'bad' : 'fine';
      else delete b.dataset.r;
      b.setAttribute('aria-pressed', String(this.test === id));
    });
    const f = this.test ? finding(this.test, this.patient) : null;
    this.$('.result').innerHTML = f
      ? `<strong>${TESTS.find((x) => x.id === this.test)!.name}.</strong> ${f.text}`
      : learn
        ? 'Choose a test. The eyes also follow your pointer.'
        : 'A new patient. One nerve on one side does not work. Which tests do you need?';
    this.text('.ask', learn ? 'Switch off one nerve, and repeat the tests:' : 'Your diagnosis:');
    this.root.querySelectorAll<HTMLElement>('.nerves button').forEach((b) => b.setAttribute('aria-pressed', String((learn || this.solved) && Number(b.dataset.n) === this.patient.nerve)));
    this.$('.verdict').innerHTML = learn ? (n ? `<strong>${n.roman}. ${n.name} nerve.</strong> ${n.job}` : 'All twelve nerves work.') : this.verdict;
    this.$('.next').hidden = learn || !this.solved;
    this.render();
  }

  protected render(): void {
    const cv = this.$('canvas') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const colors = readPalette(this, { text: '--text', bg: '--bg', surface: '--surface', font: '--font-body', muted: '--text-muted' });
    drawPatient(ctx, w, h, { patient: this.patient, test: this.test, t: this.t, look: this.look, colors });
  }
}

if (!customElements.get('nc-nerve-clinic')) customElements.define('nc-nerve-clinic', NerveClinicElement);
