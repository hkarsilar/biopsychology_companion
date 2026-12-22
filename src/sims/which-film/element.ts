import { SimElement } from '../shared/sim-element';
import { footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { hot } from '../shared/hot';
import { BrainPicture } from '../shared/brain/picture';
import { CAMERAS, canTell, FILMS, LENGTH, seen, WIRE, type Camera, type Pair, type Spot } from './model';

/**
 * <nc-which-film>: two films of a brain, and a method that saw one of them. Which one was it, or can you not tell?
 *
 * Attributes: preset, pair (order | near | far), camera (eeg | fmri | pet | wire), present, lab-href.
 */

export const FILM_PRESETS: Record<string, { pair: Pair; camera: Camera }> = {
  start: { pair: 'order', camera: 'eeg' },
  slow: { pair: 'order', camera: 'fmri' },
  near: { pair: 'near', camera: 'eeg' },
  wire: { pair: 'far', camera: 'wire' },
};
const PAIRS = Object.keys(FILMS) as Pair[];
const CAMS = Object.keys(CAMERAS) as Camera[];
/** The films run ten times slower than life */
const SLOW = 0.1;
const COLS = 96;
const ROWS = 80;
type Answer = 0 | 1 | 'none';

export class WhichFilmElement extends SimElement {
  private pair: Pair = 'order';
  private camera: Camera = 'eeg';
  private secret: 0 | 1 = 0;
  private answer: Answer | null = null;
  private table = new Map<string, boolean>();
  private luck = rng(8);
  private shift: [number, number] = [0, 0];
  private t = 0;
  private pic: BrainPicture | null = null;
  private mask = new Uint8Array(COLS * ROWS);
  private layer = document.createElement('canvas');

  protected build(): void {
    this.html(`
      <style>
        .knobs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem 1.4rem; margin-bottom: 0.8rem; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.9fr); gap: 0.8rem; } .films { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.5rem; align-content: space-between; } .films canvas { aspect-ratio: 1.32; } .c-seen { aspect-ratio: 1.42; }
        .answers { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.9rem 0; } .answers .next { margin-left: auto; } .low { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 0.8rem 1.2rem; align-items: start; } .say { min-height: 6.4em; }
        table { width: 100%; border-collapse: collapse; font-size: 0.92em; } th, td { text-align: left; padding: 0.25rem 0.5rem; border-bottom: 1px solid var(--border); } td.yes { color: var(--good); font-weight: 700; } td.no { color: var(--bad); font-weight: 700; } .now { outline: 2px solid var(--accent); outline-offset: -1px; }
        @container (max-width: 640px) { .knobs, .main, .low { grid-template-columns: minmax(0, 1fr); } .films { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      </style>
      <div class="sim" part="sim">
        ${head('Which film was it?', 'One of the two films happened in this brain. You only see what the method shows.', transport({ reset: 'Start again' }))}
        <div class="knobs"><div><h4>Films</h4>${seg('pair', 'Films', PAIRS.map((p) => [p, FILMS[p].name]))}</div><div><h4>Method</h4>${seg('camera', 'Method', CAMS.map((c) => [c, CAMERAS[c].name]))}</div></div>
        <div class="main">
          <div class="films"><figure><canvas class="c-0" role="img"></canvas><figcaption class="f0"></figcaption></figure><figure><canvas class="c-1" role="img"></canvas><figcaption class="f1"></figcaption></figure></div>
          <figure><canvas class="c-seen" role="img"></canvas><figcaption class="cap"></figcaption></figure>
        </div>
        <div class="answers"><button type="button" class="a0">It was film A</button><button type="button" class="a1">It was film B</button><button type="button" class="an">I cannot tell</button><button type="button" class="next primary" hidden>Next</button></div>
        <div class="low"><div class="caption say" aria-live="polite"></div><table><caption class="visually-hidden">What you found out: can the method tell the films apart?</caption><thead><tr><td></td>${PAIRS.map((p) => `<th scope="col">${FILMS[p].name}</th>`).join('')}</tr></thead><tbody>${CAMS.map((c) => `<tr><th scope="row">${CAMERAS[c].name}</th>${PAIRS.map((p) => `<td class="k-${c}-${p}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
        ${footer([['Space', 'stop or run the films'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('pair', (v) => {
      this.pair = v as Pair;
      this.deal();
    });
    this.onRadio('camera', (v) => {
      this.camera = v as Camera;
      this.deal();
    });
    this.on('.a0', 'click', () => this.say(0));
    this.on('.a1', 'click', () => this.say(1));
    this.on('.an', 'click', () => this.say('none'));
    this.on('.next', 'click', () => {
      // The next empty place in the table
      const all = PAIRS.flatMap((p) => CAMS.map((c) => [p, c] as const));
      const from = all.findIndex(([p, c]) => p === this.pair && c === this.camera);
      const k = all.map((_, i) => all[(from + 1 + i) % all.length]).find(([p, c]) => !this.table.has(c + p)) ?? all[(from + 1) % all.length];
      [this.pair, this.camera] = k;
      this.deal();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-seen') as HTMLCanvasElement], `What ${CAMERAS[this.camera].name} sees`, 'which-film.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ pair: this.pair, camera: this.camera }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const [p, c] = [this.getAttribute('pair') as Pair, this.getAttribute('camera') as Camera];
    if (p in FILMS) this.pair = p;
    if (c in CAMERAS) this.camera = c;
    this.deal();
    void BrainPicture.load('lateral').then(
      (pic) => {
        this.pic = pic;
        for (let i = 0; i < this.mask.length; i++) {
          const code = pic.codeAt(((i % COLS) + 0.5) / COLS, (Math.floor(i / COLS) + 0.5) / ROWS, 0);
          this.mask[i] = code > 0 && code < 64 ? 1 : 0;
        }
        this.render();
      },
      () => {},
    );
  }

  applyPreset(name: string): void {
    const p = FILM_PRESETS[name] ?? FILM_PRESETS.start;
    this.pair = p.pair;
    this.camera = p.camera;
    this.deal();
  }
  reset(): void {
    this.table.clear();
    this.luck = rng(8);
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(dt: number): void {
    this.t = (this.t + dt * 1000 * SLOW) % LENGTH;
  }

  private deal() {
    this.secret = this.luck() < 0.5 ? 0 : 1;
    // EEG only guesses where the source is
    this.shift = this.camera === 'eeg' ? [(this.luck() - 0.5) * 22, (this.luck() - 0.5) * 16] : [0, 0];
    this.answer = null;
    this.t = this.reducedMotion ? 280 : 0;
    if (!this.reducedMotion && !this.playing) this.play();
    this.sync();
  }
  private say(a: Answer) {
    if (this.answer !== null) return;
    this.answer = a;
    this.table.set(this.camera + this.pair, canTell(this.pair, this.camera));
    this.sync();
  }

  private sync() {
    this.setRadio('pair', this.pair);
    this.setRadio('camera', this.camera);
    const { what } = FILMS[this.pair];
    const cam = CAMERAS[this.camera];
    const name = cam.name.replace('One', 'one');
    this.text('.f0', `Film A: ${what[0]}`);
    this.text('.f1', `Film B: ${what[1]}`);
    this.$('.c-0').setAttribute('aria-label', `Film A: activity ${what[0]}`);
    this.$('.c-1').setAttribute('aria-label', `Film B: activity ${what[1]}`);
    const ok = canTell(this.pair, this.camera);
    const done = this.answer !== null;
    for (const [k, v] of [['.a0', 0], ['.a1', 1], ['.an', 'none']] as [string, Answer][]) {
      (this.$(k) as HTMLButtonElement).disabled = done;
      this.$(k).setAttribute('aria-pressed', String(this.answer === v));
    }
    this.$('.next').hidden = !done;
    this.text('.cap', done ? `What ${name} shows for film A (left) and for film B (right).` : `What ${name} shows. ${cam.how}`);
    const seenText = this.camera === 'wire' ? 'The trace of one electrode' : cam.still ? `A still picture from ${cam.name}` : `A blurred film from ${cam.name}`;
    this.$('.c-seen').setAttribute('aria-label', done ? `${seenText}, for film A and for film B` : seenText);
    for (const c of CAMS)
      for (const p of PAIRS) {
        const el = this.$(`.k-${c}-${p}`);
        const v = this.table.get(c + p);
        el.textContent = v === undefined ? '?' : v ? 'can tell' : 'cannot';
        el.className = `k-${c}-${p}${v === undefined ? '' : v ? ' yes' : ' no'}${c === this.camera && p === this.pair ? ' now' : ''}`;
      }
    let s: string;
    if (!done) s = `Compare the large picture with the two films. <strong>Which one was it?</strong> Sometimes the honest answer is: I cannot tell.`;
    else {
      const right = ok ? this.answer === this.secret : this.answer === 'none';
      const it = `It was film ${this.secret ? 'B' : 'A'}.`;
      if (ok) s = `<strong>${right ? 'Right.' : this.answer === 'none' ? 'You could have known.' : 'No.'}</strong> ${it} `;
      else s = `<strong>${right ? 'Right, nobody can tell.' : this.answer === this.secret ? 'That was luck.' : 'Nobody could know this.'}</strong> `;
      s += WHY[this.pair][this.camera];
      if (this.table.size === 12) s += ' <strong>Your table is complete. No row has “can tell” everywhere.</strong>';
    }
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-seen') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', muted: '--text-muted', text: '--text', line: '--border', accent: '--accent', font: '--font-body' });
    const { films } = FILMS[this.pair];
    ([0, 1] as const).forEach((i) => {
      const c = this.$(`.c-${i}`) as HTMLCanvasElement;
      const { w, h } = fitCanvas(c);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);
      this.brain(ctx, 0, 0, w, h - 6, films[i], null);
      this.clock(ctx, 0, h - 5, w, pal.line, pal.accent);
      ctx.font = `700 ${Math.max(13, w / 15)}px ${pal.font}`;
      ctx.fillStyle = pal.text;
      ctx.textBaseline = 'top';
      ctx.fillText(i ? 'B' : 'A', 10, 8);
    });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const parts: { x: number; w: number; film: Spot[]; shift: [number, number] }[] =
      this.answer === null
        ? [{ x: 0, w, film: films[this.secret], shift: this.shift }]
        : ([0, 1] as const).map((i) => ({ x: (w / 2) * i, w: w / 2, film: films[i], shift: i === this.secret ? this.shift : [-this.shift[0], -this.shift[1]] }));
    const still = CAMERAS[this.camera].still;
    for (const p of parts) {
      if (this.camera === 'wire') this.trace(ctx, p.x, p.w, h, p.film, pal);
      else this.brain(ctx, p.x, 0, p.w, h - 8, p.film, this.camera, p.shift);
    }
    if (!still) this.clock(ctx, 0, h - 6, w, pal.line, pal.accent);
    else {
      ctx.font = `600 ${Math.max(11, Math.min(13, w / 40))}px ${pal.font}`;
      ctx.fillStyle = pal.muted;
      ctx.textBaseline = 'top';
      ctx.fillText(this.camera === 'fmri' ? 'one picture, five seconds later' : 'one picture for a whole minute', 12, 10);
    }
  }
  private clock(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, line: string, accent: string) {
    ctx.fillStyle = line;
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, (w * this.t) / LENGTH, 5);
  }

  private brain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, film: Spot[], cam: Camera | null, shift: [number, number] = [0, 0]) {
    if (!this.pic) return;
    const wide = Math.min(w, h * this.pic.aspect) * 0.94;
    const tall = wide / this.pic.aspect;
    const [x0, y0] = [x + (w - wide) / 2, y + (h - tall) / 2];
    this.pic.paint('#77747f', () => null, 'plain');
    this.pic.draw(ctx, x0, y0, wide);
    const im = new ImageData(COLS, ROWS);
    // The films themselves are what a perfect camera would see
    const top = cam === 'eeg' ? 0.85 : 0.62;
    for (let i = 0; i < this.mask.length; i++) {
      if (!this.mask[i]) continue;
      const [my, mz] = [80 - (((i % COLS) + 0.5) / COLS) * 192, 84 - ((Math.floor(i / COLS) + 0.5) / ROWS) * 160];
      const v = cam ? seen(film, cam, my, mz, this.t, shift) / (CAMERAS[cam].still ? top : 1) : seen(film, 'fmri', my, mz, 0) * this.flash(film, my, mz);
      if (v < 0.04) continue;
      const [r, g, b] = hot(0.3 + 0.6 * Math.min(1, v));
      im.data[i * 4] = r;
      im.data[i * 4 + 1] = g;
      im.data[i * 4 + 2] = b;
      im.data[i * 4 + 3] = 235 * Math.min(1, v * 1.5);
    }
    this.layer.width = COLS;
    this.layer.height = ROWS;
    this.layer.getContext('2d')!.putImageData(im, 0, 0);
    ctx.save();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.layer, x0, y0, wide, tall);
    ctx.restore();
  }
  /** The true film: sharp in space and in time */
  private flash(film: Spot[], y: number, z: number): number {
    let [best, near] = [0, 1e9];
    for (const p of film) {
      const d = (y - p.at[0]) ** 2 + (z - p.at[1]) ** 2;
      if (d < near) [near, best] = [d, Math.exp(-(((this.t - p.t) / p.w) ** 2)) * (70 / p.w)];
    }
    return best;
  }

  private trace(ctx: CanvasRenderingContext2D, x: number, w: number, h: number, film: Spot[], pal: Record<string, string>) {
    if (this.pic) {
      const wide = w * 0.42;
      this.pic.paint('#77747f', () => null, 'plain');
      this.pic.draw(ctx, x + w * 0.05, h * 0.03, wide);
      const [u, v] = [(80 - WIRE[0]) / 192, (84 - WIRE[1]) / 160];
      const [px, py] = [x + w * 0.05 + u * wide, h * 0.03 + (v * wide) / this.pic.aspect];
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + wide * 0.3, py - wide * 0.12);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const [l, r, mid] = [x + w * 0.06, x + w * 0.95, h * 0.72];
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    const noise = rng(4);
    for (let ms = 0; ms <= LENGTH; ms += 6) {
      const rate = seen(film, 'wire', WIRE[0], WIRE[1], ms);
      const px = l + ((r - l) * ms) / LENGTH;
      const spike = noise() < 0.06 + 0.9 * rate;
      ctx.moveTo(px, mid);
      ctx.lineTo(px, mid + (noise() - 0.5) * 5);
      if (spike && ms <= this.t) {
        ctx.moveTo(px, mid + h * 0.05);
        ctx.lineTo(px, mid - h * 0.19);
      }
    }
    ctx.moveTo(l, mid);
    ctx.lineTo(r, mid);
    ctx.stroke();
    ctx.font = `600 ${Math.max(11, Math.min(13, w / 34))}px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textBaseline = 'top';
    ctx.fillText('0', l, mid + h * 0.09);
    ctx.textAlign = 'right';
    ctx.fillText('600 ms', r, mid + h * 0.09);
    ctx.textAlign = 'left';
  }
}

const WHY: Record<Pair, Record<Camera, string>> = {
  order: {
    eeg: 'The clouds are wide, but you can see where the activity begins and where it ends. EEG is fast enough for that.',
    fmri: 'All three areas light up in both films, and fMRI adds everything together. The order is gone.',
    pet: 'One picture for a whole minute. An order of a few hundred milliseconds has no chance.',
    wire: 'The electrode sits in the middle area. It fires early in one film and late in the other. That is enough.',
  },
  near: {
    eeg: 'Two and a half centimetres apart, and still nearly the same cloud. The skull smears it, and EEG never knows the place exactly.',
    fmri: 'Two and a half centimetres are more than ten voxels. No problem for fMRI.',
    pet: 'PET is a little more blurred than fMRI, but good enough for this distance.',
    wire: 'The electrode sits in the lower place. If it is busy, it was film A, and if it is silent, film B.',
  },
  far: {
    eeg: 'Ten centimetres apart. Even EEG sees that.',
    fmri: 'Far apart is always easy for fMRI.',
    pet: 'Far apart is easy for PET.',
    wire: 'Silence in both films. The electrode is the best instrument of all, but it is in the wrong place, and it does not know that it misses something.',
  },
};

if (!customElements.get('nc-which-film')) customElements.define('nc-which-film', WhichFilmElement);
