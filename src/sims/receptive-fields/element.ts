import { fmt, SimElement } from '../shared/sim-element';
import { click, unlockAudio } from '../shared/audio';
import { setSetting, soundOn } from '../shared/settings';
import { clamp, footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { BAR_WIDTH, best, direction, drive, field, follow, heard, isRetina, likes, N, newCell, rate, REST, SCREEN, TOP, type Cell, type Field, type Kind, type Shape, type Stimulus } from './model';

/**
 * <nc-receptive-fields>: an electrode in one cell, a screen, and a light. Find out what the cell wants to see.
 *
 * Attributes: preset (see FIELD_PRESETS), cell, shape, only="retina" (hide the cortex), lab-href.
 */
type Mode = 'still' | 'blink' | 'move';
type Vary = 'size' | 'angle' | 'place';
interface Preset {
  kind: Kind | 'mystery';
  shape?: Shape;
  sign?: 1 | -1;
  size?: number;
  mode?: Mode;
  /** Put the stimulus on the field, or leave the search to the student */
  found?: boolean;
  show?: boolean;
  vary?: Vary;
  measure?: boolean;
  turn?: number;
}
export const FIELD_PRESETS: Record<string, Preset> = {
  start: { kind: 'on' },
  off: { kind: 'off', sign: -1 },
  zones: { kind: 'on', found: true, show: true },
  size: { kind: 'on', found: true, vary: 'size', measure: true },
  edge: { kind: 'on', found: true, shape: 'edge', vary: 'place', measure: true, show: true },
  simple: { kind: 'simple', shape: 'bar', size: 5 },
  angle: { kind: 'simple', shape: 'bar', size: 5, found: true, vary: 'angle', measure: true },
  spot: { kind: 'simple', shape: 'spot', size: 1.5, found: true },
  complex: { kind: 'complex', shape: 'bar', size: 5, found: true, vary: 'place', measure: true },
  direction: { kind: 'direction', shape: 'bar', size: 5, found: true, mode: 'move', vary: 'angle', measure: true },
  stopped: { kind: 'stopped', shape: 'bar', size: 5, found: true, vary: 'size', measure: true },
  mystery: { kind: 'mystery', shape: 'bar', size: 4 },
};
const KINDS: [Kind, string][] = [['on', 'ON cell'], ['off', 'OFF cell'], ['simple', 'Simple cell'], ['complex', 'Complex cell'], ['direction', 'Direction cell'], ['stopped', 'End-stopped cell']];
const SHAPES: [Shape, string][] = [['spot', 'Spot'], ['ring', 'Ring'], ['bar', 'Bar'], ['edge', 'Edge']];
const NAME = Object.fromEntries(KINDS) as Record<Kind, string>;
const SPAN = 4;
const PLUS = '#ffd166';
const MINUS = '#0f3a80';

interface Mark {
  x: number;
  y: number;
  v: number;
  bar: boolean;
  angle: number;
}

export class ReceptiveFieldsElement extends SimElement {
  private cell: Cell = { kind: 'on', x: 1, y: -1, angle: 45 };
  private f: Field = field(this.cell);
  private secret = false;
  private guess: Kind | null = null;
  private stim: Stimulus = { shape: 'spot', x: -3, y: 3, size: 1.2, angle: 45, sign: 1 };
  private mode: Mode = 'still';
  private show = false;
  private vary: Vary = 'size';
  private r = rng(7);
  private seed = 1;
  private t = 0;
  private mem = { fast: 0, slow: 0 };
  private now = 0;
  private smooth = 0;
  private spikes: number[] = [];
  private lastSpike = -1;
  private lit: { t: number; on: boolean }[] = [];
  private marks: Mark[] = [];
  private sinceMark = 0;
  private sinceWords = 0;
  private speed: [number, number] = [0, 0];
  private robot = -1;
  private robotHome: Stimulus | null = null;
  private searched = false;
  private run: { i: number; t: number; xs: number[]; home: Stimulus } | null = null;
  private curve: { x: number; y: number }[] = [];
  private old: { x: number; y: number }[] = [];
  private curveOf: { vary: Vary; move: boolean; kind: string } | null = null;
  private fieldPic: HTMLCanvasElement | null = null;

  private get retinaOnly() {
    return this.getAttribute('only') === 'retina';
  }

  protected build(): void {
    const kinds = this.retinaOnly ? KINDS.slice(0, 2) : KINDS;
    this.html(`
      <style>
        .lay { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 0.9rem 1.2rem; } .c-screen { aspect-ratio: 1; cursor: crosshair; touch-action: none; } .c-trace { aspect-ratio: 2.25; } .c-tune { aspect-ratio: 1.9; }
        h4 { margin: 0.7rem 0 0.1rem; font-size: 0.95em; } h4:first-child { margin-top: 0; } .say { min-height: 7.2em; margin: 0.8rem 0 0; } .bot { display: grid; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 0.9rem 1.2rem; margin-top: 0.9rem; } .acts { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-top: 0.7rem; }
        .who { margin-bottom: 0.8rem; } .quiz { margin: 0 0 0.8rem; } .quiz p { margin: 0 0 0.3rem; font-weight: 600; } .quiz div { display: flex; flex-wrap: wrap; gap: 0.35rem; }
        .quiz .right { border-color: var(--ok, #7fd68a); background: var(--accent-soft); } .leg { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; }
        @container (max-width: 700px) { .lay, .bot { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('What does this cell want to see?', 'An electrode sits next to one cell. You have a screen and a light.', transport({ step: '0.1 s', reset: 'Take the marks away and start again', extra: '' }))}
        <div class="who">${seg('kind', 'Which cell do you record from?', [...kinds, ['mystery', 'A mystery cell'] as [string, string]])}</div>
        <div class="quiz" hidden><p>What kind of cell is it?</p><div>${kinds.map(([k, l]) => `<button type="button" data-k="${k}">${l}</button>`).join('')}</div></div>
        <div class="lay">
          <figure><canvas class="c-screen" tabindex="0" role="application"></canvas>
          <figcaption class="leg"><span><b>+</b> more impulses</span><span><b>−</b> fewer impulses</span><span><b>·</b> no change</span></figcaption></figure>
          <div>
            <h4>Your light</h4>${seg('shape', 'Shape', SHAPES)}${seg('sign', 'Brighter or darker than the screen', [['1', 'Bright'], ['-1', 'Dark']])}${seg('mode', 'What the light does', [['still', 'Stays on'], ['blink', 'Blinks'], ['move', 'Moves']])}
            ${slider('size', 'Size', 0.2, 9, 0.1)}${slider('angle', 'Angle (0° is lying, 90° is standing)', 0, 175, 5)}
            <div class="acts"><button type="button" class="robot">Let a robot search</button><button type="button" class="clear">Take the marks away</button></div>
            ${toggle('field', 'Show the receptive field')}${toggle('sound', 'Hear the cell')}
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        <div class="bot">
          <figure><canvas class="c-trace" role="img"></canvas><figcaption>Every line is one impulse. White bar: the light is on.</figcaption></figure>
          <div><figure><canvas class="c-tune" role="img"></canvas></figure>${seg('vary', 'What to change step by step', [['size', 'Size'], ['angle', 'Angle'], ['place', 'Place']])}
          <div class="acts"><button type="button" class="measure primary">Measure here</button></div></div>
        </div>
        ${footer([['Arrows', 'move the light'], [', .', 'turn it'], ['− +', 'size'], ['B', 'bright or dark'], ['F', 'show the field'], ['M', 'measure'], ['Space', 'play or pause']])}
      </div>`);
    this.wireTransport({
      f: () => ((this.show = !this.show), this.sync()),
      b: () => ((this.stim.sign = this.stim.sign === 1 ? -1 : 1), this.touched()),
      m: () => this.measure(),
      ',': () => ((this.stim.angle = (this.stim.angle + 5) % 180), this.touched()),
      '.': () => ((this.stim.angle = (this.stim.angle + 175) % 180), this.touched()),
      '+': () => ((this.stim.size = clamp(this.stim.size + 0.2, 0.2, 9)), this.touched()),
      '=': () => ((this.stim.size = clamp(this.stim.size + 0.2, 0.2, 9)), this.touched()),
      '-': () => ((this.stim.size = clamp(this.stim.size - 0.2, 0.2, 9)), this.touched()),
    });
    this.onRadio('kind', (v) => {
      this.setCell(v as Kind | 'mystery');
      if (v !== 'mystery') {
        const retina = isRetina(v as Kind);
        this.stim.shape = retina ? 'spot' : 'bar';
        this.stim.size = retina ? 1.2 : 5;
        this.stim.sign = v === 'off' ? -1 : 1;
        this.mode = v === 'direction' ? 'move' : 'still';
        this.vary = retina || v === 'stopped' ? 'size' : 'angle';
      }
      this.touched();
    });
    this.onRadio('shape', (v) => {
      this.stim.shape = v as Shape;
      if (v === 'spot' && this.stim.size > 3) this.stim.size = 1.2;
      if (v === 'ring') this.stim.size = 2;
      if (v === 'bar' && this.stim.size < 2) this.stim.size = 5;
      if (v === 'edge' && this.vary === 'size') this.vary = 'place';
      if ((v === 'spot' || v === 'ring') && this.vary === 'angle') this.vary = 'size';
      this.touched();
    });
    this.onRadio('sign', (v) => ((this.stim.sign = Number(v) as 1 | -1), this.touched()));
    this.onRadio('mode', (v) => ((this.mode = v as Mode), this.touched()));
    this.onRadio('vary', (v) => ((this.vary = v as Vary), this.sync()));
    this.onRange('size', (v) => ((this.stim.size = v), this.touched()));
    this.onRange('angle', (v) => ((this.stim.angle = v), this.touched()));
    this.on('.field', 'change', (e) => ((this.show = (e.target as HTMLInputElement).checked), this.sync()));
    this.on('.sound', 'change', (e) => {
      const v = (e.target as HTMLInputElement).checked;
      if (v) unlockAudio();
      setSetting('sound', v);
    });
    this.on('.robot', 'click', () => {
      this.stop();
      this.marks = [];
      this.robot = 0;
      this.robotHome = { ...this.stim };
      this.go();
    });
    this.on('.clear', 'click', () => {
      this.stop();
      this.marks = [];
      this.sync();
    });
    this.on('.measure', 'click', () => this.measure());
    this.root.querySelectorAll<HTMLButtonElement>('.quiz button').forEach((b) =>
      b.addEventListener('click', () => {
        this.guess = b.dataset.k as Kind;
        if (this.guess === this.cell.kind) this.show = true;
        this.sync();
        this.announce(this.$('.say').textContent ?? '', true);
      }),
    );
    this.pointer();
    this.on('.png', 'click', () => this.savePng([this.$('.c-screen'), this.$('.c-tune')] as HTMLCanvasElement[], this.secret ? 'A mystery cell' : NAME[this.cell.kind], 'receptive-field.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ cell: this.secret ? 'mystery' : this.cell.kind, shape: this.stim.shape }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const k = this.getAttribute('cell');
    if (k && (k === 'mystery' || k in NAME)) this.setCell(k as Kind);
    const s = this.getAttribute('shape') as Shape;
    if (SHAPES.some(([q]) => q === s)) Object.assign(this.stim, { shape: s, size: s === 'bar' ? 5 : s === 'ring' ? 2 : 1.2 });
    this.sync();
  }
  protected onSettings(): void {
    const box = this.root.querySelector('.sound') as HTMLInputElement | null;
    if (box) box.checked = soundOn();
  }

  private pointer() {
    const cv = this.$('.c-screen') as HTMLCanvasElement;
    const go = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect();
      this.stop();
      this.stim.x = clamp(((e.clientX - b.left) / b.width) * SCREEN - SCREEN / 2, -4.9, 4.9);
      this.stim.y = clamp(((e.clientY - b.top) / b.height) * SCREEN - SCREEN / 2, -4.9, 4.9);
      this.go();
    };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      go(e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || e.buttons) go(e);
    });
    cv.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!d) return;
      e.preventDefault();
      this.stop();
      const by = e.shiftKey ? 1 : 0.25;
      this.stim.x = clamp(this.stim.x + d[0] * by, -4.9, 4.9);
      this.stim.y = clamp(this.stim.y + d[1] * by, -4.9, 4.9);
      this.go();
      this.announce(this.sentence(), false, 700);
    });
  }
  /** Start the clock after the student did something */
  private go() {
    if (this.reducedMotion && !this.run && this.robot < 0) for (let i = 0; i < 6; i++) this.advance(0.03);
    else if (!this.playing) this.play();
    this.sync();
  }
  private touched() {
    this.stop();
    this.go();
  }
  private stop() {
    if (this.run) this.stim = { ...this.run.home };
    if (this.robot >= 0 && this.robotHome) this.stim = this.robotHome;
    this.run = null;
    this.robot = -1;
    this.searched = false;
  }

  private setCell(k: Kind | 'mystery') {
    this.secret = k === 'mystery';
    this.guess = null;
    const list = this.retinaOnly ? KINDS.slice(0, 2) : KINDS;
    this.r = rng(this.seed++ * 77 + (this.secret ? Math.floor(performance.now()) % 997 : 0));
    this.r();
    const kind = this.secret ? list[Math.floor(this.r() * list.length)][0] : (k as Kind);
    this.cell = newCell(kind, this.r);
    this.f = field(this.cell);
    this.fieldPic = null;
    this.marks = [];
    this.show = false;
    this.curve = [];
    this.old = [];
    this.mem = { fast: 0, slow: 0 };
  }

  applyPreset(name: string): void {
    const p = FIELD_PRESETS[name] ?? FIELD_PRESETS.start;
    this.stop();
    this.setCell(p.kind);
    const shape = p.shape ?? 'spot';
    this.mode = p.mode ?? 'still';
    this.stim = { shape, x: -3, y: 3, size: p.size ?? 1.2, angle: 90, sign: p.sign ?? 1 };
    if (p.found) {
      const b = best(this.cell);
      Object.assign(this.stim, { x: b.x, y: b.y, angle: shape === 'edge' ? 90 : b.angle, size: p.size ?? (shape === 'spot' ? 1.2 : b.size) });
    }
    this.show = !!p.show;
    this.vary = p.vary ?? (isRetina(this.cell.kind) ? 'size' : 'angle');
    this.t = 0;
    this.spikes = [];
    this.lit = [];
    this.lastSpike = -1;
    this.smooth = REST[this.cell.kind];
    // A cell that has been firing for a while
    for (let i = 0; i < 60; i++) this.advance(SPAN / 60, true);
    if (p.measure) this.measure(true);
    this.sync();
    if (this.isConnected && !this.reducedMotion && !this.playing && (p.measure || p.mode === 'move')) this.play();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  // ---------------------------------------------------------------- time

  private visibleNow(): boolean {
    return this.mode !== 'blink' || this.run !== null || this.robot >= 0 || this.t % 1.6 < 0.8;
  }
  /** Where the light is now, with its own movement added */
  private shown(): { s: Stimulus; v: [number, number] } {
    const s = { ...this.stim };
    if (this.mode !== 'move' || this.robot >= 0) return { s, v: this.speed };
    const a = s.shape === 'spot' || s.shape === 'ring' ? 90 : s.angle;
    const n = likes({ ...this.cell, angle: a });
    const V = 5;
    const T = 1;
    if (this.run) {
      const u = (this.run.t / 0.95) * 5 - 2.5;
      s.x += n[0] * u;
      s.y += n[1] * u;
      return { s, v: [n[0] * V, n[1] * V] };
    }
    const q = (this.t / T) % 2;
    const u = (q < 1 ? q : 2 - q) * V - V / 2;
    s.x += n[0] * u;
    s.y += n[1] * u;
    const d = q < 1 ? 1 : -1;
    return { s, v: [n[0] * V * d, n[1] * V * d] };
  }
  private lastAt: [number, number] = [0, 0];

  private advance(dt: number, quiet = false) {
    this.t += dt;
    if (this.robot >= 0) this.robotStep(dt);
    if (this.run) this.runStep(dt);
    const v: [number, number] = [(this.stim.x - this.lastAt[0]) / dt, (this.stim.y - this.lastAt[1]) / dt];
    this.lastAt = [this.stim.x, this.stim.y];
    const k = Math.min(1, dt / 0.08);
    this.speed = [this.speed[0] + (v[0] - this.speed[0]) * k, this.speed[1] + (v[1] - this.speed[1]) * k];
    const on = this.visibleNow();
    const { s, v: vel } = this.shown();
    const d = on ? drive(this.f, s) * direction(this.cell, vel) : 0;
    this.mem = follow(this.mem, quiet ? 0 : d, dt);
    this.now = rate(this.cell, heard(this.mem) * 1.25);
    this.smooth += (this.now - this.smooth) * Math.min(1, dt / 0.12);
    // Impulses, never closer than three thousandths of a second
    const n = Math.max(1, Math.round(dt / 0.004));
    for (let i = 0; i < n; i++)
      if (this.r() < (this.now * dt) / n) {
        const at = this.t - dt + ((i + this.r()) * dt) / n;
        if (at - this.lastSpike < 0.003) continue;
        this.lastSpike = at;
        this.spikes.push(at);
        if (!quiet && soundOn()) click(1, 0.3);
      }
    while (this.spikes.length && this.spikes[0] < this.t - SPAN) this.spikes.shift();
    if (!this.lit.length || this.lit[this.lit.length - 1].on !== (on && !quiet)) this.lit.push({ t: this.t, on: on && !quiet });
    while (this.lit.length > 1 && this.lit[1].t < this.t - SPAN) this.lit.shift();
    if (quiet || this.robot >= 0 || this.run) return;
    this.sinceMark += dt;
    if (this.sinceMark > 0.1 && on) {
      this.sinceMark = 0;
      this.mark(s, rate(this.cell, d));
    }
  }
  private mark(s: Stimulus, now: number) {
    // What the student writes down: clearly more, clearly less, or a dot
    if (s.shape === 'edge' || s.shape === 'ring' || (s.shape === 'spot' && s.size > 2)) return;
    const rest = REST[this.cell.kind];
    const v = now > rest * 1.3 + (isRetina(this.cell.kind) ? 3 : 10) ? clamp((now - rest) / (TOP[this.cell.kind] - rest), 0.2, 1) : rest > 8 && now < rest * 0.72 ? -clamp((rest - now) / rest, 0.3, 1) : 0;
    const near = s.shape === 'bar' ? 0.3 : 0.38;
    this.marks = this.marks.filter((m) => Math.hypot(m.x - s.x, m.y - s.y) > near);
    this.marks.push({ x: s.x, y: s.y, v, bar: s.shape === 'bar', angle: s.angle });
    if (this.marks.length > 420) this.marks.shift();
  }
  private robotStep(dt: number) {
    const G = 15;
    const upto = Math.min(G * G, this.robot + Math.max(1, Math.round(dt * 55)));
    for (; this.robot < upto; this.robot++) {
      const j = Math.floor(this.robot / G);
      const i = j % 2 ? G - 1 - (this.robot % G) : this.robot % G;
      this.stim.x = (i - (G - 1) / 2) * 0.68;
      this.stim.y = (j - (G - 1) / 2) * 0.68;
      const d = drive(this.f, this.stim) * (this.cell.kind === 'direction' ? (this.mode === 'move' ? 1 : 0.3) : 1);
      this.mark(this.stim, rate(this.cell, d));
    }
    if (this.robot >= G * G) {
      this.stop();
      this.searched = true;
      this.sync();
    }
  }

  // ---------------------------------------------------------------- a series of measurements

  private measure(quiet = false) {
    this.stop();
    const move = this.mode === 'move';
    const { shape } = this.stim;
    if (this.vary === 'angle' && (shape === 'spot' || shape === 'ring')) this.stim.shape = 'bar';
    if (this.vary === 'size' && shape === 'edge') this.stim.shape = 'spot';
    const xs =
      this.vary === 'size'
        ? (this.stim.shape === 'bar' ? [0.4, 0.8, 1.2, 1.6, 2, 2.4, 3, 3.6, 4.4, 5.2, 6, 7, 8, 9] : [0.2, 0.5, 0.8, 1.1, 1.4, 1.7, 2, 2.4, 3, 3.6, 4.5, 6, 7.5, 9])
        : this.vary === 'angle'
          ? Array.from({ length: move ? 12 : 13 }, (_, i) => (move ? i * 30 : i * 15))
          : Array.from({ length: 17 }, (_, i) => -4 + i * 0.5);
    const of = { vary: this.vary, move, kind: this.cell.kind + this.stim.shape };
    this.old = this.curveOf && this.curveOf.vary === of.vary && this.curveOf.move === move ? this.curve : [];
    this.curveOf = of;
    this.curve = [];
    this.run = { i: 0, t: 0, xs, home: { ...this.stim } };
    this.setRun();
    if (this.reducedMotion) while (this.run) this.advance(0.05);
    else if (!quiet) this.go();
    this.sync();
  }
  private setRun() {
    const { xs, i, home } = this.run!;
    const x = xs[i];
    this.stim = { ...home };
    if (this.vary === 'size') this.stim.size = x;
    else if (this.vary === 'angle') this.stim.angle = this.mode === 'move' ? x : x % 180;
    else {
      const [nx, ny] = likes({ ...this.cell, angle: home.shape === 'spot' || home.shape === 'ring' ? 90 : home.angle });
      const sign = home.shape === 'edge' || home.shape === 'bar' ? 1 : -1;
      this.stim.x = home.x + nx * x * sign;
      this.stim.y = home.y + ny * x * sign;
    }
    this.speed = [0, 0];
    this.lastAt = [this.stim.x, this.stim.y];
  }
  /** What the cell says, on average, to the stimulus as it is now */
  private answer(): number {
    let d = -9;
    if (this.mode === 'move') {
      const n = likes({ ...this.cell, angle: this.stim.shape === 'spot' || this.stim.shape === 'ring' ? 90 : this.stim.angle });
      for (let u = -2; u <= 2; u += 0.4) d = Math.max(d, drive(this.f, { ...this.stim, x: this.stim.x + n[0] * u, y: this.stim.y + n[1] * u }) * direction(this.cell, [n[0] * 5, n[1] * 5]));
    } else d = drive(this.f, this.stim) * direction(this.cell, [0, 0]);
    const q = rate(this.cell, d * 0.85);
    return Math.max(0, q + (this.r() + this.r() - 1) * Math.sqrt(q) * 0.7);
  }
  private runStep(dt: number) {
    const run = this.run!;
    run.t += dt;
    if (run.t < (this.mode === 'move' ? 0.95 : 0.32)) return;
    run.t = 0;
    this.curve.push({ x: run.xs[run.i], y: this.answer() });
    run.i++;
    if (run.i >= run.xs.length) {
      this.stim = { ...run.home };
      this.run = null;
      this.sync();
      this.announce(this.sentence(), true);
    } else this.setRun();
  }

  protected tick(dt: number): void {
    this.advance(dt);
    this.sinceWords += dt;
    if (this.sinceWords > 0.4) {
      this.sinceWords = 0;
      this.words();
    }
  }
  stepOnce(): void {
    for (let i = 0; i < 4; i++) this.advance(0.025);
    this.words();
  }

  // ---------------------------------------------------------------- words

  private sync() {
    this.setRadio('kind', this.secret ? 'mystery' : this.cell.kind);
    this.setRadio('shape', this.stim.shape);
    this.setRadio('sign', String(this.stim.sign));
    this.setRadio('mode', this.mode);
    this.setRadio('vary', this.vary);
    const round = this.stim.shape === 'spot' || this.stim.shape === 'ring';
    const h = this.run?.home ?? this.stim;
    this.setRange('size', h.size, `${fmt(h.size)}°`);
    this.setRange('angle', h.angle, `${h.angle}°`);
    (this.$('.size') as HTMLInputElement).disabled = this.stim.shape === 'edge';
    (this.$('.angle') as HTMLInputElement).disabled = round;
    this.setChecked('field', this.show);
    this.setChecked('sound', soundOn());
    const open = this.secret && this.guess !== this.cell.kind;
    (this.$('.field') as HTMLInputElement).disabled = open;
    this.$('.quiz').hidden = !this.secret;
    this.root.querySelectorAll<HTMLButtonElement>('.quiz button').forEach((b) => b.classList.toggle('right', !open && b.dataset.k === this.cell.kind));
    this.words();
    this.render();
  }
  private words() {
    const s = this.story();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const { x, y, shape, size, angle } = this.stim;
    this.$('.c-screen').setAttribute('aria-label', `The screen. Your light is a ${shape}${shape === 'edge' ? '' : ` of ${fmt(size)} degrees`}${shape === 'bar' || shape === 'edge' ? ` at an angle of ${angle} degrees` : ''}, ${fmt(Math.abs(x))} degrees to the ${x < 0 ? 'left' : 'right'} and ${fmt(Math.abs(y))} ${y < 0 ? 'above' : 'below'} the middle. The cell fires ${Math.round(this.smooth)} times per second. Arrow keys move the light.`);
    this.$('.c-trace').setAttribute('aria-label', `The impulses of the last four seconds. Now about ${Math.round(this.smooth)} per second.`);
    this.$('.c-tune').setAttribute('aria-label', this.curve.length ? `Measured: ${this.curve.map((p) => `${fmt(p.x)}°: ${Math.round(p.y)}`).join(', ')} impulses per second.` : 'Nothing is measured yet.');
  }
  private sentence(): string {
    return `${Math.round(this.smooth)} impulses per second.`;
  }
  private story(): string {
    const { kind } = this.cell;
    const open = this.secret && this.guess !== kind;
    if (this.secret) {
      if (this.guess && this.guess !== kind) return `<strong>Not a ${NAME[this.guess].toLowerCase().replace('on cell', 'ON cell').replace('off cell', 'OFF cell')}.</strong> ${this.nudge(this.guess)}`;
      if (this.guess) return `<strong>Right, it is an example of: ${NAME[kind].toLowerCase().replace('on cell', 'ON cell').replace('off cell', 'OFF cell')}.</strong> Now you can see its field. Choose “A mystery cell” again to get another one.`;
    }
    if (this.robot >= 0) return '<strong>The robot</strong> puts your light on 225 places, one after the other, and writes down what the cell says.';
    if (this.run) return '<strong>Measuring.</strong> The light changes step by step, and the graph grows.';
    if (this.searched) return this.found();
    if (this.curve.length && this.curveOf?.vary === this.vary && !open) {
      const c = this.reading();
      if (c) return c;
    }
    if (open) return '<strong>What does it want?</strong> Move spots and bars over the screen, bright ones and dark ones. Turn them, let them move, and measure. Then answer the question at the top.';
    const s = this.stim;
    const d = drive(this.f, s);
    const far = Math.hypot(s.x - this.cell.x, s.y - this.cell.y);
    if (isRetina(kind)) {
      const like = kind === 'on' ? 'bright' : 'dark';
      if (s.shape === 'spot' && s.size > 5 && far < 2) return '<strong>Light nearly everywhere, and the cell hardly cares.</strong> The centre says yes, the surround says no, and they cancel each other. A cell in the retina does not report how much light there is.';
      if (d > 0.75) return `<strong>This is what it likes.</strong> A ${like} spot that fills the centre of the field and nothing more. Make it larger, and watch.`;
      if (d > 0.12) return `<strong>More impulses.</strong> The ${s.sign === 1 ? 'light' : 'shadow'} falls on ${s.sign === (kind === 'on' ? 1 : -1) ? 'the centre' : 'the surround'} of the receptive field.`;
      if (d < -0.12) return `<strong>Fewer impulses than before.</strong> The cell is inhibited: the ${s.sign === 1 ? 'light' : 'shadow'} falls on ${s.sign === (kind === 'on' ? 1 : -1) ? 'the surround' : 'the centre'}. ${this.mode === 'blink' ? 'Watch what happens at the moment when it goes away.' : ''}`;
      return '<strong>The cell does not notice.</strong> It fires now and then, even without your light. Move the light over the screen, and look out for a change.';
    }
    if (s.shape === 'spot' || s.shape === 'ring') return d > 0.1 ? '<strong>A little.</strong> The cell answers to a spot, but without enthusiasm. A cell in the cortex wants more than that. Try a bar.' : '<strong>Almost silence.</strong> Cells in the cortex do not care much about spots. For weeks, Hubel and Wiesel saw nothing but this. Try a bar.';
    if (kind === 'direction' && this.mode !== 'move' && d > 0.3) return '<strong>The place and the angle are right,</strong> and still there is little to hear. Let the bar move.';
    if (d > 0.75) return `<strong>That is it.</strong> ${kind === 'simple' ? 'The right angle at exactly the right place.' : kind === 'stopped' ? 'The right angle and the right length.' : kind === 'direction' ? 'And now: does it like both directions?' : 'The right angle, and the place does not matter much.'}`;
    if (d < -0.1) return '<strong>Now the bar lies on an inhibitory zone.</strong> A cell that hardly fires at rest cannot show this. Try a dark bar at the same place.';
    if (far < 1.6) return '<strong>You are at the right place.</strong> But something about the light is not what the cell wants. Turn it, and change its length.';
    return '<strong>Search.</strong> Move the bar over the screen, turn it a little and try again. This is what the work was like, for hours, in a dark room.';
  }
  private found(): string {
    const n = this.marks.filter((m) => m.v > 0).length;
    const inhibited = this.marks.some((m) => m.v < 0);
    if (!n) return '<strong>225 places, and nothing.</strong> The robot looked everywhere, but it used the wrong light. Change its shape or its angle and send the robot again.';
    if (inhibited) return `<strong>There it is.</strong> A round patch where your light makes the cell fire, and a ring around it where the same light makes it quieter. This is how the first receptive fields were drawn.`;
    return `<strong>There it is.</strong> ${n} place${n > 1 ? 's' : ''} of 225 made the cell fire more. Everywhere else, your light meant nothing to it.`;
  }
  private nudge(g: Kind): string {
    if (isRetina(g) !== isRetina(this.cell.kind)) return isRetina(g) ? 'Is it satisfied with a spot, or does it want a bar with an angle?' : 'Turn a bar over its field. Does the angle change anything?';
    if (isRetina(g)) return 'Is it a bright or a dark spot in the centre that makes it fire?';
    return 'Find the best angle, then try three things: move the bar a little to the side, let it move in both directions, and make it very long.';
  }
  /** What the graph says */
  private reading(): string | null {
    const top = this.curve.reduce((a, b) => (b.y > a.y ? b : a));
    const last = this.curve[this.curve.length - 1];
    const { kind } = this.cell;
    if (top.y < REST[kind] * 1.4 + 6) return '<strong>A flat line.</strong> Whatever you change, the cell does not care. Is the light on its field at all?';
    if (this.vary === 'size') {
      if (last.y < top.y * 0.6) return `<strong>Best at ${fmt(top.x)}°.</strong> ${isRetina(kind) ? 'A larger spot also covers the surround, and the surround inhibits. That is lateral inhibition, seen by a single cell.' : 'A longer bar reaches the zones at both ends, and they inhibit. This cell reports lines that end, and corners.'}`;
      return `<strong>The larger, the better,</strong> up to the length of the field. This cell does not mind if the ${this.stim.shape} is longer than that.`;
    }
    if (this.vary === 'angle') {
      if (this.mode === 'move') return kind === 'direction' ? '<strong>Only one direction.</strong> The same bar at the same angle, but moving the other way, means nothing to this cell.' : '<strong>Two peaks.</strong> The cell cares about the angle, but not about the direction of the movement.';
      if (isRetina(kind)) return '<strong>The angle does not matter.</strong> A round field has no angle.';
      return `<strong>Best at ${top.x % 180}°.</strong> Thirty degrees away, there is not much left. Other cells next to it prefer other angles, and together they cover all of them.`;
    }
    if (this.stim.shape === 'edge') return '<strong>Look at the graph from left to right.</strong> In even light or even dark, the cell is near its resting rate. But on one side of the edge it fires more, and on the other side less. An edge is what it reports.';
    if (kind === 'simple') return '<strong>One place only.</strong> Half a degree to the side, and the bar lies on the inhibitory zone.';
    if (isRetina(kind)) return '<strong>A peak with a ditch on each side.</strong> This is a cut through the receptive field.';
    return '<strong>A broad hill.</strong> The bar can lie anywhere in the field. The cell knows that there is a line at this angle, but not exactly where.';
  }

  // ---------------------------------------------------------------- pictures

  protected render(): void {
    const cv = this.$('.c-screen') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawScreen(cv);
    this.drawTrace(this.$('.c-trace') as HTMLCanvasElement);
    this.drawTune(this.$('.c-tune') as HTMLCanvasElement);
  }

  /** The field as a picture: yellow excites, blue inhibits */
  private picture(): HTMLCanvasElement {
    if (this.fieldPic) return this.fieldPic;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const c = cv.getContext('2d')!;
    const im = c.createImageData(N, N);
    const { maps } = this.f;
    const map = new Float32Array(N * N);
    for (let k = 0; k < map.length; k++) map[k] = maps.length === 1 ? maps[0][k] : Math.hypot(maps[0][k], maps[1][k]) - (maps.length > 2 ? 0.85 * (Math.hypot(maps[2][k], maps[3][k]) + Math.hypot(maps[4][k], maps[5][k])) : 0);
    let hi = 0;
    let lo = 0;
    for (const v of map) {
      hi = Math.max(hi, v);
      lo = Math.min(lo, v);
    }
    for (let k = 0; k < map.length; k++) {
      const v = map[k] > 0 ? map[k] / hi : map[k] / Math.max(-lo, hi * 0.12);
      const [a, b, d] = v > 0 ? [255, 190, 40] : [20, 80, 190];
      im.data[k * 4] = a;
      im.data[k * 4 + 1] = b;
      im.data[k * 4 + 2] = d;
      im.data[k * 4 + 3] = 190 * Math.min(1, Math.abs(v) ** 0.65);
    }
    c.putImageData(im, 0, 0);
    return (this.fieldPic = cv);
  }

  private drawScreen(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const k = w / SCREEN;
    const X = (x: number) => (x + SCREEN / 2) * k;
    c.fillStyle = '#7d828d';
    c.fillRect(0, 0, w, h);
    if (this.visibleNow()) this.drawStimulus(c, this.shown().s, k, X);
    if (this.show) {
      c.imageSmoothingEnabled = true;
      c.drawImage(this.picture(), 0, 0, w, h);
      const { x, y, angle, kind } = this.cell;
      if (!isRetina(kind)) {
        c.save();
        c.translate(X(x), X(y));
        c.rotate((-angle * Math.PI) / 180);
        c.strokeStyle = '#161a24';
        c.lineWidth = 2;
        c.setLineDash([5, 5]);
        c.beginPath();
        c.moveTo(-2.4 * k, 0);
        c.lineTo(2.4 * k, 0);
        c.stroke();
        c.setLineDash([]);
        if (kind === 'direction') {
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(0, -1.7 * k);
          c.moveTo(-0.3 * k, -1.35 * k);
          c.lineTo(0, -1.75 * k);
          c.lineTo(0.3 * k, -1.35 * k);
          c.lineWidth = 3;
          c.stroke();
        }
        c.restore();
      }
    }
    // What has been written on the screen so far
    c.lineCap = 'round';
    for (const m of this.marks) {
      const x = X(m.x);
      const y = X(m.y);
      if (!m.v) {
        c.fillStyle = '#4a4e58';
        c.beginPath();
        c.arc(x, y, 1.6, 0, 7);
        c.fill();
        continue;
      }
      const z = k * (0.1 + 0.12 * Math.abs(m.v));
      c.beginPath();
      if (m.bar) {
        const a = (-m.angle * Math.PI) / 180;
        const l = z * 2.2;
        c.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      } else {
        c.moveTo(x - z, y);
        c.lineTo(x + z, y);
        if (m.v > 0) {
          c.moveTo(x, y - z);
          c.lineTo(x, y + z);
        }
      }
      c.strokeStyle = m.v > 0 ? '#2a1d00' : '#e8eefc';
      c.lineWidth = 5;
      c.stroke();
      c.strokeStyle = m.v > 0 ? PLUS : MINUS;
      c.lineWidth = 2.6;
      c.stroke();
    }
    c.lineCap = 'butt';
    // How large is a degree?
    c.fillStyle = '#12151d';
    c.font = `600 ${Math.max(11, k * 0.24)}px ${pal.font}`;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    c.fillRect(10, h - 12, k, 2.5);
    c.fillText('1°', 14 + k, h - 9);
    c.textAlign = 'right';
    c.fillText(`${Math.round(this.smooth)} per second`, w - 10, h - 9);
  }
  private drawStimulus(c: CanvasRenderingContext2D, s: Stimulus, k: number, X: (x: number) => number) {
    c.fillStyle = c.strokeStyle = s.sign > 0 ? '#ffffff' : '#0b0d12';
    if (s.shape === 'spot') {
      c.beginPath();
      c.arc(X(s.x), X(s.y), (s.size / 2) * k, 0, 7);
      c.fill();
    } else if (s.shape === 'ring') {
      c.lineWidth = k;
      c.beginPath();
      c.arc(X(s.x), X(s.y), (s.size / 2 + 0.5) * k, 0, 7);
      c.stroke();
    } else {
      c.save();
      c.translate(X(s.x), X(s.y));
      c.rotate((-s.angle * Math.PI) / 180);
      if (s.shape === 'bar') c.fillRect((-s.size / 2) * k, (-BAR_WIDTH / 2) * k, s.size * k, BAR_WIDTH * k);
      else c.fillRect(-20 * k, -20 * k, 40 * k, 20 * k);
      c.restore();
    }
  }

  private drawTrace(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const x = (t: number) => w - ((this.t - t) / SPAN) * w;
    c.fillStyle = withAlpha(pal.muted, 0.18);
    c.fillRect(0, h - 16, w, 8);
    c.fillStyle = pal.text;
    this.lit.forEach((q, i) => {
      if (!q.on) return;
      const a = Math.max(0, x(q.t));
      const b = i + 1 < this.lit.length ? x(this.lit[i + 1].t) : w;
      c.fillRect(a, h - 16, b - a, 8);
    });
    c.strokeStyle = pal.accent;
    c.lineWidth = 1.6;
    c.beginPath();
    for (const t of this.spikes) {
      c.moveTo(x(t), 22);
      c.lineTo(x(t), h - 26);
    }
    c.stroke();
  }

  private drawTune(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const L = 38;
    const B = 36;
    const T = 22;
    const vary = this.curveOf?.vary ?? this.vary;
    const move = this.curveOf?.move ?? false;
    const [lo, hi] = vary === 'size' ? [0, 9] : vary === 'angle' ? [0, move ? 330 : 180] : [-4, 4];
    const X = (v: number) => L + 6 + ((v - lo) / (hi - lo)) * (w - L - 18);
    const Y = (v: number) => h - B - (v / 110) * (h - B - T);
    c.font = `500 12px ${pal.font}`;
    c.textBaseline = 'middle';
    for (const v of [0, 50, 100]) {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(L, Y(v));
      c.lineTo(w - 8, Y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(String(v), L - 6, Y(v));
    }
    c.textAlign = 'left';
    c.fillText('impulses per second', 6, 10);
    c.textAlign = 'center';
    const ticks = vary === 'size' ? [0, 3, 6, 9] : vary === 'angle' ? (move ? [0, 90, 180, 270] : [0, 45, 90, 135, 180]) : [-4, -2, 0, 2, 4];
    for (const v of ticks) c.fillText(`${fmt(v, 0)}°`, X(v), h - B + 11);
    c.fillText(vary === 'size' ? (this.stim.shape === 'bar' ? 'length of the bar' : 'size of the spot') : vary === 'angle' ? (move ? 'angle of the moving bar' : 'angle of the bar') : 'how far it is moved', (w + L) / 2, h - 9);
    if (!this.curve.length && !this.run) c.fillText('Put the light on the field and measure.', (w + L) / 2, h * 0.42);
    const rest = REST[this.cell.kind];
    if (rest > 8 && this.curve.length) {
      c.setLineDash([4, 5]);
      c.strokeStyle = pal.muted;
      c.beginPath();
      c.moveTo(L, Y(rest));
      c.lineTo(w - 8, Y(rest));
      c.stroke();
      c.setLineDash([]);
    }
    const line = (pts: { x: number; y: number }[], col: string, dots: boolean) => {
      if (!pts.length) return;
      c.strokeStyle = c.fillStyle = col;
      c.lineWidth = dots ? 2.5 : 1.5;
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y))));
      c.stroke();
      if (dots)
        for (const p of pts) {
          c.beginPath();
          c.arc(X(p.x), Y(p.y), 4, 0, 7);
          c.fill();
        }
    };
    line(this.old, withAlpha(pal.muted, 0.6), false);
    line(this.curve, pal.accent, true);
  }
}

if (!customElements.get('nc-receptive-fields')) customElements.define('nc-receptive-fields', ReceptiveFieldsElement);
