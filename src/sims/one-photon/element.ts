import { fmt, SimElement } from '../shared/sim-element';
import { click } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { drawIon, fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { CASCADE, dark, flash, glutamate, offCell, onCell, open, step, volt, type Rod, type What } from './model';

/**
 * <nc-one-photon>: inside the outer segment of a rod. Send photons in and watch channels shut, the voltage fall and the glutamate stop.
 *
 * Attributes: preset (start | light | many | vitamin | brake | pill), light, what, lab-href.
 */

export const PHOTON_PRESETS: Record<string, { light: number; what: What; flash: number }> = {
  start: { light: 0, what: 'normal', flash: 0 },
  one: { light: 0, what: 'normal', flash: 1 },
  light: { light: 100, what: 'normal', flash: 0 },
  many: { light: 0, what: 'normal', flash: 1000 },
  vitamin: { light: 0, what: 'vitamin', flash: 10 },
  brake: { light: 0, what: 'brake', flash: 10 },
  pill: { light: 0, what: 'pill', flash: 0 },
};
const WHATS: [What, string][] = [['normal', 'A healthy rod'], ['vitamin', 'No vitamin A'], ['brake', 'No brake'], ['pill', 'A little blue pill']];
const STEADY = [0, 1, 3, 10, 30, 100, 300, 1000];
const SPAN = 5;
const COL = { rho: '#b58cff', trans: '#7fd68a', pde: '#6db3ff', cgmp: '#ffd166', glu: '#ff9f80' };

interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  live: number;
  dead: number;
}

export class OnePhotonElement extends SimElement {
  private s: Rod = dark();
  private light = 0;
  private what: What = 'normal';
  private log: { t: number; v: number; g: number; on: number; off: number }[] = [];
  private flashes: { t: number; n: number }[] = [];
  private photons: { x: number; y: number }[] = [];
  private dots: Dot[] = [];
  private ions: { x: number; y: number; c: number }[] = [];
  private r = rng(3);
  private carry = 0;
  private clock = 0;
  private seen = 0;

  protected build(): void {
    this.html(`
      <style>
        .c-main { aspect-ratio: 1.95; } .c-trace { aspect-ratio: 4.2; } figure { margin: 0 0 0.8rem; } .fire { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; margin-bottom: 0.8rem; } .say { min-height: 5.4em; }
        .low { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem 1.2rem; align-items: end; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; }
        .casc { list-style: none; display: flex; flex-wrap: wrap; gap: 0.3rem; padding: 0; margin: 0 0 0.8rem; font-size: 0.86em; } .casc li { border: 1px solid var(--border); border-radius: 8px; padding: 0.2rem 0.6rem; } .casc li + li::before { content: '→ '; color: var(--text-muted); } .casc b { font-size: 1.1em; }
        @container (max-width: 680px) { .c-main { aspect-ratio: 1.02; } .c-trace { aspect-ratio: 2.2; } .low { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('One photon in a rod', 'Inside the tip of a rod, about a million times larger than life.', transport({ step: '0.1 s', reset: 'Back to darkness', speeds: [['0.35', 'Slow motion'], ['1', 'Real time'], ['0.1', 'Very slow']] }))}
        <div class="fire" role="group" aria-label="Send a flash"><strong>Flash:</strong>${[1, 10, 100, 1000].map((n) => `<button type="button" class="f${n}${n === 1 ? ' primary' : ''}">${n.toLocaleString('en')} photon${n > 1 ? 's' : ''}</button>`).join('')}</div>
        <figure><canvas class="c-main" role="img"></canvas></figure>
        <ol class="casc" aria-label="What one photon sets off">${CASCADE.map((c) => `<li><b>${c.n}</b> ${c.what}</li>`).join('')}</ol>
        <div class="caption say" aria-live="polite"></div>
        <figure><canvas class="c-trace" role="img"></canvas><figcaption>The last five seconds. Yellow marks: flashes.</figcaption></figure>
        <div class="low"><div><h4>What if …</h4>${seg('what', 'What if …', WHATS)}</div>${slider('light', 'Steady light, in photons per second', 0, STEADY.length - 1, 1)}</div>
        ${footer([['Space', 'play or pause'], ['P', 'one photon'], ['F', 'a hundred photons'], ['R', 'back to darkness']])}
      </div>`);
    this.wireTransport({ p: () => this.fire(1), f: () => this.fire(100) });
    for (const n of [1, 10, 100, 1000]) this.on(`.f${n}`, 'click', () => this.fire(n));
    this.onRadio('what', (v) => ((this.what = v as What), this.sync()));
    this.onRange('light', (v) => ((this.light = STEADY[v]), this.sync()));
    this.on('.png', 'click', () => this.savePng([this.$('.c-main'), this.$('.c-trace')] as HTMLCanvasElement[], 'One photon in a rod', 'photon.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ what: this.what, light: this.light }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const w = this.getAttribute('what') as What;
    if (WHATS.some(([k]) => k === w)) this.what = w;
    const l = this.numAttr('light', 0, 1000, this.light);
    this.light = STEADY.reduce((a, b) => (Math.abs(b - l) < Math.abs(a - l) ? b : a));
    this.sync();
  }

  applyPreset(name: string): void {
    const p = PHOTON_PRESETS[name] ?? PHOTON_PRESETS.start;
    this.s = dark();
    this.log = [];
    this.flashes = [];
    this.photons = [];
    this.light = p.light;
    this.what = p.what;
    this.dots = Array.from({ length: 48 }, () => ({ x: this.r(), y: this.r(), vx: 0, vy: 0, live: 1, dead: 0 }));
    this.ions = [];
    // Settle in the new conditions first
    for (let i = 0; i < 300; i++) this.advance(0.01, p.flash ? 0 : i < 150 ? 0 : p.light, true);
    this.s.t = 0;
    this.log = this.log.map((q, i) => ({ ...q, t: (i - 299) * 0.01 }));
    this.sync();
    if (p.flash) {
      this.fire(p.flash);
      if (this.reducedMotion) for (let i = 0; i < 25; i++) this.advance(0.01, this.light);
      this.sync();
    } else if (name !== 'start' && this.isConnected && !this.reducedMotion) this.play();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  private fire(n: number) {
    this.s = flash(this.s, n, this.what);
    this.flashes.push({ t: this.s.t, n });
    for (let i = 0; i < Math.min(14, n); i++) this.photons.push({ x: 0.08 + this.r() * 0.52, y: -this.r() * 0.25 });
    if (soundOn()) click(1.3);
    if (!this.reducedMotion && !this.playing) this.play();
    this.sync();
  }
  private advance(dt: number, light: number, quiet = false) {
    this.s = step(this.s, dt, light, this.what);
    const s = this.s;
    this.log.push({ t: s.t, v: volt(s), g: glutamate(s), on: onCell(s), off: offCell(s) });
    while (this.log.length > 2 && this.log[0].t < s.t - SPAN) this.log.shift();
    this.flashes = this.flashes.filter((f) => f.t > s.t - SPAN);
    if (quiet) return;
    // Pictures of what the model says
    this.clock += dt;
    const target = Math.round(Math.min(1.35, s.G) * 34);
    const alive = this.dots.filter((d) => d.live);
    if (alive.length > target) {
      const d = alive.sort((a, b) => b.y - a.y)[0];
      d.live = 0;
      d.dead = 1;
    } else if (alive.length < target) {
      const d = this.dots.find((q) => !q.live && q.dead <= 0);
      if (d) Object.assign(d, { live: 1, x: this.r(), y: this.r() * 0.8, vx: 0, vy: 0 });
    }
    for (const d of this.dots) {
      if (d.dead > 0) {
        d.dead -= dt * 2.5;
        continue;
      }
      d.vx = d.vx * 0.9 + (this.r() - 0.5) * 0.35;
      d.vy = d.vy * 0.9 + (this.r() - 0.5) * 0.35;
      d.x = Math.min(0.99, Math.max(0.01, d.x + d.vx * dt * 6));
      d.y = Math.min(0.98, Math.max(0.02, d.y + d.vy * dt * 6));
    }
    const n = this.openCount();
    this.carry += dt * n * 3.2;
    while (this.carry > 1) {
      this.carry--;
      this.ions.push({ x: (this.r() - 0.5) * 0.02, y: 0, c: Math.floor(this.r() * n) });
    }
    for (const i of this.ions) i.y += dt * 0.95;
    this.ions = this.ions.filter((i) => i.y < 1);
    for (const p of this.photons) p.y += dt * 4;
    this.photons = this.photons.filter((p) => p.y < 0.86);
    if (light > 0 && this.r() < dt * Math.min(12, Math.sqrt(light) * 1.4)) this.photons.push({ x: 0.08 + this.r() * 0.52, y: 0 });
  }
  /** Which of the ten channels are open: always the same ones first */
  private openCount(): number {
    return Math.min(10, Math.round(open(this.s) * 9));
  }
  protected tick(dt: number): void {
    this.advance(dt * Number((this.$('.speed') as HTMLSelectElement).value), this.light);
    this.seen += dt;
    if (this.seen > 0.25) {
      this.seen = 0;
      this.words();
    }
  }
  stepOnce(): void {
    for (let i = 0; i < 10; i++) this.advance(0.01, this.light);
    this.sync();
  }

  private sync() {
    this.setRadio('what', this.what);
    this.setRange('light', STEADY.indexOf(this.light), this.light ? this.light.toLocaleString('en') : 'dark');
    this.words();
    this.render();
  }
  private words() {
    const v = volt(this.s);
    const j = open(this.s);
    let s: string;
    if (this.what === 'vitamin') s = '<strong>No vitamin A, no pigment.</strong> The part of rhodopsin that catches light is made of vitamin A. Without it, the photons fly through. The first sign is night blindness, and in poor countries, it is still a common cause of blindness in children.';
    else if (this.what === 'brake' && j < 0.9) s = '<strong>Rhodopsin does not stop.</strong> Normally, an enzyme and a protein called arrestin switch it off within a tenth of a second. Here they are missing. One flash, and the rod is blinded for many seconds. A few people are born like this.';
    else if (this.what === 'pill') s = '<strong>PDE is slowed down.</strong> The drug sildenafil blocks a relative of this enzyme elsewhere in the body, and this one a little too. More cGMP, more open channels, a weaker answer to light. Some men who take it see a bluish world for a few hours.';
    else if (j > 0.97) s = `<strong>Complete darkness: ${fmt(v, 0)} mV.</strong> And yet the cell is busy. cGMP holds the channels open, sodium streams in, and glutamate pours out below. A rod is most active when it sees nothing.`;
    else if (j > 0.75) s = `<strong>A small answer: ${fmt(v, 1)} mV.</strong> A few channels have shut. Less sodium comes in, so the inside becomes a little more negative, and a little less glutamate leaves the cell.`;
    else if (j > 0.12) s = `<strong>${fmt(v, 0)} mV.</strong> Light has switched on many enzymes. They break cGMP faster than the cell can make it, and one channel after the other shuts.`;
    else s = `<strong>All shut: ${fmt(v, 0)} mV.</strong> No sodium, no glutamate. More light cannot change anything now. By day, your rods are in this state for hours. Only the cones still have something to say.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-main').setAttribute('aria-label', `The inside of a rod. ${this.openCount()} of 10 channels are open. The voltage is ${fmt(v, 0)} millivolts. Glutamate release is at ${Math.round(Math.min(1, glutamate(this.s)) * 100)} percent of its value in the dark.`);
    this.$('.c-trace').setAttribute('aria-label', 'Voltage of the rod over the last five seconds, with the voltages of an ON and an OFF bipolar cell.');
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawInside(cv);
    this.drawTrace(this.$('.c-trace') as HTMLCanvasElement);
  }

  private drawInside(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#0d1a30';
    c.fillRect(0, 0, w, h);
    const u = Math.min(w / 900, h / 460);
    const split = w * 0.69;
    const mem = h * 0.24;
    const disc = h * 0.86;
    c.fillStyle = '#1a2a4a';
    c.fillRect(0, mem, split, h - mem);
    // Outer membrane with channels
    c.fillStyle = '#5c6f98';
    c.fillRect(0, mem - 7 * u, split, 14 * u);
    const nOpen = this.openCount();
    const cx = (i: number) => split * (0.055 + i * 0.0985);
    const order = [4, 7, 1, 9, 2, 6, 0, 8, 3, 5];
    for (let k = 0; k < 10; k++) {
      const x = cx(order[k]);
      const on = k < nOpen;
      c.fillStyle = '#0d1a30';
      if (on) c.fillRect(x - 5 * u, mem - 9 * u, 10 * u, 18 * u);
      c.fillStyle = on ? '#ffb35c' : '#9a6b3f';
      const gap = on ? 6 : 0.5;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.roundRect(x + s * (gap + 5) * u - 5 * u, mem - 13 * u, 10 * u, 26 * u, 4 * u);
        c.fill();
      }
      if (on) {
        c.fillStyle = COL.cgmp;
        c.beginPath();
        c.arc(x + 16 * u, mem + 13 * u, 5 * u, 0, 7);
        c.fill();
      }
    }
    for (const i of this.ions) {
      const k = order[i.c % 10];
      const y = h * 0.02 + i.y * h * 0.5;
      drawIon(c, 'na', cx(k) + i.x * w + (y > mem + 20 * u ? Math.sin(i.c * 5 + i.y * 9) * 12 * u : 0), y, 6.5 * u, '#e69f00');
    }
    // cGMP
    for (const d of this.dots) {
      const x = 12 * u + d.x * (split - 24 * u);
      const y = mem + 34 * u + d.y * (disc - mem - 90 * u);
      if (d.live) {
        c.fillStyle = COL.cgmp;
        c.beginPath();
        c.arc(x, y, 5 * u, 0, 7);
        c.fill();
      } else if (d.dead > 0) {
        c.strokeStyle = withAlpha('#e8e2cc', d.dead);
        c.lineWidth = 3 * u;
        c.beginPath();
        c.moveTo(x - 5 * u, y + (1 - d.dead) * 24 * u);
        c.lineTo(x + 5 * u, y + (1 - d.dead) * 30 * u);
        c.stroke();
      }
    }
    // The disc with its machines
    c.fillStyle = '#40507a';
    c.beginPath();
    c.roundRect(-20, disc, split + 5, h, 14 * u);
    c.fill();
    c.fillStyle = '#2b3a60';
    c.fillRect(0, disc + 12 * u, split - 14 * u, h);
    const active = Math.min(6, Math.ceil(this.s.R - 0.25));
    const E = Math.min(1, this.s.E / 6);
    for (let i = 0; i < 9; i++) {
      const x = split * (0.07 + i * 0.105);
      const slot = [4, 1, 7, 2, 6, 0, 8, 3, 5].indexOf(i);
      if (i % 3 !== 1) {
        const missing = this.what === 'vitamin';
        const on = slot >= 0 && [4, 1, 7].includes(i) ? false : active > [2, 5, 0, 8, 3, 6].indexOf(i);
        c.shadowColor = '#fff3b0';
        c.shadowBlur = on ? 22 * u : 0;
        c.fillStyle = on ? '#fff0a8' : missing ? '#5b5478' : COL.rho;
        c.beginPath();
        c.roundRect(x - 11 * u, disc - 15 * u, 22 * u, 34 * u, 9 * u);
        c.fill();
        c.shadowBlur = 0;
        // Transducin runs from an active rhodopsin to the enzyme
        const p = on ? (this.clock * 2.6 + i * 0.3) % 1 : 0;
        const to = i % 3 === 0 ? 1 : -1;
        c.fillStyle = COL.trans;
        for (const q of on ? [p, (p + 0.33) % 1, (p + 0.66) % 1] : [0]) {
          c.beginPath();
          c.ellipse(x + to * (18 + q * 58) * u, disc - (9 + Math.sin(q * 3.14) * 8) * u, 7.5 * u, 6 * u, 0, 0, 7);
          c.fill();
        }
      } else {
        c.shadowColor = COL.pde;
        c.shadowBlur = E * 26 * u;
        c.fillStyle = this.what === 'pill' ? '#5b7391' : E > 0.05 ? '#a8d4ff' : COL.pde;
        c.beginPath();
        c.arc(x - 7 * u, disc - 13 * u, 10 * u, 0, 7);
        c.arc(x + 7 * u, disc - 13 * u, 10 * u, 0, 7);
        c.fill();
        c.shadowBlur = 0;
      }
    }
    // Photons
    c.strokeStyle = '#fff3a0';
    c.lineWidth = 3 * u;
    for (const p of this.photons) {
      c.beginPath();
      for (let i = 0; i <= 12; i++) {
        const y = p.y * h - i * 3.6 * u;
        const x = p.x * w + Math.sin(i * 1.2) * 4 * u;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    const label = (t: string, x: number, y: number, col = '#dbe4f7', al: CanvasTextAlign = 'left') => {
      c.fillStyle = col;
      c.textAlign = al;
      c.fillText(t, x, y);
    };
    c.font = `600 ${Math.max(10.5, 13 * u)}px ${pal.font}`;
    c.textBaseline = 'middle';
    label('outside', 10 * u, 14 * u);
    const tight = w < 600;
    const row = disc + (tight ? 24 : 32 * u);
    let x = tight ? 8 : split * 0.03;
    for (const [t, col] of [['rhodopsin', COL.rho], ['transducin', COL.trans], ['PDE', COL.pde]]) {
      label(t, x, row, col);
      x += c.measureText(t).width + (tight ? 10 : 22 * u);
    }
    label(tight ? 'cGMP' : 'cGMP holds the channels open', split - 10, tight ? mem + 26 : row, COL.cgmp, 'right');
    this.drawWhole(c, split, w, h, label);
  }

  /** The whole rod with its synapse and two bipolar cells */
  private drawWhole(c: CanvasRenderingContext2D, x0: number, w: number, h: number, label: (t: string, x: number, y: number, col?: string, al?: CanvasTextAlign) => void) {
    c.fillStyle = '#0a1426';
    c.fillRect(x0, 0, w - x0, h);
    const narrow = w < 600;
    const m = x0 + (w - x0) * 0.5;
    const j = Math.min(1, open(this.s));
    const g = Math.min(1, glutamate(this.s));
    const body = `rgb(${Math.round(110 + 110 * j)}, ${Math.round(120 + 70 * j)}, ${Math.round(190 - 50 * j)})`;
    const s = Math.min(h / 460, (w - x0) / 125);
    c.fillStyle = body;
    c.beginPath();
    c.roundRect(m - 13 * s, 24 * s, 26 * s, 122 * s, 9 * s);
    c.fill();
    c.fillRect(m - 3 * s, 140 * s, 6 * s, 24 * s);
    c.beginPath();
    c.ellipse(m, 184 * s, 15 * s, 25 * s, 0, 0, 7);
    c.fill();
    c.fillRect(m - 3 * s, 200 * s, 6 * s, 48 * s);
    c.beginPath();
    c.ellipse(m, 262 * s, 25 * s, 19 * s, 0, 0, 7);
    c.fill();
    c.strokeStyle = 'rgba(10, 20, 38, 0.6)';
    c.lineWidth = 1;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.moveTo(m - 11 * s, (31 + i * 7) * s);
      c.lineTo(m + 11 * s, (31 + i * 7) * s);
      c.stroke();
    }
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.5;
    c.strokeRect(m - 16 * s, 62 * s, 32 * s, 14 * s);
    // Glutamate
    c.fillStyle = COL.glu;
    const n = Math.round(g * 22);
    for (let i = 0; i < n; i++) {
      const t = (this.clock * 1.1 + i * 0.137) % 1;
      const a = (i * 2.4) % 1;
      c.beginPath();
      c.arc(m + (a - 0.5) * (46 + 40 * t) * s, (278 + t * 36) * s, 3 * s, 0, 7);
      c.fill();
    }
    const cell = (x: number, v: number, name: string) => {
      const a = (v + 65) / 30;
      c.shadowColor = '#fff3b0';
      c.shadowBlur = a * 26 * s;
      c.fillStyle = `rgb(${Math.round(70 + 185 * a)}, ${Math.round(95 + 140 * a)}, ${Math.round(140 + 20 * a)})`;
      c.beginPath();
      c.ellipse(x, 350 * s, 15 * s, 21 * s, 0, 0, 7);
      c.fill();
      c.shadowBlur = 0;
      c.lineWidth = 3 * s;
      c.strokeStyle = c.fillStyle;
      c.beginPath();
      c.moveTo(x, 332 * s);
      c.lineTo(x + (m - x) * 0.35, 318 * s);
      c.moveTo(x, 370 * s);
      c.lineTo(x, 392 * s);
      c.stroke();
      label(name, x, 406 * s, '#dbe4f7', 'center');
      label(a > 0.5 ? 'active' : 'quiet', x, 424 * s, a > 0.5 ? '#fff0a8' : '#9fb0d0', 'center');
    };
    const gap = (narrow ? 36 : 42) * s;
    cell(m - gap, onCell(this.s), 'ON cell');
    cell(m + gap, offCell(this.s), 'OFF cell');
    if (narrow) label(`${fmt(volt(this.s), 0)} mV`, m, 12, '#dbe4f7', 'center');
    else {
      label(`${fmt(volt(this.s), 0)} mV`, m + 26 * s, 184 * s);
      label('glutamate', m + 34 * s, 262 * s, COL.glu);
    }
  }

  private drawTrace(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', light: '--focus', on: '--good', off: '--bad', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const now = this.s.t;
    const right = w < 520 ? 74 : 118;
    const X = (t: number) => 44 + ((t - now + SPAN) / SPAN) * (w - 44 - right);
    const Y = (v: number) => 12 + ((-32 - v) / 41) * (h - 24);
    c.font = `600 11.5px ${pal.font}`;
    c.textBaseline = 'middle';
    c.textAlign = 'right';
    for (const v of [-40, -50, -60, -70]) {
      c.strokeStyle = pal.line;
      c.beginPath();
      c.moveTo(44, Y(v));
      c.lineTo(w - right, Y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.fillText(`−${-v}`, 38, Y(v));
    }
    c.fillStyle = pal.light;
    for (const f of this.flashes) c.fillRect(X(f.t) - 1.5, 2, 3, 6 + Math.log10(f.n) * 5);
    const line = (key: 'v' | 'on' | 'off', col: string, wd: number, dash: number[]) => {
      c.strokeStyle = col;
      c.lineWidth = wd;
      c.setLineDash(dash);
      c.beginPath();
      this.log.forEach((q, i) => (i ? c.lineTo(X(q.t), Y(q[key])) : c.moveTo(X(q.t), Y(q[key]))));
      c.stroke();
      c.setLineDash([]);
    };
    line('on', pal.on, 1.8, [6, 4]);
    line('off', pal.off, 1.8, [2, 4]);
    line('v', pal.accent, 3, []);
    const last = this.log[this.log.length - 1];
    if (!last) return;
    c.textAlign = 'left';
    const names: [number, string, string][] = [[last.v, w < 520 ? 'rod' : 'the rod', pal.accent], [last.on, w < 520 ? 'ON' : 'ON bipolar cell', pal.on], [last.off, w < 520 ? 'OFF' : 'OFF bipolar cell', pal.off]];
    let prev = -99;
    for (const [v, t, col] of names.sort((a, b) => b[0] - a[0])) {
      const y = Math.max(prev + 15, Y(v));
      prev = y;
      c.fillStyle = col;
      c.fillText(t, w - right + 8, y);
    }
  }
}

if (!customElements.get('nc-one-photon')) customElements.define('nc-one-photon', OnePhotonElement);
