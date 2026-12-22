import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { direction, explain, pose, question, STANDING, WORDS, type Place, type Question, type Tube, type Word, type XY } from './model';

/**
 * <nc-stand-up>: a capybara gets up and becomes a person, and the direction words turn with its spinal cord.
 *
 * Attributes: preset, t (0 to 100: from four legs to two), words (nerve | body), present, lab-href.
 */

type Words = 'nerve' | 'body';
export const STAND_PRESETS: Record<string, { t: number; words?: Words; quiz?: boolean }> = {
  start: { t: 0 },
  half: { t: 0.5 },
  person: { t: 1 },
  body: { t: 1, words: 'body' },
  quiz: { t: 0, quiz: true },
};
const CORD = '#ffd166';
const NAMES: Record<Place, string> = { brain: 'brain', neck: 'neck', back: 'back' };

export class StandUpElement extends SimElement {
  private t = 0;
  private goal = 0;
  private words: Words = 'nerve';
  private q: Question | null = null;
  private answer: Word | null = null;
  private right = 0;
  private tries = 0;
  private random = rng(Math.floor(performance.now()) + 7);

  protected build(): void {
    this.html(`
      <style>
        canvas { aspect-ratio: 16 / 9; background: linear-gradient(var(--bg-glow), var(--bg)); }
        .ends { display: flex; justify-content: space-between; font-size: 0.82em; color: var(--text-muted); }
        .say { min-height: 4.6em; margin: var(--sim-gap) 0; }
        .quiz { padding: 0.7rem 0.9rem; border-radius: var(--radius); background: var(--surface-2); }
        .quiz p { margin: 0 0 0.6rem; }
        .answers { display: flex; flex-wrap: wrap; gap: 0.45rem; }
        .answers button.right { border-color: var(--good); background: color-mix(in srgb, var(--good) 18%, transparent); opacity: 1; }
        .answers button.wrong { border-color: var(--bad); opacity: 1; }
        .score { font-family: var(--font-mono); font-size: 0.85em; color: var(--text-muted); margin-left: auto; }
        @container (max-width: 560px) { canvas { aspect-ratio: 1; } }
      </style>
      <div class="sim" part="sim">
        ${head('Stand up!', 'What happens to dorsal and ventral when an animal gets up?')}
        ${seg('words', 'Which words', [['nerve', 'Words for the nervous system'], ['body', 'Words for a standing person']])}
        <canvas style="margin-top: 0.8rem" role="img" aria-label="An animal seen from the side with its brain, its spinal cord and arrows for the directions"></canvas>
        ${slider('t', 'Get up', 0, 100, 1)}
        <div class="ends"><span>on four legs</span><span>on two legs</span></div>
        <p class="caption say" aria-live="polite"></p>
        <div class="quiz">
          <div class="row" style="margin: 0"><button class="go" type="button">Test yourself</button><span class="score"></span></div>
          <div class="q" hidden>
            <p style="margin-top: 0.7rem"><strong class="ask"></strong></p>
            <div class="answers">${WORDS.map((w) => `<button type="button" data-w="${w}">${w}</button>`).join('')}</div>
            <p class="why" style="margin: 0.6rem 0 0; min-height: 3em" aria-live="polite"></p>
          </div>
        </div>
        ${footer([])}
      </div>`);
    this.onRange('t', (v) => {
      this.pause();
      this.t = this.goal = v / 100;
      if (this.t < 1) this.words = 'nerve';
      this.stopQuiz();
      this.sync();
    });
    this.onRadio('words', (v) => {
      this.words = v as Words;
      this.stopQuiz();
      if (this.words === 'body') this.moveTo(1);
      this.sync();
    });
    this.on('.go', 'click', () => this.next());
    this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.w as Word)));
    this.on('.png', 'click', () => this.savePng([this.$('canvas') as HTMLCanvasElement], 'Directions in the nervous system', 'directions.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ t: Math.round(this.t * 100), words: this.words }));
    this.applyPreset(this.getAttribute('preset') ?? 'start', true);
    if (this.hasAttribute('t')) this.t = this.goal = this.numAttr('t', 0, 100, 0) / 100;
    if (this.getAttribute('words') === 'body') {
      this.words = 'body';
      this.t = this.goal = 1;
    }
    this.sync();
  }

  applyPreset(name: string, atOnce = false): void {
    const p = STAND_PRESETS[name] ?? STAND_PRESETS.start;
    this.words = p.words ?? 'nerve';
    this.stopQuiz();
    if (atOnce) this.t = this.goal = p.t;
    else this.moveTo(p.t);
    if (p.quiz) this.next();
    this.sync();
  }

  private moveTo(t: number) {
    this.goal = t;
    if (this.reducedMotion) {
      this.t = t;
      this.sync();
    } else if (t !== this.t) this.play();
  }

  private stopQuiz() {
    this.q = null;
    this.answer = null;
    this.tries = this.right = 0;
  }

  private next() {
    this.words = 'nerve';
    this.q = question(this.random, this.q ?? undefined);
    this.answer = null;
    this.moveTo(this.q.t);
    this.sync();
  }

  private choose(w: Word) {
    if (!this.q || this.answer) return;
    this.answer = w;
    this.tries++;
    if (w === this.q.word) this.right++;
    this.sync();
  }

  private sync() {
    this.setRadio('words', this.words);
    this.setRange('t', Math.round(this.t * 100), `${Math.round(this.t * 90)}°`);
    const q = this.q;
    this.$('.q').hidden = !q;
    this.text('.go', q ? (this.answer ? 'Next question' : 'Another one') : 'Test yourself');
    this.text('.score', this.tries ? `${this.right} of ${this.tries} right` : '');
    if (q) {
      this.text('.ask', `The arrow at the ${NAMES[q.place]} points towards …`);
      this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b) => {
        b.disabled = this.answer !== null;
        b.classList.toggle('right', this.answer !== null && b.dataset.w === q.word);
        b.classList.toggle('wrong', this.answer === b.dataset.w && this.answer !== q.word);
      });
      this.text('.why', this.answer ? `${this.answer === q.word ? 'Yes.' : 'Not quite.'} ${explain(q)}` : '');
    }
    this.$('.say').innerHTML = q
      ? 'Look at the brain and the cord, not at the page: up is not always dorsal.'
      : this.words === 'body'
        ? '<strong>Anterior, posterior, superior, inferior.</strong> These words belong to a standing body, and they point the same way everywhere. Doctors use them a lot. In the back, anterior is the same as ventral. In the brain, anterior is the same as rostral.'
        : this.t < 0.15
          ? '<strong>On four legs, it is simple.</strong> Brain and cord lie in one line. Rostral is forwards everywhere, and dorsal is up everywhere.'
          : this.t < 0.9
            ? `<strong>Getting up.</strong> The body turns, but the eyes must still look ahead. So the nervous system gets a bend, now ${Math.round(this.t * 90)}°.`
            : '<strong>On two legs, there is a bend.</strong> In the cord, dorsal now points backwards, and rostral points up. In the brain nothing has changed: dorsal is still up, and rostral is still forwards.';
    this.render();
  }

  protected tick(dt: number): void {
    const d = this.goal - this.t;
    const step = dt * 0.75;
    this.t = Math.abs(d) <= step ? this.goal : this.t + Math.sign(d) * step;
    if (this.t === this.goal) this.pause();
    this.sync();
  }
  stepOnce(): void {}
  reset(): void {
    this.applyPreset('start');
  }

  protected render(): void {
    const cv = this.$('canvas') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const pal = readPalette(this, { along: '--accent', across: '--excite', text: '--text', muted: '--text-muted', bg: '--bg', font: '--font-body' });
    const t = this.t;
    const s = Math.min(w / 3.35, h / 2.68);
    const X = (x: number) => w / 2 + (x + (1 - t) * 0.05) * s;
    const Y = (y: number) => h - (y + 0.22) * s;
    const small = w < 500;

    // Ground
    ctx.strokeStyle = withAlpha(pal.muted, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.08, Y(0));
    ctx.lineTo(w * 0.92, Y(0));
    ctx.stroke();

    const p = pose(t);
    const fur = blend([168, 114, 78], [190, 146, 118], t);
    const dark = blend([112, 74, 50], [138, 100, 80], t);
    const tubes = (list: Tube[], grow: number, color: string) => {
      ctx.fillStyle = color;
      for (const tube of list) for (let i = 1; i < tube.length; i++) capsule(ctx, tube[i - 1], tube[i], grow, X, Y, s);
    };
    const lw = Math.max(2, s * 0.012) / s;
    tubes(p.far, lw, dark);
    tubes(p.far, 0, blend([132, 88, 60], [160, 120, 96], t));
    const ear = (grow: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(X(p.ear[0]), Y(p.ear[1]), (p.ear[2] + grow) * s, 0, 7);
      ctx.fill();
    };
    if (t < 0.6) ear(lw, dark);
    tubes(p.body, lw, dark);
    if (t < 0.6) ear(0, dark);
    tubes(p.body, 0, fur);
    if (t >= 0.6) ear(0, withAlpha(dark, 0.8));
    ctx.fillStyle = '#2b1d16';
    ctx.beginPath();
    ctx.arc(X(p.eye[0]), Y(p.eye[1]), p.eye[2] * s, 0, 7);
    ctx.fill();

    // Nervous system
    const cord = smooth(p.cord);
    const path = () => {
      ctx.beginPath();
      cord.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
    };
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6b4a1f';
    ctx.lineWidth = 0.062 * s;
    path();
    ctx.stroke();
    ctx.strokeStyle = CORD;
    ctx.lineWidth = 0.042 * s;
    path();
    ctx.stroke();
    ctx.lineWidth = Math.max(1, 0.01 * s);
    ctx.strokeStyle = '#6b4a1f';
    ctx.fillStyle = CORD;
    for (const [x, y, rx, ry] of [
      [...p.cerebellum.at, p.cerebellum.r, p.cerebellum.r * 0.85],
      [...p.brain.at, p.brain.w, p.brain.h],
    ] as [number, number, number, number][]) {
      ctx.beginPath();
      ctx.ellipse(X(x), Y(y), rx * s, ry * s, 0, 0, 7);
      ctx.fill();
      ctx.stroke();
    }

    // Arrows
    const size = clamp(s * 0.075, 12, 19);
    const arrow = (at: XY, angle: number, len: number, color: string, label: string, from = 0, beside: 'left' | 'right' | '' = '') => {
      const a = (-angle * Math.PI) / 180;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const [x0, y0] = [X(at[0]) + c * from, Y(at[1]) + d * from];
      const [x1, y1] = [x0 + c * len, y0 + d * len];
      const k = Math.max(7, s * 0.05);
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = Math.max(3, s * 0.02);
      ctx.lineCap = 'butt';
      for (const pass of [0, 1]) {
        if (!pass) {
          ctx.save();
          ctx.strokeStyle = ctx.fillStyle = pal.bg;
          ctx.lineWidth += 4;
        }
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1 - c * k * 0.8, y1 - d * k * 0.8);
        ctx.stroke();
        ctx.beginPath();
        const kk = pass ? k : k + 2.5;
        ctx.moveTo(x1 + (pass ? 0 : c * 3), y1 + (pass ? 0 : d * 3));
        ctx.lineTo(x1 - c * kk - d * kk * 0.62, y1 - d * kk + c * kk * 0.62);
        ctx.lineTo(x1 - c * kk + d * kk * 0.62, y1 - d * kk - c * kk * 0.62);
        ctx.closePath();
        ctx.fill();
        if (!pass) ctx.restore();
      }
      if (!label) return;
      ctx.font = `700 ${size}px ${pal.font}`;
      ctx.textAlign = Math.abs(c) < 0.5 ? 'center' : c > 0 ? 'left' : 'right';
      ctx.textBaseline = Math.abs(d) < 0.5 ? 'middle' : d > 0 ? 'top' : 'bottom';
      let [tx, ty] = [x1 + c * 6, y1 + d * 5];
      if (beside && Math.abs(c) < 0.5) {
        // Next to the tip instead of beyond it, so that brain and back do not write over each other.
        ctx.textAlign = beside === 'left' ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        [tx, ty] = [x1 + (beside === 'left' ? -10 : 10), y1 - d * 6];
      }
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = pal.bg;
      ctx.strokeText(label, tx, ty);
      ctx.fillStyle = color;
      ctx.fillText(label, tx, ty);
      ctx.textBaseline = 'alphabetic';
    };
    const isAlong = (x: Word) => x === 'rostral' || x === 'caudal';
    if (this.q) {
      const q = this.q;
      const at = p.spots[q.place];
      const open = this.answer !== null;
      ctx.beginPath();
      ctx.fillStyle = pal.text;
      ctx.arc(X(at[0]), Y(at[1]), 5, 0, 7);
      ctx.fill();
      arrow(at, direction(q.place, q.word, t), s * 0.34, open ? (isAlong(q.word) ? pal.along : pal.across) : pal.text, open ? q.word : '?', 6);
      return;
    }
    const far = small ? 0.24 : 0.28;
    const beside = (spot: Place, angle: number) => (spot === 'back' ? 'left' : angle === 270 ? 'right' : '');
    if (this.words === 'body') {
      for (const d of STANDING) for (const spot of ['brain', 'back'] as Place[]) arrow(p.spots[spot], d.angle, s * far, d.angle % 180 ? pal.across : pal.along, d.word, s * 0.04, beside(spot, d.angle));
      return;
    }
    for (const spot of ['brain', 'back'] as Place[])
      for (const word of WORDS) arrow(p.spots[spot], direction(spot, word, t), s * far, isAlong(word) ? pal.along : pal.across, word, s * 0.04, t > 0.4 ? beside(spot, direction(spot, word, t)) : '');
  }
}

function blend(a: number[], b: number[], t: number): string {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
}

/** A tube between two circles of different size. */
function capsule(ctx: CanvasRenderingContext2D, a: [number, number, number], b: [number, number, number], grow: number, X: (x: number) => number, Y: (y: number) => number, s: number) {
  const [x0, y0, r0] = [X(a[0]), Y(a[1]), (a[2] + grow) * s];
  const [x1, y1, r1] = [X(b[0]), Y(b[1]), (b[2] + grow) * s];
  const d = Math.hypot(x1 - x0, y1 - y0);
  ctx.beginPath();
  if (d <= Math.abs(r0 - r1) + 0.01) {
    const big = r0 > r1;
    ctx.arc(big ? x0 : x1, big ? y0 : y1, Math.max(r0, r1), 0, 7);
  } else {
    const a0 = Math.atan2(y1 - y0, x1 - x0);
    const k = Math.acos((r0 - r1) / d);
    ctx.arc(x0, y0, r0, a0 + k, a0 - k + 2 * Math.PI);
    ctx.arc(x1, y1, r1, a0 - k, a0 + k);
  }
  ctx.closePath();
  ctx.fill();
}

/** A smooth line through all points. */
function smooth(p: XY[], n = 12): XY[] {
  const out: XY[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    for (let k = 0; k < n; k++) {
      const u = k / n;
      out.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)) as XY);
    }
  }
  out.push(p[p.length - 1]);
  return out;
}

if (!customElements.get('nc-stand-up')) customElements.define('nc-stand-up', StandUpElement);
