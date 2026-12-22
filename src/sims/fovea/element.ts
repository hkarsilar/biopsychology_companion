import { SimElement } from '../shared/sim-element';
import { blur } from '../shared/blur';
import { click } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { clamp, footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { bathers, HIGH, paintBath, WIDE, type Bather } from './scene';
import { chart, density, detail, DISC } from './model';

/**
 * <nc-fovea>: an eye that is only sharp in the middle has to jump from place to place to find something.
 * A second view tests the student's own eyes with letters around a cross.
 *
 * Attributes: preset (start | real | memory | letters | same), lab-href.
 */

type Mode = 'bath' | 'letters';
export const FOVEA_PRESETS: Record<string, { mode: Mode; gain: number; keep: boolean; grow: boolean }> = {
  start: { mode: 'bath', gain: 10, keep: false, grow: true },
  real: { mode: 'bath', gain: 1, keep: false, grow: true },
  memory: { mode: 'bath', gain: 10, keep: true, grow: true },
  letters: { mode: 'letters', gain: 10, keep: false, grow: true },
  same: { mode: 'letters', gain: 10, keep: false, grow: false },
};
/** Blurred copies of the scene, as radius in degrees */
const LEVELS = [0, 0.05, 0.12, 0.25, 0.5, 0.95];

export class FoveaElement extends SimElement {
  private mode: Mode = 'bath';
  private gain = 10;
  private keep = false;
  private grow = true;
  private seed = 1;
  private all: Bather[] = [];
  private gaze: [number, number] = [WIDE / 2, HIGH / 2];
  private path: [number, number][] = [];
  private found = false;
  private wait = 0;
  private e = 10;
  private copies: HTMLCanvasElement[] = [];
  private masks: HTMLCanvasElement[] = [];
  private stamped = 0;
  private temp = document.createElement('canvas');
  private r = rng(4);
  private drawn = '';

  protected build(): void {
    this.html(`
      <style>
        .c-main { aspect-ratio: ${WIDE} / ${HIGH}; cursor: crosshair; touch-action: manipulation; } .c-dens { aspect-ratio: 3.4; } .main { margin-top: 0.8rem; } .say { min-height: 5.2em; margin: 0.8rem 0; }
        .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 0.6rem 1.4rem; align-items: start; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; } .key i { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; margin: 0 0.3em 0 0; } .key { font-size: 0.85em; margin: 0.4rem 0 0; }
        @container (max-width: 680px) { .low { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The sharp window', 'Only a spot as large as your thumbnail at arm’s length is really sharp.', transport({ step: 'One look', reset: 'New bath' }))}
        ${seg('mode', 'What do you look at?', [['bath', 'Find the strawberry'], ['letters', 'Letters for your own eyes']])}
        <figure class="main"><canvas class="c-main" role="img" tabindex="0"></canvas><figcaption class="cap"></figcaption></figure>
        <div class="caption say" aria-live="polite"></div>
        <div class="low">
          <div>
            <div class="for-bath">${seg('gain', 'How strongly we show the blur', [['10', 'Ten times too much'], ['1', 'As much as in your eye']])}<div style="height:0.6rem"></div>${toggle('keep', 'Keep what the eye has seen', 'The way your brain does it')}</div>
            <div class="for-letters">${seg('grow', 'How large are the letters?', [['1', 'Growing outwards'], ['0', 'All the same']])}</div>
          </div>
          <div><h4>Receptors, from the centre outwards</h4><canvas class="c-dens" role="img"></canvas><p class="key"><i style="background:#ffd166"></i>cones &nbsp; <i style="background:#8fa3cc"></i>rods, per mm²</p>${slider('ecc', 'Distance from the centre of your gaze', 0, 60, 1)}<p class="key num"></p></div>
        </div>
        ${footer([['←↑↓→', 'move the eye'], ['Space', 'let the eye search'], ['S', 'one look'], ['R', 'new bath']])}
      </div>`);
    this.wireTransport();
    this.onRadio('mode', (v) => ((this.mode = v as Mode), this.pause(), this.sync()));
    this.onRadio('gain', (v) => ((this.gain = Number(v)), this.restamp(), this.sync()));
    this.onRadio('grow', (v) => ((this.grow = v === '1'), this.sync()));
    this.on('.keep', 'change', (e) => ((this.keep = (e.target as HTMLInputElement).checked), this.restamp(), this.sync()));
    this.onRange('ecc', (v) => ((this.e = v), this.sync()));
    const cv = this.$('.c-main') as HTMLCanvasElement;
    cv.addEventListener('click', (ev) => {
      if (this.mode !== 'bath') return;
      const b = cv.getBoundingClientRect();
      this.pause();
      this.jump(((ev.clientX - b.left) / b.width) * WIDE, ((ev.clientY - b.top) / b.height) * HIGH);
    });
    cv.addEventListener('keydown', (ev) => {
      const d = { ArrowLeft: [-2.5, 0], ArrowRight: [2.5, 0], ArrowUp: [0, -2.5], ArrowDown: [0, 2.5] }[ev.key];
      if (!d || this.mode !== 'bath') return;
      ev.preventDefault();
      this.pause();
      this.jump(this.gaze[0] + d[0], this.gaze[1] + d[1]);
    });
    this.on('.png', 'click', () => this.savePng([cv], 'The sharp window', 'fovea.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'letters' ? (this.grow ? 'letters' : 'same') : this.keep ? 'memory' : this.gain === 1 ? 'real' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  applyPreset(name: string): void {
    const p = FOVEA_PRESETS[name] ?? FOVEA_PRESETS.start;
    Object.assign(this, p);
    this.fresh();
  }
  reset(): void {
    this.seed++;
    this.fresh();
  }
  private fresh() {
    this.pause();
    this.all = bathers(this.seed);
    this.copies = [];
    this.gaze = [WIDE / 2, HIGH / 2];
    this.path = [[...this.gaze]];
    this.found = false;
    this.restamp();
    this.sync();
  }
  private restamp() {
    this.masks = [];
    this.stamped = 0;
  }

  private get berry(): Bather {
    return this.all.find((b) => b.hat === 'berry')!;
  }
  /** Eyes do not glide. They jump. */
  private jump(x: number, y: number) {
    this.gaze = [clamp(x, 0.3, WIDE - 0.3), clamp(y, 0.3, HIGH - 0.3)];
    this.path.push([...this.gaze]);
    if (!this.found && Math.hypot(this.gaze[0] - this.berry.x, this.gaze[1] - this.berry.y + 0.5) < 1.5) {
      this.found = true;
      this.pause();
      if (soundOn()) click(1.6);
    }
    this.sync();
  }
  stepOnce(): void {
    if (this.mode !== 'bath') return;
    if (this.found) return;
    // The next look goes to a head that nobody has looked at yet, not too far away
    const near = this.all
      .filter((b) => !this.path.some((p) => Math.hypot(p[0] - b.x, p[1] - b.y) < 1.7))
      .map((b) => ({ b, d: Math.hypot(b.x - this.gaze[0], b.y - this.gaze[1]) + this.r() * 5 }))
      .sort((a, b) => a.d - b.d)[0]?.b ?? this.berry;
    this.jump(near.x + (this.r() - 0.5) * 0.6, near.y - 0.4 + (this.r() - 0.5) * 0.5);
  }
  play(): void {
    if (this.mode !== 'bath') this.mode = 'bath';
    if (this.found) this.reset();
    this.wait = 0.2;
    super.play();
    this.sync();
  }
  protected tick(dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.reducedMotion ? 0.9 : 0.36;
    this.stepOnce();
  }

  private sync() {
    const bath = this.mode === 'bath';
    this.setRadio('mode', this.mode);
    this.setRadio('gain', String(this.gain));
    this.setRadio('grow', this.grow ? '1' : '0');
    this.setChecked('keep', this.keep);
    this.setRange('ecc', this.e, `${this.e}°`);
    this.$('.for-bath').hidden = !bath;
    this.$('.for-letters').hidden = bath;
    for (const b of ['.play', '.step']) (this.$(b) as HTMLButtonElement).disabled = !bath;
    const n = this.path.length - 1;
    let s: string;
    if (!bath) {
      s = this.grow
        ? '<strong>Look only at the cross.</strong> Can you read the letters without looking at them? Inside, they are tiny, outside, they are large, and all of them are about equally hard. This is how quickly your eyes get worse.'
        : '<strong>Look only at the cross.</strong> All letters are of the same size now. How far out can you still read them? No cheating: your eye wants to jump there.';
    } else if (this.found) s = `<strong>There it is, after ${n} look${n === 1 ? '' : 's'}.</strong> ${n > 3 ? `Your eyes make about three jumps per second. This would have taken them ${(n * 0.33).toFixed(0)} second${n > 4 ? 's' : ''}.` : 'That was quick!'}`;
    else if (n === 0) s = `<strong>One of these fifty has a strawberry on its head. Which one?</strong> This eye sees only its centre sharply. Click where it should look next, or press Play and let it search by itself.`;
    else s = `<strong>${n} look${n === 1 ? '' : 's'}.</strong> ${this.keep ? 'Every look adds a sharp spot. In your head, it feels as if the whole picture were sharp all the time.' : this.gain === 1 ? 'Here the blur is as weak as in your own eye. Look where the ring is: do you notice that the rest is worse? Now look at the edge.' : 'Outside the ring, you can guess where the heads are, but not what is on them. That is exactly what you need to know for the next jump.'}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.text('.cap', bath ? 'The picture is 30° wide, like a screen at arm’s length. The ring is the fovea, 2° wide.' : 'Sit at arm’s length and close one eye if you like.');
    this.$('.c-main').setAttribute('aria-label', bath ? `Fifty capybaras in a hot spring. The eye looks at ${Math.round((this.gaze[0] / WIDE) * 100)} percent from the left and ${Math.round((this.gaze[1] / HIGH) * 100)} percent from the top. ${this.found ? 'It has found the strawberry.' : 'It has not found the strawberry yet.'}` : `Letters in circles around a cross. ${this.grow ? 'They get larger towards the outside.' : 'All have the same size.'}`);
    this.$('.c-dens').setAttribute('aria-label', 'Two curves. The cones stand in a high and narrow peak in the centre, where there are no rods. The rods are most numerous at about 18 degrees on both sides. At 15 degrees on the side of the nose, there is neither.');
    const d = density(this.e);
    const mm = (600 * Math.tan(((detail(this.e) * 5) / 60) * (Math.PI / 180))).toFixed(1);
    this.text('.num', `Here: ${Math.round(d.cones / 100) * 100} cones and ${Math.round(d.rods / 1000) * 1000} rods per mm². The smallest letter you can read at arm’s length: about ${mm} mm.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    // Between two jumps, nothing changes
    const key = [this.mode, this.seed, this.path.length, this.gain, this.keep, this.grow, this.e, this.found, cv.offsetWidth, document.documentElement.dataset.theme].join();
    if (key === this.drawn) return;
    this.drawn = key;
    if (this.mode === 'bath') this.drawBath(cv);
    else this.drawLetters(cv);
    this.drawDensity(this.$('.c-dens') as HTMLCanvasElement);
  }

  private drawBath(cv: HTMLCanvasElement) {
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const [pw, ph] = [cv.width, cv.height];
    if (!this.copies.length || this.copies[0].width !== pw) {
      const full = document.createElement('canvas');
      full.width = pw;
      full.height = ph;
      paintBath(full.getContext('2d')!, pw / WIDE, this.all);
      this.copies = [full];
      // Blurred pictures need few pixels
      const sw = 300;
      const sh = Math.round((sw * HIGH) / WIDE);
      const small = document.createElement('canvas');
      small.width = sw;
      small.height = sh;
      const sc = small.getContext('2d', { willReadFrequently: true })!;
      sc.imageSmoothingQuality = 'high';
      sc.drawImage(full, 0, 0, sw, sh);
      const img = sc.getImageData(0, 0, sw, sh);
      for (const r of LEVELS.slice(1)) {
        const k = document.createElement('canvas');
        k.width = sw;
        k.height = sh;
        k.getContext('2d')!.putImageData(blur(img, (r * sw) / WIDE), 0, 0);
        this.copies.push(k);
      }
      this.masks = [];
    }
    if (!this.masks.length) {
      this.masks = LEVELS.map(() => {
        const m = document.createElement('canvas');
        m.width = 480;
        m.height = Math.round((480 * HIGH) / WIDE);
        return m;
      });
      this.stamped = 0;
    }
    // How far out is each copy good enough? Blur radius in degrees = gain × (detail − 1) / 120
    const q = 480 / WIDE;
    const out = (r: number) => ((r * 120) / this.gain) * 2 + 1;
    const from = this.keep ? this.stamped : this.path.length - 1;
    this.masks.forEach((m, i) => {
      const mc = m.getContext('2d')!;
      if (!this.keep) mc.clearRect(0, 0, m.width, m.height);
      for (let j = from; j < this.path.length; j++) {
        const [x, y] = this.path[j];
        const R = out(LEVELS[i + 1] ?? 9);
        const g = mc.createRadialGradient(x * q, y * q, 0, x * q, y * q, R * q);
        const inner = Math.min(0.98, out(LEVELS[i]) / R);
        g.addColorStop(0, '#000');
        g.addColorStop(inner, '#000');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        mc.fillStyle = g;
        mc.fillRect(0, 0, m.width, m.height);
      }
    });
    this.stamped = this.path.length;
    const t = this.temp;
    if (t.width !== pw || t.height !== ph) {
      t.width = pw;
      t.height = ph;
    }
    const tc = t.getContext('2d')!;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.copies[LEVELS.length - 1], 0, 0, pw, ph);
    for (let i = LEVELS.length - 2; i >= 0; i--) {
      tc.globalCompositeOperation = 'copy';
      tc.drawImage(this.masks[i], 0, 0, pw, ph);
      tc.globalCompositeOperation = 'source-in';
      tc.drawImage(this.copies[i], 0, 0, pw, ph);
      c.drawImage(t, 0, 0);
    }
    c.restore();
    const k = w / WIDE;
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(40, 20, 90, 0.55)';
    c.beginPath();
    this.path.forEach(([x, y], i) => (i ? c.lineTo(x * k, y * k) : c.moveTo(x * k, y * k)));
    c.stroke();
    c.fillStyle = 'rgba(40, 20, 90, 0.7)';
    for (const [x, y] of this.path) {
      c.beginPath();
      c.arc(x * k, y * k, 2.5, 0, 7);
      c.fill();
    }
    c.lineWidth = 3;
    c.strokeStyle = this.found ? '#1f9d55' : '#6b2be0';
    c.beginPath();
    c.arc(this.gaze[0] * k, this.gaze[1] * k, k, 0, 7);
    c.stroke();
    if (this.found) {
      c.lineWidth = 4;
      c.beginPath();
      c.arc(this.berry.x * k, (this.berry.y - 0.3) * k, 1.9 * k, 0, 7);
      c.stroke();
    }
  }

  private drawLetters(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#f7f5ef';
    c.fillRect(0, 0, w, h);
    const k = w / WIDE;
    const list = chart(this.grow, HIGH / 2 - 0.1, 7, rng(11));
    c.fillStyle = '#1b2233';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const l of list) {
      // Capital letters are about 0.72 of the font size
      c.font = `700 ${(l.size * k) / 0.72}px Arial, sans-serif`;
      c.fillText(l.ch, w / 2 + l.x * k, h / 2 + l.y * k + l.size * k * 0.06);
    }
    c.strokeStyle = '#c2185b';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(w / 2 - 6, h / 2);
    c.lineTo(w / 2 + 6, h / 2);
    c.moveTo(w / 2, h / 2 - 6);
    c.lineTo(w / 2, h / 2 + 6);
    c.stroke();
  }

  private drawDensity(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border-strong', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const X = (e: number) => w * 0.5 + (e / 62) * w * 0.48;
    const Y = (d: number) => h - 20 - (d / 190000) * (h - 28);
    const area = (key: 'cones' | 'rods', col: string) => {
      c.beginPath();
      c.moveTo(X(-60), Y(0));
      for (let e = -60; e <= 60; e += 0.25) c.lineTo(X(e), Y(-e > DISC[0] && -e < DISC[1] ? 0 : density(e)[key]));
      c.lineTo(X(60), Y(0));
      c.fillStyle = withAlpha(col, key === 'rods' ? 0.45 : 0.9);
      c.fill();
    };
    area('rods', '#8fa3cc');
    area('cones', '#ffd166');
    c.strokeStyle = pal.accent;
    c.lineWidth = 2;
    for (const s of this.e ? [-1, 1] : [1]) {
      c.beginPath();
      c.moveTo(X(s * this.e), 4);
      c.lineTo(X(s * this.e), h - 18);
      c.stroke();
    }
    c.font = `600 11px ${pal.font}`;
    c.fillStyle = pal.muted;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    for (const e of [-40, -20, 0, 20, 40]) c.fillText(`${Math.abs(e)}°`, X(e), h - 9);
    c.fillStyle = pal.text;
    c.fillText('blind spot', X(-(DISC[0] + DISC[1]) / 2) - 4, 12);
    c.strokeStyle = pal.text;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(X(-15.2), 19);
    c.lineTo(X(-15.2), Y(20000));
    c.stroke();
  }
}

if (!customElements.get('nc-fovea')) customElements.define('nc-fovea', FoveaElement);
