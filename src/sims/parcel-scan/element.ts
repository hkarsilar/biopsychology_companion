import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, roundRect } from '../shared/canvas';
import { BrainVolume } from '../shared/brain/volume';
import { HeadSlice } from '../shared/brain/head-slice';
import { angles, N, sharpen, smear } from '../shared/tomo';
import { cake, capybara, dolls, paint, Scanner } from './model';

/**
 * <nc-parcel-scan>: shadows from many sides become a picture of the inside.
 *
 * Attributes: preset, thing (a | b | c | head), n (number of shadows), filter (0 or 1), present, lab-href.
 */

export const PARCEL_PRESETS: Record<string, { thing: Thing; n: number; filter?: boolean }> = {
  start: { thing: 'a', n: 1 },
  few: { thing: 'a', n: 6 },
  dolls: { thing: 'b', n: 1 },
  blur: { thing: 'c', n: 180, filter: false },
  head: { thing: 'head', n: 1 },
};
type Thing = 'a' | 'b' | 'c' | 'head';
const COUNTS = [1, 2, 3, 4, 6, 9, 12, 18, 30, 45, 60, 90, 180];
interface Case {
  name: string;
  ask: string;
  options: string[];
  right: number;
  yes: string;
  /** Darkest and brightest value of the picture */
  lo: number;
  hi: number;
}
const CASES: Record<Thing, Case> = {
  a: { name: 'Parcel A', ask: 'What is in it?', options: ['A teapot', 'A capybara', 'A shoe', 'A small car'], right: 1, yes: 'A capybara, with an orange on its head.', lo: 0, hi: 0.95 },
  b: { name: 'Parcel B', ask: 'What is in it?', options: ['One solid doll', 'Two dolls, one inside the other', 'Three dolls inside each other', 'A bottle'], right: 2, yes: 'Three dolls. In one shadow they all lie on top of each other.', lo: 0, hi: 0.9 },
  c: { name: 'Parcel C', ask: 'What is in the cake?', options: ['Only raisins', 'A spoon', 'A ring', 'A key'], right: 3, yes: 'A key, sent to a prison. The guards have a scanner.', lo: 0, hi: 1.25 },
  head: { name: 'A head', ask: 'Do you see a bleeding?', options: ['No', 'Yes, on the right side of the picture', 'Yes, on the left side of the picture'], right: 1, yes: 'It lies on the right side of the picture. That is the left side of the person, because you look at the slice from the feet.', lo: 0.12, hi: 0.72 },
};

export class ParcelScanElement extends SimElement {
  private thing: Thing = 'a';
  private n = 1;
  private filter = true;
  private open = false;
  private picked = -1;
  private at = 0;
  private scanners = new Map<Thing, Scanner>();
  private sum = new Float32Array(N * N);
  private done = 0;
  private pic = document.createElement('canvas');
  private inside = document.createElement('canvas');
  private dirty = true;
  private loading = false;

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.4rem; align-items: end; margin-bottom: 0.7rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; align-items: start; }
        .c-gantry, .c-pic { aspect-ratio: 1; } .c-sino { aspect-ratio: 6; margin-top: 0.8rem; }
        .guess { margin-top: 0.8rem; } .guess p { margin: 0 0 0.4rem; font-weight: 700; } .guess .row { margin-top: 0; } .say { min-height: 4.6em; margin-top: 0.8rem; }
        .guess button.right { border-color: var(--good); background: color-mix(in srgb, var(--good) 15%, transparent); } .guess button.wrong { border-color: var(--bad); }
        @container (max-width: 560px) { .main { grid-template-columns: 1fr; } .c-sino { aspect-ratio: 3.5; } }
      </style>
      <div class="sim" part="sim">
        ${head('What is in the parcel?', 'Do not open it. Take shadows from many sides and let the computer draw the inside.', transport({ reset: 'Close it and start again' }))}
        <div class="bar">${seg('thing', 'What lies in the scanner', (Object.keys(CASES) as Thing[]).map((k) => [k, CASES[k].name]))}</div>
        <div class="main">
          <figure><canvas class="c-gantry" role="img" aria-label="The scanner: an X-ray source turns around the parcel, and a row of detectors measures the shadow"></canvas><figcaption>The X-ray source turns. Opposite, the shadow: high where a lot is in the way.</figcaption></figure>
          <figure><canvas class="c-pic" role="img" aria-label="The picture that the computer makes from the shadows"></canvas><figcaption>What the computer makes of it</figcaption></figure>
        </div>
        <figure><canvas class="c-sino" role="img" aria-label="All shadows, one column for each direction"></canvas><figcaption>All shadows, one column for each direction. This is everything the computer knows.</figcaption></figure>
        <div class="controls"><div>${slider('n', 'How many shadows?', 0, COUNTS.length - 1, 1)}</div><div>${toggle('filter', 'Sharpen each shadow first', 'Every real scanner does this')}${toggle('open', 'Open it')}</div></div>
        <div class="guess"><p></p><div class="row opts"></div></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'scan'], ['M', 'more shadows'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ m: () => this.setN(COUNTS[Math.min(COUNTS.length - 1, COUNTS.indexOf(this.n) + 1)]) });
    this.onRadio('thing', (v) => this.load(v as Thing, 1));
    this.onRange('n', (v) => this.setN(COUNTS[v]));
    this.on('.filter', 'change', (e) => {
      this.filter = (e.target as HTMLInputElement).checked;
      this.setN(this.n);
    });
    this.on('.open', 'change', (e) => {
      this.open = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-gantry') as HTMLCanvasElement, this.$('.c-pic') as HTMLCanvasElement], `${CASES[this.thing].name}, ${this.n} shadows`, 'parcel.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ thing: this.thing, n: this.n, filter: this.filter ? null : 0 }));
    for (const c of [this.pic, this.inside]) c.width = c.height = N;
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (['thing', 'n', 'filter'].some((k) => this.hasAttribute(k))) {
      this.filter = this.getAttribute('filter') !== '0';
      const t = this.getAttribute('thing') as Thing;
      const want = this.numAttr('n', 1, 180, this.n);
      this.load(t in CASES ? t : this.thing, COUNTS.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)));
    }
  }

  applyPreset(name: string): void {
    const p = PARCEL_PRESETS[name] ?? PARCEL_PRESETS.start;
    this.filter = p.filter ?? true;
    this.load(p.thing, p.n);
  }
  reset(): void {
    this.filter = true;
    this.load(this.thing, 1);
  }
  stepOnce(): void {}

  private load(t: Thing, n: number) {
    this.thing = t;
    this.open = false;
    this.picked = -1;
    this.setRadio('thing', t);
    const c = CASES[t];
    this.text('.guess p', c.ask);
    this.$('.opts').innerHTML = c.options.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('');
    this.root.querySelectorAll<HTMLButtonElement>('.opts button').forEach((b) =>
      b.addEventListener('click', () => {
        this.picked = Number(b.dataset.i);
        if (this.picked === c.right) this.open = true;
        this.sync();
      }),
    );
    if (!this.scanners.has(t)) {
      if (t === 'head') void this.loadHead();
      else this.scanners.set(t, new Scanner(paint({ a: capybara, b: dolls, c: cake }[t])));
    }
    this.setN(n);
  }
  private async loadHead() {
    if (this.loading) return;
    this.loading = true;
    try {
      const vol = await BrainVolume.load();
      const s = new HeadSlice(vol, 22, [{ tissue: 'blood', at: [-75, -4, 24], size: [19, 44, 34], push: 9 }]);
      const v = s.look({ fluid: 0.24, grey: 0.43, white: 0.37, skull: 1.5, scalp: 0.3, blood: 0.66, swelling: 0.3, fresh: 0.37, scar: 0.2, tumour: 0.45, patch: 0.36 });
      const img = new Float32Array(N * N);
      const k = 226 / N;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          let sum = 0;
          for (let q = 0; q < 4; q++) {
            const x = Math.floor((i + (q % 2) * 0.5 + 0.25) * k - (226 - s.w) / 2);
            const y = Math.floor((j + (q >> 1) * 0.5 + 0.25) * k - (226 - s.h) / 2);
            if (x >= 0 && y >= 0 && x < s.w && y < s.h) sum += v[y * s.w + x];
          }
          img[j * N + i] = sum / 4;
        }
      this.scanners.set('head', new Scanner(img));
      this.setN(this.n);
    } catch {
      this.$('.say').innerHTML = 'The head could not be loaded. Check your connection and reload the page.';
    }
    this.loading = false;
  }

  private setN(n: number) {
    this.n = n;
    this.pause();
    const s = this.scanners.get(this.thing);
    const list = angles(n);
    this.at = list[list.length - 1];
    this.done = n;
    if (s) s.picture(list, this.filter, this.sum);
    else this.sum.fill(0);
    this.dirty = true;
    this.sync();
  }
  play(): void {
    if (!this.scanners.get(this.thing)) return;
    if (this.n < 3) {
      // One shadow is no round trip
      this.n = 180;
    }
    if (this.done >= this.n) {
      this.done = 0;
      this.sum.fill(0);
    }
    super.play();
    this.sync();
  }
  protected tick(dt: number): void {
    const s = this.scanners.get(this.thing);
    if (!s) return;
    const list = angles(this.n);
    const secs = this.reducedMotion ? 1.2 : Math.min(6, 1.5 + this.n / 30);
    let todo = Math.max(1, Math.round((dt / secs) * this.n));
    if (this.n < 30) {
      this.wait += dt;
      if (this.wait < secs / this.n) return;
      this.wait = 0;
      todo = 1;
    }
    while (todo-- > 0 && this.done < this.n) {
      const d = list[this.done++];
      const p = s.shadow(d);
      smear(this.sum, this.filter ? sharpen(p) : p, d);
      this.at = d;
    }
    this.dirty = true;
    if (this.done >= this.n) this.setN(this.n);
  }
  private wait = 0;

  private sync() {
    const c = CASES[this.thing];
    this.setRange('n', COUNTS.indexOf(this.n), String(this.n));
    this.setChecked('filter', this.filter);
    this.setChecked('open', this.open);
    this.root.querySelectorAll('.opts button').forEach((b, i) => {
      b.classList.toggle('right', this.picked >= 0 && i === c.right && this.picked === c.right);
      b.classList.toggle('wrong', i === this.picked && i !== c.right);
    });
    const shadows = `${this.n} shadow${this.n > 1 ? 's' : ''}`;
    let s: string;
    if (this.playing) s = '<strong>Scanning.</strong> Every new shadow is smeared back over the picture, along the way it came.';
    else if (this.picked === c.right) s = `<strong>Yes. ${c.yes}</strong> You needed ${shadows}.${this.n > 30 && this.thing !== 'head' ? ' Could you do it with fewer?' : ''}`;
    else if (this.picked >= 0) s = '<strong>No.</strong> Take more shadows and look again.';
    else if (this.thing === 'head' && !this.scanners.get('head')) s = 'Loading the head…';
    else if (!this.filter && this.n > 12) s = '<strong>Only smeared, not sharpened.</strong> Everything is there, but under a fog: each shadow also leaves something where nothing was.';
    else if (this.n === 1) s = '<strong>One shadow is an ordinary X-ray.</strong> You know how much is in the way of each ray, but not at which depth. The computer can only spread it along the whole way.';
    else if (this.n < 6) s = `<strong>${shadows}.</strong> Where the smears cross, something may be. Or not.`;
    else if (this.n < 30) s = `<strong>${shadows}.</strong> The outline is there. The rays around it are not real: they come from the missing directions.`;
    else s = `<strong>${shadows}.</strong> ${this.thing === 'head' ? 'White: bone. Dark: fluid. Fresh blood is brighter than the brain.' : 'Now you can see inside without opening anything.'}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  private fill(cv: HTMLCanvasElement, v: Float32Array, lo: number, hi: number, k: number) {
    const ctx = cv.getContext('2d')!;
    const im = ctx.createImageData(N, N);
    for (let q = 0; q < v.length; q++) {
      const g = clamp(((v[q] * k - lo) / (hi - lo)) * 255, 0, 255);
      im.data[q * 4] = im.data[q * 4 + 1] = im.data[q * 4 + 2] = g;
      im.data[q * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const c = CASES[this.thing];
    const s = this.scanners.get(this.thing);
    const cv = this.$('.c-gantry') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const RAY = '#f0a13a';
    if (this.dirty) {
      // While it runs, the sum still has to be scaled by what has been done
      const k = this.playing ? (this.filter ? Math.PI / this.done : 0.5 / this.done) : 1;
      const top = this.filter ? c.hi : c.hi * 0.72;
      this.fill(this.pic, this.sum, this.filter ? c.lo : 0, this.n === 1 && !this.playing ? top * 1.4 : top, Number.isFinite(k) ? k : 0);
      if (s) this.fill(this.inside, s.img, c.lo, c.hi, 1);
      this.dirty = false;
    }
    // The picture
    {
      const p = this.$('.c-pic') as HTMLCanvasElement;
      const { w, h } = fitCanvas(p);
      const ctx = p.getContext('2d')!;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.pic, 0, 0, w, h);
      ctx.font = `600 12px ${pal.font}`;
      const tag = (t: string, right = false) => {
        const tw = ctx.measureText(t).width + 12;
        const x = right ? w - tw - 6 : 6;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
        ctx.fillRect(x, 6, tw, 20);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(t, x + 6, 16.5);
      };
      tag(this.thing === 'head' ? 'right side of the person' : `${this.playing ? this.done : this.n} of 180 directions`);
      if (this.thing === 'head') tag('left side', true);
    }
    // The scanner
    {
      const { w, h } = fitCanvas(cv);
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);
      const [cx, cy] = [w / 2, h / 2];
      const R = w * 0.29;
      ctx.lineWidth = w * 0.13;
      ctx.strokeStyle = pal.surface;
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.415, 0, 7);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = pal.line;
      for (const r of [0.35, 0.48]) {
        ctx.beginPath();
        ctx.arc(cx, cy, w * r, 0, 7);
        ctx.stroke();
      }
      // The parcel, open or closed
      if (this.open && s) {
        ctx.save();
        if (this.thing !== 'head') {
          ctx.fillStyle = '#8a6238';
          roundRect(ctx, cx - R * 0.74, cy - R * 0.74, R * 1.48, R * 1.48, 6);
          ctx.fill();
        }
        ctx.beginPath();
        if (this.thing === 'head') ctx.arc(cx, cy, R, 0, 7);
        else roundRect(ctx, cx - R * 0.7, cy - R * 0.7, R * 1.4, R * 1.4, 4);
        ctx.clip();
        const q = this.thing === 'head' ? 1 : 0.7;
        ctx.drawImage(this.inside, cx - R * q, cy - R * q, 2 * R * q, 2 * R * q);
        ctx.restore();
      } else if (this.thing === 'head') {
        ctx.fillStyle = '#d9a184';
        ctx.beginPath();
        ctx.ellipse(cx, cy + R * 0.02, R * 0.72, R * 0.88, 0, 0, 7);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.12, cy - R * 0.82);
        ctx.lineTo(cx, cy - R * 1.02);
        ctx.lineTo(cx + R * 0.12, cy - R * 0.82);
        ctx.fill();
      } else {
        const b = R * 0.7;
        ctx.fillStyle = '#b98a55';
        roundRect(ctx, cx - b, cy - b, 2 * b, 2 * b, 6);
        ctx.fill();
        ctx.fillStyle = '#7c56d6';
        ctx.fillRect(cx - R * 0.07, cy - b, R * 0.14, 2 * b);
        ctx.fillRect(cx - b, cy - R * 0.07, 2 * b, R * 0.14);
        for (const g of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(cx + g * R * 0.17, cy - R * 0.05, R * 0.19, R * 0.1, g * 0.5, 0, 7);
          ctx.fill();
        }
        ctx.fillStyle = '#9a7be6';
        ctx.beginPath();
        ctx.arc(cx, cy, R * 0.08, 0, 7);
        ctx.fill();
      }
      // Source, rays, detectors. At 0 degrees the source is above.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((-this.at * Math.PI) / 180);
      const far = w * 0.345;
      ctx.strokeStyle = RAY;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.2;
      for (let q = 0; q < 13; q++) {
        const x = (-1 + (q + 0.5) / 6.5) * R;
        ctx.beginPath();
        ctx.moveTo(x, -far * 1.02);
        ctx.lineTo(x, far * 0.98);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = RAY;
      roundRect(ctx, -R, -w * 0.43, 2 * R, w * 0.065, 5);
      ctx.fill();
      ctx.fillStyle = pal.line;
      ctx.fillRect(-R, far, 2 * R, 3);
      if (s) {
        const p = s.shadow(this.at);
        const top = this.thing === 'head' ? 1.1 : 0.9;
        ctx.fillStyle = pal.text;
        ctx.beginPath();
        ctx.moveTo(-R, far + 3);
        for (let q = 0; q < N; q++) ctx.lineTo((-1 + (2 * (q + 0.5)) / N) * R, far + 3 + Math.min(1.15, p[q] / top) * w * 0.095);
        ctx.lineTo(R, far + 3);
        ctx.fill();
      }
      ctx.restore();
    }
    // All shadows
    {
      const p = this.$('.c-sino') as HTMLCanvasElement;
      const { w, h } = fitCanvas(p);
      const ctx = p.getContext('2d')!;
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, w, h);
      if (!s) return;
      const list = angles(this.n).slice(0, this.playing ? this.done : this.n);
      const row = document.createElement('canvas');
      // Lying on its side: one column for each direction, so that it fits the page
      row.width = ALL_COLUMNS;
      row.height = N;
      const rc = row.getContext('2d')!;
      const im = rc.createImageData(ALL_COLUMNS, N);
      const wide = Math.max(1, Math.min(3, Math.floor(ALL_COLUMNS / this.n)));
      const top = this.thing === 'head' ? 1.2 : 0.95;
      for (const d of list) {
        const v = s.shadow(d);
        for (let x = d; x < Math.min(ALL_COLUMNS, d + wide); x++)
          for (let y = 0; y < N; y++) {
            const g = clamp((v[y] / top) * 255, 0, 255);
            const o = (y * ALL_COLUMNS + x) * 4;
            im.data[o] = g;
            im.data[o + 1] = g * 0.86;
            im.data[o + 2] = g * 0.66;
            im.data[o + 3] = 255;
          }
      }
      rc.putImageData(im, 0, 0);
      ctx.imageSmoothingEnabled = this.n > 60;
      ctx.drawImage(row, 0, 0, w, h);
    }
  }
}
const ALL_COLUMNS = 180;

if (!customElements.get('nc-parcel-scan')) customElements.define('nc-parcel-scan', ParcelScanElement);
