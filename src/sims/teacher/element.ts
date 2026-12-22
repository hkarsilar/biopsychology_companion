import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { wireGrid } from '../shared/grid';
import { footer, head, toggle, transport } from '../shared/kit';
import { NET_PALETTE, fontsOf, type NetPal } from '../shared/net-draw';
import { fire, net, num } from '../shared/unit';
import { CELLS, COURSES, MARK, N, Training, exam, makePictures, type Course, type CourseId, type MarkRule } from './model';

/**
 * <nc-teacher>: teach one neuron with 49 inputs to recognise small pictures, watch its weights turn
 * into a picture of what it has learned, and then test it with pictures it has never seen.
 *
 * Attributes: preset, course, mark (0 or 1), seed, present, lab-href.
 */

interface TeacherPreset {
  course: CourseId;
  mark: boolean;
}

export const TEACHER_PRESETS: Record<string, TeacherPreset> = {
  start: { course: 'letters', mark: true },
  photos: { course: 'photos', mark: true },
  cut: { course: 'photos', mark: false },
  anywhere: { course: 'anywhere', mark: true },
};

const PICTURES = 30;
const EXAMS: Record<CourseId, [MarkRule, string][]> = {
  letters: [['none', 'New letters, with new mistakes in them']],
  photos: [
    ['yes', 'New photos, marked like the training photos'],
    ['none', 'New photos without any mark'],
    ['swap', 'New photos with the mark on the wrong ones'],
  ],
  anywhere: [],
};

export class TeacherElement extends SimElement {
  private course: Course = COURSES[0];
  private mark = true;
  private seed = 1;
  private class = new Training([]);
  /** The picture on the bench */
  private light: number[] = new Array(CELLS).fill(0);
  /** Which training picture that is, or −1 for a drawing of your own */
  private onBench = -1;
  private brush = 1;
  private speed = 2;
  private due = 0;
  private map!: HTMLCanvasElement;
  private wall!: HTMLCanvasElement;
  private results: { name: string; share: number }[] = [];
  private cells: HTMLButtonElement[] = [];

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.map) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .courses { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.6rem; }
        .bench { display: grid; gap: var(--sim-gap); grid-template-columns: 1fr 1fr; }
        @container (min-width: 760px) { .bench { grid-template-columns: 1fr 1fr 1.25fr; } }
        @container (max-width: 759px) { .bench .says { grid-column: 1 / -1; } }
        h4 { margin: 0 0 0.4rem; font: 700 1em var(--font-display); }
        h4 small { display: block; font: 400 0.82em var(--font-body); color: var(--text-muted); min-height: 2.6em; }
        .grid { display: grid; grid-template-columns: repeat(${N}, 1fr); gap: 3px; touch-action: none; user-select: none; -webkit-user-select: none; }
        .grid button { min-width: 0; min-height: 0; width: 100%; aspect-ratio: 1; padding: 0; border-radius: 4px; background: var(--bg); }
        .grid button[aria-pressed='true'] { background: #ffc93c; border-color: #e0a100; }
        .map { aspect-ratio: 1 / 1; }
        .wall { height: 206px; }
        @container (max-width: 620px) { .wall { height: 230px; } }
        .big { font: 700 1.35em var(--font-display); margin: 0 0 0.2rem; }
        .verdict { margin: 0.5rem 0 0; font-weight: 600; min-height: 4.4em; }
        .verdict.good { color: var(--good); }
        .verdict.bad { color: var(--bad); }
        .sum { margin: 0; font-family: var(--font-mono); font-size: 0.92em; }
        .bar { height: 0.8rem; border-radius: 99px; background: var(--surface-3); overflow: hidden; margin: 0.35rem 0 0.15rem; }
        .bar i { display: block; height: 100%; background: var(--accent); }
        .exams { display: grid; gap: 0.7rem; margin: 0.6rem 0 0; }
        .exams p { margin: 0; }
        .state { min-height: 3em; margin: 0.6rem 0 0; font-weight: 600; }
        .tag { margin-bottom: 0.6rem; }
        .tag[hidden] { display: none; }
      </style>
      <div class="sim" part="sim">
        ${head(
          'Teach a detector',
          'One neuron, 49 inputs, and you are the teacher',
          transport({
            step: 'Next picture',
            reset: 'Forget everything and start again',
            speeds: [
              ['2', 'Slow'],
              ['12', 'Normal'],
              ['90', 'Fast'],
            ],
          }),
        )}
        <div class="courses" role="group" aria-label="What the neuron should learn">
          ${COURSES.map((c) => `<button type="button" data-course="${c.id}" aria-pressed="false">${c.name}</button>`).join('')}
        </div>
        <p class="caption"></p>
        <div class="bench">
          <div>
            <h4>1. The picture <small>Click or drag to change it and see what the neuron does</small></h4>
            <div class="grid pic" role="group" aria-label="The picture">${Array.from({ length: CELLS }, (_, i) => `<button type="button" data-i="${i}" tabindex="${i ? -1 : 0}"></button>`).join('')}</div>
          </div>
          <div>
            <h4>2. The weights <small>Orange excites, blue inhibits. Dots show where light falls now</small></h4>
            <figure><canvas class="map" role="img"></canvas></figure>
          </div>
          <div class="says">
            <h4>3. The neuron <small>It fires if the sum reaches the threshold</small></h4>
            <p class="big"></p>
            <p class="sum"></p>
            <p class="verdict"></p>
          </div>
        </div>
        <fieldset style="margin-top: var(--sim-gap)">
          <legend>The training pictures</legend>
          <div class="tag">${toggle('mark', 'The photographer’s mark is on the capybara photos', 'Three points in the lower right corner')}</div>
          <figure><canvas class="wall" role="img"></canvas></figure>
          <p class="state" aria-live="polite"></p>
          <div class="row"><button class="round" type="button">One whole round</button><button class="all" type="button">Train until it is done</button></div>
        </fieldset>
        <fieldset class="examine" style="margin-top: var(--sim-gap)">
          <legend>The exam</legend>
          <p style="margin: 0">Training pictures say little. What does the neuron do with pictures that it has never seen?</p>
          <div class="row"><button class="exam primary" type="button">Test it with 200 new pictures</button></div>
          <div class="exams" aria-live="polite"></div>
        </fieldset>
        ${footer([
          ['Space', 'play or pause'],
          ['S', 'next picture'],
          ['Arrows, Enter', 'change the picture'],
        ])}
      </div>`);
    this.map = this.$('.map') as HTMLCanvasElement;
    this.wall = this.$('.wall') as HTMLCanvasElement;
    this.cells = [...this.root.querySelectorAll<HTMLButtonElement>('.pic button')];
    const p = TEACHER_PRESETS[this.getAttribute('preset') ?? ''] ?? TEACHER_PRESETS.start;
    this.seed = this.numAttr('seed', 1, 9999, 1);
    this.load({ course: COURSES.find((c) => c.id === this.getAttribute('course'))?.id ?? p.course, mark: this.hasAttribute('mark') ? this.getAttribute('mark') !== '0' : p.mark });
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = TEACHER_PRESETS[name];
    if (!p) return;
    this.pause();
    this.load(p);
    this.sync();
    this.render();
  }

  private load(p: TeacherPreset) {
    this.course = COURSES.find((c) => c.id === p.course)!;
    this.mark = p.mark;
    this.class = new Training(makePictures(p.course, PICTURES, this.seed, this.mark ? 'yes' : 'none'));
    this.results = [];
    this.due = 0;
    this.bench(0);
  }

  private bench(i: number) {
    this.onBench = i;
    this.light = [...this.class.pictures[i].inputs];
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.due += dt * this.speed;
    let n = 0;
    while (this.due >= 1 && n++ < 20 && this.playing) {
      this.due -= 1;
      this.learnOne();
      if (this.class.done && this.class.at === 0) this.pause();
    }
    if (n) this.sync();
  }

  private learnOne() {
    const l = this.class.next();
    this.bench(l.index);
    this.results = [];
  }

  stepOnce(): void {
    this.learnOne();
    this.sync();
  }
  reset(): void {
    this.pause();
    this.load({ course: this.course.id, mark: this.mark });
    this.sync();
  }

  private rounds(max: number) {
    this.pause();
    for (let i = 0; i < max; i++) {
      this.class.round();
      if (this.class.done) break;
    }
    this.results = [];
    this.bench(this.class.last!.index);
    this.sync();
    this.render();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-course]').forEach((b) =>
      b.addEventListener('click', () => {
        this.pause();
        this.load({ course: b.dataset.course as CourseId, mark: this.mark });
        this.sync();
        this.render();
      }),
    );
    this.on('.mark', 'change', (e) => {
      this.pause();
      this.load({ course: this.course.id, mark: (e.target as HTMLInputElement).checked });
      this.sync();
      this.render();
    });
    wireGrid(this.root, '.pic', N, (i, start) => {
      this.pause();
      if (start) this.brush = 1 - this.light[i];
      this.light[i] = this.brush;
      this.onBench = -1;
      this.sync();
      this.render();
    });
    this.on('.round', 'click', () => this.rounds(1));
    this.on('.all', 'click', () => this.rounds(100));
    this.on('.exam', 'click', () => {
      this.pause();
      this.results = EXAMS[this.course.id].map(([rule, name]) => ({ name, share: exam(this.class.unit, this.course.id, rule) }));
      this.sync();
    });
    this.wall.addEventListener('click', (e) => {
      const r = this.wall.getBoundingClientRect();
      const i = this.wallAt(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
      if (i < 0) return;
      this.pause();
      this.bench(i);
      this.sync();
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([this.map], `Weights after learning: ${this.course.name}`, 'learned-weights.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ course: this.course.id, mark: this.course.id === 'photos' && !this.mark ? '0' : '', seed: String(this.seed) }));
  }

  private sync() {
    const c = this.class;
    const u = c.unit;
    this.root.querySelectorAll<HTMLButtonElement>('[data-course]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.course === this.course.id)));
    this.text('.caption', this.course.story);
    this.$('.tag').hidden = this.course.id !== 'photos';
    this.$('.examine').hidden = this.course.id === 'anywhere';
    this.setChecked('mark', this.mark);
    this.cells.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(this.light[i] === 1));
      b.setAttribute('aria-label', `Row ${Math.floor(i / N) + 1}, column ${(i % N) + 1}`);
    });
    // Straight after a lesson, show what the neuron did before it was corrected.
    const l = c.last && this.onBench === c.last.index ? c.last : null;
    const s = l ? l.sum : net(u.weights, this.light);
    const th = l ? l.before.threshold : u.threshold;
    const fires = l ? l.fired : fire(u, this.light);
    this.text('.big', fires ? `It fires: “${this.course.yes}!”` : 'It stays silent.');
    this.text('.sum', `sum ${num(s)}, threshold ${num(th)}`);
    const v = this.$('.verdict');
    const want = this.onBench >= 0 ? c.pictures[this.onBench].want : null;
    v.className = `verdict ${want === null ? '' : want === fires ? 'good' : 'bad'}`;
    const lit = this.light.reduce((a, b) => a + b, 0);
    this.text(
      '.verdict',
      want === null
        ? 'This is your own picture. The neuron does not learn from it.'
        : want === fires
          ? `Right: this is ${art(want ? this.course.yes : this.course.no)}. Nothing changes.`
          : !l
            ? `Wrong: this is ${art(want ? this.course.yes : this.course.no)}.`
            : `Wrong: this is ${art(want ? this.course.yes : this.course.no)}. The weights of the ${lit} points with light go ${want ? 'up' : 'down'} by ${num(c.rate)}, and the threshold goes ${want ? 'down' : 'up'}.`,
    );
    const round = c.rounds.length + (c.at ? 1 : 0);
    const n = c.pictures.length;
    this.text(
      '.state',
      !c.seen
        ? `${n} pictures. The neuron has not seen any of them yet, and all its weights are zero.`
        : c.done && c.at === 0
          ? `Trained: all ${n} training pictures are right after ${c.rounds.length} rounds.`
          : `Round ${round}. At this moment ${c.right} of ${n} training pictures are right.${
              this.course.id === 'anywhere' && c.rounds.length >= 20 ? ' It will never get all of them. The bars cross each other, and every point of light belongs to one standing and one lying bar.' : ''
            }`,
    );
    this.$('.exams').innerHTML = this.results
      .map((r) => `<div><p>${r.name}: <strong>${Math.round(r.share * 100)}% right</strong></p><div class="bar"><i style="width: ${Math.round(r.share * 100)}%"></i></div></div>`)
      .join('');
    const up = u.weights.filter((w) => w > 0).length;
    const down = u.weights.filter((w) => w < 0).length;
    const marks = MARK.map((i) => u.weights[i]);
    this.map.setAttribute(
      'aria-label',
      `The weights: ${up} points excite, ${down} inhibit.${this.course.id === 'photos' ? ` The three points of the mark have weights ${marks.map(num).join(', ')}; the strongest weight is ${num(Math.max(...u.weights))}.` : ''}`,
    );
    this.wall.setAttribute('aria-label', `${n} training pictures. The upper rows should make the neuron fire, the lower rows should not. ${c.right} are right at this moment.`);
    if (!this.playing && l) this.announce(`${this.$('.big').textContent} ${this.$('.verdict').textContent}`, true);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.map) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    this.drawMap(p);
    this.drawWall(p);
  }

  private drawMap(p: NetPal) {
    const { w, h } = fitCanvas(this.map);
    const ctx = this.map.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const s = Math.min(w, h) / N;
    const u = this.class.unit;
    const max = Math.max(0.3, ...u.weights.map(Math.abs));
    const f = fontsOf(this);
    for (let i = 0; i < CELLS; i++) {
      const x = (i % N) * s;
      const y = Math.floor(i / N) * s;
      const v = u.weights[i];
      ctx.fillStyle = p.bg;
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      if (Math.abs(v) > 1e-9) {
        ctx.fillStyle = withAlpha(v > 0 ? p.excite : p.inhibit, 0.18 + 0.82 * (Math.abs(v) / max));
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      }
      if (this.light[i]) {
        ctx.fillStyle = '#ffc93c';
        ctx.strokeStyle = 'rgba(20, 12, 8, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + s * 0.8, y + s * 0.2, Math.max(3, s * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (Math.abs(v) > 1e-9) {
        ctx.fillStyle = p.text;
        ctx.font = `700 ${Math.max(11, s * 0.34)}px ${f.mono}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(v > 0 ? '+' : '−', x + s / 2, y + s / 2 + 1);
      }
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  /** Where each training picture hangs: "fire" pictures in the upper half, the others below. */
  private layout(w: number, h: number) {
    const ps = this.class.pictures;
    const half = Math.ceil(ps.length / 2);
    const rows = w < 560 ? 2 : 1;
    const per = Math.ceil(half / rows);
    const label = 20;
    const cellH = (h - 2 * label) / (2 * rows);
    const size = Math.min(w / per - 6, cellH - 20);
    const seen = [0, 0];
    return ps.map((p) => {
      const k = seen[p.want]++;
      const row = Math.floor(k / per);
      return { x: (k % per) * (size + 6) + 2, y: (p.want ? 0 : h / 2) + label + row * cellH, size };
    });
  }

  private wallAt(x: number, y: number, w: number, h: number): number {
    return this.layout(w, h).findIndex((c) => x >= c.x - 2 && x <= c.x + c.size + 4 && y >= c.y - 2 && y <= c.y + c.size + 16);
  }

  private drawWall(p: NetPal) {
    const { w, h } = fitCanvas(this.wall);
    const ctx = this.wall.getContext('2d')!;
    const f = fontsOf(this);
    ctx.clearRect(0, 0, w, h);
    ctx.font = `700 13px ${f.body}`;
    ctx.fillStyle = p.text;
    ctx.fillText('It should fire for these', 2, 13);
    ctx.fillText('It should stay silent for these', 2, h / 2 + 13);
    const c = this.class;
    this.layout(w, h).forEach((at, i) => {
      const pic = c.pictures[i];
      const s = at.size / N;
      ctx.fillStyle = p.surface;
      ctx.fillRect(at.x, at.y, at.size, at.size);
      ctx.fillStyle = '#ffc93c';
      pic.inputs.forEach((x, k) => {
        if (x) ctx.fillRect(at.x + (k % N) * s + 0.4, at.y + Math.floor(k / N) * s + 0.4, s - 0.8, s - 0.8);
      });
      ctx.strokeStyle = i === this.onBench ? p.accent : p.line;
      ctx.lineWidth = i === this.onBench ? 3 : 1;
      ctx.strokeRect(at.x - 0.5, at.y - 0.5, at.size + 1, at.size + 1);
      if (c.seen) {
        const ok = fire(c.unit, pic.inputs) === pic.want;
        ctx.fillStyle = ok ? p.good : p.bad;
        ctx.font = `700 13px ${f.body}`;
        ctx.textAlign = 'center';
        ctx.fillText(ok ? '✓' : '✗', at.x + at.size / 2, at.y + at.size + 14);
        ctx.textAlign = 'left';
      }
    });
  }
}

/** a T, an L, a capybara, no capybara */
function art(name: string): string {
  return name.startsWith('no ') ? `a photo with ${name}` : /^[LF]/.test(name) ? `an ${name}` : `a ${name}`;
}

if (!customElements.get('nc-teacher')) customElements.define('nc-teacher', TeacherElement);
