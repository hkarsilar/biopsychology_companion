import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { bandOf, BANDS, blink, cell, CELLS, hum, jaw, scalp, spectrum, STATES, type State } from './model';

/**
 * <nc-brain-waves>: a patch of cells under an electrode. Together they make a wave, apart they are silent.
 *
 * Attributes: preset, state, sync (0 to 100), hz, hum, filter, present, lab-href.
 */

export const WAVE_PRESETS: Record<string, { state?: State; sync?: number; hz?: number; hum?: boolean; blink?: boolean }> = {
  start: { state: 'open' },
  closed: { state: 'closed' },
  deep: { state: 'deep' },
  apart: { state: 'free', sync: 0, hz: 10 },
  together: { state: 'free', sync: 1, hz: 10 },
  hum: { state: 'open', hum: true },
  blink: { state: 'open', blink: true },
};
const RATE = 250;
const SECONDS = 6;
const LEN = RATE * SECONDS;
const PLUS = '#f0914a';
const MINUS = '#4a8fd8';
const BAND_COLOR: Record<string, string> = { delta: '#7a6be0', theta: '#3aa3a0', alpha: '#e0a02d', beta: '#d9605a' };

export class BrainWavesElement extends SimElement {
  private mode: State = 'open';
  private sync1 = 0.3;
  private hz = 20;
  private mains = false;
  private filter = false;
  private t = 0;
  private turn = 0;
  private slow = 0;
  private raw = new Float32Array(LEN);
  private at = 0;
  private due = 0;
  private blinkAt = -9;
  private jawAt = -9;
  private r = rng(5);
  private rest = 0;
  private power: number[] = [];
  private count = 0;

  protected build(): void {
    this.html(`
      <style>
        .bar { margin-bottom: 0.8rem; } .main { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 0.9rem; }
        .c-cells { aspect-ratio: 2.1; } .c-power { aspect-ratio: 1.4; } .c-eeg { aspect-ratio: 4.2; } .eeg { margin-top: 0.8rem; }
        .set { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem 1.4rem; margin-top: 0.8rem; } .noise { flex-wrap: wrap; align-items: center; gap: 0.6rem 1.1rem; margin-top: 0.8rem; }
        .say { min-height: 4.6em; margin-top: 0.8rem; }
        @container (max-width: 640px) { .main, .set { grid-template-columns: minmax(0, 1fr); } .c-eeg { aspect-ratio: 2.4; } }
      </style>
      <div class="sim" part="sim">
        ${head('Sixty cells and one electrode', 'What reaches the scalp is not the loudest cell. It is the choir.', transport({ reset: 'Start again' }))}
        <div class="bar">${seg('state', 'State of the person', Object.entries(STATES).map(([k, s]) => [k, s.name] as [string, string]))}</div>
        <div class="main">
          <figure><canvas class="c-cells" role="img" aria-label="An electrode on the scalp above sixty nerve cells"></canvas><figcaption class="cap"></figcaption></figure>
          <figure><canvas class="c-power" role="img" aria-label="How strong every frequency is in the last seconds"></canvas><figcaption>Which rhythms are in the last seconds? From 1 to 30 swings per second.</figcaption></figure>
        </div>
        <figure class="eeg"><canvas class="c-eeg" role="img" aria-label="The EEG of the last six seconds"></canvas></figure>
        <div class="set">${slider('sync', 'How much do they swing together?', 0, 100, 5)}${slider('hz', 'How fast do they swing?', 1, 30, 0.5)}</div>
        <div class="row noise"><button type="button" class="b-blink">Blink</button><button type="button" class="b-jaw">Clench the teeth</button>${toggle('mains', 'Hum from the power line')}${toggle('filter', 'Filter at 50 Hz')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['B', 'blink'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('state', (v) => this.go(v as State));
    this.onRange('sync', (v) => {
      this.sync1 = v / 100;
      this.go('free');
    });
    this.onRange('hz', (v) => {
      this.hz = v;
      this.go('free');
    });
    this.on('.b-blink', 'click', () => this.wink());
    this.on('.b-jaw', 'click', () => {
      this.jawAt = this.t;
      this.nudge();
    });
    this.on('.mains', 'change', (e) => {
      this.mains = (e.target as HTMLInputElement).checked;
      this.nudge();
    });
    this.on('.filter', 'change', (e) => {
      this.filter = (e.target as HTMLInputElement).checked;
      this.show();
    });
    this.addEventListener('keydown', (e) => {
      if ((e.key === 'b' || e.key === 'B') && !e.ctrlKey && !e.metaKey && !e.altKey) this.wink();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-cells') as HTMLCanvasElement, this.$('.c-eeg') as HTMLCanvasElement], 'Sixty cells and one electrode', 'brain-waves.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ state: this.mode, sync: Math.round(this.sync1 * 100), hz: this.hz, hum: this.mains ? 1 : null, filter: this.filter ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const st = this.getAttribute('state');
    if (st && (st in STATES || st === 'free')) {
      this.sync1 = this.numAttr('sync', 0, 100, 60) / 100;
      this.hz = this.numAttr('hz', 1, 30, 10);
      this.mains = this.hasAttribute('hum');
      this.filter = this.hasAttribute('filter');
      this.go(st as State);
    }
  }

  applyPreset(name: string): void {
    const p = WAVE_PRESETS[name] ?? WAVE_PRESETS.start;
    if (p.sync !== undefined) this.sync1 = p.sync;
    if (p.hz !== undefined) this.hz = p.hz;
    this.mains = !!p.hum;
    this.filter = false;
    this.go(p.state ?? 'open');
    if (p.blink) this.wink();
    if (!this.reducedMotion) this.play();
  }
  reset(): void {
    this.raw.fill(0);
    this.applyPreset('start');
  }
  stepOnce(): void {
    this.tick(0.1);
    this.render();
  }
  private wink() {
    this.blinkAt = this.t + 0.05;
    this.nudge();
  }
  /** Without motion, show what the change does at once. */
  private nudge() {
    if (!this.playing) for (let i = 0; i < 15; i++) this.tick(0.1);
    this.show();
  }
  private go(state: State) {
    this.mode = state;
    if (state !== 'free') {
      this.hz = STATES[state].hz;
      this.sync1 = STATES[state].sync;
    }
    if (!this.playing) for (let i = 0; i < 60; i++) this.tick(0.1);
    this.show();
  }
  protected tick(dt: number): void {
    this.t += dt;
    this.slow += dt * 2 * Math.PI * 0.45;
    this.due += dt * RATE;
    while (this.due >= 1) {
      this.due--;
      const t = this.t - this.due / RATE;
      // No rhythm of a brain is as exact as a clock
      const f = this.hz * (1 + 0.09 * Math.sin(t * 1.9) + 0.06 * Math.sin(t * 4.7 + 1));
      this.turn += (2 * Math.PI * f) / RATE;
      const swell = 1 + 0.22 * Math.sin(t * 1.3 + 2) + 0.14 * Math.sin(t * 3.1);
      const n = this.r() * 2 - 1;
      // Whatever else goes on in the brain
      this.rest = this.rest * 0.965 + n * 2.6;
      let v = scalp(this.turn, this.sync1, t) * swell + this.rest + n * 2;
      if (this.mains) v += hum(t);
      v += blink(t - this.blinkAt) + jaw(t - this.jawAt, this.r() * 2 - 1);
      this.raw[this.at] = v;
      this.at = (this.at + 1) % LEN;
    }
    if (++this.count % 12 === 0) this.measure();
  }
  /** The signal from old to new, after the filter if it is on */
  private signal(): Float32Array {
    const out = new Float32Array(LEN);
    for (let i = 0; i < LEN; i++) out[i] = this.raw[(this.at + i) % LEN];
    if (!this.filter) return out;
    // The mean of 5 points is exactly one swing of 50 Hz
    return out.map((_, i) => (out[Math.max(0, i - 2)] + out[Math.max(0, i - 1)] + out[i] + out[Math.min(LEN - 1, i + 1)] + out[Math.min(LEN - 1, i + 2)]) / 5);
  }
  private measure() {
    this.power = spectrum(this.signal().subarray(LEN - RATE * 3), RATE);
  }

  private show() {
    this.setRadio('state', this.mode);
    this.setRange('sync', this.sync1 * 100, `${Math.round(this.sync1 * 100)}%`);
    this.setRange('hz', this.hz, `${this.hz} Hz`);
    this.setChecked('mains', this.mains);
    this.setChecked('filter', this.filter);
    this.measure();
    const k = Math.round(this.hz / 0.45);
    this.text('.cap', `Orange: positive outside. Blue: negative. The cells are shown ${k < 2 ? 'at normal speed' : `about ${k} times slower than in reality`}.`);
    const wave = bandOf(this.hz);
    let s: string;
    if (this.mains && !this.filter) s = '<strong>The power line is louder than the brain.</strong> It swings 50 times per second, faster than all the rhythms that you look for. That is why a filter can take it out.';
    else if (this.mains) s = '<strong>The hum is gone.</strong> But a filter is not magic: it also takes away fast signals of the brain and rounds every sharp corner.';
    else if (this.mode === 'open') s = '<strong>Awake with open eyes: small, fast waves (beta).</strong> The brain is busy, and just because of that the cells do different things. Little is left on the scalp.';
    else if (this.mode === 'closed') s = '<strong>Eyes closed: alpha waves, about 10 per second.</strong> They are strongest at the back of the head. The visual cortex has nothing to do, and its cells fall into step.';
    else if (this.mode === 'drowsy') s = '<strong>Drowsy: theta waves, 4 to 8 per second.</strong> You are on the way into sleep.';
    else if (this.mode === 'deep') s = '<strong>Deep sleep: huge, slow delta waves.</strong> Millions of cells are active and silent together, about once or twice per second.';
    else
      s =
        this.sync1 > 0.9
          ? `<strong>All together.</strong> Large ${wave} waves. In a waking person, such a huge common rhythm can be a sign of an epileptic seizure.`
          : this.sync1 < 0.15
            ? '<strong>Every cell for itself.</strong> Each of them swings as strongly as before. But plus and minus cancel out, and the scalp stays almost flat.'
            : `<strong>${wave[0].toUpperCase() + wave.slice(1)} waves.</strong> Change how much the cells swing together. Watch one cell: does it get any louder?`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    this.cells(pal);
    this.eeg(pal);
    this.bars(pal);
  }
  private cells(pal: Record<string, string>) {
    const cv = this.$('.c-cells') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const layer = (y0: number, y1: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, y0 * h, w, (y1 - y0) * h);
    };
    layer(0.2, 0.27, '#d9a184');
    layer(0.27, 0.35, '#e9e2d0');
    layer(0.35, 0.39, '#a9cfe6');
    layer(0.39, 1, '#2a3048');
    const size = Math.max(10, w * 0.019);
    ctx.font = `600 ${size}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1b2233';
    ctx.fillText('skin', 6, 0.235 * h);
    ctx.fillText('skull', 6, 0.31 * h);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('cortex', 6, 0.43 * h);
    let sum = 0;
    const cols = 20;
    for (let i = 0; i < CELLS; i++) {
      const v = cell(i, this.slow, this.sync1, this.t * 0.4);
      sum += v / CELLS;
      const row = i % 3;
      const x = ((Math.floor(i / 3) + 0.5 + (row - 1) * 0.14) / cols) * (w * 0.94) + w * 0.03;
      const y = h * (0.6 + row * 0.155);
      const r = w * 0.0145;
      const c = v > 0 ? PLUS : MINUS;
      ctx.strokeStyle = '#8b93ad';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - r * 4);
      ctx.moveTo(x, y - r * 3);
      ctx.lineTo(x - r * 0.7, y - r * 4);
      ctx.moveTo(x, y - r * 3);
      ctx.lineTo(x + r * 0.7, y - r * 4);
      ctx.stroke();
      ctx.fillStyle = '#3d4563';
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.2);
      ctx.lineTo(x + r, y + r);
      ctx.lineTo(x - r, y + r);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = withAlpha(c, 0.15 + 0.85 * Math.abs(v));
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // The electrode and what it sees
    const x = w / 2;
    const c = sum > 0 ? PLUS : MINUS;
    const g = ctx.createRadialGradient(x, h * 0.2, 2, x, h * 0.2, w * 0.4);
    g.addColorStop(0, withAlpha(c, 0.6 * Math.min(1, Math.abs(sum) * 1.1)));
    g.addColorStop(1, withAlpha(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.2, w, h * 0.3);
    ctx.fillStyle = '#c9ced9';
    ctx.strokeStyle = '#1b2233';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.045, h * 0.15, w * 0.09, h * 0.055, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#c9ced9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.15);
    ctx.bezierCurveTo(x, h * 0.02, x + w * 0.12, h * 0.12, x + w * 0.16, 0);
    ctx.stroke();
    // A meter for the sum
    const m = w * 0.2;
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${size}px ${pal.font}`;
    ctx.textAlign = 'left';
    ctx.fillText('mean of all cells', w * 0.02, h * 0.055);
    ctx.fillStyle = pal.surface;
    ctx.fillRect(w * 0.02, h * 0.095, m, h * 0.05);
    ctx.fillStyle = c;
    ctx.fillRect(w * 0.02 + m / 2, h * 0.095, (sum * m) / 2, h * 0.05);
    ctx.fillStyle = pal.text;
    ctx.fillRect(w * 0.02 + m / 2 - 0.75, h * 0.085, 1.5, h * 0.07);
  }
  private eeg(pal: Record<string, string>) {
    const cv = this.$('.c-eeg') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const Y = (v: number) => h / 2 - (v / 160) * (h / 2);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let s = 1; s < SECONDS; s++) {
      ctx.moveTo((s / SECONDS) * w, 0);
      ctx.lineTo((s / SECONDS) * w, h);
    }
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    const x = this.signal();
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i < LEN; i++) ctx.lineTo((i / LEN) * w, Math.max(2, Math.min(h - 2, Y(x[i]))));
    ctx.stroke();
    // Scale
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, Y(100));
    ctx.lineTo(12, Y(50));
    ctx.stroke();
    ctx.font = `600 11px ${pal.font}`;
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('50 µV', 18, Y(75));
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.muted;
    ctx.fillText('one box = 1 second', w - 8, h - 10);
  }
  private bars(pal: Record<string, string>) {
    const cv = this.$('.c-power') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, t, b] = [8, 8, 30, 24];
    const X = (f: number) => l + ((f - 0.5) / 30) * (w - l - r);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.max(10, Math.min(12, w / 26))}px ${pal.font}`;
    for (const [name, a, z] of BANDS) {
      const [x0, x1] = [X(Math.max(0.5, a)), X(Math.min(30.5, z))];
      ctx.fillStyle = withAlpha(BAND_COLOR[name], 0.13);
      ctx.fillRect(x0, 0, x1 - x0 - 1, h - b);
      ctx.fillStyle = pal.text;
      ctx.fillText(name, (x0 + x1) / 2, 13);
    }
    this.power.forEach((v, i) => {
      const f = i + 1;
      const y = Math.min(1, v / 75) * (h - t - b);
      ctx.fillStyle = BAND_COLOR[bandOf(f)] ?? BAND_COLOR.beta;
      ctx.fillRect(X(f - 0.42 + 0.5) - ((w - l - r) / 30) * 0.5, h - b - y, ((w - l - r) / 30) * 0.84, y);
    });
    ctx.fillStyle = pal.muted;
    ctx.font = `500 11px ${pal.font}`;
    for (const f of [1, 10, 20, 30]) ctx.fillText(f === 30 ? '30 Hz' : String(f), Math.min(w - 18, X(f)), h - 11);
  }
}

if (!customElements.get('nc-brain-waves')) customElements.define('nc-brain-waves', BrainWavesElement);
