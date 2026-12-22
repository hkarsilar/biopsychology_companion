import { SimElement } from '../shared/sim-element';
import { footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { FINGERS, FUSED, HandMap, LOST, N, P, PALM, PATCHES, RAYS, touch, TRAINED, WEEK, type Change } from './model';

/**
 * <nc-a-map-that-learns>: a sheet of cortex that makes a map of the hand out of touches, and changes when the hand changes.
 *
 * Attributes: preset (start | lost | sewn | trained), lab-href.
 */
export const LEARN_PRESETS: Record<string, Change> = { start: 'none', lost: 'lost', sewn: 'fused', trained: 'trained' };
const COL = ['#e69f00', '#56b4e9', '#009e73', '#cc79a7', '#d55e00', '#8b95a3'];
const LETTER = ['T', 'I', 'M', 'R', 'L', 'P'];
const LAST = 8;

export class AMapThatLearnsElement extends SimElement {
  private m = new HandMap();
  private own: ReturnType<HandMap['owner']>[] = [];
  private s0 = this.m.shares();
  private s = this.s0;
  private log: { week: number; by: number[] }[] = [];
  private stopAt = LAST;
  private cell: number | null = null;
  private tap: { v: Float32Array; f: number } | null = null;
  private due = 0;
  private frame = 0;
  private flash: { p: number; c: number; t: number } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .three { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; } .c-hand, .c-cortex { aspect-ratio: 1; border-radius: 12px; cursor: pointer; } .c-time { height: 190px; border-radius: 12px; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin-bottom: 0.7rem; } .say { min-height: 4.6em; } figure { margin: 0; min-width: 0; } .wide { margin-top: 0.8rem; }
        @container (max-width: 480px) { .three { gap: 0.4rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('A map that learns', 'Nobody tells the cortex where the fingers are. It finds out from the touches.', transport({ step: 'One touch', reset: 'A new life', speeds: [['0.35', 'slow'], ['1', 'normal'], ['3', 'fast']] }))}
        <div class="bar">${seg('change', 'What happens to the hand?', [['none', 'Normal life'], ['lost', 'A finger is lost'], ['fused', 'Two fingers sewn together'], ['trained', 'One fingertip trained']])}</div>
        <div class="caption say" aria-live="polite"></div>
        <div class="three">
          <figure><canvas class="c-hand" role="img"></canvas><figcaption>The hand. Tap a place to touch it.</figcaption></figure>
          <figure><canvas class="c-cortex" tabindex="0" role="application"></canvas><figcaption>Its piece of S1. Tap a cell to ask what it listens to.</figcaption></figure>
        </div>
        <figure class="wide"><canvas class="c-time" role="img"></canvas><figcaption>How much of this cortex each finger has, week by week.</figcaption></figure>
        ${footer([['Space', 'play or pause'], ['S', 'one touch'], ['R', 'a new life'], ['← ↑ → ↓', 'choose a cell']])}
      </div>`);
    this.wireTransport({});
    (this.$('.speed') as HTMLSelectElement).value = '1';
    this.onRadio('change', (v) => {
      this.m.change = v as Change;
      this.stopAt = Math.floor(this.week) + LAST;
      this.cell = null;
      this.tap = null;
      this.sync();
      this.play();
    });
    this.on('.c-cortex', 'click', (e) => {
      const ev = e as MouseEvent;
      const r = this.$('.c-cortex').getBoundingClientRect();
      const i = Math.min(N - 1, Math.max(0, Math.floor(((ev.clientX - r.left) / r.width) * N)));
      const j = Math.min(N - 1, Math.max(0, Math.floor(((ev.clientY - r.top) / r.height) * N)));
      this.choose(j * N + i);
    });
    this.on('.c-cortex', 'keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -N, ArrowDown: N }[(e as KeyboardEvent).key];
      if (!d) return;
      e.preventDefault();
      const c = this.cell ?? Math.floor((N * N + N) / 2);
      const n = c + d;
      if (this.cell === null) this.choose(c);
      else if (n >= 0 && n < N * N && !(Math.abs(d) === 1 && Math.floor(n / N) !== Math.floor(c / N))) this.choose(n);
    });
    this.on('.c-hand', 'click', (e) => {
      const ev = e as MouseEvent;
      const r = this.$('.c-hand').getBoundingClientRect();
      const [x, y] = [((ev.clientX - r.left) / r.width) * 100, ((ev.clientY - r.top) / r.height) * 100];
      let b = 0;
      PATCHES.forEach((p, i) => {
        if (Math.hypot(p.x - x, p.y - y) < Math.hypot(PATCHES[b].x - x, PATCHES[b].y - y)) b = i;
      });
      if (this.m.change === 'lost' && PATCHES[b].f === LOST) return;
      this.pause();
      this.cell = null;
      this.tap = { v: touch(b, this.m.change), f: PATCHES[b].f };
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-hand') as HTMLCanvasElement, this.$('.c-cortex') as HTMLCanvasElement], `A map that learns, week ${this.week.toFixed(0)}`, 'a-map-that-learns.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(LEARN_PRESETS).find((k) => LEARN_PRESETS[k] === this.m.change) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.reset();
    this.m.change = LEARN_PRESETS[name] ?? 'none';
    this.sync();
  }
  private get week(): number {
    return this.m.count / WEEK;
  }
  reset(): void {
    this.pause();
    this.m = new HandMap();
    this.cell = null;
    this.tap = null;
    this.flash = null;
    this.stopAt = LAST;
    this.log = [];
    this.measure();
    this.s0 = this.s;
    this.sync();
  }
  private choose(c: number) {
    this.cell = c;
    this.tap = null;
    this.sync();
  }
  private measure() {
    this.s = this.m.shares();
    this.own = Array.from({ length: N * N }, (_, c) => this.m.owner(c));
    this.log.push({ week: this.week, by: this.s.by });
  }
  play(): void {
    if (this.week >= this.stopAt - 0.001) this.stopAt = Math.floor(this.week + 0.01) + LAST;
    this.cell = null;
    this.tap = null;
    super.play();
  }
  protected onPlayState(): void {
    super.onPlayState();
    if (this.root.querySelector('.say')) this.sync();
  }
  stepOnce(): void {
    this.tap = null;
    this.m.step();
    this.flash = { p: this.m.patch, c: this.m.won, t: 1 };
    this.measure();
    this.sync();
  }
  protected tick(dt: number): void {
    const speed = Number((this.$('.speed') as HTMLSelectElement).value);
    this.due += dt * 330 * speed;
    const n = Math.min(60, Math.floor(this.due));
    this.due = Math.min(60, this.due - n);
    for (let i = 0; i < n; i++) this.m.step();
    if (++this.frame % 6 === 0) {
      this.flash = { p: this.m.patch, c: this.m.won, t: 1 };
      this.measure();
      const el = this.$('.say');
      const w = this.words();
      if (this.frame % 30 === 0 && el.innerHTML !== w) el.innerHTML = w;
    } else if (this.flash) this.flash.t *= 0.8;
    if (this.week >= this.stopAt) {
      this.measure();
      this.flash = null;
      this.pause();
    }
  }

  private words(): string {
    const pc = (v: number) => `${v.toFixed(0)}%`;
    const [a, b] = [this.s0.by, this.s.by];
    if (this.tap) return `<strong>You touch the ${this.tap.f === PALM ? 'palm' : FINGERS[this.tap.f].toLowerCase()}.</strong> The bright cells answer. ${this.m.change === 'fused' && FUSED.includes(this.tap.f) ? 'The two sewn fingers are always touched together.' : 'Only a few of them, and they lie together.'}`;
    if (this.cell !== null) {
      const o = this.own[this.cell];
      const nm = (f: number) => (f === PALM ? 'the palm' : `the ${FINGERS[f].toLowerCase()}`);
      return o.mix > 0.45 && o.f2 !== PALM && o.f !== PALM ? `<strong>This cell listens to ${nm(o.f)} and to ${nm(o.f2)}.</strong> Look at the dots on the hand: this is its receptive field.` : `<strong>This cell listens to ${nm(o.f)}${o.f !== PALM ? (o.along > 0.6 ? ', close to the tip' : o.along < 0.35 ? ', close to the palm' : ', in the middle') : ''}.</strong> The dots on the hand are its receptive field.`;
    }
    const w = this.week;
    const early = w < 1.2;
    switch (this.m.change) {
      case 'lost':
        if (early) return `<strong>The middle finger is lost.</strong> Its cortex gets no messages any more. ${this.playing ? 'What will it do?' : 'Press Play and see what it does.'}`;
        return b[LOST] > 3
          ? `<strong>Week ${w.toFixed(0)}: the neighbours move in.</strong> The lost finger still has ${pc(b[LOST])} of the map, and had ${pc(a[LOST])} before.`
          : `<strong>Week ${w.toFixed(0)}: nothing is empty.</strong> All cells of the lost finger have a new job. Above all, they now listen to its neighbours and to the palm.`;
      case 'fused':
        if (early) return `<strong>The middle and the ring finger are sewn together.</strong> From now on, each touch reaches both. ${this.playing ? 'Look at the border between them.' : 'Press Play and look at the border between them.'}`;
        return `<strong>Week ${w.toFixed(0)}: the border is falling.</strong> ${pc(this.s.both)} of the cells listen to two fingers now (before: ${pc(this.s0.both)}). A border between two fingers is there only because they are touched at different times.`;
      case 'trained':
        if (early) return `<strong>The tip of the index finger gets a job.</strong> More than half of all touches are there now. ${this.playing ? '' : 'Press Play.'}`;
        return `<strong>Week ${w.toFixed(0)}: practice needs space.</strong> This one fingertip has ${pc(this.s.tip)} of the map, and had ${pc(this.s0.tip)} before. Somebody else has less now. Who?`;
      default:
        return w < 0.1 ? '<strong>A hand and its map.</strong> Each colour is a finger, and light means close to the tip. Tap a cell to see what it listens to. Then press Play, or change the hand.' : `<strong>Week ${w.toFixed(0)}: a normal life.</strong> Every day, thousands of touches keep the map as it is. The borders move a little all the time.`;
    }
  }
  private sync() {
    this.setRadio('change', this.m.change);
    const el = this.$('.say');
    const w = this.words();
    if (el.innerHTML !== w) el.innerHTML = w;
    const list = this.s.by.map((v, i) => `${i === PALM ? 'palm' : FINGERS[i].toLowerCase()} ${v.toFixed(0)}%`).join(', ');
    this.$('.c-cortex').setAttribute('aria-label', `A square of cortex, week ${this.week.toFixed(0)}: ${list}. Choose a cell with the arrow keys.`);
    this.$('.c-time').setAttribute('aria-label', `Shares of the map by week. Now: ${list}.`);
    this.$('.c-hand').setAttribute('aria-label', `A hand with five fingers in five colours.${this.m.change === 'lost' ? ' The middle finger is missing.' : this.m.change === 'fused' ? ' The middle and the ring finger are sewn together.' : ''}`);
    this.render();
  }

  protected render(): void {
    if (!this.$('.c-hand').offsetWidth || !this.own.length) return;
    // While it runs, every second frame is enough, and the curves change only with each measurement
    if (this.playing && this.frame % 2) return;
    this.paintHand();
    this.paintCortex();
    if (!this.playing || this.frame % 6 === 0) this.paintTime();
  }
  private paintHand() {
    const cv = this.$('.c-hand') as HTMLCanvasElement;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / 100;
    const ch = this.m.change;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#e8ebee';
    c.fillRect(0, 0, 100, 100);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const skin = '#d9a481';
    // Palm and wrist
    c.beginPath();
    c.moveTo(27, 57);
    c.quadraticCurveTo(50, 46, 77, 60);
    c.quadraticCurveTo(80, 82, 68, 101);
    c.lineTo(40, 101);
    c.quadraticCurveTo(27, 90, 24, 78);
    c.closePath();
    c.fillStyle = skin;
    c.fill();
    RAYS.forEach((r, f) => {
      const full = ch === 'lost' && f === LOST ? 0.13 : 1;
      const at = (d: number): [number, number] => [r.base[0] + Math.cos(r.a) * d, r.base[1] + Math.sin(r.a) * d];
      const [x1, y1] = at(-5);
      const [x2, y2] = at(r.len * full - r.wide * 0.2);
      c.strokeStyle = skin;
      c.lineWidth = r.wide;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
      if (full < 1) return;
      const [gx, gy] = at(r.len);
      const g = c.createLinearGradient(r.base[0], r.base[1], gx, gy);
      g.addColorStop(0, withAlpha(COL[f], 0.95));
      g.addColorStop(1, tint(COL[f], 0.62));
      c.strokeStyle = g;
      c.lineWidth = r.wide * 0.74;
      const [x3, y3] = at(4);
      c.beginPath();
      c.moveTo(x3, y3);
      c.lineTo(x2, y2);
      c.stroke();
    });
    c.fillStyle = withAlpha(COL[PALM], 0.75);
    c.beginPath();
    c.ellipse(51, 78, 21, 16, 0, 0, 7);
    c.fill();
    if (ch === 'fused') {
      // A web of skin and some stitches
      c.strokeStyle = '#5a2d1e';
      c.lineWidth = 0.9;
      const [a, b] = [RAYS[2], RAYS[3]];
      for (let k = 0; k < 7; k++) {
        const d = 7 + k * 5.4;
        const p = [a.base[0] + Math.cos(a.a) * d + 3.6, a.base[1] + Math.sin(a.a) * d];
        const q = [b.base[0] + Math.cos(b.a) * d - 3.6, b.base[1] + Math.sin(b.a) * d];
        c.beginPath();
        c.moveTo(p[0], p[1] - 1);
        c.lineTo(q[0], q[1] + 1);
        c.stroke();
      }
    }
    if (ch === 'trained') {
      const r = RAYS[TRAINED];
      c.strokeStyle = '#1d2433';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(r.base[0] + Math.cos(r.a) * r.len * 0.86, r.base[1] + Math.sin(r.a) * r.len * 0.86, 8.4, 0, 7);
      c.stroke();
    }
    const fs = Math.max(6, 12 / z);
    c.font = `700 ${fs}px system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillStyle = '#1d2433';
    RAYS.forEach((r, f) => {
      if (ch === 'lost' && f === LOST) return;
      c.fillText(LETTER[f], r.base[0] + Math.cos(r.a) * r.len * 0.32, r.base[1] + Math.sin(r.a) * r.len * 0.32 + fs * 0.35);
    });
    c.fillText('P', 51, 78 + fs * 0.35);
    c.textAlign = 'left';
    // Receptive field, or the touch
    const v = this.cell !== null ? this.m.field(this.cell) : this.tap?.v;
    if (v) {
      let top = 0;
      for (let k = 0; k < P; k++) top = Math.max(top, v[k]);
      for (let k = 0; k < P; k++) {
        const q = v[k] / top;
        if (q < 0.16) continue;
        c.beginPath();
        c.arc(PATCHES[k].x, PATCHES[k].y, 1 + q * 2.6, 0, 7);
        c.fillStyle = withAlpha('#14101f', 0.25 + 0.7 * q);
        c.fill();
        c.strokeStyle = '#fff';
        c.lineWidth = 0.7;
        c.stroke();
      }
    } else if (this.flash) {
      const p = PATCHES[this.flash.p];
      c.beginPath();
      c.arc(p.x, p.y, 4.5, 0, 7);
      c.fillStyle = withAlpha('#ffffff', 0.85 * this.flash.t);
      c.fill();
    }
    c.restore();
  }
  private paintCortex() {
    const cv = this.$('.c-cortex') as HTMLCanvasElement;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const s = w / N;
    const v = this.tap?.v;
    const mid = Array.from({ length: 6 }, () => ({ x: 0, y: 0, n: 0 }));
    const act: number[] = [];
    if (v)
      for (let k = 0; k < N * N; k++) {
        let a = 0;
        for (let p = 0; p < P; p++) a += v[p] * this.m.w[k * P + p];
        act.push(a);
      }
    const top = Math.max(...act, 0.001);
    for (let k = 0; k < N * N; k++) {
      const o = this.own[k];
      const [x, y] = [(k % N) * s, Math.floor(k / N) * s];
      const paint = (f: number) => (f === PALM ? COL[PALM] : tint(COL[f], Math.max(0, o.along) * 0.62));
      c.fillStyle = paint(o.f);
      c.fillRect(x, y, s + 0.6, s + 0.6);
      if (o.f !== PALM && o.f2 !== PALM && o.mix > 0.45) {
        c.fillStyle = paint(o.f2);
        c.beginPath();
        c.moveTo(x + s, y);
        c.lineTo(x + s, y + s);
        c.lineTo(x, y + s);
        c.fill();
      }
      const q = mid[o.f];
      q.x += x + s / 2;
      q.y += y + s / 2;
      q.n++;
      if (v) {
        const a = (act[k] / top) ** 6;
        c.fillStyle = `rgba(12, 14, 26, ${0.82 * (1 - a)})`;
        c.fillRect(x, y, s + 0.6, s + 0.6);
      }
    }
    if (!v) {
      c.font = `700 ${Math.max(14, w * 0.06)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      mid.forEach((q, f) => {
        if (q.n < 14) return;
        c.fillStyle = '#10131f';
        c.fillText(LETTER[f], q.x / q.n, q.y / q.n);
      });
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
    }
    const ring = (k: number, col: string, r: number, lw: number) => {
      c.beginPath();
      c.arc((k % N) * s + s / 2, Math.floor(k / N) * s + s / 2, r, 0, 7);
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.stroke();
    };
    if (this.cell !== null) {
      ring(this.cell, '#fff', s * 0.95, 5);
      ring(this.cell, '#10131f', s * 0.95, 2.4);
    } else if (this.flash && !v) ring(this.flash.c, withAlpha('#ffffff', this.flash.t), s * 1.8, 2.5);
  }
  private paintTime() {
    const cv = this.$('.c-time') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', grid: '--border' });
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const [l, r, t, b] = [38, 34, 14, 26];
    const last = Math.max(LAST, this.stopAt);
    const high = Math.max(30, ...this.log.map((q) => Math.max(...q.by))) + 4;
    const X = (v: number) => l + ((w - l - r) * v) / last;
    const Y = (v: number) => h - b - ((h - t - b) * v) / high;
    c.font = '12px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.strokeStyle = pal.grid;
    c.lineWidth = 1;
    for (let v = 0; v <= high; v += 10) {
      c.beginPath();
      c.moveTo(l, Y(v));
      c.lineTo(w - r, Y(v));
      c.stroke();
      c.textAlign = 'right';
      c.fillText(`${v}%`, l - 5, Y(v) + 4);
    }
    c.textAlign = 'center';
    for (let v = 0; v <= last; v += last > 20 ? 8 : 2) c.fillText(v ? String(v) : 'week 0', X(v) + (v ? 0 : 8), h - 8);
    c.textAlign = 'left';
    const ends: { f: number; y: number }[] = [];
    for (let f = 0; f < 6; f++) {
      c.beginPath();
      this.log.forEach((q, i) => (i ? c.lineTo(X(q.week), Y(q.by[f])) : c.moveTo(X(q.week), Y(q.by[f]))));
      c.strokeStyle = COL[f];
      c.lineWidth = f === PALM ? 1.6 : 2.6;
      c.setLineDash(f === PALM ? [4, 4] : []);
      c.stroke();
      c.setLineDash([]);
      ends.push({ f, y: Y(this.s.by[f]) });
    }
    // Letters at the ends, without overlap
    ends.sort((p, q) => p.y - q.y);
    for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 13);
    const over = ends[5].y - (h - b);
    if (over > 0) for (let i = 5; i >= 0; i--) ends[i].y = Math.min(ends[i].y, h - b - (5 - i) * 13);
    c.font = '700 13px system-ui, sans-serif';
    const x = X(this.week) + 6;
    for (const e of ends) {
      c.fillStyle = pal.text;
      c.fillText(LETTER[e.f], x + 9, e.y + 4);
      c.fillStyle = COL[e.f];
      c.fillRect(x, e.y - 3.5, 7, 7);
    }
  }
}
/** Lighter version of a colour */
function tint(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * f)).join(', ')})`;
}

if (!customElements.get('nc-a-map-that-learns')) customElements.define('nc-a-map-that-learns', AMapThatLearnsElement);
