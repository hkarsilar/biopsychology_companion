import { click, unlockAudio } from '../shared/audio';
import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { HEIGHT, KINDS, MAX_RATE, WIDTH, check, newCell, normal, rate, type Bar, type Cell, type Kind } from './model';

/**
 * <nc-mystery-cell>: an electrode sits next to a cell in the visual cortex. Move a bar of light over
 * the screen, turn it, listen to the spikes, and find out what the cell is looking for.
 *
 * Attributes: preset, seed, kind (place | anywhere | one-way), present, lab-href.
 */

interface CellPreset {
  seed: number;
  kind?: Kind;
}

export const CELL_PRESETS: Record<string, CellPreset> = {
  first: { seed: 5, kind: 'place' },
  anywhere: { seed: 8, kind: 'anywhere' },
  'one-way': { seed: 12, kind: 'one-way' },
  random: { seed: 0 },
};

const BAR_LENGTH = 3.4;
const BAR_WIDTH = 0.5;
const WINDOW = 4;

export class MysteryCellElement extends SimElement {
  private cell!: Cell;
  private seed = 5;
  private bar: Bar = { x: 3, y: 2, angle: 0 };
  private vx = 0;
  private vy = 0;
  private t = 0;
  private spikes: number[] = [];
  private marks: { x: number; y: number; angle: number }[] = [];
  private smooth = 0;
  private sweep: { from: [number, number]; to: [number, number]; u: number; back: boolean } | null = null;
  private revealed = false;
  private guess: Kind | null = null;
  private sound = false;
  private keep = true;
  private solvedCount = 0;
  private screen!: HTMLCanvasElement;
  private trace!: HTMLCanvasElement;
  private lastMove = 0;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.screen) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .screen { cursor: none; touch-action: none; aspect-ratio: ${WIDTH} / ${HEIGHT}; }
        .trace { aspect-ratio: 16 / 2.4; margin-top: 0.5rem; }
        .answer { margin: 0.6rem 0 0; font-weight: 600; }
        .answer.good { color: var(--good); }
        .answer.bad { color: var(--bad); }
        .story { margin: 0.3rem 0 0; }
      </style>
      <div class="sim" part="sim">
        ${head('Mystery cell', 'An electrode sits next to one cell in the visual cortex. What is it looking for?', `<div class="transport"><button class="next primary" type="button">Next cell</button><button class="reset" type="button" aria-label="Start again with this cell" title="Start again with this cell">↺</button></div>`)}
        <p class="caption" aria-live="off"></p>
        <figure><canvas class="screen" tabindex="0" role="application"></canvas></figure>
        <figure><canvas class="trace" role="img" aria-label="Spikes of the cell in the last four seconds"></canvas></figure>
        <div class="readouts" role="group" aria-label="Readouts">
          <span><b>Firing now</b><span class="r-rate"></span></span>
          <span><b>Best so far</b><span class="r-best"></span></span>
          <span><b>Cells solved</b><span class="r-solved">0</span></span>
        </div>
        <div class="controls">
          <fieldset>
            <legend>The bar of light</legend>
            ${slider('angle', 'Angle of the bar', 0, 175, 5)}
            <p class="note tight">When you leave the screen, the bar waits at the best place so far.</p>
            <div class="row"><button class="sweep" type="button">Sweep it across the best place</button></div>
            ${toggle('keep', 'Mark where it fired', 'A dot for every spike, at the middle of the bar')}
            ${toggle('sound', 'Sound', 'A click for every spike, like in a real recording')}
          </fieldset>
          <fieldset>
            <legend>What is this cell looking for?</legend>
            ${seg('kind', 'Kind of cell', Object.entries(KINDS).map(([k, v]) => [k, v.name] as [string, string]))}
            <p class="note tight">Your answer uses the angle that the bar has now.</p>
            <div class="row"><button class="check primary" type="button" disabled>Check my answer</button><button class="reveal" type="button">Show the cell</button></div>
            <p class="answer" aria-live="polite" hidden></p>
            <p class="note story" hidden></p>
          </fieldset>
        </div>
        ${footer([
          ['Arrows', 'move the bar'],
          ['A', 'and'],
          ['D', 'turn it'],
          ['W', 'sweep'],
        ])}
      </div>`);
    this.screen = this.$('.screen') as HTMLCanvasElement;
    this.trace = this.$('.trace') as HTMLCanvasElement;
    const p = CELL_PRESETS[this.getAttribute('preset') ?? ''] ?? CELL_PRESETS.first;
    const seed = this.numAttr('seed', 1, 9999, p.seed);
    const kind = this.getAttribute('kind') as Kind;
    this.load(seed, kind in KINDS ? kind : p.kind);
    this.wire();
    this.setChecked('keep', this.keep);
    this.sync();
    this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = CELL_PRESETS[name];
    if (!p) return;
    this.load(p.seed, p.kind);
    this.sync();
    this.render();
  }

  private load(seed: number, kind?: Kind) {
    this.seed = seed || 1 + Math.floor(Math.random() * 9998);
    this.cell = newCell(this.seed, kind);
    this.clean();
  }

  private clean() {
    this.bar = { x: 3, y: 2, angle: (this.cell.angle + 90) % 180 };
    this.vx = this.vy = 0;
    this.spikes = [];
    this.marks = [];
    this.smooth = 0;
    this.best = 0;
    this.bestPlace = null;
    this.bestDrive = 0;
    this.revealed = false;
    this.guess = null;
    this.sweep = null;
  }

  private best = 0;
  /** Where the bar was when the cell fired fastest */
  private bestPlace: [number, number] | null = null;
  private bestDrive = 0;

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
    if (this.sweep) {
      const s = this.sweep;
      s.u += dt / 2.4;
      const u = s.back ? 1 - s.u : s.u;
      const x = s.from[0] + (s.to[0] - s.from[0]) * u;
      const y = s.from[1] + (s.to[1] - s.from[1]) * u;
      this.vx = (x - this.bar.x) / dt;
      this.vy = (y - this.bar.y) / dt;
      this.bar.x = x;
      this.bar.y = y;
      if (s.u >= 1) {
        if (s.back) this.sweep = null;
        else this.sweep = { ...s, u: 0, back: true };
      }
    } else if (performance.now() - this.lastMove > 90) {
      this.vx *= Math.exp(-dt * 12);
      this.vy *= Math.exp(-dt * 12);
    }
    const r = rate(this.cell, this.bar, this.vx, this.vy);
    if (r > this.bestDrive && r > 6) {
      this.bestDrive = r;
      this.bestPlace = [this.bar.x, this.bar.y];
    }
    if (Math.random() < 1 - Math.exp(-r * dt)) {
      this.spikes.push(this.t);
      if (this.keep) this.marks.push({ x: this.bar.x + (Math.random() - 0.5) * 0.15, y: this.bar.y + (Math.random() - 0.5) * 0.15, angle: this.bar.angle });
      if (this.marks.length > 900) this.marks.shift();
      if (this.sound) click(1, 0.3);
    }
    while (this.spikes.length && this.spikes[0] < this.t - WINDOW) this.spikes.shift();
    this.smooth += (r - this.smooth) * (1 - Math.exp(-dt * 8));
    this.best = Math.max(this.best, this.smooth);
    this.text('.r-rate', `${Math.round(this.smooth)} spikes/s`);
    this.text('.r-best', `${Math.round(this.best)} spikes/s`);
  }

  stepOnce(): void {
    this.tick(0.05);
  }

  reset(): void {
    this.clean();
    this.sync();
  }

  // ---------- Controls ----------

  private startSweep() {
    const [nx, ny] = normal(this.bar.angle);
    // Through the best place found so far, all the way across.
    const L = 11;
    const c = this.bestPlace ?? [WIDTH / 2, HEIGHT / 2];
    this.sweep = { from: [c[0] - nx * L, c[1] - ny * L], to: [c[0] + nx * L, c[1] + ny * L], u: 0, back: false };
    this.play();
  }

  private turn(by: number) {
    this.bar.angle = (this.bar.angle + by + 180) % 180;
    this.sync();
    this.render();
  }

  private wire() {
    this.wireTransport({
      a: () => this.turn(-5),
      d: () => this.turn(5),
      w: () => this.startSweep(),
    });
    const at = (e: PointerEvent): [number, number] => {
      const b = this.screen.getBoundingClientRect();
      return [((e.clientX - b.left) / b.width) * WIDTH, ((e.clientY - b.top) / b.height) * HEIGHT];
    };
    this.screen.addEventListener('pointermove', (e) => {
      const [x, y] = at(e);
      const now = performance.now();
      const dt = Math.max(0.008, Math.min(0.1, (now - this.lastMove) / 1000));
      this.lastMove = now;
      this.sweep = null;
      this.vx += ((x - this.bar.x) / dt - this.vx) * 0.5;
      this.vy += ((y - this.bar.y) / dt - this.vy) * 0.5;
      this.bar.x = x;
      this.bar.y = y;
      if (!this.playing) this.play();
    });
    this.screen.addEventListener('pointerdown', (e) => {
      const [x, y] = at(e);
      this.sweep = null;
      this.bar.x = x;
      this.bar.y = y;
      this.screen.setPointerCapture(e.pointerId);
    });
    // The bar waits at the best place, so that it can be turned there with the slider.
    this.screen.addEventListener('pointerleave', () => {
      if (!this.bestPlace) return;
      [this.bar.x, this.bar.y] = this.bestPlace;
      this.vx = this.vy = 0;
      this.render();
    });
    this.screen.addEventListener('wheel', (e) => {
      if (!e.shiftKey) return;
      e.preventDefault();
      this.turn(e.deltaY + e.deltaX > 0 ? 5 : -5);
    });
    this.screen.addEventListener('keydown', (e) => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!m) return;
      e.preventDefault();
      this.sweep = null;
      this.lastMove = performance.now();
      this.vx = m[0] * 4;
      this.vy = m[1] * 4;
      this.bar.x = clamp(this.bar.x + m[0] * 0.3, 0, WIDTH);
      this.bar.y = clamp(this.bar.y + m[1] * 0.3, 0, HEIGHT);
      this.render();
    });
    this.onRange('angle', (v) => {
      this.bar.angle = v;
      this.sync();
      this.render();
    });
    this.on('.sweep', 'click', () => this.startSweep());
    this.on('.keep', 'change', (e) => {
      this.keep = (e.target as HTMLInputElement).checked;
      if (!this.keep) this.marks = [];
      this.render();
    });
    this.on('.sound', 'change', (e) => {
      this.sound = (e.target as HTMLInputElement).checked;
      if (this.sound) unlockAudio();
    });
    this.onRadio('kind', (v) => {
      this.guess = v as Kind;
      this.sync();
    });
    this.on('.check', 'click', () => this.check());
    this.on('.reveal', 'click', () => {
      this.revealed = true;
      this.showAnswer(`This is ${KINDS[this.cell.kind].formal}. Its bar has an angle of ${this.cell.angle}°.`, '');
    });
    this.on('.next', 'click', () => {
      this.load(0);
      this.sync();
      this.announce('A new cell.', true);
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([this.screen], 'Mystery cell', 'mystery-cell.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ seed: String(this.seed), kind: this.cell.kind }));
  }

  private check() {
    if (!this.guess) return;
    const v = check(this.cell, this.bar.angle, this.guess);
    if (v.angleRight && v.kindRight) {
      if (!this.revealed) this.solvedCount++;
      this.revealed = true;
      this.showAnswer(`Right! This is ${KINDS[this.cell.kind].formal}, with a best angle of ${this.cell.angle}°.`, 'good');
      return;
    }
    const parts: string[] = [];
    if (!v.angleRight) parts.push(`The angle is not right yet: you are ${v.off > 45 ? 'far' : 'a bit'} off.`);
    else parts.push('The angle is right.');
    if (!v.kindRight) parts.push('But this is not that kind of cell. Try the same bar a little to the side, and move it both ways.');
    this.showAnswer(parts.join(' '), 'bad');
  }

  private showAnswer(text: string, mood: '' | 'good' | 'bad') {
    const a = this.$('.answer');
    a.hidden = false;
    a.className = `answer ${mood}`;
    a.textContent = text;
    const s = this.$('.story');
    s.hidden = !this.revealed;
    s.textContent = this.revealed ? KINDS[this.cell.kind].story : '';
    this.text('.r-solved', String(this.solvedCount));
    this.sync();
    this.render();
  }

  private sync() {
    this.setRange('angle', this.bar.angle, `${this.bar.angle}°`);
    this.setRadio('kind', this.guess ?? '');
    (this.$('.check') as HTMLButtonElement).disabled = !this.guess;
    if (!this.revealed && this.$('.story').hidden === false) this.$('.story').hidden = true;
    if (this.spikes.length === 0 && !this.revealed && !this.guess) this.$('.answer').hidden = true;
    this.text(
      '.caption',
      this.revealed
        ? 'The cell is shown on the screen. Move the bar over it and watch when it fires.'
        : 'Move the bar over the dark screen. When the cell fires, turn the bar until it fires as fast as possible. Then test what happens a little to the side, and in both directions.',
    );
    this.screen.setAttribute('aria-label', `A dark screen with a bar of light at ${this.bar.angle} degrees. Move the bar with the arrow keys, turn it with A and D.`);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.screen) return;
    const p = readPalette(this, { text: '--text', muted: '--text-muted', excite: '--excite', inhibit: '--inhibit', warn: '--warn', line: '--border-strong', grid: '--grid', trace: '--trace' });
    const { w, h } = fitCanvas(this.screen);
    const ctx = this.screen.getContext('2d')!;
    const k = w / WIDTH;
    // The screen in front of the animal is dark in both themes.
    ctx.fillStyle = '#0b0e16';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.scale(k, k);
    if (this.revealed) this.drawCell(ctx);
    for (const m of this.marks) {
      ctx.fillStyle = 'rgba(255, 122, 61, 0.75)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.translate(this.bar.x, this.bar.y);
    ctx.rotate((-this.bar.angle * Math.PI) / 180);
    ctx.shadowColor = '#fff3c4';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#fff6d8';
    ctx.globalAlpha = 0.92;
    ctx.fillRect(-BAR_LENGTH / 2, -BAR_WIDTH / 2, BAR_LENGTH, BAR_WIDTH);
    ctx.restore();

    const T = fitCanvas(this.trace);
    const c2 = this.trace.getContext('2d')!;
    c2.clearRect(0, 0, T.w, T.h);
    const y0 = T.h * 0.78;
    c2.strokeStyle = p.line;
    c2.lineWidth = 1;
    c2.beginPath();
    c2.moveTo(0, y0);
    c2.lineTo(T.w, y0);
    c2.stroke();
    c2.strokeStyle = p.trace;
    c2.lineWidth = 1.6;
    for (const s of this.spikes) {
      const x = T.w * (1 - (this.t - s) / WINDOW);
      c2.beginPath();
      c2.moveTo(x, y0);
      c2.lineTo(x, T.h * 0.18);
      c2.stroke();
    }
    // Speaker level at the right edge
    c2.fillStyle = withAlpha(p.excite, 0.85);
    const level = clamp(this.smooth / MAX_RATE, 0, 1);
    c2.fillRect(T.w - 8, T.h * (1 - level), 8, T.h * level);
  }

  /** The solution: its area, with the excitatory and inhibitory zones of a simple cell. */
  private drawCell(ctx: CanvasRenderingContext2D) {
    const c = this.cell;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate((-c.angle * Math.PI) / 180);
    ctx.lineWidth = 0.05;
    if (c.kind === 'place') {
      ctx.fillStyle = 'rgba(74, 163, 232, 0.4)';
      ctx.fillRect(-1.9, -1.8, 3.8, 1.15);
      ctx.fillRect(-1.9, 0.65, 3.8, 1.15);
      ctx.fillStyle = 'rgba(255, 122, 61, 0.5)';
      ctx.fillRect(-1.9, -0.65, 3.8, 1.3);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 0.7px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', 0, 0.25);
      ctx.fillText('−', 0, -1);
      ctx.fillText('−', 0, 1.5);
    } else {
      ctx.fillStyle = 'rgba(255, 122, 61, 0.32)';
      ctx.strokeStyle = 'rgba(255, 122, 61, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 0.09;
      ctx.beginPath();
      ctx.moveTo(-1.5, 0);
      ctx.lineTo(1.5, 0);
      ctx.stroke();
      if (c.kind === 'one-way') {
        // In the turned frame, "down" is the direction of the normal.
        const s = c.dir;
        ctx.beginPath();
        ctx.moveTo(0, 0.3 * s);
        ctx.lineTo(0, 1.7 * s);
        ctx.moveTo(-0.4, 1.25 * s);
        ctx.lineTo(0, 1.7 * s);
        ctx.lineTo(0.4, 1.25 * s);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

if (!customElements.get('nc-mystery-cell')) customElements.define('nc-mystery-cell', MysteryCellElement);
