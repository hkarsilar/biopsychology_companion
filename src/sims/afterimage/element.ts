import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { blur } from '../shared/blur';
import { capyHead } from '../shared/capy-head';
import { fit, uncurve, type V3 } from '../shared/colour';
import { adapt, grey, opposite, seen } from './model';

/**
 * <nc-afterimage>: stare at a picture in the wrong colours, and a grey picture gets the right ones.
 *
 * Attributes: preset (friend | spots | chase), picture, lab-href.
 */
type Picture = 'friend' | 'spots' | 'chase';
type Phase = 'idle' | 'stare' | 'grey' | 'done';
export const AFTER_PRESETS: Record<string, Picture> = { friend: 'friend', spots: 'spots', chase: 'chase' };
const PICTURES: [Picture, string][] = [['friend', 'A strange friend'], ['spots', 'Four spots'], ['chase', 'Lilac spots in a circle']];
const W = 480;
const H = 320;
const AFTER = 14;

export class AfterimageElement extends SimElement {
  private picture: Picture = 'friend';
  private phase: Phase = 'idle';
  private secs = 20;
  private t = 0;
  private help = false;
  private made: Partial<Record<Picture, { a: HTMLCanvasElement; g: HTMLCanvasElement; see: HTMLCanvasElement }>> = {};

  protected build(): void {
    this.html(`
      <style>
        .c-main { aspect-ratio: ${W} / ${H}; max-width: 46rem; margin: 0.8rem auto 0; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 1.2rem; align-items: center; margin: 0.8rem 0; } .go { min-height: 3rem; padding: 0 1.6rem; font-size: 1.05em; min-width: 12rem; }
        .say { min-height: 5.4em; margin: 0.8rem 0; } .c-cell { aspect-ratio: 4; } @container (max-width: 640px) { .c-cell { aspect-ratio: 2; } }
      </style>
      <div class="sim" part="sim">
        ${head('The colours after the colours', 'You need patience, and eyes that do not move.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('picture', 'Picture', PICTURES)}
        <figure><canvas class="c-main" role="img"></canvas></figure>
        <div class="bar"><button type="button" class="go primary">Start</button><div class="how">${seg('secs', 'How long do you stare?', [['5', '5 seconds'], ['20', '20 seconds'], ['40', '40 seconds']])}</div></div>
        <div class="caption say" aria-live="polite"></div>
        <figure class="cell"><canvas class="c-cell" role="img"></canvas><figcaption class="cap"></figcaption></figure>
        ${toggle('help', 'Show me what most people see', 'For screens that are too dark, for eyes that cannot stop moving, and for the back row.')}
        ${footer([['G', 'start or stop'], ['R', 'start again']], { png: false })}
      </div>`);
    this.wireTransport({ g: () => this.$('.go').click() });
    this.onRadio('picture', (v) => this.choose(v as Picture));
    this.onRadio('secs', (v) => ((this.secs = Number(v)), this.begin('idle')));
    this.on('.go', 'click', () => this.begin(this.phase === 'idle' || this.phase === 'done' ? 'stare' : 'idle'));
    this.on('.help', 'change', (e) => ((this.help = (e.target as HTMLInputElement).checked), this.sync()));
    this.on('.link', 'click', () => void this.copyLinkWith({ picture: this.picture }));
    this.applyPreset(this.getAttribute('preset') ?? 'friend');
    const p = this.getAttribute('picture') as Picture;
    if (PICTURES.some(([k]) => k === p)) this.choose(p);
  }
  applyPreset(name: string): void {
    this.help = false;
    this.secs = 20;
    this.choose(AFTER_PRESETS[name] ?? 'friend');
  }
  private choose(p: Picture) {
    this.picture = p;
    this.begin('idle');
  }
  reset(): void {
    this.help = false;
    this.begin('idle');
  }
  stepOnce(): void {}
  private begin(p: Phase) {
    this.phase = p;
    if (p !== 'grey') this.t = 0;
    if (p === 'stare' || p === 'grey') this.play();
    else this.pause();
    this.sync();
  }
  protected tick(dt: number): void {
    this.t += dt;
    if (this.picture === 'chase') {
      if (this.phase === 'stare' && this.t > 60) this.begin('done');
      return;
    }
    if (this.phase === 'stare' && this.t >= this.secs) {
      this.phase = 'grey';
      this.sync();
    } else if (this.phase === 'grey' && this.t >= this.secs + AFTER) this.begin('done');
  }

  private sync() {
    const chase = this.picture === 'chase';
    this.setRadio('picture', this.picture);
    this.setRadio('secs', String(this.secs));
    this.setChecked('help', this.help);
    this.$('.how').hidden = chase;
    this.$('.cell').hidden = chase;
    this.text('.go', this.phase === 'idle' || this.phase === 'done' ? (this.phase === 'done' ? 'Once more' : chase ? 'Let it run' : 'Start staring') : 'Stop');
    const s = this.story();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.text('.cap', this.picture === 'friend' ? 'One yellow–blue cell that looks at the sky.' : 'One red–green cell that looks at the spot at the top left.');
    this.$('.c-main').setAttribute('aria-label', this.label());
    this.$('.c-cell').setAttribute('aria-label', 'The firing of one opponent cell. It rises when the picture appears, falls while you stare, drops below its resting rate when the picture becomes grey, and returns slowly.');
    this.render();
  }
  private label(): string {
    if (this.picture === 'chase') return 'Twelve lilac spots in a circle around a cross. One of them is always missing, and the gap runs around.';
    if (this.phase === 'grey') return this.picture === 'friend' ? 'The same picture without any colour.' : 'An empty grey field.';
    return this.picture === 'friend' ? 'A capybara in the wrong colours: blue fur, an orange sky, a violet meadow and a blue sun.' : 'Four spots around a cross: red at the top left, green at the top right, yellow at the bottom left, blue at the bottom right.';
  }
  private story(): string {
    if (this.picture === 'chase') {
      if (this.phase === 'stare') return '<strong>Look at the cross and only there.</strong> After a few seconds, a green spot is running in the circle. Wait on. After a while, the lilac spots disappear, and only the green one is left. There is no green anywhere on this screen.';
      return '<strong>Twelve spots, and one is always missing.</strong> When a lilac spot goes away, your cells answer with its opposite. Start it, and keep your eyes on the cross.';
    }
    const friend = this.picture === 'friend';
    if (this.phase === 'stare') return '<strong>Look at the cross. Do not move your eyes.</strong> You may blink. It is boring, and that is the point: your cells are getting used to these colours.';
    if (this.phase === 'grey') return `<strong>Now keep looking at the cross.</strong> ${friend ? 'This picture has no colours at all. What do you see?' : 'This field is empty. What do you see, and where?'}`;
    if (this.phase === 'done')
      return friend
        ? `<strong>Did the sky turn blue?</strong> The second picture is black, white and grey. All the colours were made by you. If you move your eyes, they move along, so they sit in your eyes and not on the screen. ${this.secs < 20 ? 'Five seconds are short. Try it with twenty or forty.' : ''}`
        : '<strong>Green, red, blue and yellow?</strong> Every spot comes back in the colour at the other end of its channel. Red leaves green, and green leaves red. Yellow leaves blue, and blue leaves yellow. Nobody has ever seen red leave yellow.';
    return friend ? '<strong>Something is wrong with the colours of this friend.</strong> Stare at the cross for twenty seconds. Then a black-and-white photo of the same scene follows.' : '<strong>Four spots.</strong> Before you start: which colour do you expect at each place afterwards?';
  }

  // ---------------------------------------------------------------- pictures

  private scene(): ImageData {
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    const g = c.createLinearGradient(0, 0, 0, 210);
    g.addColorStop(0, '#3f8fe0');
    g.addColorStop(1, '#8cc4f0');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#ffd83a';
    c.beginPath();
    c.arc(82, 66, 36, 0, 7);
    c.fill();
    c.fillStyle = '#5fae4a';
    c.beginPath();
    c.moveTo(0, 214);
    c.quadraticCurveTo(140, 186, 260, 212);
    c.quadraticCurveTo(370, 232, W, 200);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
    // Something red
    c.fillStyle = '#d8402f';
    c.fillRect(372, 128, 76, 80);
    c.beginPath();
    c.moveTo(360, 130);
    c.lineTo(410, 84);
    c.lineTo(460, 130);
    c.fill();
    c.fillStyle = '#f5efe0';
    c.fillRect(388, 150, 18, 20);
    c.fillRect(416, 150, 18, 20);
    // The friend
    c.fillStyle = '#c0763a';
    c.beginPath();
    c.ellipse(196, 330, 92, 78, 0, 0, 7);
    c.fill();
    capyHead(c, 200, 180, 190, 'calm');
    return c.getImageData(0, 0, W, H);
  }
  private spots(): ImageData {
    const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const c = cv.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = '#a3a3a3';
    c.fillRect(0, 0, W, H);
        for (const [x, y, col] of [[140, 90, '#ee5a4c'], [340, 90, '#36b86c'], [140, 230, '#dcb61e'], [340, 230, '#5c8cf5']] as [number, number, string][]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, 58, 0, 7);
      c.fill();
    }
    return c.getImageData(0, 0, W, H);
  }
  private pictures(p: 'friend' | 'spots') {
    const have = this.made[p];
    if (have) return have;
    const sharp = p === 'friend' ? this.scene() : this.spots();
    const soft = blur(sharp, 5);
    const lin = Float32Array.from({ length: 256 }, (_, i) => uncurve(i / 255));
    const curve = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    const make = (f: (s: V3, b: V3) => V3) => {
      const im = new ImageData(W, H);
      for (let i = 0; i < im.data.length; i += 4) {
        const at = (d: ImageData): V3 => [lin[d.data[i]], lin[d.data[i + 1]], lin[d.data[i + 2]]];
        const q = fit(f(at(sharp), at(soft)));
        for (let k = 0; k < 3; k++) im.data[i + k] = curve(Math.max(0, q[k]));
        im.data[i + 3] = 255;
      }
      const cv = Object.assign(document.createElement('canvas'), { width: W, height: H });
      cv.getContext('2d')!.putImageData(im, 0, 0);
      return cv;
    };
    const out = { a: make((_, b) => (p === 'friend' ? opposite(b, 1.5) : b)), g: make((s) => (p === 'spots' ? [0.37, 0.37, 0.37] : grey(s))), see: make((_, b) => seen(b, p === 'spots' ? -0.5 : 0.6)) };
    return (this.made[p] = out);
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const k = w / W;
    if (this.picture === 'chase') this.drawChase(c, w, h, k);
    else {
      const p = this.pictures(this.picture);
      const after = this.phase === 'grey';
      c.imageSmoothingQuality = 'high';
      c.drawImage(after || this.phase === 'done' ? p.g : p.a, 0, 0, w, h);
      if (this.help && (after || this.phase === 'done')) {
        const fade = this.phase === 'done' ? 1 : Math.exp(-(this.t - this.secs) / 9) * Math.min(1, this.secs / 14);
        c.globalAlpha = fade;
        c.drawImage(p.see, 0, 0, w, h);
        c.globalAlpha = 1;
      }
      this.drawCell(this.$('.c-cell') as HTMLCanvasElement);
    }
    // The cross
    const x = w / 2;
    const y = h / 2;
    c.fillStyle = 'rgba(255, 255, 255, 0.9)';
    c.beginPath();
    c.arc(x, y, 11, 0, 7);
    c.fill();
    c.strokeStyle = '#11151f';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x - 6, y);
    c.lineTo(x + 6, y);
    c.moveTo(x, y - 6);
    c.lineTo(x, y + 6);
    c.stroke();
    if (this.phase === 'stare' && this.picture !== 'chase') {
      c.lineWidth = 3;
      c.beginPath();
      c.arc(x, y, 15, -Math.PI / 2, -Math.PI / 2 + (this.t / this.secs) * 2 * Math.PI);
      c.stroke();
    }
  }
  private drawChase(c: CanvasRenderingContext2D, w: number, h: number, k: number) {
    c.fillStyle = '#bdbdbd';
    c.fillRect(0, 0, w, h);
    const gap = this.phase === 'stare' ? Math.floor(this.t / 0.11) % 12 : 0;
    const settled = this.help && this.phase === 'stare' ? Math.min(1, Math.max(0, (this.t - 4) / 8)) : 0;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
      const x = w / 2 + Math.cos(a) * 112 * k;
      const y = h / 2 + Math.sin(a) * 112 * k;
      const r = 27 * k;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const [col, al] = i === gap ? ['150, 214, 160', this.help && this.phase === 'stare' ? Math.min(1, this.t / 3) : 0] : ['214, 130, 214', 1 - settled];
      g.addColorStop(0, `rgba(${col}, ${0.95 * al})`);
      g.addColorStop(0.45, `rgba(${col}, ${0.6 * al})`);
      g.addColorStop(1, `rgba(${col}, 0)`);
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
  }

  private drawCell(cv: HTMLCanvasElement) {
    if (!cv.offsetWidth) return;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const friend = this.picture === 'friend';
    const [up, down, first] = friend ? ['yellow', 'blue', 'orange sky'] : ['red', 'green', 'red spot'];
    const before = 3;
    const total = before + this.secs + AFTER;
    const L = 74;
    const X = (t: number) => L + ((t + before) / total) * (w - L - 10);
    const Y = (v: number) => h * 0.5 - v * h * 0.34;
    const [col, opp] = friend ? ['#f0a13a', '#5a8cff'] : ['#ef6a5e', '#3fbf72'];
    c.fillStyle = withAlpha(col, 0.2);
    c.fillRect(X(0), 0, X(this.secs) - X(0), h - 18);
    c.fillStyle = withAlpha(pal.muted, 0.16);
    c.fillRect(X(this.secs), 0, w - 10 - X(this.secs), h - 18);
    c.font = `500 12px ${pal.font}`;
    c.textBaseline = 'middle';
    c.fillStyle = pal.muted;
    c.textAlign = 'center';
    c.fillText(first, (X(0) + X(this.secs)) / 2, h - 8);
    c.fillText('grey picture', (X(this.secs) + w - 10) / 2, h - 8);
    c.textAlign = 'right';
    c.fillText(up, L - 8, Y(0.8));
    c.fillText('at rest', L - 8, Y(0));
    c.fillText(down, L - 8, Y(-0.55));
    c.strokeStyle = pal.muted;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(L, Y(0));
    c.lineTo(w - 10, Y(0));
    c.stroke();
    c.setLineDash([]);
    const end = adapt(0, 1, this.secs);
    const v = (t: number) => (t < 0 ? 0 : t < this.secs ? 1 - adapt(0, 1, t) : -adapt(end, 0, t - this.secs));
    const now = this.phase === 'idle' ? -9 : this.phase === 'done' ? total : this.t;
    const line = (to: number, color: string | null, width: number) => {
      c.lineWidth = width;
      let last = 0;
      for (let t = -before; t < Math.min(to, this.secs + AFTER); t += 0.1) {
        const a = v(t);
        const b = v(t + 0.1);
        c.strokeStyle = color ?? (b > 0.02 ? col : b < -0.02 ? opp : pal.text);
        c.beginPath();
        c.moveTo(X(t), Y(a));
        c.lineTo(X(t + 0.1), Y(b));
        c.stroke();
        last = t;
      }
      return last;
    };
    line(99, withAlpha(pal.muted, 0.45), 1.5);
    if (now > -before) {
      const t = line(now, null, 4);
      c.fillStyle = pal.text;
      c.beginPath();
      c.arc(X(t), Y(v(t)), 5, 0, 7);
      c.fill();
    }
  }
}

if (!customElements.get('nc-afterimage')) customElements.define('nc-afterimage', AfterimageElement);
