import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainAtlas } from '../shared/brain/atlas';
import { differs, HOW, LESIONS, NAME, PARTS_OF, run, TESTS, TITLE, WHY, type Lesion, type Test } from './model';

/**
 * <nc-lesion-lab>: one deep structure is missing. Predict which of seven tests will fail, then run them.
 *
 * Attributes: preset, lesion, quiz, present, lab-href.
 */

export const LESION_PRESETS: Record<string, { lesion?: Lesion; quiz?: boolean; run?: boolean }> = {
  start: { lesion: 'hippocampus' },
  healthy: { lesion: 'none', run: true },
  hippocampus: { lesion: 'hippocampus', run: true },
  amygdala: { lesion: 'amygdala', run: true },
  basal: { lesion: 'basal' },
  accumbens: { lesion: 'accumbens' },
  thalamus: { lesion: 'thalamus' },
  hypothalamus: { lesion: 'hypothalamus' },
  quiz: { quiz: true },
};
const PATIENTS: Lesion[] = ['basal', 'amygdala', 'hypothalamus', 'hippocampus', 'accumbens', 'thalamus'];
const TIME = 5;
const HURT = '#e8604c';

export class LesionLabElement extends SimElement {
  private lesion: Lesion = 'hippocampus';
  private quiz = false;
  private round = 0;
  private right = 0;
  private guess: Lesion | null = null;
  private marked = new Set<Test>();
  private k = 0;
  private ran = false;
  private turn = 125;
  private tilt = 12;
  private last = 0;
  private slow = 0;
  private atlas: BrainAtlas | null = null;

  protected build(): void {
    this.html(`
      <style>
        .bar { margin-bottom: 0.8rem; } .bar > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .cells { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.7rem; }
        .cell { border: 1px solid var(--border); border-radius: var(--radius-m, 12px); padding: 0.55rem 0.6rem; display: flex; flex-direction: column; gap: 0.35rem; min-width: 0; }
        .cell h4 { margin: 0; font-size: 0.93em; line-height: 1.25; } .cell canvas { aspect-ratio: 1.35; border-radius: 8px; border: 0; }
        .cell .note { margin: 0; font-size: 0.84em; color: var(--text-muted); min-height: 2.9em; line-height: 1.4; }
        .cell button { font-size: 0.82em; padding: 0.3rem 0.7rem; align-self: flex-start; } .cell button[aria-pressed=true] { background: var(--accent-soft); border-color: var(--accent); font-weight: 700; }
        .cell.bad { border-color: ${HURT}; box-shadow: inset 0 0 0 1px ${HURT}; }
        .brain canvas { aspect-ratio: 1.1; touch-action: pan-y; cursor: grab; }
        .act { display: flex; flex-wrap: wrap; gap: 0.7rem; align-items: center; margin: 0.9rem 0 0.7rem; }
        .key { font-size: 0.86em; color: var(--text-muted); display: inline-flex; gap: 1rem; } .key i { display: inline-block; width: 1.4em; border-top: 3px solid var(--text-muted); vertical-align: middle; margin-right: 0.35em; } .key i.p { border-color: var(--accent); }
        .say { min-height: 6.4em; } .say .row { margin-top: 0.5rem; }
        @container (max-width: 820px) { .cells { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      </style>
      <div class="sim" part="sim">
        ${head('Lesion lab', 'One deep structure is missing on both sides. What can this patient no longer do?', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar"><span>What is missing?</span>${seg('lesion', 'What is missing', [['none', 'Nothing'], ...LESIONS.map((l): [string, string] => [l, cap(NAME[l])])])}</div>
        <div class="cells">
          <div class="cell brain"><h4 class="which"></h4><canvas class="c-3d" role="img" aria-label="Glass brain with the missing structure in red"></canvas><p class="note far"></p></div>
          ${TESTS.map((t) => `<div class="cell" data-t="${t}"><h4>${TITLE[t]}</h4><canvas class="c-${t}" role="img" aria-label="${TITLE[t]}: result"></canvas><p class="note"></p><button type="button" aria-pressed="false">Will fail</button></div>`).join('')}
        </div>
        <div class="act"><button type="button" class="go primary">Run all tests</button><span class="key"><span><i></i>healthy volunteer</span><span><i class="p"></i>patient</span></span></div>
        <div class="caption say" aria-live="polite"></div>
        <div class="opts row">${toggle('quiz', 'Unknown patients', 'See the results first, then find the lesion')}</div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('lesion', (v) => {
      this.lesion = v as Lesion;
      this.clear();
    });
    this.on('.quiz', 'change', (e) => this.applyPreset((e.target as HTMLInputElement).checked ? 'quiz' : 'start'));
    this.on('.go', 'click', () => this.examine());
    this.root.querySelectorAll<HTMLElement>('.cell[data-t]').forEach((c) => {
      const t = c.dataset.t as Test;
      c.querySelector('button')!.addEventListener('click', () => {
        if (this.marked.has(t)) this.marked.delete(t);
        else this.marked.add(t);
        this.sync(`<strong>${TITLE[t]}.</strong> ${HOW[t]}`);
      });
    });
    const cv = this.$('.c-3d') as HTMLCanvasElement;
    let last: number | null = null;
    cv.addEventListener('pointerdown', (e) => {
      last = e.clientX;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (last === null) return;
      this.turn -= (e.clientX - last) * 0.7;
      last = e.clientX;
      this.render();
    });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (last = null));
    this.on('.png', 'click', () => this.savePng(TESTS.map((t) => this.$(`.c-${t}`) as HTMLCanvasElement), 'Lesion lab', 'lesion-lab.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ lesion: this.quiz ? null : this.lesion, quiz: this.quiz ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const l = this.getAttribute('lesion');
    if (l && l in NAME) {
      this.lesion = l as Lesion;
      this.clear();
    }
    if (this.hasAttribute('quiz')) this.applyPreset('quiz');
    if (BrainAtlas.supported())
      void BrainAtlas.load(cv).then(
        (a) => {
          this.atlas = a;
          this.render();
        },
        () => undefined,
      );
  }

  applyPreset(name: string): void {
    const p = LESION_PRESETS[name] ?? LESION_PRESETS.start;
    this.quiz = !!p.quiz;
    this.round = 0;
    this.right = 0;
    this.lesion = this.quiz ? PATIENTS[0] : (p.lesion ?? 'none');
    this.clear();
    if (p.run || this.quiz) this.examine();
  }
  reset(): void {
    this.applyPreset(this.quiz ? 'quiz' : 'start');
  }
  stepOnce(): void {}

  private clear() {
    this.pause();
    this.marked.clear();
    this.guess = null;
    this.ran = false;
    this.k = 0;
    this.sync();
  }
  private examine() {
    this.k = 0;
    this.ran = false;
    if (this.reducedMotion) {
      this.k = 1;
      this.ran = true;
    } else {
      this.last = performance.now();
      this.play();
    }
    this.sync();
  }
  protected tick(dt: number): void {
    // By the clock, so that the tests take equally long on a slow computer
    const now = performance.now();
    const real = Math.min(1, Math.max(dt, (now - this.last) / 1000));
    this.last = now;
    this.slow = real > 0.15 ? this.slow + 1 : 0;
    this.turn += dt * 8;
    this.k = Math.min(1, this.k + real / TIME);
    if (this.k >= 1 && !this.ran) {
      this.ran = true;
      this.pause();
      this.sync();
    }
  }

  private sync(hint = '') {
    this.setRadio('lesion', this.lesion);
    this.$('.bar').hidden = this.quiz;
    this.setChecked('quiz', this.quiz);
    const known = !this.quiz || this.guess !== null;
    const running = this.playing && !this.ran;
    this.text('.which', known ? (this.lesion === 'none' ? 'Healthy brain' : `Without the ${NAME[this.lesion]}`) : `Patient ${this.round + 1}`);
    this.text('.far', known ? (this.lesion === 'none' ? 'All parts are there.' : 'The missing part is red. Drag to turn.') : 'The lesion is hidden.');
    for (const t of TESTS) {
      const c = this.$(`.cell[data-t=${t}]`);
      const bad = this.ran && differs(t, this.lesion);
      c.classList.toggle('bad', bad);
      const b = c.querySelector('button')!;
      b.hidden = this.quiz || this.lesion === 'none' || ((this.ran || running) && this.marked.size === 0);
      b.disabled = this.ran || running;
      b.setAttribute('aria-pressed', String(this.marked.has(t)));
      b.textContent = !this.ran ? 'Will fail' : this.marked.has(t) ? (bad ? '✓ Will fail: right' : '✗ Will fail: wrong') : bad ? 'You missed this' : 'Fine, as you said';
      const note = this.ran ? run(t, this.lesion).note : '';
      c.querySelector('.note')!.textContent = note;
    }
    this.$('.go').hidden = this.quiz;
    (this.$('.go') as HTMLButtonElement).disabled = running;
    this.text('.go', this.ran ? 'Run them again' : 'Run all tests');
    const el = this.$('.say');
    let s: string;
    if (this.quiz && this.ran && this.guess === null) s = `<strong>Patient ${this.round + 1}. Which structure is missing?</strong><div class="row">${LESIONS.map((l) => `<button type="button" data-l="${l}">${cap(NAME[l])}</button>`).join('')}</div>`;
    else if (this.quiz && this.guess !== null) {
      s = `<strong>${this.guess === this.lesion ? 'Right' : 'Not this time'}: the ${NAME[this.lesion]}.</strong> ${WHY[this.lesion as Exclude<Lesion, 'none'>]} <strong>${this.right} of ${this.round + 1} right.</strong>
        <div class="row"><button type="button" class="next primary">${this.round + 1 < PATIENTS.length ? 'Next patient' : 'Start again'}</button></div>`;
    } else if (running) s = 'The tests are running…';
    else if (this.ran && this.lesion === 'none') s = '<strong>A healthy brain.</strong> The patient’s line lies on the line of the volunteer in every test.';
    else if (this.ran) s = `<strong>Without the ${NAME[this.lesion]}.</strong> ${WHY[this.lesion as Exclude<Lesion, 'none'>]}`;
    else s = hint || (this.lesion === 'none' ? 'Nothing is missing. Run the tests to see what is normal.' : '<strong>First predict.</strong> Press “Will fail” under every test in which you expect a problem. Then run the tests.');
    if (el.innerHTML !== s) {
      el.innerHTML = s;
      el.querySelectorAll<HTMLButtonElement>('button[data-l]').forEach((b) =>
        b.addEventListener('click', () => {
          this.guess = b.dataset.l as Lesion;
          if (this.guess === this.lesion) this.right++;
          this.sync();
        }),
      );
      el.querySelector('.next')?.addEventListener('click', () => {
        this.round = (this.round + 1) % PATIENTS.length;
        if (this.round === 0) this.right = 0;
        this.lesion = PATIENTS[this.round];
        this.clear();
        this.examine();
      });
    }
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    for (const t of TESTS) this.chart(t, pal);
    const cv = this.$('.c-3d') as HTMLCanvasElement;
    const a = this.atlas;
    // The brain stands still while the tests run on a computer that cannot turn it quickly
    if (!a || !cv.clientWidth || (this.playing && this.slow > 2)) return;
    const known = !this.quiz || this.guess !== null;
    const gone = known ? PARTS_OF[this.lesion] : [];
    a.background = pal.bg;
    a.fit();
    a.turn = this.turn;
    a.tilt = this.tilt;
    a.far = 400;
    a.paintCortex('plain', () => '#c9b3a6');
    a.draw(a.meshes.map((m) => {
      const hit = gone.includes(m.id);
      const cortex = m.id === 'cortex';
      return { alpha: hit ? 1 : cortex ? 0.32 : 0.2, color: hit ? HURT : '#b9a79d', glow: hit ? 0.5 : 0 };
    }));
  }

  private chart(test: Test, pal: Record<string, string>) {
    const cv = this.$(`.c-${test}`) as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const r = run(test, this.lesion);
    const k = this.k;
    const size = Math.max(9.5, Math.min(12, w / 19));
    ctx.font = `500 ${size}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    const soft = withAlpha(pal.muted, 0.55);
    if (r.kind === 'bars') {
      const each = h / r.bars.length;
      r.bars.forEach((b, i) => {
        const y = i * each;
        ctx.textAlign = 'left';
        ctx.fillStyle = pal.muted;
        ctx.fillText(b.label, 8, y + each * 0.24);
        const full = w - 16;
        const show = Math.max(0, Math.min(1, k * 3.4 - i * 0.8));
        ctx.fillStyle = pal.surface;
        ctx.fillRect(8, y + each * 0.42, full, each * 0.44);
        ctx.fillStyle = soft;
        ctx.fillRect(8, y + each * 0.42, full * b.healthy * show, each * 0.2);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(8, y + each * 0.64, full * b.patient * show, each * 0.22);
      });
      return;
    }
    const [l, rr, t, b] = [size * 2.1, 8, size * 1.7, size * 1.7];
    const n = r.healthy.length - 1;
    const X = (i: number) => l + (i / n) * (w - l - rr);
    const Y = (v: number) => h - b - ((v - r.lo) / (r.hi - r.lo)) * (h - t - b);
    for (const m of r.marks ?? []) {
      ctx.fillStyle = m.text === 'sauna' ? 'rgba(232,96,76,0.22)' : m.text === 'fridge' ? 'rgba(79,159,224,0.25)' : 'rgba(79,159,224,0.6)';
      ctx.fillRect(X(m.at * n), t, X(m.to * n) - X(m.at * n), h - t - b);
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'center';
      if (m.text) ctx.fillText(m.text, X(((m.at + m.to) / 2) * n), h - b - size * 0.7);
    }
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(l, t);
    ctx.lineTo(l, h - b);
    ctx.lineTo(w - rr, h - b);
    ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.fillText(r.y, 6, size * 0.8);
    ctx.textAlign = 'center';
    ctx.fillText(r.x, (l + w - rr) / 2, h - size * 0.75);
    if (test === 'room') {
      ctx.textAlign = 'right';
      ctx.fillText('37', l - 3, Y(37));
    }
    const upto = Math.round(k * n);
    for (const [vals, color, lw] of [[r.healthy, soft, 3], [r.patient, pal.accent, 2.2]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= upto; i++) {
        const [x, y] = [X(i), Math.max(t, Y(vals[i]))];
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
}
function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

if (!customElements.get('nc-lesion-lab')) customElements.define('nc-lesion-lab', LesionLabElement);
