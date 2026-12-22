import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { Attempt, corners, DAYS, HALF, learner, PER_DAY, track, wobble, type P } from './model';

/**
 * <nc-mirror-tracing>: draw a star that you see only in a mirror, and compare yourself with a man who cannot remember doing it.
 *
 * Attributes: preset, who (you | hm), mirror (on | off), present, lab-href.
 */

type Who = 'you' | 'hm';
export const MIRROR_PRESETS: Record<string, { who?: Who; mirror?: boolean }> = {
  start: {},
  plain: { mirror: false },
  hm: { who: 'hm' },
};
const STAR = track(corners());
const TOTAL = DAYS * PER_DAY;
/** Seconds that the simulated patient takes for one star, at first and later */
const took = (n: number) => 5.5 - Math.min(3, n * 0.4);
const TALK = [
  '<strong>Day 1.</strong> “Have you ever done this before?” “No. What is it?”',
  '<strong>Day 2.</strong> The same doctor, the same room. “Have we met?” “I don’t think so.” “And this star, do you know it?” “No, it is new to me.”',
  '<strong>Day 3.</strong> “Have you done this before?” “No, never.” He takes the pencil and draws the star with hardly a mistake.',
];

export class MirrorTracingElement extends SimElement {
  private who: Who = 'you';
  private mirror = true;
  private real = false;
  private now = new Attempt(STAR);
  private mine: { errors: number; time: number; mirror: boolean }[] = [];
  private n = 0;
  private s = 0;
  private wait = 0;
  private started = false;
  private drag: { id: number; x: number; y: number } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.4rem; align-items: center; margin-bottom: 0.8rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 0.9rem; align-items: start; }
        .c-star { aspect-ratio: 1; touch-action: none; cursor: grab; } .c-star.on { cursor: none; } .c-star:focus-visible { outline: 3px solid var(--focus); }
        .c-chart { aspect-ratio: 1.45; }
        .said { min-height: 5.6em; margin: 0.8rem 0 0; }
        .now { display: flex; gap: 1.4rem; margin: 0.7rem 0 0; } .now b { font-family: var(--font-mono); font-size: 1.35em; display: block; line-height: 1.2; }
        .now span { font-size: 0.86em; color: var(--text-muted); }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('Mirror tracing', 'Draw between the two lines. Your hand is behind a screen, and you see it in a mirror.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar">${seg('who', 'Who draws', [['you', 'You draw'], ['hm', 'Watch H.M.']])}${toggle('mirror', 'Mirror')}<span class="r">${toggle('real', 'Show my real hand')}</span></div>
        <div class="main">
          <figure><canvas class="c-star" tabindex="0" role="application" aria-label="The star. Hold the mouse button or a finger down and move, or use the arrow keys."></canvas><figcaption class="cap"></figcaption></figure>
          <div>
            <figure><canvas class="c-chart" role="img" aria-label="Errors in every attempt"></canvas></figure>
            <div class="now"><div><b class="e">0</b><span>errors</span></div><div><b class="t">0 s</b><span>time</span></div><div><b class="d">0%</b><span>of the star</span></div></div>
            <div class="caption said" aria-live="polite"></div>
            <div class="row" style="margin-top:.7rem"><button type="button" class="again primary">New attempt</button></div>
          </div>
        </div>
        ${footer([['← → ↑ ↓', 'move the pencil'], ['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('who', (v) => {
      this.who = v as Who;
      this.begin();
    });
    this.on('.mirror', 'change', (e) => {
      this.mirror = (e.target as HTMLInputElement).checked;
      this.fresh();
      this.sync();
    });
    this.on('.real', 'change', (e) => {
      this.real = (e.target as HTMLInputElement).checked;
      this.render();
    });
    this.on('.again', 'click', () => {
      if (this.who === 'hm') this.begin();
      else this.fresh();
      this.sync();
    });
    const cv = this.$('.c-star') as HTMLCanvasElement;
    cv.addEventListener('pointerdown', (e) => {
      if (this.who !== 'you') return;
      if (this.now.finished) this.fresh();
      cv.setPointerCapture(e.pointerId);
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      cv.classList.add('on');
      this.go();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      const w = cv.getBoundingClientRect().width;
      this.hand((e.clientX - this.drag.x) / w, (e.clientY - this.drag.y) / w);
      this.drag.x = e.clientX;
      this.drag.y = e.clientY;
    });
    const up = () => {
      this.drag = null;
      cv.classList.remove('on');
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('keydown', (e) => {
      const way: Record<string, P> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const d = way[e.key];
      if (!d || this.who !== 'you') return;
      e.preventDefault();
      e.stopPropagation();
      if (this.now.finished) this.fresh();
      this.go();
      this.hand(d[0] * 0.012, d[1] * 0.012);
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-chart') as HTMLCanvasElement], 'Mirror tracing', 'mirror-tracing.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ who: this.who, mirror: this.mirror ? 'on' : 'off' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const w = this.getAttribute('who');
    if (w === 'you' || w === 'hm') this.who = w;
    const m = this.getAttribute('mirror');
    if (m === 'on' || m === 'off') this.mirror = m === 'on';
    this.begin();
  }

  applyPreset(name: string): void {
    const p = MIRROR_PRESETS[name] ?? MIRROR_PRESETS.start;
    this.who = p.who ?? 'you';
    this.mirror = p.mirror ?? true;
    this.begin();
  }
  reset(): void {
    this.mine = [];
    this.mirror = true;
    this.begin();
  }
  stepOnce(): void {}

  private begin() {
    this.n = 0;
    this.wait = 0;
    this.fresh();
    this.sync();
    if (this.who === 'hm') {
      this.wait = 1.8;
      if (this.reducedMotion) {
        this.n = TOTAL - 1;
        while (!this.now.finished && this.s <= 1) this.auto(0.002);
        this.n = TOTAL;
        this.sync();
      } else this.play();
    }
  }
  private fresh() {
    this.pause();
    this.now = new Attempt(STAR);
    this.s = 0;
    this.started = false;
  }
  private go() {
    if (this.started) return;
    this.started = true;
    this.play();
    this.sync();
  }

  /** The hand moves; in the mirror, away from you becomes towards you. */
  private hand(dx: number, dy: number) {
    const before = this.now.finished;
    this.now.move(dx, this.mirror ? -dy : dy);
    if (this.now.finished && !before) {
      this.mine.push({ errors: this.now.errors, time: this.now.time, mirror: this.mirror });
      this.pause();
      this.sync();
    } else this.render();
  }
  private auto(ds: number) {
    this.s += ds;
    const [x, y] = wobble(STAR, this.s, learner(this.n));
    this.now.move(x - this.now.pen[0], y - this.now.pen[1]);
  }

  protected tick(dt: number): void {
    if (this.who === 'you') {
      this.now.time += dt;
      return;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (this.n >= TOTAL) return this.pause();
    if (!this.now.finished && this.s < 1.02) {
      this.now.time += dt * 9;
      const steps = Math.max(1, Math.round((dt / took(this.n)) * 500));
      for (let i = 0; i < steps; i++) this.auto(0.002);
      return;
    }
    this.n++;
    if (this.n < TOTAL) {
      this.now = new Attempt(STAR);
      this.s = 0;
      this.wait = this.n % PER_DAY ? 0.3 : 3.6;
    }
    this.sync();
  }

  private sync() {
    this.setRadio('who', this.who);
    this.setChecked('mirror', this.mirror);
    const you = this.who === 'you';
    this.$('.r').hidden = !you;
    (this.$('.mirror') as HTMLInputElement).disabled = !you;
    this.$('.again').textContent = you ? 'New attempt' : 'Watch again';
    this.text('.cap', you ? (this.mirror ? 'Hold down and move. When your hand goes up, the pencil in the mirror goes down.' : 'Hold down and move. No mirror: the pencil follows your hand.') : 'H.M. draws the star three times a day, on three days. Shown much faster than real time.');
    let say: string;
    if (!you) say = this.n >= TOTAL ? '<strong>What did he learn?</strong> His hand has learned the task and kept it over two nights. He himself does not know that he has ever seen it.' : TALK[Math.floor(this.n / PER_DAY)];
    else {
      const k = this.mine.filter((m) => m.mirror).length;
      const last = this.mine[this.mine.length - 1];
      if (this.started && !this.now.finished) say = 'An error is every time the pencil leaves the track. You may let go and take a new grip.';
      else if (!last) say = 'Start at the yellow dot and go round the star in the direction of the arrow.';
      else {
        const text = `<strong>Attempt ${this.mine.length}: ${last.errors} ${last.errors === 1 ? 'error' : 'errors'} in ${Math.round(last.time)} seconds.</strong> `;
        say = text + (!last.mirror ? 'That was without the mirror. Switch it on and try the same.' : k === 1 ? 'The first one is terrible for everybody. Do it again.' : k < 4 ? 'Are you getting better? Where do you still get stuck?' : 'You know that you are getting better, because you remember the first attempts. H.M. never did.');
      }
    }
    const el = this.$('.said');
    if (el.innerHTML !== say) el.innerHTML = say;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-star') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    this.text('.e', String(this.now.errors));
    this.text('.t', `${Math.round(this.now.time)} s`);
    this.text('.d', `${Math.round(Math.min(1, this.now.done / 0.985) * 100)}%`);
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', bad: '--bad', good: '--good', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const X = (p: P) => p[0] * w;
    const Y = (p: P) => p[1] * w;
    const path = () => {
      ctx.beginPath();
      STAR.points.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    path();
    ctx.strokeStyle = pal.muted;
    ctx.lineWidth = HALF * 2 * w + 3;
    ctx.stroke();
    ctx.strokeStyle = pal.surface;
    ctx.lineWidth = HALF * 2 * w - 1;
    ctx.stroke();
    // Which way to go
    const [a, b] = [STAR.points[0], STAR.points[1]];
    const u: P = [(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])];
    const q: P = [a[0] + u[0] * 0.13 + 0.07, a[1] + u[1] * 0.13 - 0.03];
    ctx.strokeStyle = pal.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo((q[0] - u[0] * 0.05) * w, (q[1] - u[1] * 0.05) * w);
    ctx.lineTo((q[0] + u[0] * 0.05) * w, (q[1] + u[1] * 0.05) * w);
    for (const s of [2.5, -2.5]) {
      const g = Math.atan2(u[1], u[0]) + s;
      ctx.moveTo((q[0] + u[0] * 0.05) * w, (q[1] + u[1] * 0.05) * w);
      ctx.lineTo((q[0] + u[0] * 0.05 + Math.cos(g) * 0.022) * w, (q[1] + u[1] * 0.05 + Math.sin(g) * 0.022) * w);
    }
    ctx.stroke();
    // The drawn line, red outside
    const drawLine = (flip: boolean, alpha: number) => {
      const { line, off } = this.now;
      const F = (p: P) => (flip ? w * (2 * STAR.points[0][1] - p[1]) : Y(p));
      ctx.lineWidth = Math.max(2, w * 0.006);
      let i = 1;
      while (i < line.length) {
        const red = off[i];
        ctx.beginPath();
        ctx.moveTo(X(line[i - 1]), F(line[i - 1]));
        while (i < line.length && off[i] === red) {
          ctx.lineTo(X(line[i]), F(line[i]));
          i++;
        }
        ctx.strokeStyle = withAlpha(red ? pal.bad : pal.accent, alpha);
        ctx.stroke();
      }
    };
    drawLine(false, 1);
    ctx.fillStyle = '#ffd166';
    if (!this.started && this.who === 'you' && !this.now.finished) {
      ctx.beginPath();
      ctx.arc(X(a), Y(a), w * 0.016, 0, 7);
      ctx.fill();
    }
    pencil(ctx, X(this.now.pen), Y(this.now.pen), w * 0.13, false);
    if (this.real && this.who === 'you' && this.mirror) {
      // The hand itself, as it would look without the mirror
      ctx.save();
      const k = 0.25;
      ctx.translate(w * (0.5 - k / 2), w * (0.525 - k / 2));
      ctx.fillStyle = withAlpha(pal.surface, 1);
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(0, 0, w * k, w * k, 10);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.scale(k, -k);
      ctx.translate(0, -w);
      path();
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = HALF * 2 * w;
      ctx.stroke();
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      this.now.line.forEach((p, i) => (i ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p))));
      ctx.stroke();
      ctx.restore();
      pencil(ctx, X(this.now.pen) * k, (w - Y(this.now.pen)) * k, w * 0.07, false);
      ctx.fillStyle = pal.text;
      ctx.font = `500 ${Math.max(10, w * 0.023)}px ${pal.font}`;
      ctx.textAlign = 'center';
      ctx.fillText('your hand', (w * k) / 2, w * k - 6);
      ctx.restore();
    }
    this.chart(pal);
  }

  private chart(pal: { bg: string; text: string; muted: string; line: string; accent: string; font: string; surface: string }) {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const mine = this.mine.filter((m) => m.mirror).slice(-TOTAL);
    const top = Math.max(30, ...mine.map((m) => m.errors + 3));
    const [l, r, t, b] = [40, 12, 30, 44];
    const X = (n: number) => l + ((n + 0.5) / TOTAL) * (w - l - r);
    const Y = (e: number) => h - b - (e / top) * (h - t - b);
    ctx.font = `500 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    for (let d = 0; d < DAYS; d++) {
      const x = X(d * PER_DAY - 0.5);
      if (d % 2 === 0) {
        ctx.fillStyle = pal.surface;
        ctx.fillRect(x, t, X(PER_DAY) - X(0), h - t - b);
      }
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'center';
      if (this.who === 'hm') ctx.fillText(`day ${d + 1}`, X(d * PER_DAY + 1), t - 12);
    }
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    for (let e = 0; e <= top; e += top > 45 ? 20 : 10) {
      ctx.beginPath();
      ctx.moveTo(l, Y(e));
      ctx.lineTo(w - r, Y(e));
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText(String(e), l - 7, Y(e));
    }
    ctx.textAlign = 'center';
    for (let n = 0; n < TOTAL; n++) ctx.fillText(String(n + 1), X(n), h - b + 13);
    ctx.fillText('attempt', (l + w - r) / 2, h - 12);
    ctx.textAlign = 'left';
    ctx.fillText('errors', 6, 12);
    const series = (vals: number[], color: string, square: boolean) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      for (let i = 1; i < vals.length; i++) {
        ctx.setLineDash(square && i % PER_DAY === 0 ? [3, 5] : []);
        ctx.beginPath();
        ctx.moveTo(X(i - 1), Y(vals[i - 1]));
        ctx.lineTo(X(i), Y(vals[i]));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      vals.forEach((v, i) => {
        ctx.beginPath();
        if (square) ctx.rect(X(i) - 4, Y(v) - 4, 8, 8);
        else ctx.arc(X(i), Y(v), 5, 0, 7);
        ctx.fill();
      });
    };
    const hm = '#d9822b';
    const shown = this.who === 'hm' ? this.n : TOTAL;
    series(Array.from({ length: shown }, (_, n) => learner(n)), hm, true);
    if (this.who === 'you') series(mine.map((m) => m.errors), pal.accent, false);
    ctx.textAlign = 'right';
    ctx.font = `600 12px ${pal.font}`;
    ctx.fillStyle = hm;
    if (this.who === 'you') {
      ctx.fillText('■ H.M. (pattern)', w - r, 12);
      ctx.fillStyle = pal.accent;
      ctx.fillText('● you', w - r - ctx.measureText('■ H.M. (pattern)').width - 14, 12);
    }
  }
}

/** A pencil with its point at (x, y) */
function pencil(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, flip: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(flip ? 0.6 : -0.6);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#1b2233';
  const part = (color: string, pts: P[]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([a, b], i) => (i ? ctx.lineTo(a * s, b * s) : ctx.moveTo(a * s, b * s)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  part('#f3dcb4', [[0, 0], [0.26, -0.07], [0.26, 0.07]]);
  part('#1b2233', [[0, 0], [0.08, -0.022], [0.08, 0.022]]);
  part('#f2b134', [[0.26, -0.07], [1, -0.07], [1, 0.07], [0.26, 0.07]]);
  part('#e58a8a', [[1, -0.07], [1.12, -0.07], [1.12, 0.07], [1, 0.07]]);
  ctx.restore();
}

if (!customElements.get('nc-mirror-tracing')) customElements.define('nc-mirror-tracing', MirrorTracingElement);
