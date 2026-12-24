import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { batch, count, gap, hist, LATENCY, RANGES, remember, say, START, stats, TARGETS, type Dials } from './model';

/**
 * <nc-pulse-clock>: a clock built out of pulses.
 *
 * Watch the pacemaker fire, the gate pass pulses and the accumulator fill until the
 * remembered count arrives. Then run sixty intervals at three lengths and look at the spread.
 *
 * Attributes: preset, rate, gate, memory, speed, target, present, lab-href.
 */

type Target = (typeof TARGETS)[number];
interface State extends Dials {
  target: Target;
  /** Draw the histograms as a share of each target instead of in milliseconds */
  scaled: boolean;
}

export const PULSE_PRESETS: Record<string, Partial<State>> = {
  start: {},
  fast: { speed: 1.4 },
  slow: { speed: 0.7 },
  elsewhere: { gate: 0.55 },
  coarse: { rate: 3, memory: 0 },
  counting: { memory: 0, rate: 10 },
  scalar: { memory: 0.12, scaled: true },
};

const RUNS = 60;
const BINS = 34;
const COLOR: Record<Target, string> = { 1000: '#4b96dd', 2000: '#5aa87a', 4000: '#d4884a' };
const label = (ms: number) => `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)} s`;

/** One interval being made right now, pulse by pulse. */
interface Live {
  /** Milliseconds since the interval started */
  t: number;
  /** When the next pulse of the pacemaker is due */
  next: number;
  /** Pulses in the accumulator */
  n: number;
  /** Pulses the memory asked for */
  wanted: number;
  /** Whether the last pulse got through the gate */
  through: boolean;
  /** Counts down after the interval is made, so the answer stays on screen */
  done: number;
  made: number;
}

export class PulseClockElement extends SimElement {
  private s: State = { ...START, target: 2000, scaled: false };
  private runs: Record<Target, number[]> = { 1000: [], 2000: [], 4000: [] };
  private live: Live | null = null;
  private flash = 0;

  protected build(): void {
    this.html(/* html */ `
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; align-items: start; }
        .c-chain { aspect-ratio: 1.45; } .c-spread { aspect-ratio: 1.45; }
        .say { min-height: 4.5em; margin-top: 0.6rem; }
        .counts { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; margin: 0.5rem 0 0; padding: 0; list-style: none; font-size: 0.9em; }
        .counts li { display: inline-flex; align-items: center; gap: 0.4rem; }
        .dot { width: 0.8rem; height: 0.8rem; border-radius: 2px; }
        @container (max-width: 620px) { .main { grid-template-columns: minmax(0, 1fr); } .c-chain, .c-spread { aspect-ratio: 1.25; } }
      </style>
      <div class="sim" part="sim">
        ${head('A clock made of pulses', 'Pulses go in, a count comes out. Nothing in here knows what a second is.', transport({ reset: 'Empty the histograms' }))}
        <div class="main">
          <figure><canvas class="c-chain" role="img" aria-label="The pacemaker, the gate and the accumulator, filling towards the remembered count"></canvas></figure>
          <figure><canvas class="c-spread" role="img" aria-label="Histograms of the intervals you made, one for each target"></canvas></figure>
        </div>
        <div class="controls">
          <div>${slider('rate', 'Pacemaker: pulses a second', RANGES.rate.lo, RANGES.rate.hi, 1)}</div>
          <div>${slider('gate', 'Gate: share of pulses that get through', 30, 100, 5)}</div>
          <div>${slider('memory', 'Noise in the remembered count', 0, 25, 1)}</div>
          <div>${slider('speed', 'Clock speed now, against the speed while you learned', 60, 160, 5)}</div>
        </div>
        <div class="controls">
          <div>${seg('target', 'Interval to make', TARGETS.map((t) => [String(t), label(t)]) as [string, string][])}</div>
          <div class="row">
            <button class="run primary" type="button">Run ${RUNS} of each</button>
            <button class="axis" type="button" aria-pressed="false">Share of the target</button>
          </div>
        </div>
        <ul class="counts">${TARGETS.map((t) => `<li><span class="dot" style="background:${COLOR[t]}"></span><span class="n-${t}">${label(t)}: no trials yet</span></li>`).join('')}</ul>
        <div class="caption say" aria-live="polite"></div>
        ${footer([
          ['Space', 'make intervals'],
          ['R', 'empty the histograms'],
        ])}
      </div>`);
    this.wireTransport({ b: () => this.runMany() });
    this.onRange('rate', (v) => this.set({ rate: v }));
    this.onRange('gate', (v) => this.set({ gate: v / 100 }));
    this.onRange('memory', (v) => this.set({ memory: v / 100 }));
    this.onRange('speed', (v) => this.set({ speed: v / 100 }));
    this.onRadio('target', (v) => this.set({ target: Number(v) as Target }));
    this.on('.run', 'click', () => this.runMany());
    this.on('.axis', 'click', () => this.set({ scaled: !this.s.scaled }));
    this.on('.png', 'click', () => this.savePng([this.$('.c-chain') as HTMLCanvasElement, this.$('.c-spread') as HTMLCanvasElement], `${this.s.rate} pulses a second, clock at ${Math.round(this.s.speed * 100)} per cent`, 'pulse-clock.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ rate: this.s.rate, gate: Math.round(this.s.gate * 100), memory: Math.round(this.s.memory * 100), speed: Math.round(this.s.speed * 100), target: this.s.target }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const num = (name: string, lo: number, hi: number, now: number) => (this.hasAttribute(name) ? this.numAttr(name, lo, hi, now) : now);
    this.set({
      rate: num('rate', RANGES.rate.lo, RANGES.rate.hi, this.s.rate),
      gate: num('gate', 30, 100, this.s.gate * 100) / 100,
      memory: num('memory', 0, 25, this.s.memory * 100) / 100,
      speed: num('speed', 60, 160, this.s.speed * 100) / 100,
      target: (TARGETS.includes(Number(this.getAttribute('target')) as Target) ? Number(this.getAttribute('target')) : this.s.target) as Target,
    });
  }

  applyPreset(name: string): void {
    this.s = { ...START, target: 2000, scaled: false, ...(PULSE_PRESETS[name] ?? {}) };
    this.runs = { 1000: [], 2000: [], 4000: [] };
    this.live = null;
    this.sync();
  }

  reset(): void {
    this.runs = { 1000: [], 2000: [], 4000: [] };
    this.live = null;
    this.sync();
  }

  stepOnce(): void {
    this.tick(0.05);
  }

  /** Sixty intervals at each of the three targets, all at once. */
  private runMany(): void {
    for (const t of TARGETS) this.runs[t] = [...this.runs[t], ...batch(t, RUNS, this.s, Math.random)];
    this.sync();
    this.announce(`${RUNS} intervals made at each of the three targets.`, true);
  }

  protected tick(dt: number): void {
    const step = dt * 1000 * (this.reducedMotion ? 2 : 1);
    if (this.flash > 0) this.flash = Math.max(0, this.flash - step);
    let live = this.live ?? (this.live = this.begin());
    if (live.done > 0) {
      live.done -= step;
      if (live.done <= 0) this.live = this.begin();
      return;
    }
    live.t += step;
    while (live.t >= live.next && live.n < live.wanted) {
      live.through = Math.random() < this.s.gate;
      if (live.through) live.n++;
      live.next += gap(this.s.rate * this.s.speed, Math.random);
    }
    if (live.n >= live.wanted) {
      live.made = live.t;
      live.done = 900;
      this.flash = 600;
      this.runs[this.s.target] = [...this.runs[this.s.target], live.t];
      this.sync();
      this.announce(`You made ${(live.t / 1000).toFixed(2)} seconds for the ${label(this.s.target)} target.`);
    }
  }

  /** Start a new interval: learn the count once more, then ask the memory for it. */
  private begin(): Live {
    const learned = count(this.s.target, { ...this.s, gate: 1 }, Math.random);
    const wanted = remember(learned, this.s, Math.random);
    return { t: 0, next: LATENCY + gap(this.s.rate * this.s.speed, Math.random), n: 0, wanted, through: true, done: 0, made: 0 };
  }

  private set(p: Partial<State>): void {
    const before = this.s.target;
    Object.assign(this.s, p);
    if (p.target !== undefined && p.target !== before) this.live = null;
    this.sync();
  }

  private sync(): void {
    const { rate, gate, memory, speed, target, scaled } = this.s;
    // Even before the first play there is an interval waiting, so the chain has something to show
    this.live ??= this.begin();
    this.setRange('rate', rate, `${rate} a second`);
    this.setRange('gate', Math.round(gate * 100), `${Math.round(gate * 100)} %`);
    this.setRange('memory', Math.round(memory * 100), memory === 0 ? 'none' : `${Math.round(memory * 100)} %`);
    this.setRange('speed', Math.round(speed * 100), `${Math.round(speed * 100)} %`);
    this.setRadio('target', String(target));
    this.$('.axis').setAttribute('aria-pressed', String(scaled));
    this.text('.axis', scaled ? 'Milliseconds' : 'Share of the target');
    for (const t of TARGETS) {
      const list = this.runs[t];
      const s = stats(list);
      this.text(`.n-${t}`, list.length === 0 ? `${label(t)}: no trials yet` : `${label(t)}: ${list.length} intervals, mean ${(s.mean / 1000).toFixed(2)} s, spread ${Math.round(s.cv * 100)} % of it`);
    }
    const here = this.runs[target];
    this.text('.say', here.length < 5 ? 'Press play to make intervals one at a time, or run sixty of each at once. The gate opens 120 ms late on every one of them.' : say(target, stats(here), this.s));
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong', accent: '--accent', font: '--font-body', mono: '--font-mono' });
    this.drawChain(pal);
    this.drawSpread(pal);
  }

  // ---------- the pacemaker, the gate and the accumulator ----------

  private drawChain(pal: Record<string, string>): void {
    const canvas = this.$('.c-chain') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const live = this.live;
    const colour = COLOR[this.s.target];
    const pad = Math.max(10, w * 0.05);
    const midY = h * 0.3;

    // The pacemaker: a circle that brightens with each pulse
    const sinceP = live ? Math.max(0, live.next - live.t) : 999;
    const hot = clamp(1 - sinceP / 90, 0, 1);
    const r = Math.min(h * 0.11, w * 0.08);
    ctx.beginPath();
    ctx.arc(pad + r, midY, r, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(colour, 0.25 + 0.6 * hot);
    ctx.fill();
    ctx.strokeStyle = pal.strong;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // The gate: a shutter that is as open as the share of pulses it passes
    const gx = pad + r * 2 + Math.max(16, w * 0.1);
    const gw = Math.max(12, w * 0.045);
    const gh = h * 0.22;
    ctx.strokeStyle = pal.strong;
    ctx.strokeRect(gx, midY - gh / 2, gw, gh);
    const shut = gh * (1 - this.s.gate);
    ctx.fillStyle = withAlpha(pal.muted, 0.55);
    ctx.fillRect(gx, midY - gh / 2, gw, shut / 2);
    ctx.fillRect(gx, midY + gh / 2 - shut / 2, gw, shut / 2);

    // The wire between them, with the last pulse travelling along it
    ctx.strokeStyle = pal.line;
    ctx.beginPath();
    ctx.moveTo(pad + r * 2, midY);
    ctx.lineTo(gx, midY);
    ctx.stroke();
    if (hot > 0) {
      ctx.beginPath();
      ctx.arc(pad + r * 2 + (gx - pad - r * 2) * (1 - hot), midY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.fill();
    }

    // The accumulator: a jar that fills with the pulses that got through
    const jx = gx + gw + Math.max(16, w * 0.09);
    const jw = Math.max(34, w * 0.16);
    const jTop = h * 0.12;
    const jBot = h * 0.72;
    const want = live?.wanted ?? 1;
    const fill = live ? clamp(live.n / Math.max(1, want), 0, 1) : 0;
    ctx.strokeStyle = pal.strong;
    ctx.lineWidth = 1.5;
    roundRect(ctx, jx, jTop, jw, jBot - jTop, 6);
    ctx.stroke();
    ctx.fillStyle = withAlpha(colour, 0.5);
    const fh = (jBot - jTop - 4) * fill;
    ctx.fillRect(jx + 2, jBot - 2 - fh, jw - 4, fh);
    // The remembered count: the line the jar has to reach
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = pal.text;
    ctx.beginPath();
    ctx.moveTo(jx - 6, jTop + 2);
    ctx.lineTo(jx + jw + 6, jTop + 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = pal.muted;
    ctx.font = `12px ${pal.mono}`;
    ctx.textAlign = 'center';
    ctx.fillText('pacemaker', pad + r, midY + r + 16);
    ctx.fillText('gate', gx + gw / 2, midY + gh / 2 + 16);
    ctx.fillText('accumulator', jx + jw / 2, jBot + 16);
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.text;
    ctx.font = `13px ${pal.mono}`;
    const lines = [
      `remembered count: ${want}`,
      `in the accumulator: ${live?.n ?? 0}`,
      live && live.done > 0 ? `made: ${(live.made / 1000).toFixed(2)} s` : `running: ${((live?.t ?? 0) / 1000).toFixed(2)} s`,
    ];
    lines.forEach((t, i) => ctx.fillText(t, pad, h - 14 - (lines.length - 1 - i) * 17));
    if (this.flash > 0) {
      ctx.strokeStyle = withAlpha(colour, this.flash / 600);
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    }
  }

  // ---------- what you made ----------

  private drawSpread(pal: Record<string, string>): void {
    const canvas = this.$('.c-spread') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const left = 34;
    const right = w - 12;
    const top = 16;
    const bottom = h - 40;
    const rows = TARGETS.length;
    const rowH = (bottom - top) / rows;
    const scaled = this.s.scaled;
    const lo = scaled ? 0 : 0;
    const hi = scaled ? 2 : 7000;
    const x = (v: number) => left + ((v - lo) / (hi - lo)) * (right - left);

    ctx.font = `11px ${pal.mono}`;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    const ticks = scaled ? [0, 0.5, 1, 1.5, 2] : [0, 2000, 4000, 6000];
    for (const t of ticks) {
      ctx.strokeStyle = pal.line;
      ctx.beginPath();
      ctx.moveTo(x(t), top);
      ctx.lineTo(x(t), bottom);
      ctx.stroke();
      ctx.fillText(scaled ? `${t}×` : `${t / 1000} s`, x(t), bottom + 15);
    }

    TARGETS.forEach((target, i) => {
      const list = this.runs[target];
      const y0 = top + i * rowH;
      const y1 = y0 + rowH - 6;
      // The row's name sits above its bars
      const yBars = y0 + 15;
      const values = scaled ? list.map((v) => v / target) : list;
      const boxes = hist(values, lo, hi, BINS);
      const peak = Math.max(1, ...boxes);
      const bw = (right - left) / BINS;
      ctx.fillStyle = withAlpha(COLOR[target], 0.75);
      boxes.forEach((n, b) => {
        if (n === 0) return;
        const bh = ((y1 - yBars) * n) / peak;
        ctx.fillRect(left + b * bw, Math.max(yBars, y1 - bh), Math.max(1, bw - 1), bh);
      });
      // The target itself
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = pal.text;
      ctx.beginPath();
      ctx.moveTo(x(scaled ? 1 : target), yBars);
      ctx.lineTo(x(scaled ? 1 : target), y1);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'left';
      ctx.fillText(`${label(target)} target`, left + 4, y0 + 11);
    });

    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.fillText(scaled ? 'the interval you made, as a share of the target' : 'the interval you made', (left + right) / 2, h - 6);
  }
}

if (!customElements.get('nc-pulse-clock')) customElements.define('nc-pulse-clock', PulseClockElement);
