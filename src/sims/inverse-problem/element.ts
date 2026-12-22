import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { angleOf, BRAIN, match, RIDDLES, scalpOf, SENSORS, tuned, type Source } from './model';

/**
 * <nc-inverse-problem>: the voltage around the head is known. Place one source that explains it.
 *
 * Attributes: preset, riddle (0 to 2), present, lab-href.
 */

export const SOURCE_PRESETS: Record<string, { riddle: number; mode?: 'silent' }> = { start: { riddle: 0 }, strip: { riddle: 1 }, pair: { riddle: 2 }, silent: { riddle: 0, mode: 'silent' } };
const PLUS = '#ef6a4c';
const MINUS = '#3f86d8';
const GOOD = 0.9;
/** Two walls of one fold, pointing at each other */
const FOLD: Source[] = [
  { x: 0.385, y: 0.44, a: 0.2, s: 1 },
  { x: 0.475, y: 0.455, a: 0.2 + Math.PI, s: 1 },
];

export class InverseProblemElement extends SimElement {
  private riddle = 0;
  private mode: 'riddle' | 'silent' = 'riddle';
  private goal: number[] = [];
  private mine: Source = { x: 0.1, y: 0.1, a: Math.PI / 2, s: 1 };
  private fit = 0;
  private open = false;
  private one = false;

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
        .c-head { aspect-ratio: 1; touch-action: none; cursor: grab; } .c-curve { aspect-ratio: 1.75; }
        .meter { margin: 0.8rem 0 0; font-weight: 700; } .meter span { font-variant-numeric: tabular-nums; } .go { flex-wrap: wrap; margin-top: 0.7rem; } .say { min-height: 7em; margin-top: 0.8rem; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('Where does it come from?', 'Drag the arrow until its voltage (line) fits the measured one (dots).', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="main">
          <figure><canvas class="c-head" tabindex="0" role="application" aria-label="The head from above with 32 electrodes and your source. Move it with the arrow keys, turn it with comma and full stop."></canvas><figcaption>The head from above, the nose at the top. Outer ring: measured. Inner ring: from your source.</figcaption></figure>
          <div>
            <figure><canvas class="c-curve" role="img" aria-label="Voltage around the head, measured and from your source"></canvas><figcaption>Once around the head, starting at the nose.</figcaption></figure>
            <p class="meter"></p>
            <div class="row go"><button type="button" class="show primary">Show what was really there</button><button type="button" class="next">Next head</button></div>
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        ${footer([['← ↑ ↓ →', 'move the source'], [', .', 'turn it']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.on('.show', 'click', () => {
      if (this.mode === 'silent') this.one = !this.one;
      else this.open = true;
      this.sync();
    });
    this.on('.next', 'click', () => this.load((this.riddle + 1) % RIDDLES.length));
    const cv = this.$('.c-head') as HTMLCanvasElement;
    let drag: 'body' | 'tip' | null = null;
    const at = (e: PointerEvent): [number, number] => {
      const r = cv.getBoundingClientRect();
      const s = r.width * 0.4;
      return [(e.clientX - r.left - r.width / 2) / s, -(e.clientY - r.top - r.height * 0.52) / s];
    };
    cv.addEventListener('pointerdown', (e) => {
      if (this.mode === 'silent' || this.open) return;
      const [x, y] = at(e);
      const m = this.mine;
      const tip = [m.x + Math.cos(m.a) * 0.27, m.y + Math.sin(m.a) * 0.27];
      drag = Math.hypot(x - tip[0], y - tip[1]) < 0.13 ? 'tip' : 'body';
      cv.setPointerCapture(e.pointerId);
      if (drag === 'body') this.put(x, y, m.a);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [x, y] = at(e);
      if (drag === 'body') this.put(x, y, this.mine.a);
      else this.put(this.mine.x, this.mine.y, Math.atan2(y - this.mine.y, x - this.mine.x));
    });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (drag = null));
    cv.addEventListener('keydown', (e) => {
      if (this.mode === 'silent' || this.open) return;
      const m = this.mine;
      const d: Record<string, [number, number, number]> = { ArrowLeft: [-0.03, 0, 0], ArrowRight: [0.03, 0, 0], ArrowUp: [0, 0.03, 0], ArrowDown: [0, -0.03, 0], ',': [0, 0, 0.09], '.': [0, 0, -0.09] };
      const k = d[e.key];
      if (!k) return;
      e.preventDefault();
      e.stopPropagation();
      this.put(m.x + k[0], m.y + k[1], m.a + k[2]);
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-curve') as HTMLCanvasElement], 'Where does it come from?', 'source.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ riddle: this.riddle }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('riddle')) this.load(this.numAttr('riddle', 0, RIDDLES.length - 1, 0));
  }

  applyPreset(name: string): void {
    const p = SOURCE_PRESETS[name] ?? SOURCE_PRESETS.start;
    this.mode = p.mode ?? 'riddle';
    this.one = false;
    if (this.mode === 'silent') this.sync();
    else this.load(p.riddle);
  }
  reset(): void {
    if (this.mode === 'silent') this.applyPreset('silent');
    else this.load(this.riddle);
  }
  stepOnce(): void {}
  protected tick(): void {}

  private load(n: number) {
    this.mode = 'riddle';
    this.riddle = n;
    this.open = false;
    // A little noise, as in every recording
    this.goal = scalpOf(RIDDLES[n].sources).map((v, i) => v + 0.02 * Math.sin(i * 12.9 + n * 3));
    this.put(0.1, 0.1, Math.PI / 2);
  }
  private put(x: number, y: number, a: number) {
    const r = Math.hypot(x, y);
    const k = r > BRAIN - 0.03 ? (BRAIN - 0.03) / r : 1;
    this.mine = tuned(this.goal, { x: x * k, y: y * k, a, s: 1 });
    this.fit = match(this.goal, scalpOf([this.mine]));
    this.sync();
  }

  private sync() {
    const silent = this.mode === 'silent';
    const pct = Math.round(this.fit * 100);
    const good = this.fit >= GOOD;
    const r = RIDDLES[this.riddle];
    this.$('.meter').hidden = silent;
    this.$('.meter').innerHTML = `Your source explains <span>${pct}%</span> of the voltage.`;
    (this.$('.show') as HTMLButtonElement).disabled = !silent && (!good || this.open);
    this.text('.show', silent ? (this.one ? 'Both walls active' : 'Only one wall active') : 'Show what was really there');
    this.text('.next', silent ? 'To the riddles' : 'Next head');
    let s: string;
    if (silent)
      s = this.one
        ? '<strong>With one wall alone, the scalp shows a clear pattern.</strong>'
        : '<strong>Very active, and nothing to measure.</strong> The two walls of a fold face each other. Plus and minus cancel out, and the scalp stays nearly flat. The same happens in deep nuclei where the cells point in all directions. A flat EEG channel does not mean that nothing happens.';
    else if (this.open) {
      const d = Math.min(...r.sources.map((q) => Math.hypot(q.x - this.mine.x, q.y - this.mine.y)));
      s = `<strong>${r.title}</strong> ${r.text} Your source is ${Math.round(d * 90)} mm away from the nearest real one.`;
    } else if (good) s = `<strong>${pct}% explained. A very good fit.</strong> Would you publish it? Look at what was really there.`;
    else s = `<strong>Head ${this.riddle + 1} of ${RIDDLES.length}.</strong> Drag the round end to move your source and the tip to turn it. Its strength is adjusted for you. Get above ${GOOD * 100}%.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const silent = this.mode === 'silent';
    const real = silent ? (this.one ? FOLD.slice(0, 1) : FOLD) : RIDDLES[this.riddle].sources;
    const goal = silent ? scalpOf(real) : this.goal;
    const mine = scalpOf([this.mine]);
    const top = silent ? 1.1 : Math.max(...goal.map(Math.abs)) * 1.15;
    const cv = this.$('.c-head') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const s = w * 0.4;
    const [cx, cy] = [w / 2, h * 0.52];
    const P = (x: number, y: number): [number, number] => [cx + x * s, cy - y * s];
    // Head, seen from above
    ctx.fillStyle = '#d9a184';
    ctx.beginPath();
    ctx.moveTo(...P(-0.13, 0.98));
    ctx.lineTo(...P(0, 1.16));
    ctx.lineTo(...P(0.13, 0.98));
    ctx.fill();
    for (const sgn of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + sgn * s * 1.02, cy, s * 0.06, s * 0.17, 0, 0, 7);
      ctx.fill();
    }
    const disc = (r: number, c: string) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(cx, cy, r * s, 0, 7);
      ctx.fill();
    };
    disc(1, '#d9a184');
    disc(0.93, '#e9e2d0');
    disc(0.85, '#a9cfe6');
    disc(BRAIN, '#39405c');
    ctx.strokeStyle = '#59617f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(...P(0, BRAIN));
    ctx.lineTo(...P(0, -BRAIN));
    ctx.stroke();
    if (silent) {
      // The fold
      ctx.strokeStyle = '#a9cfe6';
      ctx.lineWidth = s * 0.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(...P(0.55, 0.57));
      ctx.quadraticCurveTo(...P(0.42, 0.52), ...P(0.44, 0.24));
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    const color = (v: number) => withAlpha(v > 0 ? PLUS : MINUS, 0.12 + 0.88 * Math.min(1, Math.abs(v) / top));
    for (let i = 0; i < SENSORS; i++) {
      const a = angleOf(i);
      const ring = (r: number, v: number, size: number) => {
        const [x, y] = P(Math.cos(a) * r, Math.sin(a) * r);
        ctx.fillStyle = '#f4f1ea';
        ctx.beginPath();
        ctx.arc(x, y, size, 0, 7);
        ctx.fill();
        ctx.fillStyle = color(v);
        ctx.fill();
        ctx.strokeStyle = '#1b2233';
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      ring(1.02, goal[i], s * 0.062);
      if (!silent) ring(0.885, mine[i], s * 0.04);
    }
    const arrow = (q: Source, c: string, len: number, wide: number) => {
      const [x0, y0] = P(q.x, q.y);
      const [x1, y1] = P(q.x + Math.cos(q.a) * len, q.y + Math.sin(q.a) * len);
      const n = Math.atan2(y1 - y0, x1 - x0);
      ctx.strokeStyle = c;
      ctx.fillStyle = c;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1 - Math.cos(n) * wide * 1.6, y1 - Math.sin(n) * wide * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - Math.cos(n - 0.5) * wide * 3.2, y1 - Math.sin(n - 0.5) * wide * 3.2);
      ctx.lineTo(x1 - Math.cos(n + 0.5) * wide * 3.2, y1 - Math.sin(n + 0.5) * wide * 3.2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0, y0, wide * 1.35, 0, 7);
      ctx.fill();
    };
    if (!silent) arrow(this.mine, '#b79bff', 0.27, s * 0.042);
    if (silent || this.open) for (const q of real) arrow(q, '#ffd166', 0.12 + 0.12 * Math.min(1, q.s), s * 0.034);
    ctx.font = `600 ${Math.max(11, w * 0.027)}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'left';
    if (!silent) {
      ctx.fillStyle = '#b79bff';
      ctx.fillText('● your source', 6, h - 12);
    }
    if (silent || this.open) {
      ctx.textAlign = 'right';
      ctx.fillStyle = document.documentElement.dataset.theme === 'light' ? '#8a6200' : '#ffd166';
      ctx.fillText('● really there', w - 6, h - 12);
    }
    this.curve(pal, goal, silent ? null : mine, top);
  }
  private curve(pal: Record<string, string>, goal: number[], mine: number[] | null, top: number) {
    const cv = this.$('.c-curve') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, b] = [12, 12, 24];
    const X = (i: number) => l + (i / SENSORS) * (w - l - r);
    const Y = (v: number) => (h - b) / 2 - (v / top) * ((h - b) / 2 - 8);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let q = 0; q <= 4; q++) {
      ctx.moveTo(X((q * SENSORS) / 4), 0);
      ctx.lineTo(X((q * SENSORS) / 4), h - b);
    }
    ctx.stroke();
    ctx.strokeStyle = pal.muted;
    ctx.beginPath();
    ctx.moveTo(l, Y(0));
    ctx.lineTo(w - r, Y(0));
    ctx.stroke();
    ctx.font = `500 12px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textBaseline = 'middle';
    ['nose', 'right ear', 'back', 'left ear', 'nose'].forEach((t, q) => {
      ctx.textAlign = q === 0 ? 'left' : q === 4 ? 'right' : 'center';
      ctx.fillText(t, X((q * SENSORS) / 4), h - 11);
    });
    if (mine) {
      ctx.strokeStyle = document.documentElement.dataset.theme === 'light' ? '#6b45d9' : '#b79bff';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i <= SENSORS; i++) ctx.lineTo(X(i), Y(mine[i % SENSORS]));
      ctx.stroke();
    }
    for (let i = 0; i <= SENSORS; i++) {
      const v = goal[i % SENSORS];
      ctx.fillStyle = v > 0 ? PLUS : MINUS;
      ctx.beginPath();
      ctx.arc(X(i), Y(v), 4, 0, 7);
      ctx.fill();
    }
  }
}

if (!customElements.get('nc-inverse-problem')) customElements.define('nc-inverse-problem', InverseProblemElement);
