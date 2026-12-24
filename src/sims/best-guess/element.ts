import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { clamp, CONTRAST, curves, guess, matchSpeed, PRIOR, say, SPEED } from './model';

/**
 * <nc-best-guess>: a noisy measurement, an expectation, and what the two come to.
 *
 * Attributes: preset, speed, contrast, prior, lab-href.
 */

interface State {
  speed: number;
  contrast: number;
  prior: number;
}

export const GUESS_PRESETS: Record<string, State> = {
  start: { speed: SPEED.start, contrast: CONTRAST.hi, prior: PRIOR.start },
  dim: { speed: SPEED.start, contrast: 15, prior: PRIOR.start },
  fog: { speed: SPEED.start, contrast: 6, prior: PRIOR.start },
  sure: { speed: SPEED.start, contrast: 15, prior: 1 },
  open: { speed: SPEED.start, contrast: 15, prior: 12 },
  slow: { speed: 1.5, contrast: 15, prior: PRIOR.start },
};

const COLOUR = { real: '#6aa9e0', seen: '#e0a05a', prior: '#9a7fd0' };
const deg = (x: number) => `${x.toFixed(1)}°/s`;

export class BestGuessElement extends SimElement {
  private s: State = { ...GUESS_PRESETS.start! };
  private xReal = 0;
  private xSeen = 0;

  protected build(): void {
    this.html(/* html */ `
      <style>
        .c-scene { aspect-ratio: 4; }
        .c-curves { aspect-ratio: 2.6; margin-top: 0.5rem; }
        .say { min-height: 4.6em; margin-top: 0.6rem; }
        .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin-top: 0.5rem; }
        .num { font-family: var(--font-mono); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.45rem 0.6rem; background: var(--surface-2); }
        .num b { display: block; font-size: 1.25em; font-weight: 600; }
        .num span { color: var(--text-muted); font-size: var(--step--1); }
        @container (max-width: 620px) { .c-scene { aspect-ratio: 2.4; } .c-curves { aspect-ratio: 1.6; } }
      </style>
      <div class="sim" part="sim">
        ${head("The brain's best guess", 'A measurement you cannot fully trust, and an expectation about the world. Perception is what they come to together.', transport({ reset: 'Back to the start' }))}
        <figure><canvas class="c-scene" role="img" aria-label="Two patches moving, one bright and one dim, drawn at their real and their inferred speeds"></canvas><figcaption>Both patches move at the same speed out in the world. The dim one is drawn at the speed the model says it looks.</figcaption></figure>
        <div class="pair">
          <div class="num"><span>Really moving at</span><b class="v-real"></b></div>
          <div class="num"><span>Looks like</span><b class="v-seen"></b></div>
        </div>
        <figure><canvas class="c-curves" role="img" aria-label="The expectation, the measurement and the guess, as three curves over speed"></canvas><figcaption>Expectation, measurement, and the guess the two make.</figcaption></figure>
        <div class="controls">
          <div>${slider('speed', 'How fast it really moves', SPEED.lo * 10, SPEED.hi * 10, 1)}</div>
          <div>${slider('contrast', 'Contrast', CONTRAST.lo, CONTRAST.hi, 1)}</div>
        </div>
        <div class="controls">
          <div>${slider('prior', 'How sure the brain is that things stand still', PRIOR.lo * 10, PRIOR.hi * 10, 1)}</div>
          <div>${seg('preset', 'Try', [
            ['start', 'Daylight'],
            ['dim', 'Dusk'],
            ['fog', 'Fog'],
            ['sure', 'Sure of stillness'],
            ['open', 'Open-minded'],
          ])}</div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'back to the start']])}
      </div>`);
    this.wireTransport();
    this.onRange('speed', (v) => this.set({ speed: v / 10 }));
    this.onRange('contrast', (v) => this.set({ contrast: v }));
    this.onRange('prior', (v) => this.set({ prior: v / 10 }));
    this.onRadio('preset', (v) => this.applyPreset(v));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('speed')) this.set({ speed: this.numAttr('speed', SPEED.lo, SPEED.hi, this.s.speed) });
    if (this.hasAttribute('contrast')) this.set({ contrast: this.numAttr('contrast', CONTRAST.lo, CONTRAST.hi, this.s.contrast) });
    if (this.hasAttribute('prior')) this.set({ prior: this.numAttr('prior', PRIOR.lo, PRIOR.hi, this.s.prior) });
    this.play();
  }

  applyPreset(name: string): void {
    this.s = { ...(GUESS_PRESETS[name] ?? GUESS_PRESETS.start!) };
    this.sync();
  }

  reset(): void {
    this.xReal = 0;
    this.xSeen = 0;
    this.applyPreset('start');
  }

  stepOnce(): void {
    this.advance(0.2);
    this.render();
  }

  protected tick(dt: number): void {
    this.advance(this.reducedMotion ? 0 : dt);
  }

  private advance(dt: number): void {
    const g = guess(this.s.speed, this.s.contrast, this.s.prior);
    this.xReal = (this.xReal + dt * this.s.speed * 0.06) % 1;
    this.xSeen = (this.xSeen + dt * g.seen * 0.06) % 1;
  }

  private set(p: Partial<State>): void {
    Object.assign(this.s, p);
    this.sync();
  }

  private sync(): void {
    this.setRange('speed', Math.round(this.s.speed * 10), deg(this.s.speed));
    this.setRange('contrast', Math.round(this.s.contrast), `${Math.round(this.s.contrast)} %`);
    this.setRange('prior', Math.round(this.s.prior * 10), this.s.prior <= 1.5 ? 'very sure' : this.s.prior >= 8 ? 'barely' : 'fairly sure');
    const match = Object.keys(GUESS_PRESETS).find(
      (k) => GUESS_PRESETS[k]!.speed === this.s.speed && GUESS_PRESETS[k]!.contrast === this.s.contrast && GUESS_PRESETS[k]!.prior === this.s.prior,
    );
    this.setRadio('preset', match ?? '');
    const g = guess(this.s.speed, this.s.contrast, this.s.prior);
    this.text('.v-real', deg(this.s.speed));
    this.text('.v-seen', `${deg(g.seen)}  (${Math.round(g.pull * 100)}% slower)`);
    this.text('.say', say(this.s.speed, this.s.contrast, this.s.prior));
    this.announce(say(this.s.speed, this.s.contrast, this.s.prior));
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong' });
    this.drawScene(pal);
    this.drawCurves(pal);
  }

  /** Two patches at the top moving as they really do, two below moving as they are seen. */
  private drawScene(pal: Record<string, string>): void {
    const canvas = this.$('.c-scene') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const font = (size: number) => `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const left = 92;
    const span = w - left - 24;
    const g = guess(this.s.speed, this.s.contrast, this.s.prior);
    const rows: Array<[string, number, number]> = [
      ['bright', h * 0.34, this.xReal],
      ['dim', h * 0.74, this.xSeen],
    ];
    for (const [label, y, at] of rows) {
      ctx.strokeStyle = withAlpha(pal.muted, 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(left + span, y);
      ctx.stroke();
      ctx.fillStyle = withAlpha(pal.text, 0.8);
      ctx.font = font(12);
      ctx.textAlign = 'right';
      ctx.fillText(label, left - 10, y + 4);
      const x = left + at * span;
      ctx.fillStyle = label === 'bright' ? COLOUR.real : COLOUR.seen;
      ctx.globalAlpha = label === 'bright' ? 1 : clamp(this.s.contrast / 100, 0.25, 1);
      ctx.beginPath();
      ctx.arc(x, y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = withAlpha(pal.muted, 0.95);
    ctx.font = font(11);
    ctx.textAlign = 'right';
    ctx.fillText(`a dim patch would have to go ${matchSpeed(this.s.speed, this.s.contrast, this.s.prior).toFixed(1)}°/s to look this fast`, w - 10, h - 8);
    ctx.textAlign = 'left';
    ctx.fillText(`pulled ${Math.round(g.pull * 100)} per cent towards standing still`, left, 16);
  }

  /** Expectation, measurement and guess, drawn over speed. */
  private drawCurves(pal: Record<string, string>): void {
    const canvas = this.$('.c-curves') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = { l: 34, r: 14, t: 30, b: 34 };
    const c = curves(this.s.speed, this.s.contrast, this.s.prior);
    const lo = c.xs[0]!;
    const hi = c.xs.at(-1)!;
    const X = (v: number) => pad.l + ((v - lo) / (hi - lo)) * (w - pad.l - pad.r);
    const Y = (y: number) => h - pad.b - y * (h - pad.t - pad.b);
    const font = (size: number) => `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    ctx.strokeStyle = withAlpha(pal.muted, 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, Y(0));
    ctx.lineTo(w - pad.r, Y(0));
    ctx.stroke();
    ctx.fillStyle = withAlpha(pal.muted, 0.95);
    ctx.font = font(11);
    ctx.textAlign = 'center';
    for (let v = 0; v <= SPEED.hi; v += 2) {
      ctx.beginPath();
      ctx.moveTo(X(v), Y(0));
      ctx.lineTo(X(v), Y(0) + 4);
      ctx.stroke();
      ctx.fillText(`${v}`, X(v), Y(0) + 17);
    }
    ctx.textAlign = 'right';
    ctx.fillText('degrees a second', w - pad.r, h - 6);

    const line = (ys: number[], colour: string, dash: number[] = []) => {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.8;
      ctx.setLineDash(dash);
      ctx.beginPath();
      c.xs.forEach((x, i) => {
        const px = X(x);
        const py = Y(ys[i]!);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    };
    line(c.prior, withAlpha(COLOUR.prior, 0.9), [4, 4]);
    line(c.likelihood, withAlpha(COLOUR.real, 0.9));
    line(c.posterior, COLOUR.seen);

    // a legend along the top, so no label sits on a curve
    const g = guess(this.s.speed, this.s.contrast, this.s.prior);
    const keys: Array<[string, string, boolean]> = [
      ['expects stillness', COLOUR.prior, true],
      ['what the eye measured', COLOUR.real, false],
      ['the guess', COLOUR.seen, false],
    ];
    ctx.font = font(11);
    ctx.textAlign = 'left';
    let kx = pad.l + 4;
    for (const [label, colour, dashed] of keys) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2;
      ctx.setLineDash(dashed ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(kx, pad.t - 6);
      ctx.lineTo(kx + 16, pad.t - 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = withAlpha(pal.text, 0.85);
      ctx.fillText(label, kx + 22, pad.t - 2);
      kx += 32 + ctx.measureText(label).width;
    }
    // where the guess lands
    ctx.strokeStyle = withAlpha(COLOUR.seen, 0.6);
    ctx.setLineDash([2, 3]);
    ctx.beginPath();
    ctx.moveTo(X(g.seen), Y(0));
    ctx.lineTo(X(g.seen), Y(1));
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

if (!customElements.get('nc-best-guess')) customElements.define('nc-best-guess', BestGuessElement);
