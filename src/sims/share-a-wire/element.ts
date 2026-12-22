import { SimElement } from '../shared/sim-element';
import { footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { curve, LIGHT, look, POOLS, report, SIDE, type Light } from './model';

/**
 * <nc-share-a-wire>: who is out there in the dark? Decide how many receptors share one ganglion cell.
 *
 * Attributes: preset (start | day | moon | star | guess), light, share (receptors per ganglion cell, one side), lab-href.
 */

type Who = 'capybara' | 'jaguar' | 'owl' | 'rabbit';
const WHO: Record<Who, string> = { capybara: 'A capybara', jaguar: 'A jaguar', owl: 'An owl', rabbit: 'A rabbit' };
const LIGHTS: [Light, string][] = [['star', 'Starlight'], ['moon', 'Moonlight'], ['lamp', 'Street lamp'], ['day', 'Daylight']];
export const SHARE_PRESETS: Record<string, { light: Light; n: number; who: Who }> = {
  start: { light: 'moon', n: 1, who: 'capybara' },
  day: { light: 'day', n: 1, who: 'owl' },
  moon: { light: 'moon', n: 4, who: 'rabbit' },
  star: { light: 'star', n: 1, who: 'jaguar' },
};

const SHAPES: Record<Who, string[]> = {
  capybara: ['M14 52 C14 38 30 34 46 34 C56 34 60 32 64 27 C66 21 72 22 73 26 C82 27 87 33 88 40 C89 47 82 50 74 50 C71 54 71 58 69 62 L69 78 L62 78 L61 66 L32 67 L32 78 L24 78 L23 66 C17 64 14 59 14 52 Z'],
  jaguar: ['M10 24 C4 32 8 44 18 46 L22 44 C34 40 50 42 62 40 C64 34 68 30 74 29 L75 25 L79 28 L84 26 L85 31 C90 34 90 41 86 45 C82 48 76 48 72 50 C72 56 70 60 69 64 L73 76 L67 77 L61 62 L58 58 L34 59 L32 66 L36 76 L30 77 L24 66 L20 76 L14 76 L18 58 C17 54 17 52 17 50 C4 48 -1 32 7 22 Z'],
  owl: ['M34 24 L39 14 L44 21 L52 21 L57 14 L62 24 C68 34 68 58 60 70 L54 74 L55 82 L51 82 L49 75 L47 75 L45 82 L41 82 L42 74 L36 70 C28 58 28 34 34 24 Z', 'M8 82 L88 79 L88 85 L8 88 Z'],
  rabbit: ['M58 34 C52 22 50 8 55 7 C60 7 62 18 63 28 C65 16 69 5 74 7 C78 10 74 24 69 34 C76 37 80 42 78 47 C76 51 70 52 66 53 C66 62 64 68 62 74 L70 78 L50 79 L46 74 C38 79 26 79 20 74 C13 77 8 72 11 67 C14 63 17 64 18 64 C18 50 32 44 46 45 C52 45 56 42 57 39 Z'],
};

export class ShareAWireElement extends SimElement {
  private light: Light = 'moon';
  private n = 1;
  private who: Who = 'capybara';
  private scene: Float32Array = new Float32Array(SIDE * SIDE);
  private caught: Float32Array = new Float32Array(SIDE * SIDE);
  private rep: Float32Array = new Float32Array(SIDE * SIDE);
  private fits: number[] = [];
  private r = rng(7);
  private wait = 0;
  private answer: Who | null = null;
  private right = 0;
  private total = 0;
  private paints = [0, 1].map(() => document.createElement('canvas'));

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.8rem; margin: 0.8rem 0; } .c-rec, .c-gan, .c-fit { aspect-ratio: 1; } canvas.px { image-rendering: pixelated; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; }
        .c-wire { aspect-ratio: 7; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem 1.2rem; } .guess { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.8rem 0; align-items: center; } .say { min-height: 5.2em; margin: 0; }
        @container (max-width: 680px) { .main { grid-template-columns: 1fr 1fr; } .main figure:last-child { grid-column: 1 / -1; } .c-fit { aspect-ratio: 2; } .two { grid-template-columns: minmax(0, 1fr); } .c-wire { aspect-ratio: 4; } }
      </style>
      <div class="sim" part="sim">
        ${head('Who is out there?', 'Something stands in the grass. Build a retina that can tell you what.', transport({ step: 'One look', reset: 'Start again' }))}
        <div class="two">
          <div><h4>How much light is there?</h4>${seg('light', 'How much light is there?', LIGHTS)}</div>
          <div><h4>How many receptors share one ganglion cell?</h4>${seg('n', 'How many receptors share one ganglion cell?', POOLS.map((n) => [String(n), String(n * n)] as [string, string]))}</div>
        </div>
        <div class="main">
          <figure><h4>What the receptors catch</h4><canvas class="c-rec px" role="img"></canvas><figcaption>9,216 receptors, one look. Bright: more photons.</figcaption></figure>
          <figure><h4>What the ganglion cells tell the brain</h4><canvas class="c-gan px" role="img"></canvas><figcaption class="cap"></figcaption></figure>
          <figure><h4>How much gets through</h4><canvas class="c-fit" role="img"></canvas><figcaption>For this light, with 1 to 256 receptors per ganglion cell.</figcaption></figure>
        </div>
        <figure><canvas class="c-wire" role="img"></canvas><figcaption>Sixteen receptors from one row. Each ganglion cell also listens to the rows above and below.</figcaption></figure>
        <div class="guess" role="group" aria-label="Who is it?"><strong>Who is it?</strong>${Object.entries(WHO).map(([k, v]) => `<button type="button" class="w-${k}">${v}</button>`).join('')}<button type="button" class="next primary">Another night</button></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'keep looking'], ['S', 'one look'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('light', (v) => ((this.light = v as Light), this.fresh()));
    this.onRadio('n', (v) => ((this.n = Number(v)), this.see(false), this.sync()));
    for (const k of Object.keys(WHO) as Who[]) this.on(`.w-${k}`, 'click', () => this.guess(k));
    this.on('.next', 'click', () => this.night());
    this.on('.png', 'click', () => this.savePng([this.$('.c-rec'), this.$('.c-gan')] as HTMLCanvasElement[], 'Who is out there?', 'share-a-wire.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ light: this.light, share: this.n }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const l = this.getAttribute('light') as Light;
    if (l in LIGHT) this.light = l;
    const n = this.numAttr('share', 1, 16, this.n);
    if (POOLS.includes(n)) this.n = n;
    this.fresh();
  }

  applyPreset(name: string): void {
    const p = SHARE_PRESETS[name] ?? SHARE_PRESETS.start;
    this.light = p.light;
    this.n = p.n;
    this.who = p.who;
    this.answer = null;
    this.r = rng(7);
    this.paintScene(false);
    this.fresh();
  }
  reset(): void {
    this.right = this.total = 0;
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  private night() {
    const all = (Object.keys(WHO) as Who[]).filter((k) => k !== this.who);
    this.who = all[Math.floor(Math.random() * all.length)];
    this.answer = null;
    this.paintScene(Math.random() < 0.5);
    this.fresh();
  }
  private guess(k: Who) {
    if (this.answer) return;
    this.answer = k;
    this.total++;
    if (k === this.who) this.right++;
    this.sync();
  }
  private paintScene(flip: boolean) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = SIDE;
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = '#222';
    c.fillRect(0, 0, SIDE, SIDE);
    c.save();
    if (flip) {
      c.translate(SIDE, 0);
      c.scale(-1, 1);
    }
    c.fillStyle = '#f2f2f2';
    for (const d of SHAPES[this.who]) c.fill(new Path2D(d));
    c.restore();
    c.strokeStyle = '#383838';
    const g = rng(21);
    for (let i = 0; i < 70; i++) {
      const x = g() * SIDE;
      const y = 74 + g() * 24;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (g() - 0.5) * 4, y - 5 - g() * 5);
      c.stroke();
    }
    const d = c.getImageData(0, 0, SIDE, SIDE).data;
    for (let i = 0; i < this.scene.length; i++) this.scene[i] = d[i * 4] / 255;
  }
  private fresh() {
    this.fits = curve(this.scene, LIGHT[this.light], rng(5));
    this.see(true);
    this.sync();
  }
  private see(again: boolean) {
    if (again) this.caught = look(this.scene, LIGHT[this.light], this.r);
    this.rep = report(this.caught, this.n, LIGHT[this.light]);
  }
  stepOnce(): void {
    this.see(true);
  }
  protected tick(dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.reducedMotion ? 1 : 0.12;
    this.see(true);
  }

  private sync() {
    this.setRadio('light', this.light);
    this.setRadio('n', String(this.n));
    const cells = (SIDE / this.n) ** 2;
    this.text('.cap', `${cells.toLocaleString('en')} ganglion cells, each with ${this.n * this.n} receptor${this.n > 1 ? 's' : ''}.`);
    const i = POOLS.indexOf(this.n);
    const best = this.fits.indexOf(Math.max(...this.fits));
    const pct = Math.round(this.fits[i] * 100);
    let s: string;
    if (this.answer) {
      s = `<strong>${this.answer === this.who ? 'Right!' : 'No.'} It was ${WHO[this.who].toLowerCase()}.</strong> ${this.right} of ${this.total} right so far. ${this.light === 'star' ? 'By starlight, this is all that a retina can do.' : 'Now try a darker night.'}`;
    } else if (pct < 15) s = '<strong>Nothing.</strong> Photons do arrive, but hardly any ganglion cell gets the three that it needs before it speaks up. What could they do together?';
    else if (i === best) s = `<strong>This is as good as it gets in this light.</strong> ${this.n === 1 ? 'There are photons for everybody, so every receptor can have a line of its own.' : 'More sharing would blur the picture, less would leave it to chance.'}`;
    else if (i < best) s = '<strong>Grainy.</strong> Each ganglion cell has caught too few photons, so chance plays a large part. Let more receptors share.';
    else s = '<strong>Coarse.</strong> There is more than enough light, but everything in one square becomes a single number. Which detail do you miss?';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    for (const k of Object.keys(WHO) as Who[]) {
      const b = this.$(`.w-${k}`) as HTMLButtonElement;
      b.classList.toggle('right', this.answer !== null && k === this.who);
      b.setAttribute('aria-pressed', String(this.answer === k));
    }
    this.$('.c-rec').setAttribute('aria-label', 'Single photons on a square of receptors.');
    this.$('.c-gan').setAttribute('aria-label', `The report of ${cells} ganglion cells. ${pct} percent of the picture gets through.`);
    this.$('.c-fit').setAttribute('aria-label', `How much gets through: ${POOLS.map((n, j) => `${n * n} receptors, ${Math.round(this.fits[j] * 100)} percent`).join('; ')}.`);
    this.$('.c-wire').setAttribute('aria-label', `Sixteen receptors in a line. ${this.n === 1 ? 'Each has its own ganglion cell.' : `Every ${this.n} next to each other share one ganglion cell.`}`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-rec') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const L = LIGHT[this.light];
    this.pixels(0, cv, SIDE, (i) => Math.min(1, this.caught[i] / Math.max(1.6, L * 1.1)));
    this.pixels(1, this.$('.c-gan') as HTMLCanvasElement, SIDE / this.n, (i) => Math.min(1, this.rep[i]));
    this.drawWire(this.$('.c-wire') as HTMLCanvasElement);
    this.drawFit(this.$('.c-fit') as HTMLCanvasElement);
  }

  private pixels(k: number, cv: HTMLCanvasElement, m: number, f: (i: number) => number) {
    const small = this.paints[k];
    if (small.width !== m) small.width = small.height = m;
    const sc = small.getContext('2d')!;
    const img = sc.createImageData(m, m);
    for (let i = 0; i < m * m; i++) {
      const v = f(i);
      img.data[i * 4] = 12 + v * 235;
      img.data[i * 4 + 1] = 16 + v * 232;
      img.data[i * 4 + 2] = 34 + v * 190;
      img.data[i * 4 + 3] = 255;
    }
    sc.putImageData(img, 0, 0);
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.drawImage(small, 0, 0, w, h);
  }

  private drawWire(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const N = 16;
    const row = 50;
    const x0 = w < 560 ? 16 : 190;
    const X = (i: number) => x0 + ((i + 0.5) / N) * (w - x0 - 16);
    const yr = h - 22;
    const yg = 24;
    const L = LIGHT[this.light];
    const got = Array.from({ length: N }, (_, i) => this.caught[row * SIDE + 24 + i]);
    for (let g = 0; g < N / this.n; g++) {
      const mid = X(g * this.n + (this.n - 1) / 2);
      const m = SIDE / this.n;
      const v = Math.min(1, this.rep[Math.floor(row / this.n) * m + Math.floor((24 + g * this.n) / this.n)]);
      for (let i = 0; i < this.n; i++) {
        const x = X(g * this.n + i);
        const on = Math.min(1, got[g * this.n + i] / Math.max(1, L));
        c.strokeStyle = withAlpha(pal.muted, 0.35 + on * 0.65);
        c.lineWidth = 1 + on * 1.5;
        c.beginPath();
        c.moveTo(x, yr - 12);
        c.bezierCurveTo(x, (yr + yg) / 2, mid, (yr + yg) / 2, mid, yg);
        c.stroke();
      }
      c.fillStyle = v > 0 ? '#c9a2ff' : pal.bg;
      c.strokeStyle = '#a477e6';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(mid, yg, 6 + 7 * v, 0, 7);
      c.fill();
      c.stroke();
    }
    for (let i = 0; i < N; i++) {
      c.fillStyle = got[i] ? '#ffd166' : pal.bg;
      c.strokeStyle = '#b98a2e';
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(X(i) - 5, yr - 13, 10, 24, 5);
      c.fill();
      c.stroke();
    }
    if (x0 > 100) {
      c.font = `600 12.5px ${pal.font}`;
      c.fillStyle = pal.muted;
      c.textBaseline = 'middle';
      c.fillText('ganglion cells', 14, yg);
      c.fillText('receptors that caught light', 14, yr);
    }
  }

  private drawFit(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border-strong', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const X = (i: number) => 34 + ((i + 0.5) / POOLS.length) * (w - 46);
    const Y = (v: number) => h - 28 - v * (h - 46);
    c.font = `600 11.5px ${pal.font}`;
    c.textBaseline = 'middle';
    c.fillStyle = pal.muted;
    c.textAlign = 'right';
    c.strokeStyle = pal.line;
    c.lineWidth = 1;
    for (const v of [0, 0.5, 1]) {
      c.fillText(`${v * 100}%`, 34, Y(v));
      c.beginPath();
      c.moveTo(40, Y(v));
      c.lineTo(w - 6, Y(v));
      c.stroke();
    }
    c.textAlign = 'center';
    const bw = ((w - 46) / POOLS.length) * 0.62;
    this.fits.forEach((v, i) => {
      const on = POOLS[i] === this.n;
      c.fillStyle = on ? pal.accent : withAlpha(pal.muted, 0.45);
      c.beginPath();
      c.roundRect(X(i) - bw / 2, Y(v), bw, Math.max(1, Y(0) - Y(v)), [5, 5, 0, 0]);
      c.fill();
      c.fillStyle = on ? pal.text : pal.muted;
      c.fillText(String(POOLS[i] ** 2), X(i), h - 13);
    });
  }
}

if (!customElements.get('nc-share-a-wire')) customElements.define('nc-share-a-wire', ShareAWireElement);
