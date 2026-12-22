import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect } from '../shared/canvas';
import { bold, clear, DESIGNS, firing, LENGTH, mess, SLOT, SLOTS, slots, TR } from './model';

/**
 * <nc-slow-echo>: decide when pictures appear, and see what the blood makes of it.
 *
 * Attributes: preset, on (slot numbers, separated by dots), noise, two, present, lab-href.
 */

type Design = keyof typeof DESIGNS;
export const ECHO_PRESETS: Record<string, { design: Design; noise?: boolean; two?: boolean }> = {
  start: { design: 'one' },
  pair: { design: 'pair' },
  even: { design: 'even', noise: true },
  blocks: { design: 'blocks', noise: true },
  random: { design: 'random', noise: true },
  first: { design: 'one', two: true },
};
const NAMES: [Design, string][] = [['one', 'One picture'], ['pair', 'Two pictures'], ['even', 'Even rhythm'], ['blocks', 'Blocks'], ['random', 'At random'], ['rush', 'All at once']];
const SPEED = 5;
const HI = 3.4;
const LO = -1.5;

export class SlowEchoElement extends SimElement {
  private shown: boolean[] = slots(DESIGNS.one);
  private noise = false;
  private two = false;
  private zoom = true;
  private t = 0;
  private cursor = 3;
  private y: number[] = [];
  private y2: number[] = [];
  private grain = mess(rng(23));
  private cells = Array.from({ length: 30 }, (_, i) => ({ x: i / 30, y: 0, u: 0 }));

  protected build(): void {
    const r = rng(8);
    for (const c of this.cells) {
      c.y = (r() * 2 - 1) * 0.72;
      c.u = r();
    }
    this.html(`
      <style>
        .designs { gap: 0.35rem; margin: 0 0 0.8rem; } .designs button { min-height: 2.2rem; padding: 0.2rem 0.75rem; }
        .main { display: grid; grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.6fr); gap: 0.9rem; align-items: start; }
        .c-vessel { aspect-ratio: 0.92; } .c-chart { aspect-ratio: 2.1; cursor: pointer; touch-action: pan-y; }
        .meter { display: grid; grid-template-columns: auto 1fr auto; gap: 0.7rem; align-items: center; margin: 0.9rem 0 0; font-weight: 600; font-size: 0.95em; } .meter .val { min-width: 6.5em; } .meter .bar { position: relative; height: 14px; border-radius: 7px; background: var(--surface-2); border: 1px solid var(--border); overflow: hidden; } .meter i { position: absolute; inset: 0 auto 0 0; background: var(--accent); } .meter u { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--text); left: 18.75%; }
        .say { min-height: 6em; margin-top: 0.8rem; }
        @container (max-width: 620px) { .meter { grid-template-columns: 1fr auto; } .meter span:first-child { grid-column: 1 / -1; } .main { grid-template-columns: minmax(0, 1fr); } .c-vessel { aspect-ratio: 1.9; } .c-chart { aspect-ratio: 1.35; } }
      </style>
      <div class="sim" part="sim">
        ${head('The slow echo', 'You decide when pictures appear. The scanner only sees the blood.', transport({ reset: 'Back to the first picture' }))}
        <div class="row designs">${NAMES.map(([k, t]) => `<button type="button" class="d-${k}">${t}</button>`).join('')}<button type="button" class="wipe">Clear</button></div>
        <div class="main">
          <figure><canvas class="c-vessel" role="img" aria-label="A nerve cell next to a small blood vessel. When the cell has fired, the vessel widens a few seconds later and fresh, bright blood rushes in."></canvas><figcaption class="cap"></figcaption></figure>
          <figure><canvas class="c-chart" tabindex="0" role="application" aria-label="Two minutes in the scanner. Upper row: click to add or remove a picture. With the keyboard: arrow left and right to move, Enter to add or remove. Below: the signal."></canvas><figcaption>Click into the upper row to add or remove a picture. Each square is two seconds.</figcaption></figure>
        </div>
        <div class="meter"><span>How clearly it stands out</span><span class="bar"><i></i><u></u></span><span class="val"></span></div>
        <div class="controls"><div>${toggle('noise', 'With the noise of a real scanner')}</div><div>${toggle('two', 'Add a second area', 'Its cells fire half a second later')}</div><div>${toggle('zoom', 'Look closer', 'Only the first 40 seconds')}</div></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'run'], ['← →', 'choose a square'], ['Enter', 'add or remove']])}
      </div>`);
    this.wireTransport();
    for (const [k] of NAMES) this.on(`.d-${k}`, 'click', () => {
        this.zoom = k === 'one' || k === 'pair';
        this.design(slots(DESIGNS[k]));
      });
    this.on('.wipe', 'click', () => this.design(slots([])));
    for (const k of ['noise', 'two', 'zoom'] as const)
      this.on(`.${k}`, 'change', (e) => {
        this[k] = (e.target as HTMLInputElement).checked;
        this.sync();
      });
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    let paint: boolean | null = null;
    const slotAt = (e: PointerEvent): number => {
      const r2 = cv.getBoundingClientRect();
      return clamp(Math.floor(((e.clientX - r2.left - PAD) / (r2.width - 2 * PAD)) * this.wide), 0, this.wide - 1);
    };
    cv.addEventListener('pointerdown', (e) => {
      const r2 = cv.getBoundingClientRect();
      if (e.clientY - r2.top > STRIP + 14) return;
      const k = slotAt(e);
      paint = !this.shown[k];
      cv.setPointerCapture(e.pointerId);
      this.put(k, paint);
    });
    cv.addEventListener('pointermove', (e) => {
      if (paint !== null) this.put(slotAt(e), paint);
    });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (paint = null));
    cv.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        this.cursor = clamp(this.cursor + (e.key === 'ArrowLeft' ? -1 : 1), 0, this.wide - 1);
        this.announce(`${this.cursor * SLOT} seconds, ${this.shown[this.cursor] ? 'picture' : 'empty'}`, true);
        this.render();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.put(this.cursor, !this.shown[this.cursor]);
      }
    });
    this.on('.png', 'click', () => this.savePng([cv], 'The slow echo', 'bold.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ on: this.shown.map((v, i) => (v ? i : -1)).filter((i) => i >= 0).join('.') || 'none', noise: this.noise, two: this.two }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('noise')) this.noise = this.getAttribute('noise') === '1';
    if (this.hasAttribute('two')) this.two = this.getAttribute('two') === '1';
    const list = this.getAttribute('on');
    if (list) {
      this.shown = slots(list.split('.').map(Number));
      this.zoom = false;
    }
    this.design(this.shown);
  }

  applyPreset(name: string): void {
    const p = ECHO_PRESETS[name] ?? ECHO_PRESETS.start;
    this.noise = !!p.noise;
    this.two = !!p.two;
    this.zoom = p.design === 'one' || p.design === 'pair';
    this.design(slots(DESIGNS[p.design]));
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}

  /** Slots in view */
  private get wide(): number {
    return this.zoom ? 20 : SLOTS;
  }
  private get span(): number {
    return this.wide * SLOT;
  }
  private design(list: boolean[]) {
    this.shown = [...list];
    this.pause();
    this.t = 0;
    this.sync();
  }
  private put(k: number, v: boolean) {
    this.cursor = k;
    if (this.shown[k] === v) return;
    this.shown[k] = v;
    this.sync();
  }
  play(): void {
    if (this.t >= this.span) this.t = 0;
    super.play();
    this.sync();
  }
  protected tick(dt: number): void {
    this.t = Math.min(this.span, this.t + dt * (this.zoom ? 3 : SPEED));
    const f = clamp(bold(this.shown, this.t) / 2.5, -0.3, 1);
    for (const c of this.cells) c.x = (c.x + dt * (0.13 + 0.3 * Math.max(-0.2, f))) % 1;
    if (this.t >= this.span) {
      this.pause();
      this.sync();
    }
  }

  private sync() {
    const on = this.shown;
    const n = on.filter(Boolean).length;
    this.setChecked('noise', this.noise);
    this.setChecked('two', this.two);
    this.setChecked('zoom', this.zoom);
    this.y = Array.from({ length: LENGTH * 2 + 1 }, (_, i) => bold(on, i / 2));
    // The second area: cells half a second later, but the vessel reacts faster
    this.y2 = this.y.map((_, i) => bold(on, i / 2, 0.5, 1.6) * 0.9);
    const c = clear(on);
    this.$('.meter i').style.width = `${clamp(c / 16, 0, 1) * 100}%`;
    this.text('.val', c < 3 ? 'not enough' : c < 7 ? 'just enough' : c < 11 ? 'good' : 'very good');
    const same = (k: Design) => on.every((v, i) => v === DESIGNS[k].includes(i));
    for (const [k] of NAMES) this.$(`.d-${k}`).setAttribute('aria-pressed', String(same(k)));
    let s: string;
    if (this.two && n) s = '<strong>Which area was first?</strong> In the scanner, the second area (green) is first. But its cells fired half a second <em>later</em>. Its vessels are just quicker. From blood alone, you cannot tell who started.';
    else if (!n) s = 'No pictures, no answer. Click into the upper row.';
    else if (same('one')) s = '<strong>One picture, for less than two seconds.</strong> The cells answer at once. The signal comes five seconds later, takes twelve seconds, and then even falls below the start.';
    else if (same('pair')) s = '<strong>Two pictures, two answers of the cells.</strong> But in the blood there is only one hill. The second answer hides in the first.';
    else if (same('even')) s = '<strong>Twenty pictures, and nearly nothing to see.</strong> The signal goes up once and stays there. The scanner cannot tell this from a slow drift. It needs differences.';
    else if (same('blocks')) s = '<strong>Twenty pictures in four blocks.</strong> The answers pile up, and then the signal has time to come down again. This is the classic design. But what will the person think after the third block?';
    else if (same('random')) s = '<strong>Twenty pictures at random moments.</strong> Not quite as clear as blocks. But nobody can guess what comes next, and you can look at each picture alone.';
    else if (same('rush')) s = '<strong>Everything at once.</strong> One big hill. It could also be a cough, or the machine that warms up.';
    else s = `<strong>${n} picture${n === 1 ? '' : 's'}.</strong> ${c < 3 ? 'You would not trust this signal.' : c < 11 ? 'It stands out from the noise. Can you do better with the same number of pictures?' : 'A clear signal.'}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    if (!cv.offsetWidth || !this.y.length) return;
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const light = document.documentElement.dataset.theme === 'light';
    const RED = light ? '#c8372d' : '#ff7a68';
    const GREEN = light ? '#0c7a55' : '#4fd6a0';
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const span = this.span;
    const X = (s: number) => PAD + (s / span) * (w - 2 * PAD);
    const top = STRIP + 34;
    const bot = h - 24;
    const Y = (v: number) => bot - ((clamp(v, LO, HI) - LO) / (HI - LO)) * (bot - top);
    ctx.font = `600 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.fillText('pictures, and the answer of the cells', PAD, 11);
    const sw = (w - 2 * PAD) / this.wide;
    for (let k = 0; k < this.wide; k++) {
      const x = PAD + k * sw;
      ctx.fillStyle = this.shown[k] ? pal.accent : pal.surface;
      ctx.fillRect(x + 0.5, 22, sw - 1, STRIP - 22);
      if (this.root.activeElement === cv && k === this.cursor) {
        ctx.strokeStyle = pal.text;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, 20, sw, STRIP - 18);
      }
    }
    ctx.fillStyle = pal.muted;
    ctx.fillText('the signal in the scanner', PAD, STRIP + 18);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let v = -1; v <= 3; v++) {
      ctx.moveTo(PAD, Y(v));
      ctx.lineTo(w - PAD, Y(v));
    }
    const mark = span > 60 ? 20 : 5;
    for (let s = 0; s <= span; s += mark) {
      ctx.moveTo(X(s), Y(LO));
      ctx.lineTo(X(s), Y(LO) + 4);
    }
    ctx.stroke();
    ctx.fillText('+2%', PAD + 2, Y(2) - 8);
    ctx.fillText('0', PAD + 2, Y(0) - 8);
    ctx.textAlign = 'center';
    for (let s = mark; s <= span - mark; s += mark) ctx.fillText(`${s} s`, X(s), h - 9);
    const running = this.playing || (this.t > 0 && this.t < span);
    const end = running ? this.t : span;
    const curve = (y: number[], c: string, wide: number, faint = false) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = wide;
      ctx.globalAlpha = faint ? 0.35 : 1;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < y.length && i / 2 <= end; i++) ctx.lineTo(X(i / 2), Y(y[i]));
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    curve(this.y, RED, 3, this.noise);
    if (this.two) curve(this.y2, GREEN, 3, this.noise);
    if (this.noise) {
      const m = this.grain;
      ctx.strokeStyle = ctx.fillStyle = RED;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < m.length && i * TR <= end; i++) ctx.lineTo(X(i * TR), Y(this.y[i * TR * 2] + m[i]));
      ctx.stroke();
      for (let i = 0; i < m.length && i * TR <= end; i++) {
        ctx.beginPath();
        ctx.arc(X(i * TR), Y(this.y[i * TR * 2] + m[i]), 2.6, 0, 7);
        ctx.fill();
      }
    }
    if (running) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(X(this.t), 18);
      ctx.lineTo(X(this.t), bot);
      ctx.stroke();
    }
    this.vessel(pal);
  }

  private vessel(pal: { font: string }) {
    const cv = this.$('.c-vessel') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    // Before a run, the cell rests
    const t = this.t;
    const fire = this.t > 0 && firing(this.shown, t);
    const f = clamp(bold(this.shown, t) / 2.5, -0.25, 1);
    ctx.fillStyle = '#1b1420';
    ctx.fillRect(0, 0, w, h);
    const r = rng(5);
    ctx.strokeStyle = 'rgba(214, 170, 190, 0.13)';
    ctx.lineWidth = 2;
    for (let q = 0; q < 26; q++) {
      const [x, y] = [r() * w, r() * h];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60, x + (r() - 0.5) * 120, y + (r() - 0.5) * 120);
      ctx.stroke();
    }
    // The vessel
    const cy = h * 0.72;
    const half = Math.min(h * 0.2, 46) * (0.72 + 0.42 * Math.max(0, f));
    ctx.fillStyle = '#6d2430';
    ctx.beginPath();
    ctx.moveTo(0, cy - half - 6);
    for (let q = 0; q <= 20; q++) ctx.lineTo((q / 20) * w, cy - half - 6 + Math.sin(q * 0.9) * 2);
    for (let q = 20; q >= 0; q--) ctx.lineTo((q / 20) * w, cy + half + 6 + Math.sin(q * 0.7) * 2);
    ctx.fill();
    ctx.fillStyle = '#3a1119';
    ctx.fillRect(0, cy - half, w, 2 * half);
    // Bright: with oxygen. Dark: without. More fresh blood comes than the cells use.
    const dark = clamp(0.5 - 0.38 * f, 0.1, 0.6);
    const size = Math.min(w, h * 1.3) * 0.036;
    for (const c of this.cells) {
      const blue = c.u < dark;
      const x = c.x * (w + 40) - 20;
      const y = cy + c.y * half;
      ctx.fillStyle = blue ? '#7b5aa8' : '#ff4d3d';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 1.15, size * 0.8, 0.3, 0, 7);
      ctx.fill();
      ctx.fillStyle = blue ? '#5f4388' : '#d42f25';
      ctx.beginPath();
      ctx.ellipse(x, y, size * 0.5, size * 0.32, 0.3, 0, 7);
      ctx.fill();
    }
    // The nerve cell
    const nx = w * 0.5;
    const ny = h * 0.27;
    const s = Math.min(w * 0.11, h * 0.13);
    const glow = fire ? '#ffd34d' : '#8fa3c9';
    if (fire) {
      ctx.fillStyle = 'rgba(255, 211, 77, 0.22)';
      ctx.beginPath();
      ctx.arc(nx, ny, s * 2.1, 0, 7);
      ctx.fill();
    }
    ctx.strokeStyle = glow;
    ctx.lineWidth = s * 0.17;
    ctx.lineCap = 'round';
    const arm = (x: number, y: number, x2: number, y2: number) => {
      ctx.beginPath();
      ctx.moveTo(nx + x * s, ny + y * s);
      ctx.quadraticCurveTo(nx + ((x + x2) / 2) * s, ny + ((y + y2) / 2 - 0.15) * s, nx + x2 * s, ny + y2 * s);
      ctx.stroke();
    };
    arm(0, -0.6, 0.1, -1.75);
    arm(-0.5, 0.35, -1.7, 0.75);
    arm(0.5, 0.35, 1.7, 0.7);
    arm(0.05, -1.2, 0.8, -1.7);
    arm(0.05, -1.1, -0.7, -1.6);
    ctx.lineWidth = s * 0.1;
    arm(0, 0.5, 0.05, 1.5);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(nx, ny - s * 0.95);
    ctx.lineTo(nx + s * 0.75, ny + s * 0.55);
    ctx.quadraticCurveTo(nx, ny + s * 0.85, nx - s * 0.75, ny + s * 0.55);
    ctx.fill();
    ctx.fillStyle = '#2b2233';
    ctx.beginPath();
    ctx.arc(nx, ny + s * 0.1, s * 0.22, 0, 7);
    ctx.fill();
    ctx.lineCap = 'butt';
    ctx.font = `600 12px ${pal.font}`;
    const tag = fire ? 'the cell fires' : f > 0.12 ? 'fresh blood rushes in' : f < -0.03 ? 'a little less than before' : 'at rest';
    const tw = ctx.measureText(tag).width + 14;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    roundRect(ctx, 6, h - 26, tw, 20, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(tag, 13, h - 15.5);
    this.text('.cap', `${Math.floor(t)} seconds. Bright cells carry oxygen, dark ones have given it away.`);
  }
}
/** Space at both sides of the chart, and the lower edge of the row of pictures */
const PAD = 12;
const STRIP = 58;

if (!customElements.get('nc-slow-echo')) customElements.define('nc-slow-echo', SlowEchoElement);
