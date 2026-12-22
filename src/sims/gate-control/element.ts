import { SimElement } from '../shared/sim-element';
import { footer, head, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { rates, type Inputs, type Rates } from './model';

/**
 * <nc-gate-control>: hit your elbow, rub it, and watch a small cell in the spinal cord close the gate.
 *
 * Attributes: preset (start | rub | brain | morphine), lab-href.
 */
const off: Inputs = { rub: false, brain: false, morphine: false };
export const GATE_PRESETS: Record<string, Inputs> = { start: off, rub: { ...off, rub: true }, brain: { ...off, brain: true }, morphine: { ...off, morphine: true } };
const [W, H] = [620, 380];
const COL = { fast: '#d55e00', slow: '#e69f00', touch: '#0072b2', brain: '#7b4bb3', guard: '#00795a', up: '#b3123a' };
type Pt = [number, number];
const LINES: Record<'fast' | 'slow' | 'touch' | 'brain' | 'touchGuard' | 'guard' | 'up', Pt[]> = {
  slow: [[70, 150], [200, 150], [280, 172], [398, 172]],
  fast: [[70, 124], [200, 124], [290, 152], [402, 158]],
  touch: [[70, 268], [200, 268], [236, 268], [264, 292]],
  touchGuard: [[70, 268], [200, 268], [236, 268], [264, 292]],
  guard: [[300, 292], [350, 268], [372, 226], [400, 200]],
  brain: [[330, 18], [330, 120], [318, 210], [290, 268]],
  up: [[446, 180], [510, 180], [540, 150], [540, 18]],
};

export class GateControlElement extends SimElement {
  private i: Inputs = { ...off };
  private since = -1;
  private t = 0;
  private now: Rates = rates(-1, off);
  private log: { t: number; up: number; rub: boolean; brain: boolean; morphine: boolean; free: number }[] = [];
  private hits: number[] = [];
  private spikes: { line: keyof typeof LINES; p: number; c: string }[] = [];
  private due: Record<string, number> = {};
  private tried = new Set<string>();

  protected build(): void {
    this.html(`
      <style>
        .c-gate { aspect-ratio: ${W} / ${H}; border-radius: 12px; } .c-pain { height: 150px; border-radius: 12px; } .two { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 0.9rem; } .say { min-height: 6.4em; } .hit { width: 100%; margin-bottom: 0.4rem; } figure { margin: 0.8rem 0 0; }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The gate', 'A few cells in the spinal cord decide what the brain will hear.', transport({ reset: 'Start again', speeds: [['0.5', 'half speed'], ['1', 'real time'], ['3', '3 times faster']] }))}
        <div class="two"><canvas class="c-gate" role="img"></canvas><div>
          <button type="button" class="hit primary">Hit the elbow on a table</button>
          <div class="caption say" aria-live="polite"></div>
          ${toggle('rub', 'Rub it', 'Pressure and movement on the skin next to it')}
          ${toggle('brain', 'The brain says: not now', 'You are in the middle of something more important')}
          ${toggle('morphine', 'Morphine', 'It acts on the end of the pain fibre and on the messenger')}
        </div></div>
        <figure><canvas class="c-pain" role="img"></canvas><figcaption>What the messenger sends to the brain. The thin line shows it without any help, a small triangle each hit.</figcaption></figure>
        ${footer([['Space', 'play or pause'], ['H', 'hit the elbow'], ['B', 'rub it'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ h: () => this.bump(), b: () => this.set('rub', !this.i.rub) });
    (this.$('.speed') as HTMLSelectElement).value = '1';
    this.on('.hit', 'click', () => this.bump());
    for (const k of ['rub', 'brain', 'morphine'] as const) this.on(`.${k}`, 'change', (e) => this.set(k, (e.target as HTMLInputElement).checked));
    this.on('.png', 'click', () => this.savePng([this.$('.c-gate') as HTMLCanvasElement], 'The gate in the spinal cord', 'gate-control.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.i.rub ? 'rub' : this.i.brain ? 'brain' : this.i.morphine ? 'morphine' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.i = { ...(GATE_PRESETS[name] ?? off) };
    this.reset();
  }
  reset(): void {
    this.pause();
    this.since = -1;
    this.t = 0;
    this.log = [];
    this.hits = [];
    this.spikes = [];
    this.due = {};
    this.now = rates(-1, this.i);
    this.sync();
  }
  stepOnce(): void {}
  private bump() {
    this.since = 0;
    this.hits.push(this.t);
    this.play();
    this.sync();
  }
  private set(k: keyof Inputs, v: boolean) {
    this.i[k] = v;
    if (v) this.tried.add(k);
    this.now = rates(this.since, this.i);
    if (v && this.since >= 0) this.play();
    this.sync();
  }
  protected tick(dtReal: number): void {
    const dt = dtReal * Number((this.$('.speed') as HTMLSelectElement).value);
    this.t += dt;
    if (this.since >= 0) this.since += dt;
    const r = (this.now = rates(this.since, this.i));
    const last = this.log[this.log.length - 1];
    if (!last || this.t - last.t > 0.08) this.log.push({ t: this.t, up: r.up, ...this.i, free: rates(this.since, off).up });
    while (this.log.length && this.log[0].t < this.t - 24) this.log.shift();
    const send = (line: keyof typeof LINES, rate: number, c: string) => {
      this.due[line] = (this.due[line] ?? 0) + rate * 7 * dtReal;
      if (this.due[line] >= 1) {
        this.due[line] -= 1;
        this.spikes.push({ line, p: 0, c });
      }
    };
    send('fast', r.fast, COL.fast);
    send('slow', r.slow, COL.slow);
    send('touch', r.touch, COL.touch);
    send('brain', r.brain, COL.brain);
    send('guard', r.guard, COL.guard);
    send('up', r.up, COL.up);
    for (const s of this.spikes) s.p += dtReal * (s.line === 'slow' ? 0.8 : s.line === 'guard' ? 1.6 : 1.3);
    this.spikes = this.spikes.filter((s) => s.p < 1);
    if (Math.floor(this.t) !== Math.floor(this.t - dt)) this.tell();
    if (this.since > 45) {
      this.since = -1;
      this.pause();
      this.sync();
    }
  }

  private words(): string {
    const { rub, brain, morphine } = this.i;
    const r = this.now;
    if (this.since < 0) {
      if (rub) return '<strong>You rub a healthy elbow.</strong> The blue fibres wake up the small green cell, but there is nothing to hold back. Now hit the elbow.';
      if (brain || morphine) return '<strong>Everything is ready.</strong> Now hit the elbow.';
      return '<strong>Nothing hurts.</strong> The small green cell fires a little all the time and keeps the gate nearly closed. Hit the elbow.';
    }
    if (this.since < 0.7) return '<strong>Au!</strong> The first, sharp pain. It arrives through the fast fibres.';
    const n = [rub, brain, morphine].filter(Boolean).length;
    if (r.up < 0.03 && r.slow > 0.15) return `<strong>Nothing goes up any more.</strong> And still, look at the orange fibre: the elbow sends as much as before. The gate is closed.`;
    if (r.slow < 0.12) return '<strong>It is over.</strong> Hit it again and try something else.';
    if (n > 1) return '<strong>Two helpers at once.</strong> The orange fibre has not changed, but hardly anything reaches the brain.';
    if (rub) return '<strong>You rub it, and it gets better.</strong> The blue touch fibres wake up the green cell, and the green cell holds the messenger back.';
    if (brain) return '<strong>The brain has something better to do.</strong> Its own fibres come down from the brainstem and wake up the same green cell.';
    if (morphine) return '<strong>Morphine makes the pain fibre whisper.</strong> Less transmitter comes out at its end, and the messenger listens less well. It is the same place where your own opioids act.';
    return '<strong>The gate is open.</strong> The dull pain also weakens the green cell, so nobody holds the messenger back. What would you do now with your other hand?';
  }
  private tell() {
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
  }
  private sync() {
    for (const k of ['rub', 'brain', 'morphine'] as const) this.setChecked(k, this.i[k]);
    this.tell();
    const r = this.now;
    const pc = (v: number) => (v < 0.05 ? 'silent' : v < 0.35 ? 'a little' : v < 0.65 ? 'medium' : 'strong');
    this.$('.c-gate').setAttribute('aria-label', `The dorsal horn of the spinal cord. Pain fibres: ${pc(Math.max(r.fast, r.slow))}. Touch fibres: ${pc(r.touch)}. Fibres from the brain: ${pc(r.brain)}. The small cell that closes the gate: ${pc(r.guard)}. The messenger to the brain: ${pc(r.up)}.`);
    this.$('.c-pain').setAttribute('aria-label', `Activity of the messenger over the last 24 seconds. Now ${Math.round(r.up * 100)}% of the maximum.`);
    this.render();
  }

  protected render(): void {
    this.paintGate();
    this.paintPain();
  }
  private paintGate() {
    const cv = this.$('.c-gate') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / W;
    const r = this.now;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#eef1f3';
    c.fillRect(0, 0, W, H);
    // The cord: white matter outside, grey horn inside
    c.fillStyle = '#fbf7ee';
    c.strokeStyle = '#b7ab93';
    c.lineWidth = 2;
    roundRect(c, 215, 44, 385, 318, 60);
    c.fill();
    c.stroke();
    c.fillStyle = '#e3d8d2';
    c.beginPath();
    c.moveTo(232, 96);
    c.bezierCurveTo(300, 60, 470, 70, 486, 160);
    c.bezierCurveTo(496, 240, 470, 330, 360, 344);
    c.bezierCurveTo(270, 350, 226, 300, 230, 220);
    c.closePath();
    c.fill();
    c.stroke();
    const fs = Math.max(14.5, 11.5 / z);
    const font = (b = 500) => (c.font = `${b} ${fs}px system-ui, sans-serif`);
    c.lineCap = 'round';
    const path = (k: keyof typeof LINES) => {
      const [a, b, d, e] = LINES[k];
      c.beginPath();
      c.moveTo(a[0], a[1]);
      if (k === 'slow' || k === 'fast' || k === 'touch') {
        c.lineTo(b[0], b[1]);
        c.quadraticCurveTo(d[0] - 30, b[1], d[0], d[1]);
        c.lineTo(e[0], e[1]);
      } else c.bezierCurveTo(b[0], b[1], d[0], d[1], e[0], e[1]);
    };
    const wire = (k: keyof typeof LINES, col: string, on: number, lw: number) => {
      path(k);
      c.strokeStyle = withAlpha(col, 0.28 + 0.72 * Math.min(1, on * 1.4));
      c.lineWidth = lw;
      c.stroke();
    };
    wire('slow', COL.slow, r.slow, 2.4);
    wire('fast', COL.fast, r.fast, 4);
    wire('touch', COL.touch, r.touch, 7);
    wire('brain', COL.brain, r.brain, 3.4);
    wire('guard', COL.guard, r.guard, 3.4);
    wire('up', COL.up, r.up, 5);
    // The messenger also has an exit arrow
    c.fillStyle = withAlpha(COL.up, 0.35 + 0.65 * r.up);
    c.beginPath();
    c.moveTo(540, 4);
    c.lineTo(530, 22);
    c.lineTo(550, 22);
    c.fill();
    // Ends: excitatory are filled dots, the guard's end is a bar
    const end = (x: number, y: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, 6, 0, 7);
      c.fill();
    };
    end(400, 173, COL.slow);
    end(404, 158, COL.fast);
    end(264, 292, COL.touch);
    end(290, 266, COL.brain);
    c.strokeStyle = COL.guard;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(393, 193);
    c.lineTo(408, 207);
    c.stroke();
    const cell = (x: number, y: number, rad: number, col: string, on: number) => {
      const g = c.createRadialGradient(x, y, 2, x, y, rad + 16 * on + 1);
      g.addColorStop(0, withAlpha(col, 0.8 * on));
      g.addColorStop(1, withAlpha(col, 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, rad + 18 * on, 0, 7);
      c.fill();
      c.fillStyle = '#fff';
      c.strokeStyle = col;
      c.lineWidth = 3.5;
      c.beginPath();
      c.arc(x, y, rad, 0, 7);
      c.fill();
      c.fillStyle = withAlpha(col, 0.2 + 0.7 * on);
      c.fill();
      c.stroke();
    };
    cell(426, 180, 22, COL.up, r.up);
    cell(282, 292, 17, COL.guard, r.guard);
    if (this.i.morphine) {
      c.fillStyle = '#1d2433';
      c.beginPath();
      c.arc(386, 146, 11, 0, 7);
      c.fill();
      c.fillStyle = '#fff';
      font(700);
      c.textAlign = 'center';
      c.fillText('M', 386, 146 + fs * 0.35);
      c.textAlign = 'left';
    }
    for (const s of this.spikes) {
      const [x, y] = along(LINES[s.line], s.line, s.p);
      c.fillStyle = '#fff';
      c.strokeStyle = s.c;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, 5.5, 0, 7);
      c.fill();
      c.stroke();
    }
    // The elbow
    c.strokeStyle = '#c98f6b';
    c.lineWidth = 44;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(20, 40);
    c.lineTo(34, 204);
    c.lineTo(-30, 330);
    c.stroke();
    const hurt = Math.max(r.fast, r.slow);
    if (hurt > 0.03) {
      const g = c.createRadialGradient(44, 204, 3, 44, 204, 40);
      g.addColorStop(0, `rgba(210, 20, 40, ${0.85 * hurt})`);
      g.addColorStop(1, 'rgba(210, 20, 40, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(44, 204, 40, 0, 7);
      c.fill();
    }
    if (this.i.rub) {
      const y = 246 + Math.sin(this.t * 9) * 14;
      c.strokeStyle = '#e0ab88';
      c.lineWidth = 13;
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.moveTo(-6, y + k * 14 - 8);
        c.lineTo(34 - k * 5, y + k * 14);
        c.stroke();
      }
    }
    c.fillStyle = '#1d2433';
    font(600);
    c.fillText('pain fibres', 84, 114);
    c.fillText('touch fibres', 84, 258);
    c.fillText('from the brainstem', 160, 34);
    c.fillText('the messenger', 424, 226);
    c.textAlign = 'center';
    c.fillText('the small cell', 300, 332);
    c.textAlign = 'right';
    c.fillText('to the brain', 526, 34);
    c.textAlign = 'left';
    c.restore();
  }
  private paintPain() {
    const cv = this.$('.c-pain') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', grid: '--border', bad: '--bad' });
    const bad = pal.bad.startsWith('#') ? pal.bad : '#ff6b6b';
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const [l, r, t, b] = [12, 12, 30, 22];
    const from = Math.max(0, this.t - 20);
    const X = (v: number) => l + ((w - l - r) * (v - from)) / 20;
    const Y = (v: number) => h - b - (h - t - b) * v;
    c.font = '12px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.strokeStyle = pal.grid;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(l, Y(0));
    c.lineTo(w - r, Y(0));
    c.stroke();
    for (let s = Math.ceil(from / 5) * 5; s <= from + 20; s += 5) c.fillText(`${s} s`, Math.min(X(s), w - 34), h - 6);
    let x = w - r;
    (
      [
        ['rub', '#4aa3df', 'rubbing', 6],
        ['brain', '#a98be0', 'the brain', 11],
        ['morphine', pal.text, 'morphine', 16],
      ] as ['rub' | 'brain' | 'morphine', string, string, number][]
    ).forEach(([k, col, name, y]) => {
      if (!this.log.some((q) => q.t >= from && q[k])) return;
      c.fillStyle = col;
      for (const q of this.log) if (q.t >= from && q[k]) c.fillRect(X(q.t), y, 3, 4);
      x -= c.measureText(name).width;
      c.fillStyle = pal.text;
      c.fillText(name, x, 38);
      c.fillStyle = col;
      c.fillRect(x - 13, 30, 9, 9);
      x -= 26;
    });
    const seen = this.log.filter((q) => q.t >= from);
    if (seen.length > 1) {
      c.beginPath();
      seen.forEach((q, i) => (i ? c.lineTo(X(q.t), Y(q.free)) : c.moveTo(X(q.t), Y(q.free))));
      c.strokeStyle = pal.muted;
      c.lineWidth = 1.3;
      c.stroke();
      c.beginPath();
      c.moveTo(X(seen[0].t), Y(0));
      seen.forEach((q) => c.lineTo(X(q.t), Y(q.up)));
      c.lineTo(X(seen[seen.length - 1].t), Y(0));
      c.closePath();
      c.fillStyle = withAlpha(bad, 0.45);
      c.fill();
      c.strokeStyle = bad;
      c.lineWidth = 2.4;
      c.beginPath();
      seen.forEach((q, i) => (i ? c.lineTo(X(q.t), Y(q.up)) : c.moveTo(X(q.t), Y(q.up))));
      c.stroke();
    }
    for (const q of this.hits)
      if (q >= from) {
        c.fillStyle = pal.text;
        c.beginPath();
        c.moveTo(X(q), Y(0) - 1);
        c.lineTo(X(q) - 6, Y(0) + 9);
        c.lineTo(X(q) + 6, Y(0) + 9);
        c.fill();
      }
  }
}
/** A point on one of the wires */
function along(p: Pt[], k: string, u: number): Pt {
  if (k === 'slow' || k === 'fast' || k === 'touch') {
    const [a, b, d, e] = p;
    if (u < 0.4) return [a[0] + ((b[0] - a[0]) * u) / 0.4, a[1]];
    if (u < 0.6) {
      const v = (u - 0.4) / 0.2;
      const q: Pt = [d[0] - 30, b[1]];
      const m = 1 - v;
      return [m * m * b[0] + 2 * m * v * q[0] + v * v * d[0], m * m * b[1] + 2 * m * v * q[1] + v * v * d[1]];
    }
    const v = (u - 0.6) / 0.4;
    return [d[0] + (e[0] - d[0]) * v, d[1] + (e[1] - d[1]) * v];
  }
  const m = 1 - u;
  const f = (i: 0 | 1) => m ** 3 * p[0][i] + 3 * m * m * u * p[1][i] + 3 * m * u * u * p[2][i] + u ** 3 * p[3][i];
  return [f(0), f(1)];
}

if (!customElements.get('nc-gate-control')) customElements.define('nc-gate-control', GateControlElement);
