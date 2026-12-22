import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { capyWalk } from '../shared/capy-walk';
import { CHANNELS, Gate, HEALTHY, hertz, HUM, OPEN, type Settings } from './model';

/**
 * <nc-action-gate>: three wishes, one body. The basal ganglia decide whose brake is released, and dopamine sets how easily.
 *
 * Attributes: preset, wishes ("70,0,0"), dopamine (percent), present, lab-href.
 */

type Cond = 'healthy' | 'parkinson' | 'much' | 'huntington';
const COND: Record<Cond, { dopamine: number; stopCells: number }> = {
  healthy: { dopamine: 1, stopCells: 1 },
  parkinson: { dopamine: 0.2, stopCells: 1 },
  much: { dopamine: 2, stopCells: 1 },
  huntington: { dopamine: 1, stopCells: 0.1 },
};
export const GATE_PRESETS: Record<string, { cond?: Cond; wish?: number[]; dbs?: boolean }> = {
  start: { wish: [0, 0, 0] },
  one: { wish: [0.65, 0, 0] },
  two: { wish: [0.8, 0.45, 0] },
  tie: { wish: [0.7, 0.7, 0.7] },
  parkinson: { cond: 'parkinson', wish: [0.65, 0, 0] },
  strong: { cond: 'parkinson', wish: [1, 0, 0] },
  dbs: { cond: 'parkinson', wish: [0.65, 0, 0], dbs: true },
  much: { cond: 'much', wish: [0.65, 0.45, 0] },
  huntington: { cond: 'huntington', wish: [0, 0, 0] },
};
const ACT = ['walk', 'eat', 'scratch'];
const COLOR = ['#4f9fe0', '#4fb286', '#e08a3c'];
const SPAN = 8;

export class ActionGateElement extends SimElement {
  private set: Settings = { ...HEALTHY, wish: [0, 0, 0], noise: HUM };
  private gate = new Gate();
  private x = 0.28;
  private step = 0;
  private t = 0;
  private trace: { t: number; hz: number[] }[] = [];
  private flow = 0;
  private told = 0;

  protected build(): void {
    this.html(`
      <style>
        .bar { margin-bottom: 0.8rem; } .bar > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 0.9rem; align-items: start; }
        .c-board { aspect-ratio: 0.93; } .c-scene { aspect-ratio: 2; } .c-trace { aspect-ratio: 2.35; }
        .say { min-height: 5.2em; margin: 0.8rem 0; }
        .ctl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem 1.6rem; margin-bottom: 0.7rem; }
        .ctl h4 { margin: 0 0 0.2rem; font-size: 0.92em; }
        figure + figure { margin-top: 0.8rem; }
        @container (max-width: 640px) { .main, .ctl { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('The gatekeeper', 'Three wishes, one body. Watch the basal ganglia choose.', transport({ reset: 'Start again' }))}
        <div class="bar"><span>Whose basal ganglia?</span>${seg('cond', 'Whose basal ganglia', [['healthy', 'Healthy'], ['parkinson', 'Parkinson’s disease'], ['much', 'Too much dopamine'], ['huntington', 'Huntington’s disease']])}</div>
        <div class="main">
          <figure><canvas class="c-board" role="img" aria-label="The circuit: cortex, striatum, globus pallidus and thalamus, one column for every action"></canvas><figcaption>One column for every action. Full circles are very active cells.</figcaption></figure>
          <div>
            <figure><canvas class="c-scene" role="img" aria-label="A capybara that does what the open gates allow"></canvas></figure>
            <figure><canvas class="c-trace" role="img" aria-label="Firing rate of the brake cells in the GPi over time"></canvas><figcaption>The brake cells (GPi) in the last ${SPAN} seconds. Below the dashed line the gate is open.</figcaption></figure>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        <div class="ctl">
          <div><h4>How much does the capybara want to…</h4>${slider('w0', 'walk to the water', 0, 100, 5)}${slider('w1', 'eat the grass', 0, 100, 5)}${slider('w2', 'scratch itself', 0, 100, 5)}</div>
          <div><h4>The chemistry</h4>${slider('dopamine', 'Dopamine', 0, 250, 5)}${toggle('dbs', 'Deep brain stimulation', 'An electrode in the subthalamic nucleus')}</div>
        </div>
        ${footer([['Space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.onRadio('cond', (v) => {
      Object.assign(this.set, COND[v as Cond]);
      this.sync();
    });
    for (let i = 0; i < CHANNELS; i++)
      this.onRange(`w${i}`, (v) => {
        this.set.wish[i] = v / 100;
        this.sync();
      });
    this.onRange('dopamine', (v) => {
      this.set.dopamine = v / 100;
      this.sync();
    });
    this.on('.dbs', 'change', (e) => {
      this.set.dbs = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.wireTransport();
    this.on('.png', 'click', () => this.savePng(['.c-board', '.c-scene', '.c-trace'].map((s) => this.$(s) as HTMLCanvasElement), 'The gatekeeper', 'basal-ganglia.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ wishes: this.set.wish.map((w) => Math.round(w * 100)).join(','), dopamine: Math.round(this.set.dopamine * 100) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const w = (this.getAttribute('wishes') ?? '').split(',').map(Number);
    if (w.length === CHANNELS && w.every((x) => x >= 0 && x <= 100)) this.set.wish = w.map((x) => x / 100);
    this.set.dopamine = this.numAttr('dopamine', 0, 250, this.set.dopamine * 100) / 100;
    this.sync();
  }

  applyPreset(name: string): void {
    const p = GATE_PRESETS[name] ?? GATE_PRESETS.start;
    this.set = { ...HEALTHY, ...COND[p.cond ?? 'healthy'], wish: [...(p.wish ?? [0, 0, 0])], dbs: !!p.dbs, noise: HUM };
    this.gate = new Gate();
    this.trace = [];
    this.t = 0;
    this.x = 0.28;
    this.step = 0;
    if (this.reducedMotion) for (let i = 0; i < 100; i++) this.tick(0.04);
    else this.play();
    this.sync();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {
    this.tick(0.1);
    this.render();
  }

  protected tick(dt: number): void {
    this.t += dt;
    this.flow += dt;
    this.gate.step(dt, this.set);
    const [walk, , scratch] = this.gate.move;
    const speed = walk * (1 - 0.7 * scratch);
    this.x += speed * dt * 0.11;
    this.step += speed * dt * 1.35;
    if (this.x > 1.2) this.x = -0.2;
    this.trace.push({ t: this.t, hz: this.gate.gpi.map(hertz) });
    while (this.trace.length && this.trace[0].t < this.t - SPAN) this.trace.shift();
    // Not at every flicker of a gate, so that there is time to read
    this.told += dt;
    if (this.told > 0.7) this.tell();
  }

  private sync() {
    const c = (Object.keys(COND) as Cond[]).find((k) => Math.abs(COND[k].dopamine - this.set.dopamine) < 0.01 && COND[k].stopCells === this.set.stopCells);
    if (c) this.setRadio('cond', c);
    else this.root.querySelectorAll<HTMLInputElement>('input[name=cond]').forEach((i) => (i.checked = false));
    this.set.wish.forEach((w, i) => this.setRange(`w${i}`, Math.round(w * 100), `${Math.round(w * 100)}%`));
    this.setRange('dopamine', Math.round(this.set.dopamine * 100), `${Math.round(this.set.dopamine * 100)}% of normal`);
    this.setChecked('dbs', this.set.dbs);
    this.tell();
    this.render();
  }

  private tell() {
    this.told = 0;
    const open = this.gate.gpi.map((g) => g < OPEN);
    const n = open.filter(Boolean).length;
    const max = Math.max(...this.set.wish);
    const top = this.set.wish.indexOf(max);
    const names = ACT.filter((_, i) => open[i]).join(' and ');
    const { dopamine: d, stopCells, dbs } = this.set;
    let s: string;
    if (n >= 2) s = `<strong>Two gates are open at the same time: ${names}.</strong> The body gets orders that do not fit together.`;
    else if (n === 1 && max < 0.25) s = `<strong>A movement that nobody asked for: ${names}.</strong> ${stopCells < 0.5 ? 'Without the stop cells, the brakes are weak, and little random wishes slip through.' : 'The gates open so easily that little random wishes slip through.'}`;
    else if (n === 1) s = `<strong>The gate for “${names}” is open.</strong> Its go cells silence the brake cells of this column. The brakes of the other columns are pressed harder.${d < 0.35 && !dbs ? ' With so little dopamine it needed a very strong wish.' : ''}`;
    else if (max < 0.25) s = `<strong>All gates are closed.</strong> The brake cells fire about 75 times per second and hold everything back.${stopCells < 0.5 ? ' Wait a moment.' : ''}`;
    else if (d < 0.6 && !dbs) s = `<strong>The capybara wants to ${ACT[top]}, but nothing happens.</strong> The muscles are fine. Without dopamine the go cells are too weak and the stop cells too strong.`;
    else if (this.set.wish.filter((w) => w > max - 0.12).length > 1) s = '<strong>Hesitation.</strong> The wishes are about equally strong and hold each other back. Make one of them a little stronger.';
    else s = `<strong>The wish to ${ACT[top]} is too weak.</strong> The brake stays on. Make the wish stronger.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', bad: '--bad', good: '--good', font: '--font-body' });
    this.board(pal);
    this.scene(pal);
    this.plot(pal);
  }

  private board(pal: Record<string, string>) {
    const cv = this.$('.c-board') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const g = this.gate;
    const size = Math.max(10.5, Math.min(13, w / 34));
    const side = w * 0.2;
    const col = (i: number) => side + ((w - side - 6) * (i + 0.5)) / CHANNELS;
    const wide = (w - side - 6) / CHANNELS;
    const row = [0.085, 0.29, 0.49, 0.655, 0.8, 0.945].map((r) => r * h);
    const R = Math.min(wide * 0.17, h * 0.042);
    ctx.textBaseline = 'middle';
    const label = (y: number, a: string, b: string) => {
      ctx.textAlign = 'left';
      ctx.font = `600 ${size}px ${pal.font}`;
      ctx.fillStyle = pal.text;
      ctx.fillText(a, 8, y - size * 0.6);
      ctx.font = `400 ${size * 0.92}px ${pal.font}`;
      ctx.fillStyle = pal.muted;
      ctx.fillText(b, 8, y + size * 0.62);
    };
    for (let i = 0; i < CHANNELS; i++) {
      ctx.fillStyle = withAlpha(COLOR[i], 0.07);
      ctx.fillRect(col(i) - wide / 2 + 3, 4, wide - 6, h - 8);
    }
    /** A line of axons with moving spikes. Excitation ends in an arrow, inhibition in a bar. */
    const wire = (x0: number, y0: number, x1: number, y1: number, act: number, good: boolean) => {
      const a = Math.min(1, act);
      const c = good ? pal.good : pal.bad;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
      const [bx, by] = [x0 + ux * (R + 2), y0 + uy * (R + 2)];
      const [ex, ey] = [x1 - ux * (R + 5), y1 - uy * (R + 5)];
      ctx.strokeStyle = withAlpha(c, 0.25 + 0.75 * a);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 1 + 2.4 * a;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      if (!good) {
        ctx.moveTo(ex - uy * 5, ey + ux * 5);
        ctx.lineTo(ex + uy * 5, ey - ux * 5);
      }
      ctx.stroke();
      if (good) {
        ctx.beginPath();
        ctx.moveTo(ex + ux * 4, ey + uy * 4);
        ctx.lineTo(ex - ux * 4 - uy * 4.5, ey - uy * 4 + ux * 4.5);
        ctx.lineTo(ex - ux * 4 + uy * 4.5, ey - uy * 4 - ux * 4.5);
        ctx.fill();
      }
      if (a > 0.06) {
        const l = Math.hypot(ex - bx, ey - by);
        const gap = 34 - 20 * a;
        for (let s = (this.flow * 38) % gap; s < l - 5; s += gap) {
          ctx.beginPath();
          ctx.arc(bx + ux * s, by + uy * s, 2, 0, 7);
          ctx.fill();
        }
      }
    };
    const cell = (x: number, y: number, act: number, color: string, text = '') => {
      const a = Math.max(0, Math.min(1, act));
      ctx.fillStyle = pal.surface;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(x, y, R, 0, 7);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(x - R, y + R - 2 * R * a, 2 * R, 2 * R * a);
      ctx.restore();
      ctx.stroke();
      if (text) {
        ctx.font = `600 ${size * 0.88}px ${pal.font}`;
        ctx.textAlign = 'center';
        const inside = text === 'go' || text === 'stop';
        const ty = inside ? y : y - R - size * 0.7;
        if (inside) {
          ctx.strokeStyle = pal.surface;
          ctx.lineWidth = 3.5;
          ctx.lineJoin = 'round';
          ctx.strokeText(text, x, ty);
        }
        ctx.fillStyle = inside ? pal.text : pal.muted;
        ctx.fillText(text, x, ty);
      }
    };
    const off = wide * 0.23;
    const stn = g.stn.reduce((a, b) => a + b, 0) * (this.set.dbs ? 0.36 : 1);
    for (let i = 0; i < CHANNELS; i++) {
      const x = col(i);
      const c = Math.min(1, this.set.wish[i]);
      wire(x, row[0], x - off, row[1], c, true);
      wire(x, row[0], x + off, row[1], c, true);
      wire(x - off, row[1], x, row[4], g.go[i] * 1.2, false);
      wire(x + off, row[1], x + off, row[2], g.stop[i] * 1.8, false);
      wire(x + off, row[2], x + off, row[3], g.gpe[i] * 1.1, false);
      wire(x + off, row[3], x, row[4], stn, true);
      wire(x, row[4], x, row[5], Math.min(1, g.brake(i) * 0.65), false);
    }
    // The subthalamic nucleus reaches all columns
    ctx.fillStyle = this.set.dbs ? withAlpha('#ffd166', 0.3) : pal.surface;
    ctx.strokeStyle = this.set.dbs ? '#ffd166' : pal.muted;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(col(0) + off - R, row[3] - R * 0.75, col(2) - col(0) + 2 * R, R * 1.5, R * 0.75);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = withAlpha(pal.muted, 0.75);
    ctx.fillRect(0, row[3] + R * 0.75 - R * 1.5 * Math.min(1, stn * 0.75), w, h);
    ctx.restore();
    ctx.stroke();
    for (let i = 0; i < CHANNELS; i++) {
      const x = col(i);
      cell(x, row[0], this.set.wish[i], COLOR[i], ACT[i]);
      cell(x - off, row[1], g.go[i] * 1.2, pal.good, 'go');
      cell(x + off, row[1], g.stop[i] * 1.8, pal.bad, 'stop');
      cell(x + off, row[2], g.gpe[i], pal.muted);
      cell(x, row[4], g.brake(i) * 0.65, pal.bad);
      // The gate itself
      const open = g.move[i];
      const [gx, gy, gw] = [x, row[5], wide * 0.3];
      ctx.strokeStyle = pal.muted;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(gx - gw, gy - 7);
      ctx.lineTo(gx - gw, gy + 8);
      ctx.moveTo(gx + gw, gy - 7);
      ctx.lineTo(gx + gw, gy + 8);
      ctx.stroke();
      ctx.strokeStyle = open > 0.1 ? pal.good : pal.bad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx - gw, gy + 1);
      ctx.lineTo(gx - gw + Math.cos(open * 1.25) * gw * 2, gy + 1 - Math.sin(open * 1.25) * Math.min(gw * 2, h * 0.055));
      ctx.stroke();
      ctx.font = `600 ${size * 0.9}px ${pal.font}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = open > 0.1 ? pal.good : pal.muted;
      ctx.fillText(open > 0.1 ? 'open' : 'closed', gx, gy + 12);
    }
    label(row[0], 'Cortex', 'the wish');
    label(row[1], 'Striatum', 'two teams');
    label(row[2], 'GPe', '');
    label(row[3], 'STN', '');
    label(row[4], 'GPi', 'the brake');
    label(row[5], 'Thalamus', 'the gate');
  }

  private scene(pal: Record<string, string>) {
    const cv = this.$('.c-scene') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#9fd0ea');
    sky.addColorStop(1, '#e8f3ee');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    const y = h * 0.8;
    ctx.fillStyle = '#b9d6a8';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    for (let i = 0; i <= 20; i++) ctx.lineTo((i / 20) * w, h * (0.62 + 0.04 * Math.sin(i * 0.9)));
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#86b571';
    ctx.fillRect(0, y - h * 0.04, w, h);
    ctx.fillStyle = '#6cb3d9';
    ctx.beginPath();
    ctx.ellipse(w * 0.99, y + h * 0.05, w * 0.12, h * 0.05, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#4c8a43';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 46; i++) {
      const gx = ((i * 37) % 97) / 97 * w * 0.86;
      const gy = y + (((i * 53) % 31) / 31) * h * 0.16;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 8);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 2, gy - 10);
      ctx.stroke();
    }
    const [walk, graze, scratch] = this.gate.move;
    const low = Math.max(0, 0.5 - this.set.dopamine) * 2 * (this.set.dbs ? 0.2 : 1);
    capyWalk(ctx, this.x * w, y + h * 0.06, Math.min(w * 0.42, h * 0.95), { step: this.step, walk: walk * (1 - 0.5 * low), graze, scratch, t: this.t, shake: low, stoop: low });
    // Thoughts
    const wish = this.set.wish.map((v, i) => [v, i]).filter(([v]) => v >= 0.25);
    if (wish.length && this.x > 0.02 && this.x < 0.98) {
      const size = Math.max(11, Math.min(15, w / 34));
      const text = wish.map(([, i]) => ACT[i]).join(' … ');
      ctx.font = `600 ${size}px ${pal.font}`;
      const tw = ctx.measureText(text).width + size * 1.6;
      const bx = Math.max(tw / 2 + 4, Math.min(w - tw / 2 - 4, (this.x + 0.14) * w));
      const by = h * 0.13;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.roundRect(bx - tw / 2, by - size, tw, size * 2, size);
      ctx.fill();
      for (const [q, r] of [[0.21, 4], [0.27, 2.6]] as const) {
        ctx.beginPath();
        ctx.arc(bx - (q - 0.2) * w * 0.2, h * q + size * 0.4, r, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#1b2233';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx, by + 1);
    }
  }

  private plot(pal: Record<string, string>) {
    const cv = this.$('.c-trace') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, t, b] = [38, 10, 26, 12];
    const X = (s: number) => l + ((s - this.t + SPAN) / SPAN) * (w - l - r);
    const Y = (hz: number) => h - b - (hz / 150) * (h - t - b);
    ctx.font = `500 11.5px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (const hz of [0, 50, 100, 150]) {
      ctx.strokeStyle = pal.line;
      ctx.beginPath();
      ctx.moveTo(l, Y(hz));
      ctx.lineTo(w - r, Y(hz));
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'right';
      ctx.fillText(String(hz), l - 6, Y(hz));
    }
    ctx.textAlign = 'left';
    ctx.fillText('spikes per second', 6, 11);
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = pal.good;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(l, Y(hertz(OPEN)));
    ctx.lineTo(w - r, Y(hertz(OPEN)));
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < CHANNELS; i++) {
      ctx.strokeStyle = COLOR[i];
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      // A tiny shift keeps equal lines apart
      this.trace.forEach((p, k) => (k ? ctx.lineTo(X(p.t), Y(p.hz[i]) + (i - 1) * 1.6) : ctx.moveTo(X(p.t), Y(p.hz[i]) + (i - 1) * 1.6)));
      ctx.stroke();
      ctx.fillStyle = COLOR[i];
      ctx.textAlign = 'right';
      ctx.font = `600 11.5px ${pal.font}`;
      ctx.fillText(ACT[i], w - r - (2 - i) * 54, 11);
    }
  }
}

if (!customElements.get('nc-action-gate')) customElements.define('nc-action-gate', ActionGateElement);
