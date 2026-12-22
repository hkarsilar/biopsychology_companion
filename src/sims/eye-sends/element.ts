import { fmt, SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle } from '../shared/kit';
import { capyWalk } from '../shared/capy-walk';
import { town, W as TW, H as TH } from '../focus-the-eye/pictures';
import { board, busy, greys, H, mean, Rebuild, send, side, toLight, W, type Pt } from './model';

/**
 * <nc-eye-sends>: the light that enters the eye, the message in the optic nerve, and the picture that can be rebuilt from it.
 *
 * Attributes: preset (town | dark | lamp | copy | wall | board | greys), picture, lab-href.
 */
type Picture = 'town' | 'board' | 'greys' | 'wall';
interface Preset {
  picture: Picture;
  level?: number;
  lamp?: boolean;
  inhibition?: boolean;
  size?: number;
}
export const SENDS_PRESETS: Record<string, Preset> = {
  town: { picture: 'town' },
  dark: { picture: 'town', level: -2 },
  sun: { picture: 'town', level: 2 },
  copy: { picture: 'town', level: 2, inhibition: false },
  lamp: { picture: 'town', lamp: true },
  wide: { picture: 'town', size: 9 },
  wall: { picture: 'wall' },
  board: { picture: 'board' },
  greys: { picture: 'greys' },
};
const PICTURES: [Picture, string][] = [['town', 'An evening in town'], ['wall', 'A blank wall'], ['board', 'A shadow on a board'], ['greys', 'Two halves']];
const LEVELS: [number, string][] = [[-2, 'Moonlight'], [-1, 'Candles'], [0, 'A lamp'], [1, 'Outside'], [2, 'Noon']];
/** Rounds of spreading until the picture is ready */
const ENOUGH = 900;

export class EyeSendsElement extends SimElement {
  private picture: Picture = 'town';
  private level = 0;
  private lamp = false;
  private inhibition = true;
  private size = 2;
  private paint: Float32Array = new Float32Array(W * H);
  private probes: [Pt, Pt] | null = null;
  private seen: Float32Array = new Float32Array(W * H);
  private out: Float32Array = new Float32Array(W * H);
  private back: Float32Array = new Float32Array(W * H);
  private re: Rebuild | null = null;
  private pics: HTMLCanvasElement[] = [];
  private dirty = [true, true, true];

  protected build(): void {
    this.html(`
      <style>
        .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.8rem; margin-top: 0.8rem; } canvas { aspect-ratio: ${W} / ${H}; } figcaption { min-height: 2.8em; } figcaption b { color: var(--text); display: block; }
        .say { min-height: 5.4em; margin: 0.8rem 0; } .ctl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem 1.6rem; } .ab { display: flex; gap: 0.4rem; align-items: center; margin-top: 0.4rem; } .ab i { width: 2.6rem; height: 1.5rem; border-radius: 4px; border: 1px solid var(--border-strong); display: inline-block; } .ab[hidden] { display: none; }
        @container (max-width: 700px) { .three { grid-template-columns: minmax(0, 1fr); } .ctl { grid-template-columns: minmax(0, 1fr); } figcaption { min-height: 0; } }
      </style>
      <div class="sim" part="sim">
        ${head('What the eye tells the brain', 'One picture, three times: before the retina, in the optic nerve, and rebuilt.', '<div class="transport"><button class="again" type="button">Rebuild it again</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('picture', 'Picture', PICTURES)}
        <div class="three">
          <figure><canvas class="c0" role="img"></canvas><figcaption><b>1. The light</b>Seen by a camera that never adjusts.<span class="ab ab0"></span></figcaption></figure>
          <figure><canvas class="c1" role="img"></canvas><figcaption><b>2. The optic nerve</b><span class="key"></span></figcaption></figure>
          <figure><canvas class="c2" role="img"></canvas><figcaption><b>3. Rebuilt from 2 alone</b><span class="how"></span><span class="ab ab2"></span></figcaption></figure>
        </div>
        <div class="caption say" aria-live="polite"></div>
        <div class="ctl"><div>${slider('level', 'How much light there is', -2, 2, 0.5)}${toggle('lamp', 'The light comes from the left', 'The right side gets ten times less.')}</div>
        <div>${slider('size', 'Size of the receptive fields', 2, 10, 0.5)}${toggle('inh', 'Lateral inhibition', 'Off: every cell reports only the light in its centre.')}</div></div>
        ${footer([['I', 'inhibition on or off'], ['L', 'light from the left'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ i: () => ((this.inhibition = !this.inhibition), this.compute()), l: () => ((this.lamp = !this.lamp), this.compute()) });
    this.onRadio('picture', (v) => ((this.picture = v as Picture), this.compute()));
    this.onRange('level', (v) => ((this.level = v), this.compute(true)));
    this.onRange('size', (v) => ((this.size = v), this.compute()));
    this.on('.lamp', 'change', (e) => ((this.lamp = (e.target as HTMLInputElement).checked), this.compute()));
    this.on('.inh', 'change', (e) => ((this.inhibition = (e.target as HTMLInputElement).checked), this.compute()));
    this.on('.again', 'click', () => this.compute());
    this.on('.png', 'click', () => this.savePng(['.c0', '.c1', '.c2'].map((c) => this.$(c)) as HTMLCanvasElement[], 'What the eye tells the brain', 'optic-nerve.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ picture: this.picture }));
    this.pics = [0, 1, 2].map(() => Object.assign(document.createElement('canvas'), { width: W, height: H }));
    this.applyPreset(this.getAttribute('preset') ?? 'town');
    const p = this.getAttribute('picture') as Picture;
    if (PICTURES.some(([k]) => k === p)) {
      this.picture = p;
      this.compute();
    }
  }
  applyPreset(name: string): void {
    const p = SENDS_PRESETS[name] ?? SENDS_PRESETS.town;
    this.picture = p.picture;
    this.level = p.level ?? 0;
    this.lamp = !!p.lamp;
    this.inhibition = p.inhibition ?? true;
    this.size = p.size ?? 2;
    this.compute();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'town');
  }
  stepOnce(): void {}

  private static townLight: Float32Array | null = null;
  private static townPicture(): Float32Array {
    if (this.townLight) return this.townLight;
    const cv = Object.assign(document.createElement('canvas'), { width: TW, height: TH });
    const c = cv.getContext('2d')!;
    c.putImageData(town(), 0, 0);
    // A paler meadow, so that a brown animal stands out in grey
    c.fillStyle = '#b4cfa2';
    c.fillRect(0, 216, TW, TH);
    c.save();
    capyWalk(c, 300, 312, 130, { step: 0.2, walk: 1, graze: 0, scratch: 0, t: 0.4 });
    c.restore();
    const small = Object.assign(document.createElement('canvas'), { width: W, height: H });
    const s = small.getContext('2d', { willReadFrequently: true })!;
    s.imageSmoothingQuality = 'high';
    s.drawImage(cv, 0, 0, W, H);
    const d = s.getImageData(0, 0, W, H).data;
    const lin = (v: number) => (v / 255) ** 2.2;
    return (this.townLight = new Float32Array(W * H).map((_, i) => 0.02 + 0.95 * (0.25 * lin(d[i * 4]) + 0.65 * lin(d[i * 4 + 1]) + 0.1 * lin(d[i * 4 + 2]))));
  }

  /** Light → message → start of the rebuilding. `keep`: only the brightness changed, so do not start from nothing. */
  private compute(keep = false) {
    this.probes = null;
    if (this.picture === 'town') this.paint = EyeSendsElement.townPicture();
    else if (this.picture === 'wall') this.paint = new Float32Array(W * H).fill(0.45);
    else {
      const p = this.picture === 'board' ? board() : greys();
      this.paint = p.light;
      this.probes = [p.a, p.b];
    }
    const lit = this.lamp ? side(this.paint) : this.paint;
    const k = 10 ** this.level;
    this.seen = lit.map((v) => v * k);
    this.out = send(this.seen, { inhibition: this.inhibition, size: this.size });
    this.re = null;
    if (this.inhibition) {
      this.re = new Rebuild(this.out, this.size);
      if (keep || this.reducedMotion || !this.isConnected) this.re.run(keep ? 120 : ENOUGH);
      this.back = toLight(this.re.x);
      if (this.re.rounds < ENOUGH && !this.reducedMotion) this.play();
    } else {
      this.pause();
      this.back = this.out;
    }
    this.dirty = [true, true, true];
    this.sync();
  }
  protected tick(): void {
    if (!this.re || this.re.rounds >= ENOUGH) return this.pause();
    // Slow at first, so that one can see it spread
    this.re.run(this.re.rounds < 40 ? 1 : this.re.rounds < 160 ? 4 : 9);
    this.back = toLight(this.re.x);
    this.dirty[2] = true;
    if (this.re.rounds >= ENOUGH) {
      this.pause();
      this.words();
    }
  }

  private sync() {
    this.setRadio('picture', this.picture);
    this.setRange('level', this.level, LEVELS.find(([v]) => v === Math.round(this.level))![1]);
    this.setRange('size', this.size, this.size <= 3 ? 'fovea' : this.size < 7 ? 'beside it' : 'far out');
    this.setChecked('lamp', this.lamp);
    this.setChecked('inh', this.inhibition);
    this.text('.key', this.inhibition ? 'Yellow: ON cells. Blue: OFF cells. Dark: silent.' : 'Yellow: impulses. Dark: silent.');
    this.text('.how', this.inhibition ? 'Every point asks its neighbours, again and again.' : 'There is nothing to rebuild. It is a copy.');
    this.words();
    this.render();
  }
  private words() {
    const n = Math.round(busy(this.out) * 100);
    const full = this.out.reduce((a, v) => a + (v >= 0.99 ? 1 : 0), 0) / this.out.length;
    let s: string;
    if (!this.inhibition) {
      if (this.level <= -1) s = '<strong>Too dark.</strong> A cell can fire between 0 and perhaps 200 times per second. If it simply reports the light, there is nothing left of the picture in the evening.';
      else if (full > 0.15) s = `<strong>Too bright.</strong> ${Math.round(full * 100)} % of the cells fire as fast as they can, so they all say the same. The light outside varies by a factor of a million, and a cell has room for a factor of a hundred.`;
      else s = `<strong>A copy.</strong> ${n} % of the cells are busy, and most of them say the same as their neighbours. Now change the light.`;
    } else if (this.picture === 'wall') s = '<strong>Silence.</strong> Every cell gets as much light in its centre as in its surround, so there is nothing to report. From this message, the brain can still know that there is a wall: nothing changes anywhere, so it must be the same everywhere.';
    else if (this.picture === 'board') s = '<strong>A and B send the same light into your eye.</strong> Compare the two small fields under picture 1. But the shadow has a soft border, and no cell reports it. The squares have sharp borders. So in the rebuilt picture, B is a pale square, as it is in reality.';
    else if (this.picture === 'greys') s = '<strong>Left and right are the same grey</strong>, except close to the middle. Put a finger on the line between them and look at picture 1. The nerve reports one sharp edge. The slow way back is too gentle to be noticed. So the rebuilt picture has two different halves, and perhaps you see them too.';
    else if (this.lamp) s = '<strong>The lamp has disappeared.</strong> On the right, there is ten times less light. The cells do not say so, because between two neighbours, the difference is tiny. What is left is the town itself.';
    else if (this.level !== 0) s = `<strong>${this.level > 0 ? 'Much more' : 'Much less'} light, and the same message.</strong> ${this.level > 1 ? 'The camera sees only white.' : this.level < -1 ? 'The camera sees only black.' : 'The camera is no longer right.'} The nerve reports differences, and a roof is still three times darker than the sky.`;
    else if (this.size > 6) s = `<strong>Large fields.</strong> ${n} % of the cells have something to say. The windows have disappeared, but the large shapes are still there. This is how you see the town out of the corner of your eye.`;
    else s = `<strong>Only ${n} % of the cells have something to say.</strong> The sky and the meadow are nearly silent. Still, picture 3 is made from this message and nothing else. Most of the light was never sent.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const name = PICTURES.find(([k]) => k === this.picture)![1].toLowerCase();
    this.$('.c0').setAttribute('aria-label', `The picture: ${name}, in the light of ${LEVELS.find(([v]) => v === Math.round(this.level))![1].toLowerCase()}.`);
    this.$('.c1').setAttribute('aria-label', `What the ganglion cells send. ${n} percent of them are busy${this.inhibition && n ? ', nearly all of them along edges' : ''}.`);
    this.$('.c2').setAttribute('aria-label', 'The picture rebuilt from the message.');
    const two = (sel: string, x: Float32Array, factor = 1) => {
      const box = this.$(sel);
      box.hidden = !this.probes;
      if (!this.probes) return;
      const v = this.probes.map((p) => mean(x, p) * factor);
      box.innerHTML = ['A', 'B'].map((l, i) => `${l} <i style="background:${css(v[i])}"></i>`).join(' ') + (Math.abs(Math.log((v[0] + 0.001) / (v[1] + 0.001))) < 0.08 ? 'the same' : `${fmt(Math.max(v[0], v[1]) / Math.min(v[0], v[1]))} times as bright`);
    };
    two('.ab0', this.seen);
    two('.ab2', this.back);
  }

  protected render(): void {
    if (!(this.$('.c0') as HTMLCanvasElement).offsetWidth) return;
    const { inhibition } = this;
    const grey = (v: number): [number, number, number] => {
      const q = 255 * Math.min(1, v) ** (1 / 2.2);
      return [q, q, q];
    };
    const mix = (v: number): [number, number, number] => {
      const q = Math.min(1, Math.abs(v) / (inhibition ? 0.75 : 1)) ** (inhibition ? 0.6 : 0.45);
      const [r, g, b] = v > 0 ? [255, 206, 84] : [92, 168, 255];
      return [12 + (r - 12) * q, 17 + (g - 17) * q, 30 + (b - 30) * q];
    };
    [this.seen, this.out, this.back].forEach((x, i) => {
      if (this.dirty[i]) {
        const c = this.pics[i].getContext('2d')!;
        const im = c.createImageData(W, H);
        const f = i === 1 || (i === 2 && !inhibition) ? mix : grey;
        for (let k = 0; k < x.length; k++) {
          const [r, g, b] = f(x[k]);
          im.data[k * 4] = r;
          im.data[k * 4 + 1] = g;
          im.data[k * 4 + 2] = b;
          im.data[k * 4 + 3] = 255;
        }
        c.putImageData(im, 0, 0);
        this.dirty[i] = false;
        this.shownAt[i] = 0;
      }
      const cv = this.$(`.c${i}`) as HTMLCanvasElement;
      const wide = Math.round(cv.offsetWidth * Math.min(2, devicePixelRatio || 1));
      if (this.shownAt[i] === wide) return;
      this.shownAt[i] = wide;
      cv.width = wide;
      cv.height = Math.round((wide * H) / W);
      const c = cv.getContext('2d')!;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      c.drawImage(this.pics[i], 0, 0, cv.width, cv.height);
      if (!this.probes || i === 1) return;
      const k = cv.width / W;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 ${9 * k}px sans-serif`;
      this.probes.forEach(([px, py], j) => {
        const t = 'AB'[j];
        c.lineWidth = 2.2 * k;
        c.strokeStyle = '#ffffff';
        c.strokeText(t, px * k, py * k);
        c.fillStyle = '#10131c';
        c.fillText(t, px * k, py * k);
      });
    });
  }
  private shownAt = [0, 0, 0];
}
const css = (v: number) => {
  const q = Math.round(255 * Math.min(1, v) ** (1 / 2.2));
  return `rgb(${q} ${q} ${q})`;
};

if (!customElements.get('nc-eye-sends')) customElements.define('nc-eye-sends', EyeSendsElement);
