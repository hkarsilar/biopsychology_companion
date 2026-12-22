import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { drawIon, fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { click, unlockAudio } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { follows, rest, step, THRESHOLD, wave, type Bulb } from './model';

/**
 * <nc-peel-the-onion>: a Pacinian corpuscle in slow motion, with its layers and without them.
 *
 * Attributes: preset (start | peeled | fast | slow), lab-href.
 */
export const ONION_PRESETS: Record<string, { layers: number; hz: number }> = {
  start: { layers: 1, hz: 0 },
  peeled: { layers: 0, hz: 0 },
  slow: { layers: 1, hz: 30 },
  fast: { layers: 1, hz: 200 },
};
const FREQ = [10, 30, 60, 100, 200, 400];
const W = 600;
const H = 540;
const SPAN = 120;
const DT = 0.05;
/** Milliseconds in the cell for each second on the screen */
const SLOW = 20;

interface Sample {
  t: number;
  outer: number;
  core: number;
  v: number;
}

export class PeelTheOnionElement extends SimElement {
  private b: Bulb = rest();
  private layers = 1;
  private hz = 0;
  private down = false;
  private left = 0;
  private track: Sample[] = [];
  private flow = 0;
  private seen = new Map<string, number>();
  private story = 0;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; } .c-bulb { aspect-ratio: ${W} / ${H}; border-radius: 12px; touch-action: manipulation; user-select: none; } .c-lines { width: 100%; height: 100%; min-height: 18rem; } .right { display: flex; flex-direction: column; } .right canvas { flex: 1; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin: 0.6rem 0; align-items: center; } .bar > span { color: var(--text-muted); } .say { min-height: 6.6em; margin-top: 0.7rem; } .scroll { overflow-x: auto; margin-top: 0.7rem; } table { border-collapse: collapse; width: 100%; min-width: 30rem; font-size: 0.9em; } th, td { padding: 0.35rem 0.5rem; border-bottom: 1px solid var(--border); text-align: center; font-weight: 500; } th:first-child { text-align: left; } td { font-weight: 700; }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } .c-lines { min-height: 16rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Peel the onion', 'A Pacinian corpuscle, 50 times slower than in life.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="bar">${seg('layers', 'The corpuscle', [['1', 'With its layers'], ['0', 'Peeled']])}<button type="button" class="primary press">Press</button></div>
        <div class="bar hz"><span>or let it vibrate, in waves per second:</span>${FREQ.map((f) => `<button type="button" data-hz="${f}">${f}</button>`).join('')}</div>
        <div class="two"><canvas class="c-bulb" role="img"></canvas><div class="right"><canvas class="c-lines" role="img"></canvas></div></div>
        <div class="caption say" aria-live="polite"></div>
        <div class="scroll" tabindex="0" role="region" aria-label="Spikes for each wave"><table><thead><tr><th scope="col">Spikes for each wave</th>${FREQ.map((f) => `<th scope="col">${f}</th>`).join('')}</tr></thead><tbody></tbody></table></div>
        ${footer([['P', 'press or let go'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ p: () => this.push(!this.down) });
    this.onRadio('layers', (v) => this.enter(Number(v), this.hz));
    this.on('.press', 'click', () => this.push(!this.down));
    this.root.querySelectorAll<HTMLElement>('[data-hz]').forEach((el) =>
      el.addEventListener('click', () => {
        unlockAudio();
        this.enter(this.layers, Number(el.dataset.hz));
      }),
    );
    const cv = this.$('.c-bulb');
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      this.push(true);
    });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => this.down && this.push(false));
    this.on('.png', 'click', () => this.savePng([this.$('.c-bulb'), this.$('.c-lines')] as HTMLCanvasElement[], 'Peel the onion: a Pacinian corpuscle', 'pacinian.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.layers ? (this.hz ? (this.hz > 80 ? 'fast' : 'slow') : 'start') : 'peeled' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = ONION_PRESETS[name] ?? ONION_PRESETS.start;
    this.enter(p.layers, p.hz);
  }
  reset(): void {
    this.seen.clear();
    this.enter(1, 0);
  }
  stepOnce(): void {
    this.advance(0.1);
  }
  private enter(layers: number, hz: number) {
    this.layers = layers;
    this.hz = hz;
    this.b = rest();
    this.track = [];
    this.down = false;
    this.story = 0;
    this.left = hz ? SPAN / SLOW : 0;
    if (hz) this.play();
    else this.pause();
    this.sync();
  }
  private push(on: boolean) {
    unlockAudio();
    if (this.hz || (!this.playing && on)) {
      this.hz = 0;
      // A little silence first, so that one sees the jump
      this.b = { ...rest(), t: 8 };
      this.track = [0, 8].map((t) => ({ t, outer: 0, core: 0, v: 0 }));
      this.story = 0;
    }
    this.down = on;
    this.left = 1.6;
    if (!this.playing) this.play();
    this.sync();
  }
  protected tick(dt: number): void {
    this.advance(dt);
  }
  private advance(dt: number) {
    const n = Math.max(1, Math.round((dt * SLOW) / DT));
    const old = this.b.spikes.length;
    for (let i = 0; i < n; i++) {
      this.b = step(this.b, this.hz ? wave(this.b.t, this.hz) : this.down ? 1 : 0, this.layers, DT);
      if (i % 3 === 0) this.track.push({ t: this.b.t, outer: this.b.outer, core: this.b.core, v: this.b.v });
    }
    const from = this.b.t - SPAN - 5;
    if (this.track[0]?.t < from) this.track = this.track.filter((s) => s.t > from);
    if (this.b.spikes.length > 60) this.b.spikes = this.b.spikes.filter((s) => s > from);
    this.flow += dt * this.b.open;
    if (this.b.spikes.length > old && soundOn()) click(1.2, 0.3);
    const story = this.hz ? 0 : this.down ? (this.b.outer > 0.98 && this.b.t > 20 ? 2 : 1) : this.b.outer > 0.02 ? 3 : this.b.t > 14 ? 4 : 0;
    if (story !== this.story) {
      this.story = story;
      this.sync();
    }
    if (this.hz || !this.down) this.left -= dt;
    if (this.left <= 0 && (this.hz || !this.down)) {
      if (this.hz) this.seen.set(`${this.layers}-${this.hz}`, follows(this.hz, this.layers));
      this.pause();
      this.sync();
    }
  }

  private words(): string {
    const all = this.layers === 1;
    if (this.hz) {
      const r = follows(this.hz, this.layers);
      if (this.playing) return `<strong>${this.hz} waves per second.</strong> Watch the third line: does the voltage reach the threshold?`;
      if (all) return r < 0.5 ? `<strong>${this.hz} waves per second, and not one spike.</strong> This is too slow. The fluid between the layers has enough time to flow away, and the ending in the middle feels almost nothing.` : `<strong>One spike for each wave.</strong> The brain gets the frequency itself: ${this.hz} waves, ${this.hz} spikes per second.`;
      return r < 0.5 ? '<strong>Too fast for the membrane.</strong> It is a small capacitor, and it takes time to charge.' : r > 1.3 ? '<strong>Several spikes for each wave.</strong> The naked ending answers to slow waves too. It is no specialist any more.' : '<strong>One spike for each wave.</strong> For a fast vibration, the layers make hardly any difference.';
    }
    if (this.story === 1) return all ? '<strong>The pressure arrives.</strong> For a moment, all layers are squeezed, down to the ending in the middle. Channels open, and there is a spike.' : '<strong>The pressure arrives.</strong> Directly at the nerve ending.';
    if (this.story === 2) return all ? '<strong>You still press, but the ending feels nothing any more.</strong> The fluid has flowed aside. The outer layers are flat, the inner ones are round again.' : '<strong>The ending stays flat, and its channels stay open.</strong> The voltage lasts as long as you press. After a while, the spikes stop anyway: the fibre behind it gets used to it, too.';
    if (this.story === 3) return all ? '<strong>And again when you let go.</strong> Now the fluid flows back, and the ending is bent for a moment.' : 'You let go, and the channels close. No spike this time.';
    if (this.story === 4) return all ? '<strong>Two spikes: one for the beginning, one for the end.</strong> What was in between, somebody else has to report. Now peel it, and press again.' : '<strong>Without layers, the voltage tells how long you pressed.</strong> The layers are what makes this receptor forget so quickly.';
    return all ? '<strong>Thirty layers with fluid between them, and one nerve ending in the middle.</strong> Press, wait a little, and let go.' : '<strong>Only the nerve ending is left.</strong> Researchers did this in the 1960s, by hand, under a microscope. Press, wait, and let go.';
  }
  private sync() {
    this.setRadio('layers', String(this.layers));
    const b = this.$('.press');
    b.textContent = this.down ? 'Let go' : 'Press';
    this.root.querySelectorAll<HTMLElement>('[data-hz]').forEach((el) => el.setAttribute('aria-pressed', String(Number(el.dataset.hz) === this.hz)));
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const cell = (l: number, f: number) => {
      const r = this.seen.get(`${l}-${f}`);
      return r === undefined ? '·' : r < 0.3 ? 'none' : r > 0.8 && r < 1.2 ? '1' : r < 1 ? r.toFixed(1) : String(Math.round(r));
    };
    this.$('tbody').innerHTML = [1, 0].map((l) => `<tr><th scope="row">${l ? 'With its layers' : 'Peeled'}</th>${FREQ.map((f) => `<td>${cell(l, f)}</td>`).join('')}</tr>`).join('');
    this.$('.c-bulb').setAttribute('aria-label', `${this.layers ? 'A Pacinian corpuscle with its layers' : 'The bare nerve ending'}, ${this.down ? 'pressed from above' : this.hz ? `vibrating ${this.hz} times per second` : 'at rest'}. Below, its membrane with channels, ${this.b.open > 0.4 ? 'open' : 'closed'}.`);
    this.$('.c-lines').setAttribute('aria-label', `Four lines: pressure from outside, pressure at the ending, voltage, spikes. ${this.b.spikes.length} spikes so far.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-bulb') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    this.drawBulb(cv);
    this.drawLines(this.$('.c-lines') as HTMLCanvasElement);
  }
  private drawBulb(cv: HTMLCanvasElement) {
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / W;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#f2dcd0';
    c.fillRect(0, 0, W, H);
    const { b } = this;
    const [cx, cy] = [270, 192];
    const all = this.layers === 1;
    const N = all ? 13 : 1;
    const shape = (i: number) => {
      const u = i / 13;
      const q = all ? b.outer * u + b.core * (1 - u) * 0.9 : b.outer;
      const ry = (22 + 116 * u) * (1 - 0.3 * q);
      return { rx: (74 + 122 * u) * (1 + 0.09 * q), ry, y: cy + 14 * q * u };
    };
    // The axon leaves to the right
    const spike = b.spikes.length ? b.since / 3.2 : 9;
    c.strokeStyle = '#c98a52';
    c.lineWidth = 11;
    c.beginPath();
    c.moveTo(cx + 40, cy);
    c.lineTo(W + 10, cy);
    c.stroke();
    // Layers
    for (let i = N; i >= 1; i--) {
      const s = shape(i);
      c.beginPath();
      c.ellipse(cx, s.y, s.rx, s.ry, 0, 0, 7);
      c.fillStyle = i % 2 ? '#f6c3d6' : '#efadc6';
      c.fill();
      c.strokeStyle = '#a4487a';
      c.lineWidth = 1.6;
      c.stroke();
    }
    const core = shape(0);
    // Myelin outside, with a gap
    for (const [a, e] of [
      [all ? 222 : 104, all ? 262 : 178],
      [all ? 272 : 190, 340],
    ]) {
      c.fillStyle = '#fff5dc';
      c.strokeStyle = '#a77a3a';
      c.lineWidth = 2;
      roundRect(c, cx + a, cy - 13, e - a, 26, 11);
      c.fill();
      c.stroke();
    }
    c.strokeStyle = '#c98a52';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(cx, core.y);
    c.lineTo(cx + (all ? 214 : 98), cy);
    c.stroke();
    // The ending
    const hot = Math.max(0, Math.min(1, b.v / 20));
    c.fillStyle = `rgb(${201 + 54 * hot}, ${138 + 70 * hot}, ${82 - 20 * hot})`;
    c.strokeStyle = '#7c4a1c';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(cx, core.y, 58 * (1 + 0.06 * (22 - core.ry) / 7), Math.max(4, core.ry * 0.55), 0, 0, 7);
    c.fill();
    c.stroke();
    if (spike < 1) {
      const x = cx + 60 + spike * (W - cx - 60);
      const g = c.createRadialGradient(x, cy, 2, x, cy, 34);
      g.addColorStop(0, 'rgba(255, 214, 60, 1)');
      g.addColorStop(1, 'rgba(255, 214, 60, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, cy, 34, 0, 7);
      c.fill();
    }
    // The plate that presses, and the ground below
    const top = shape(N);
    const lift = this.hz || this.down || b.outer > 0.03 ? 0 : 14;
    const y = top.y - top.ry - lift;
    c.fillStyle = '#5b6678';
    roundRect(c, cx - 52, y - 300, 104, 300, 16);
    c.fill();
    c.fillStyle = '#d5b3a3';
    c.fillRect(0, 340, W, 6);
    // Labels
    const fs = Math.max(15, 11.5 / z);
    c.font = `600 ${fs}px system-ui, sans-serif`;
    c.fillStyle = '#5a2340';
    c.textAlign = 'left';
    if (all) c.fillText('layers with fluid', 12, 60);
    c.fillText('nerve ending', 12, all ? 328 : 282);
    c.strokeStyle = '#5a2340';
    c.lineWidth = 1.5;
    c.beginPath();
    if (all) {
      c.moveTo(74, 68);
      c.lineTo(134, 128);
    }
    c.moveTo(88, all ? 312 : 266);
    c.lineTo(cx - 40, core.y + 6);
    c.stroke();
    c.textAlign = 'right';
    c.fillText('to the brain →', W - 12, cy + 74);
    c.textAlign = 'left';
    // The membrane, enlarged
    c.fillStyle = '#fdf6ec';
    c.fillRect(0, 346, W, H - 346);
    c.fillStyle = '#5a2340';
    c.fillText('The membrane of the ending', 12, 346 + fs + 5);
    const my = 452;
    const sag = Math.min(1, Math.abs(b.core) * 1.2) * 12;
    const mem = (x: number) => my + sag * Math.sin((x / W) * Math.PI);
    c.lineWidth = 7;
    for (const d of [0, 18]) {
      c.strokeStyle = '#e2a86a';
      c.beginPath();
      for (let x = -5; x <= W + 5; x += 12) (x < 0 ? c.moveTo : c.lineTo).call(c, x, mem(x) + d);
      c.stroke();
    }
    const na = '#e69f00';
    for (let k = 0; k < 5; k++) {
      const x = 70 + k * 115;
      const m = mem(x);
      const gap = b.open > (k + 0.5) / 6 ? 11 : 1.5;
      for (const side of [-1, 1]) {
        c.fillStyle = '#4c78a8';
        c.beginPath();
        c.ellipse(x + side * (gap + 8), m + 9, 9, 21, side * (gap > 5 ? 0.12 : 0.02), 0, 7);
        c.fill();
      }
      if (gap > 5) {
        for (let q = 0; q < 2; q++) {
          const p = (this.flow * 2.2 + q / 2 + k * 0.23) % 1;
          drawIon(c, 'na', x, m - 34 + p * 92, 6, na);
        }
      }
    }
    for (let k = 0; k < 11; k++) drawIon(c, 'na', 34 + k * 53, 398 + 11 * Math.sin(k * 2.4), 6, na);
    c.fillStyle = '#7a4b12';
    c.textAlign = 'right';
    c.fillText('Na⁺ outside', W - 12, 346 + fs + 5);
    c.fillText('inside', W - 12, H - 12);
    c.textAlign = 'left';
    c.restore();
  }
  private drawLines(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent', bad: '--bad', good: '--good' });
    c.clearRect(0, 0, w, h);
    const fs = Math.max(11.5, Math.min(14, w / 36));
    c.font = `500 ${fs}px system-ui, sans-serif`;
    const [l, r] = [8, w - 8];
    const t0 = Math.max(0, this.b.t - SPAN);
    const x = (t: number) => l + ((t - t0) / SPAN) * (r - l);
    const parts = [0.25, 0.25, 0.34, 0.16];
    let y0 = 2;
    const title = (s: string, extra = '') => {
      c.fillStyle = pal.text;
      c.fillText(s, l, y0 + fs + 3);
      if (extra) {
        const lw = c.measureText(s).width;
        c.fillStyle = pal.muted;
        c.fillText(extra, l + lw + 8, y0 + fs + 3);
      }
    };
    const plot = (f: (s: Sample) => number, col: string, base: number, tall: number) => {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(l, base);
      c.lineTo(r, base);
      c.stroke();
      c.strokeStyle = col;
      c.lineWidth = 2.2;
      c.beginPath();
      this.track.forEach((s, i) => (i ? c.lineTo(x(s.t), base - f(s) * tall) : c.moveTo(x(s.t), base - f(s) * tall)));
      c.stroke();
    };
    const H1 = h * parts[0];
    title('Pressure from outside');
    plot((s) => s.outer, pal.accent, y0 + H1 - 8, H1 - fs - 20);
    y0 += H1;
    const H2 = h * parts[1];
    title('Pressure at the ending');
    // Going back gives a dip below the line
    plot((s) => s.core, '#e77fb0', y0 + H2 * (this.layers ? 0.66 : 1) - (this.layers ? 0 : 8), this.layers ? H2 * 0.3 : H2 - fs - 20);
    y0 += H2;
    const H3 = h * parts[2];
    title('Voltage', 'dashed: threshold');
    const [base, tall] = [y0 + H3 - 8, (H3 - fs - 20) / 27];
    c.strokeStyle = withAlpha(pal.bad, 0.9);
    c.setLineDash([5, 4]);
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(l, base - THRESHOLD * tall);
    c.lineTo(r, base - THRESHOLD * tall);
    c.stroke();
    c.setLineDash([]);
    plot((s) => s.v, pal.good, base, tall);
    y0 += H3;
    title('Spikes');
    c.strokeStyle = pal.text;
    c.lineWidth = 2;
    c.beginPath();
    for (const s of this.b.spikes)
      if (s >= t0) {
        c.moveTo(x(s), y0 + fs + 9);
        c.lineTo(x(s), h - 6);
      }
    c.stroke();
    if (this.b.t > 0) {
      c.strokeStyle = pal.muted;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x(this.b.t), fs + 8);
      c.lineTo(x(this.b.t), h - 4);
      c.stroke();
    }
  }
}

if (!customElements.get('nc-peel-the-onion')) customElements.define('nc-peel-the-onion', PeelTheOnionElement);
