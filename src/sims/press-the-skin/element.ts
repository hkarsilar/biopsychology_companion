import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { click, unlockAudio } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { DEEPEST, feels, LONG, rate, RECEPTORS, script, step, still, type Goal, type Kind, type Move, type Skin } from './model';

/**
 * <nc-press-the-skin>: press, stroke, stretch and vibrate a patch of fingertip, and see what four receptors make of it.
 *
 * Attributes: preset (start | stroke | stretch | buzz | bug | quiz), lab-href.
 */
interface Preset {
  move?: Move;
  hz?: number;
  um?: number;
  quiz?: boolean;
}
export const SKIN_PRESETS: Record<string, Preset> = {
  start: { move: 'hold' },
  stroke: { move: 'stroke' },
  stretch: { move: 'stretch' },
  buzz: { move: 'buzz', hz: 250, um: 2 },
  bug: { move: 'buzz', hz: 30, um: 10 },
  quiz: { quiz: true },
};
const W = 600;
const H = 470;
/** Pixels for each millimetre */
const MM = 78;
const TOP = 104;
const px = (x: number) => W / 2 + x * MM;
const DT = 0.002;
const SPAN = 4;
const HZ: [number, number] = [2, 1000];
const UM: [number, number] = [0.3, 500];
const log = (r: [number, number], v: number) => r[0] * (r[1] / r[0]) ** v;
const unlog = (r: [number, number], x: number) => Math.log(x / r[0]) / Math.log(r[1] / r[0]);
const SAYS: Record<Move, string> = {
  hold: '<strong>Press and hold.</strong> Meissner and the Pacinian corpuscle shout when you come, and again when you go. In between, they have nothing to say. Merkel goes on as long as you press.',
  stroke: '<strong>Stroke.</strong> The ridges of the skin are bent, one after the other. Meissner loves this. Merkel joins in while you pass above it.',
  stretch: '<strong>Stretch.</strong> The probe sticks to the skin and pulls it to the side. Ruffini answers as long as the skin is under tension.',
  buzz: '',
};
const size = (um: number) => (um < 1.2 ? 'less than the length of a bacterium' : um < 5 ? 'about as long as a bacterium' : um < 12 ? 'about as large as a red blood cell' : um < 45 ? 'half as thick as a hair, or less' : um < 120 ? 'as thick as a hair' : 'as thick as some sheets of paper');
const show = (v: number) => (v < 10 ? v.toFixed(1) : String(Math.round(v)));

export class PressTheSkinElement extends SimElement {
  private s: Skin = still();
  private move: Move | null = null;
  private hz = 250;
  private um = 2;
  private quiz = false;
  private secret: Kind = 'merkel';
  private last: Kind = 'merkel';
  private solved: Kind | null = null;
  private wrong = new Set<Kind>();
  private tried = 0;
  private tally = { found: 0, first: 0 };
  private aim: Goal = { x: 0, d: -0.35 };
  private grab = false;
  private rest = 0;
  private quiet = 0;
  private spikes: { t: number; row: number }[] = [];
  private track: { t: number; d: number; pull: number; buzz: boolean }[] = [];
  private due = RECEPTORS.map(() => 0.5);
  private glow = RECEPTORS.map(() => 0);
  private noise = rng(11);

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; } .c-skin { aspect-ratio: ${W} / ${H}; border-radius: 12px; touch-action: none; cursor: grab; } .c-skin:active { cursor: grabbing; } .c-rows { width: 100%; height: 100%; min-height: 17rem; } .right { display: flex; flex-direction: column; } .right canvas { flex: 1; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin: 0.6rem 0; align-items: center; } .waves { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.2rem 1.2rem; margin-bottom: 0.4rem; } .say { min-height: 6.6em; margin-top: 0.7rem; } .tally { color: var(--text-muted); font-size: 0.92em; } .guess button.no { text-decoration: line-through; } .guess button.yes { border-color: var(--good); }
        @container (max-width: 680px) { .two, .waves { grid-template-columns: minmax(0, 1fr); } .c-rows { min-height: 16rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Four receptors in the skin', 'Press with the pointer yourself, or let the probe do it.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="bar">${seg('mode', 'What do you want to do?', [['free', 'Watch all four'], ['quiz', 'Which one is it?']])}</div>
        <div class="bar moves"><button type="button" data-move="hold">Press and hold</button><button type="button" data-move="stroke">Stroke</button><button type="button" data-move="stretch">Stretch</button><button type="button" data-move="buzz">Vibrate</button></div>
        <div class="waves">${slider('hz', 'How fast it vibrates', 0, 1, 0.01)}${slider('um', 'How far it moves', 0, 1, 0.01)}</div>
        <div class="two"><canvas class="c-skin" tabindex="0" role="application" aria-label="A patch of skin with a probe above it. Drag the probe, or use the arrow keys: down to press, left and right to move."></canvas><div class="right"><canvas class="c-rows" role="img"></canvas></div></div>
        <div class="bar guess" hidden>${[...RECEPTORS].map((r) => `<button type="button" data-is="${r.id}">${r.name}</button>`).join('')}<button type="button" class="primary next" hidden>Another fibre</button><span class="tally"></span></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['↑ ↓', 'lift and press, on the picture'], ['← →', 'move'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('mode', (v) => this.enter(v === 'quiz' ? { quiz: true } : { move: 'hold' }));
    this.root.querySelectorAll<HTMLElement>('[data-move]').forEach((b) => b.addEventListener('click', () => this.begin(b.dataset.move as Move)));
    this.root.querySelectorAll<HTMLElement>('[data-is]').forEach((b) => b.addEventListener('click', () => this.guess(b.dataset.is as Kind)));
    this.on('.next', 'click', () => {
      this.deal();
      this.sync();
    });
    const wave = () => {
      this.begin('buzz');
    };
    this.onRange('hz', (v) => {
      this.hz = log(HZ, v);
      wave();
    });
    this.onRange('um', (v) => {
      this.um = log(UM, v);
      wave();
    });
    const cv = this.$('.c-skin') as HTMLCanvasElement;
    const at = (e: PointerEvent): Goal => {
      const r = cv.getBoundingClientRect();
      return { x: Math.max(-3.7, Math.min(3.7, (((e.clientX - r.left) / r.width) * W - W / 2) / MM)), d: Math.max(-0.9, Math.min(DEEPEST, (((e.clientY - r.top) / r.height) * H - TOP) / MM)) };
    };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      this.grab = true;
      this.byHand(at(e));
    });
    cv.addEventListener('pointermove', (e) => this.grab && this.byHand(at(e)));
    for (const ev of ['pointerup', 'pointercancel'] as const)
      cv.addEventListener(ev, () => {
        if (!this.grab) return;
        this.grab = false;
        this.byHand({ x: this.aim.x, d: -0.35 });
      });
    cv.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      this.byHand({ x: Math.max(-3.6, Math.min(3.6, this.aim.x + d[0])), d: Math.max(-0.35, Math.min(DEEPEST, this.aim.d + d[1])) });
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-rows') as HTMLCanvasElement], 'Four receptors in the skin', 'skin.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.quiz ? 'quiz' : this.move === 'buzz' ? (this.hz < 90 ? 'bug' : 'buzz') : this.move === 'hold' || !this.move ? 'start' : this.move }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.enter(SKIN_PRESETS[name] ?? SKIN_PRESETS.start);
  }
  reset(): void {
    this.enter(this.quiz ? { quiz: true } : { move: 'hold' });
  }
  stepOnce(): void {
    this.advance(0.05);
  }
  private enter(p: Preset) {
    this.quiz = !!p.quiz;
    if (p.hz) this.hz = p.hz;
    if (p.um) this.um = p.um;
    this.move = p.move ?? null;
    if (this.quiz) this.deal();
    this.wipe();
    this.pause();
    this.sync();
    // A move that was asked for by the link starts by itself after a moment
    if (this.move && this.move !== 'hold') this.begin(this.move);
  }
  private deal() {
    const all = RECEPTORS.map((r) => r.id).filter((k) => k !== this.last);
    this.secret = all[Math.floor(Math.random() * all.length)];
    this.last = this.secret;
    this.solved = null;
    this.wrong.clear();
    this.tried = 0;
    this.wipe();
  }
  private wipe() {
    this.s = still();
    this.spikes = [];
    this.track = [];
    this.rest = 0;
    this.quiet = 0;
    this.aim = { x: 0, d: -0.35 };
    this.glow = RECEPTORS.map(() => 0);
    this.due = RECEPTORS.map(() => 0.5);
  }
  private begin(m: Move) {
    unlockAudio();
    this.move = m;
    this.tried++;
    this.wipe();
    this.play();
    this.sync();
  }
  private byHand(g: Goal) {
    if (this.move || (!this.playing && this.quiet > 0)) {
      unlockAudio();
      this.move = null;
      this.tried++;
      this.wipe();
    }
    this.aim = g;
    this.quiet = 0;
    if (!this.playing) this.play();
    this.sync();
  }
  protected tick(dt: number): void {
    this.advance(dt);
  }
  private advance(dt: number) {
    this.rest += dt;
    let heard = -1;
    while (this.rest >= DT) {
      this.rest -= DT;
      const goal = this.move ? script(this.move, this.s.t, this.hz, this.um) : this.aim;
      this.s = step(this.s, goal, DT);
      RECEPTORS.forEach((r, i) => {
        this.due[i] -= rate(r, this.s) * DT;
        if (this.due[i] > 0) return;
        // Regular when it hums with a vibration, a little irregular otherwise
        this.due[i] = this.s.hz ? 1 : 0.75 + 0.5 * this.noise();
        this.spikes.push({ t: this.s.t, row: i });
        this.glow[i] = 1;
        if (!this.quiz || r.id === this.secret) heard = i;
      });
      if (!this.track.length || this.s.t - this.track[this.track.length - 1].t > 0.012) this.track.push({ t: this.s.t, d: Math.max(0, this.s.d), pull: this.s.pull, buzz: this.s.hz > 0 });
    }
    this.glow = this.glow.map((g) => g * Math.exp(-dt / 0.09));
    if (heard >= 0 && soundOn()) click(this.quiz ? 1 : 0.7 + heard * 0.25, 0.2);
    const old = this.s.t - SPAN - 0.5;
    if (this.spikes.length && this.spikes[0].t < old) this.spikes = this.spikes.filter((x) => x.t > old);
    if (this.track.length && this.track[0].t < old) this.track = this.track.filter((x) => x.t > old);
    if (this.move ? this.s.t >= LONG[this.move] : this.s.d <= 0 && this.aim.d <= 0 && !this.grab) this.quiet += dt;
    else if (!this.move) this.quiet = this.s.calm > 4 && !this.grab ? this.quiet + dt : 0;
    if (this.quiet > (this.move ? 0 : 1)) {
      this.quiet = 1;
      this.pause();
      this.sync();
    }
  }
  private guess(k: Kind) {
    if (this.solved || this.wrong.has(k)) return;
    if (k === this.secret) {
      this.solved = k;
      this.tally.found++;
      if (!this.wrong.size) this.tally.first++;
    } else this.wrong.add(k);
    this.sync();
  }

  private sync() {
    this.setRadio('mode', this.quiz ? 'quiz' : 'free');
    this.root.querySelectorAll<HTMLElement>('[data-move]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.move === this.move)));
    this.$('.waves').hidden = this.move !== 'buzz';
    this.$('.waves').style.display = this.move === 'buzz' ? '' : 'none';
    this.setRange('hz', unlog(HZ, this.hz), `${show(this.hz)} per second`);
    this.setRange('um', unlog(UM, this.um), `${show(this.um)} µm`);
    this.$('.guess').hidden = !this.quiz;
    this.$('.guess').style.display = this.quiz ? '' : 'none';
    this.root.querySelectorAll<HTMLButtonElement>('[data-is]').forEach((b) => {
      const k = b.dataset.is as Kind;
      b.classList.toggle('no', this.wrong.has(k));
      b.classList.toggle('yes', this.solved === k);
      b.disabled = !this.tried;
    });
    this.$('.next').hidden = !this.solved;
    this.text('.tally', this.tally.found ? `${this.tally.found} found, ${this.tally.first} at the first try` : '');
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const n = RECEPTORS.map((r, i) => `${r.name} ${this.spikes.filter((x) => x.row === i).length}`).join(', ');
    this.$('.c-rows').setAttribute('aria-label', this.quiz ? `The spikes of one unknown fibre: ${this.spikes.filter((x) => RECEPTORS[x.row].id === this.secret).length} so far.` : `Above, what the skin gets. Below, the spikes of the four receptors. Number of spikes: ${n}.`);
    this.render();
  }
  private words(): string {
    if (this.quiz) {
      if (this.solved)
        return {
          meissner: '<strong>Yes, Meissner.</strong> Quick to adapt, a small field near the surface, and fond of stroking and of slow flutter.',
          merkel: '<strong>Yes, Merkel.</strong> Slow to adapt, with a small field. As long as you press just above it, it goes on.',
          ruffini: '<strong>Yes, Ruffini.</strong> Slow to adapt, and it wakes up when the skin is pulled.',
          pacini: '<strong>Yes, the Pacinian corpuscle.</strong> Quick to adapt, deep, and it hears a fast vibration from nearly everywhere.',
        }[this.solved];
      if (this.wrong.size) return '<strong>No.</strong> Press and hold: does it go on, or does it stop? Then try to stretch or to vibrate.';
      return this.tried ? '<strong>Four suspects, one line of spikes.</strong> Try more tools, or say which one it is.' : '<strong>Your electrode is in one fibre of a nerve in the arm.</strong> It comes from one of the four receptors. Use the tools to find out which one it is.';
    }
    if (this.move === 'buzz') {
      const f = feels(this.hz, this.um);
      const who = RECEPTORS.filter((r) => f.includes(r.id)).map((r) => (r.id === 'pacini' ? 'the Pacinian corpuscle' : r.name));
      const list = who.length > 1 ? `${who.slice(0, -1).join(', ')} and ${who[who.length - 1]}` : who[0];
      return `<strong>${show(this.hz)} waves per second, ${show(this.um)} µm.</strong> This is ${size(this.um)}. ${who.length ? `${who.length === 1 ? 'Only ' : ''}${list} ${who.length === 1 ? 'notices' : 'notice'} it.` : 'Nobody notices it. You would not feel anything.'}`;
    }
    if (this.move === 'hold' && !this.spikes.length && !this.playing) return '<strong>Four kinds of receptors in one patch of fingertip.</strong> Take the probe with the pointer and press it into the skin, slowly and quickly. Or begin with “Press and hold”.';
    if (this.move) return SAYS[this.move];
    return this.aim.d > 0 || this.s.d > 0 || this.grab ? '<strong>It is your hand now.</strong> Go down slowly, then quickly. Hold still. Then pull to the side.' : 'Press again, more slowly this time. Who does not notice?';
  }

  protected render(): void {
    const cv = this.$('.c-skin') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    this.drawSkin(cv);
    this.drawRows(this.$('.c-rows') as HTMLCanvasElement);
  }
  private drawSkin(cv: HTMLCanvasElement) {
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / W;
    c.save();
    c.scale(z, z);
    const { s } = this;
    const press = Math.max(0, s.d) * MM;
    const cx = px(s.x);
    // Everything in the skin moves with the probe: down below it, and sideways when it is pulled
    const bend = (x: number, y: number): [number, number] => {
      const q = Math.max(0, y - TOP);
      const dx = (x - cx) / 62;
      return [x + s.pull * MM * 0.6 * Math.exp(-(((x - cx) / 130) ** 2)) * Math.exp(-q / 190), y + press * Math.exp(-(Math.abs(dx) ** 2.6)) * Math.exp(-q / 210)];
    };
    c.fillStyle = '#dbe6ec';
    c.fillRect(0, 0, W, H);
    const layer = (y: (x: number) => number, col: string) => {
      c.beginPath();
      c.moveTo(-10, H + 10);
      for (let x = -10; x <= W + 10; x += 5) c.lineTo(...bend(x, y(x)));
      c.lineTo(W + 10, H + 10);
      c.closePath();
      c.fillStyle = col;
      c.fill();
    };
    const RIDGE = (2 * Math.PI) / 40;
    layer((x) => TOP - 3 - 4 * Math.cos(x * RIDGE), '#f3dcc2');
    layer((x) => TOP + 20 - 2 * Math.cos(x * RIDGE), '#e2a885');
    layer((x) => TOP + 52 + 13 * Math.cos(x * RIDGE), '#efc1ae');
    // Collagen
    c.strokeStyle = 'rgba(190, 110, 96, 0.28)';
    c.lineWidth = 2;
    for (let k = 0; k < 7; k++) {
      c.beginPath();
      for (let x = -10; x <= W + 10; x += 12) {
        const p = bend(x, TOP + 88 + k * 20 + 7 * Math.sin(x / 46 + k * 1.9));
        if (x < 0) c.moveTo(...p);
        else c.lineTo(...p);
      }
      c.stroke();
    }
    // Fat
    const r = rng(5);
    layer((x) => TOP + 238 + 9 * Math.sin(x / 60), '#f0cf88');
    c.strokeStyle = 'rgba(190, 140, 60, 0.45)';
    for (let i = 0; i < 44; i++) {
      c.beginPath();
      c.arc((i % 15) * 42 + (Math.floor(i / 15) % 2) * 21, TOP + 268 + Math.floor(i / 15) * 38, 17 + r() * 4, 0, 7);
      c.stroke();
    }
    const hide = this.quiz && !this.solved;
    RECEPTORS.forEach((_, i) => this.drawReceptor(c, i, bend, hide, z));
    // The probe
    const shake = s.hz ? Math.sin(performance.now() / 14) * Math.max(1, Math.min(6, 1.4 * Math.log2(1 + s.um))) * (this.reducedMotion ? 0 : 1) : 0;
    const y = TOP - 6 + s.d * MM + shake;
    c.fillStyle = '#5b6678';
    roundRect(c, cx - 26, y - 420, 52, 420, 26);
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRect(c, cx - 17, y - 410, 9, 390, 4);
    c.fill();
    if (s.hz) {
      c.strokeStyle = '#5b6678';
      c.lineWidth = 2.5;
      for (const m of [-1, 1])
        for (const q of [0, 1]) {
          c.beginPath();
          c.arc(cx + m * (34 + q * 10), y - 44, 13, m > 0 ? -0.7 : Math.PI - 0.7, m > 0 ? 0.7 : Math.PI + 0.7);
          c.stroke();
        }
    }
    c.restore();
  }
  private drawReceptor(c: CanvasRenderingContext2D, i: number, bend: (x: number, y: number) => [number, number], hide: boolean, z: number) {
    const k = RECEPTORS[i];
    const lit = hide ? 0 : this.glow[i];
    const dark = { meissner: '#8a5200', merkel: '#1f5f96', ruffini: '#1b6f57', pacini: '#94346a' }[k.id];
    const [x, y] = bend(px(k.x), TOP + k.deep * MM);
    // The axon leaves at the bottom
    const out = px(k.x);
    c.strokeStyle = dark;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y);
    c.bezierCurveTo(x, y + 60, out, H - 90, out, H - 28);
    c.stroke();
    c.save();
    c.translate(x, y);
    if (lit > 0.03) {
      const g = c.createRadialGradient(0, 0, 4, 0, 0, 62);
      g.addColorStop(0, `rgba(255, 246, 170, ${0.95 * lit})`);
      g.addColorStop(1, 'rgba(255, 246, 170, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 62, 0, 7);
      c.fill();
    }
    c.strokeStyle = dark;
    c.fillStyle = k.color;
    c.lineWidth = 2;
    if (k.id === 'meissner') {
      // A stack of flat cells with the fibre winding between them
      c.beginPath();
      c.ellipse(0, -8, 11, 21, 0, 0, 7);
      c.fill();
      c.stroke();
      c.beginPath();
      for (let q = 0; q < 6; q++) {
        c.moveTo(-9 + Math.abs(q - 2.5), -21 + q * 5.6);
        c.lineTo(9 - Math.abs(q - 2.5), -19 + q * 5.6);
      }
      c.stroke();
    } else if (k.id === 'merkel') {
      // Discs below some round cells
      for (const q of [-17, 0, 17]) {
        c.beginPath();
        c.ellipse(q, -10, 7.5, 6.5, 0, 0, 7);
        c.fill();
        c.stroke();
        c.beginPath();
        c.moveTo(q - 7, -1);
        c.lineTo(q + 7, -1);
        c.moveTo(q, -1);
        c.quadraticCurveTo(q * 0.8, 8, 0, 12);
        c.stroke();
      }
    } else if (k.id === 'ruffini') {
      // A long spindle, spread between the fibres of the skin
      const long = 46 + 16 * Math.abs(this.s.pull);
      c.beginPath();
      c.ellipse(0, 0, long, 11, 0.06, 0, 7);
      c.fill();
      c.stroke();
      c.beginPath();
      for (const q of [-0.6, -0.2, 0.2, 0.6]) {
        c.moveTo(0, 0);
        c.quadraticCurveTo(long * q * 0.6, -7, long * q * 1.2, 4 * Math.sin(q * 9));
      }
      c.moveTo(-long, -2);
      c.lineTo(-long - 16, -7);
      c.moveTo(long, 2);
      c.lineTo(long + 16, 7);
      c.stroke();
    } else {
      for (let q = 5; q >= 1; q--) {
        c.beginPath();
        c.ellipse(0, 0, 7 + q * 7.5, 4 + q * 5, 0, 0, 7);
        if (q === 5) c.fill();
        c.stroke();
      }
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-9, 0);
      c.lineTo(9, 0);
      c.stroke();
    }
    c.restore();
    const fs = Math.max(15, 11.5 / z);
    c.font = `600 ${fs}px system-ui, sans-serif`;
    c.textAlign = 'center';
    const label = k.name;
    const lw = c.measureText(label).width + 14;
    const lx = Math.max(lw / 2 + 4, Math.min(W - lw / 2 - 4, out + (z < 0.8 ? { meissner: -18, merkel: 18, ruffini: -36, pacini: 36 }[k.id] : 0)));
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    roundRect(c, lx - lw / 2, H - 30, lw, 26, 8);
    c.fill();
    c.fillStyle = dark;
    c.fillText(label, lx, H - 11);
    c.textAlign = 'left';
  }
  private drawRows(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const fs = Math.max(11.5, Math.min(14, w / 36));
    const [l, r] = [8, w - 8];
    const t0 = Math.max(0, this.s.t - SPAN);
    const x = (t: number) => l + ((t - t0) / SPAN) * (r - l);
    const top = fs * 1.6 + 5;
    const mid = h * 0.3;
    c.font = `500 ${fs}px system-ui, sans-serif`;
    c.fillStyle = pal.text;
    c.fillText('What the skin gets', l, fs + 5);
    c.strokeStyle = pal.border;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(l, mid);
    c.lineTo(r, mid);
    c.stroke();
    // Vibration as a band, then the pressure, then the pull
    c.fillStyle = withAlpha(pal.accent, 0.35);
    this.track.forEach((p, i) => {
      const n = this.track[i + 1];
      if (p.buzz && n) c.fillRect(x(p.t), mid - p.d * (mid - top) - 9, x(n.t) - x(p.t) + 0.6, 18);
    });
    const line = (f: (p: { d: number; pull: number }) => number, col: string, dash: number[]) => {
      c.strokeStyle = col;
      c.setLineDash(dash);
      c.lineWidth = 2.2;
      c.beginPath();
      this.track.forEach((p, i) => (i ? c.lineTo(x(p.t), mid - f(p) * (mid - top)) : c.moveTo(x(p.t), mid - f(p) * (mid - top))));
      c.stroke();
      c.setLineDash([]);
    };
    line((p) => p.d, pal.accent, []);
    if (this.track.some((p) => Math.abs(p.pull) > 0.03)) {
      line((p) => Math.abs(p.pull), pal.muted, [5, 4]);
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText('dashed: pulled sideways', r, fs + 5);
      c.textAlign = 'left';
    }
    const rows = this.quiz && !this.solved ? [RECEPTORS.findIndex((k) => k.id === this.secret)] : this.quiz ? [RECEPTORS.findIndex((k) => k.id === this.solved)] : RECEPTORS.map((_, i) => i);
    const first = mid + 6;
    const tall = Math.min((h - first - 6) / rows.length, 90);
    rows.forEach((i, n) => {
      const k = RECEPTORS[i];
      const y0 = first + n * tall;
      c.fillStyle = pal.text;
      const known = !this.quiz || this.solved;
      c.fillText(known ? k.name : 'The unknown fibre', l, y0 + fs + 3);
      if (known) {
        const lw = c.measureText(k.name).width;
        c.fillStyle = pal.muted;
        c.fillText(k.fast ? '  adapts quickly' : '  adapts slowly', l + lw, y0 + fs + 3);
      }
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(l, y0 + tall - 3);
      c.lineTo(r, y0 + tall - 3);
      c.stroke();
      c.strokeStyle = known ? k.color : pal.accent;
      c.lineWidth = 1.7;
      c.beginPath();
      for (const p of this.spikes)
        if (p.row === i && p.t >= t0) {
          c.moveTo(x(p.t), y0 + fs + 9);
          c.lineTo(x(p.t), y0 + tall - 4);
        }
      c.stroke();
    });
    if (this.s.t > 0) {
      c.strokeStyle = pal.muted;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x(this.s.t), top);
      c.lineTo(x(this.s.t), h - 4);
      c.stroke();
    }
  }
}

if (!customElements.get('nc-press-the-skin')) customElements.define('nc-press-the-skin', PressTheSkinElement);
