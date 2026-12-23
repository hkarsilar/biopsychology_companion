import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { meadow } from './meadow';
import { about, glow, grey, HIGH, hue, look, LOW, name, QUESTS, reaches, sun, throughWater, VISIBLE, type Eyes, type Thing } from './model';

/**
 * <nc-wavelength-camera>: a camera that sees exactly one wavelength, and four animals that see several at once.
 *
 * Attributes: preset, nm (200 to 20000), eyes (camera | human | dog | bee | viper), present, lab-href.
 */

type Mode = 'camera' | Eyes;
export const CAMERA_PRESETS: Record<string, { nm: number; eyes: Mode }> = {
  start: { nm: 550, eyes: 'human' },
  camera: { nm: 550, eyes: 'camera' },
  ultraviolet: { nm: 360, eyes: 'camera' },
  leaves: { nm: 900, eyes: 'camera' },
  heat: { nm: 10000, eyes: 'camera' },
  bee: { nm: 360, eyes: 'bee' },
  dog: { nm: 550, eyes: 'dog' },
};
const EYES: [Mode, string][] = [['camera', 'One wavelength'], ['human', 'You'], ['dog', 'A dog'], ['bee', 'A bee'], ['viper', 'A pit viper']];
const EYE_TEXT: Record<Eyes, string> = {
  human: '<strong>You.</strong> Three kinds of cones, for long, middle and short waves between 400 and 700 nanometres. Your brain mixes them into one picture.',
  dog: '<strong>A dog.</strong> Two kinds of cones. The poppies are still there, but they no longer stand out from the grass.',
  bee: '<strong>A bee.</strong> Three kinds of receptors, as you have, but for green, blue and ultraviolet. It does not see red. Nobody knows how this feels, so we show ultraviolet as blue, blue as green and green as red. Now look at the flowers and the sign.',
  viper: '<strong>A pit viper.</strong> It has normal eyes, and also two pits below them, with about 1,600 heat sensors each. This is what the pits see: blurred, but it works in complete darkness.',
};
const SPAN = Math.log(HIGH / LOW);

export class WavelengthCameraElement extends SimElement {
  private nm = 550;
  private mode: Mode = 'human';
  private found = new Set<string>();
  private small = document.createElement('canvas');

  protected build(): void {
    this.html(`
      <style>
        .c-photo { aspect-ratio: 960 / 500; } .c-graph { aspect-ratio: 5.2; cursor: ew-resize; touch-action: pan-y; margin-top: 0.7rem; } .c-all { aspect-ratio: 19; margin-top: 0.6rem; }
        .seg { margin: 0 0 0.7rem; } .goals { list-style: none; display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0 0 0.8rem; padding: 0; } .goals li { border: 1px solid var(--border-strong); border-radius: 999px; padding: 0.2rem 0.7rem; font-size: 0.9em; } .goals .won { border-color: var(--good); color: var(--good); font-weight: 700; }
        .say { min-height: 5.6em; margin-top: 0.7rem; } .slider { margin: 0.3rem 0 0; } h4 { margin: 0 0 0.35rem; font-size: 0.95em; }
        @container (max-width: 560px) { .c-graph { aspect-ratio: 2.6; } .c-all { aspect-ratio: 9; } }
      </style>
      <div class="sim" part="sim">
        ${head('One meadow, every wavelength', 'The same second, the same place. Only the light that we use is different.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <h4>Who is looking?</h4>
        ${seg('eyes', 'Who is looking?', EYES as [string, string][])}
        <figure><canvas class="c-photo" role="img"></canvas><figcaption class="cap"></figcaption></figure>
        <div class="caption say" aria-live="polite"></div>
        <h4 id="find">Find with the camera</h4>
        <ul class="goals" aria-labelledby="find">${QUESTS.map((q) => `<li class="g-${q.id}">${q.ask}</li>`).join('')}</ul>
        ${slider('wave', 'Wavelength of the camera', 0, 1000, 1)}
        <figure><canvas class="c-graph" role="img" aria-label="Two curves over the wavelength. Sunlight at the ground is strongest between 400 and 700 nanometres. Water lets light through up to about 900 nanometres and stops nearly everything beyond."></canvas>
        <figcaption><span class="legend"><span><i style="background: var(--focus)"></i>sunlight that reaches the ground</span><span><i class="line" style="background: var(--ion-k)"></i>gets through an eye full of water</span></span></figcaption></figure>
        <figure><canvas class="c-all" role="img" aria-label="The whole electromagnetic spectrum from gamma rays to radio waves. Visible light is a very thin line in it."></canvas><figcaption>All the light there is. Every mark is ten times longer than the one before. The frame is the part that the camera above can use, and the coloured line is what you can see.</figcaption></figure>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('eyes', (v) => {
      this.mode = v as Mode;
      this.sync();
    });
    this.onRange('wave', (v) => this.tune(LOW * Math.exp((SPAN * v) / 1000)));
    const g = this.$('.c-graph') as HTMLCanvasElement;
    const point = (e: PointerEvent) => {
      if (e.type === 'pointermove' && !e.buttons) return;
      const r = g.getBoundingClientRect();
      this.tune(LOW * Math.exp(SPAN * clamp((e.clientX - r.left) / r.width, 0, 1)));
    };
    g.addEventListener('pointerdown', (e) => {
      g.setPointerCapture(e.pointerId);
      point(e);
    });
    g.addEventListener('pointermove', point);
    this.on('.png', 'click', () => this.savePng([this.$('.c-photo') as HTMLCanvasElement], this.title2(), 'meadow.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ eyes: this.mode, nm: Math.round(this.nm) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    this.nm = this.numAttr('nm', LOW, HIGH, this.nm);
    const eyes = this.getAttribute('eyes') as Mode;
    if (EYES.some(([k]) => k === eyes)) this.mode = eyes;
    this.sync();
    void document.fonts?.ready.then(() => this.render());
  }

  applyPreset(name: string): void {
    const p = CAMERA_PRESETS[name] ?? CAMERA_PRESETS.start;
    this.nm = p.nm;
    this.mode = p.eyes;
    this.sync();
  }
  reset(): void {
    this.found.clear();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private tune(nm: number) {
    this.nm = nm;
    this.mode = 'camera';
    this.sync();
  }
  private title2(): string {
    return this.mode === 'camera' ? `A meadow at ${name(this.nm)}` : `A meadow, seen by ${this.mode === 'human' ? 'you' : `a ${this.mode === 'viper' ? 'pit viper' : this.mode}`}`;
  }

  private sync() {
    this.setRadio('eyes', this.mode);
    const pos = Math.round((1000 * Math.log(this.nm / LOW)) / SPAN);
    this.setRange('wave', pos, name(this.nm));
    this.$('.wave').setAttribute('aria-valuetext', name(this.nm));
    const cam = this.mode === 'camera';
    if (cam) for (const q of QUESTS) if (q.found(this.nm)) this.found.add(q.id);
    for (const q of QUESTS) {
      const li = this.$(`.g-${q.id}`);
      const won = this.found.has(q.id);
      li.className = `g-${q.id}${won ? ' won' : ''}`;
      const t = `${won ? '✓ ' : ''}${q.ask}`;
      if (li.textContent !== t) li.textContent = t;
    }
    const s = this.mode === 'camera' ? about(this.nm) : EYE_TEXT[this.mode];
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.text('.cap', cam ? `A photo at ${name(this.nm)} and nothing else.` : 'All the wavelengths that these eyes can use, together.');
    this.$('.c-photo').setAttribute('aria-label', `${this.title2()}. A capybara stands at a pond, with a tree, a sign, white, yellow and red flowers and a patch of dry grass.`);
    this.render();
  }

  private color(): (t: Thing) => string {
    const table = new Map<Thing, string>();
    const tint = hue(this.nm);
    const inside = Math.min(1, Math.max(0, (this.nm - 385) / 25), Math.max(0, (740 - this.nm) / 40));
    return (t) => {
      let v = table.get(t);
      if (!v) {
        if (this.mode === 'camera') {
          const g = grey(t, this.nm);
          v = `rgb(${tint.map((x) => Math.round(255 * (g * (1 - inside) + inside * (g * 0.88 * (x / 255) + 0.12 * g * g)))).join(',')})`;
        } else v = `rgb(${look(t, this.mode).join(',')})`;
        table.set(t, v);
      }
      return v;
    };
  }

  protected render(): void {
    const cv = this.$('.c-photo') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border-strong', grid: '--grid', focus: '--focus', wet: '--ion-k', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    if (this.mode === 'viper') {
      // About 40 sensors in each direction
      this.small.width = 56;
      this.small.height = 29;
      const s = this.small.getContext('2d')!;
      s.setTransform(56 / 960, 0, 0, 29 / 500, 0, 0);
      meadow(s, this.color(), 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.small, 0, 0, w, h);
    } else {
      ctx.save();
      ctx.scale(w / 960, h / 500);
      meadow(ctx, this.color(), this.mode === 'camera' ? (1 - glow(this.nm)) * Math.min(1, reaches(this.nm)) : 1);
      ctx.restore();
    }
    this.graph(pal);
    this.all(pal);
  }

  private graph(pal: Record<string, string>) {
    const cv = this.$('.c-graph') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const foot = 22;
    const base = h - foot;
    const X = (nm: number) => (w * Math.log(nm / LOW)) / SPAN;
    const Y = (v: number) => base - v * (base - 12);
    ctx.font = `500 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    for (const nm of w > 520 ? [300, 400, 700, 1000, 2000, 3000, 5000, 10000] : [400, 1000, 3000, 10000]) {
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(X(nm), 0);
      ctx.lineTo(X(nm), base);
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.fillText(nm < 1000 ? `${nm} nm` : `${nm / 1000} µm`, X(nm), h - foot / 2);
    }
    // Sunlight, in its own colours where you can see them
    for (let x = 0; x < w; x++) {
      const nm = LOW * Math.exp((SPAN * x) / w);
      const v = sun(nm);
      if (v < 0.004) continue;
      const seen = nm > VISIBLE[0] && nm < VISIBLE[1];
      ctx.fillStyle = seen ? `rgb(${hue(nm).join(',')})` : withAlpha(pal.focus, 0.42);
      ctx.fillRect(x, Y(v), 1.2, base - Y(v));
    }
    ctx.strokeStyle = pal.wet;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const v = throughWater(LOW * Math.exp((SPAN * x) / w));
      if (x) ctx.lineTo(x, Y(v));
      else ctx.moveTo(x, Y(v));
    }
    ctx.stroke();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, base);
    ctx.lineTo(w, base);
    ctx.stroke();
    if (this.mode === 'camera') {
      const x = X(this.nm);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, base);
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(x, 9, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // What these eyes use
      const use: Record<Eyes, [number, number]> = { human: VISIBLE, dog: [390, 650], bee: [300, 650], viper: [7500, 14000] };
      const [a, b] = use[this.mode];
      ctx.fillStyle = withAlpha(pal.accent, 0.2);
      ctx.fillRect(X(a), 0, X(b) - X(a), base);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(X(a), 0, X(b) - X(a), 5);
    }
  }

  /** The whole spectrum, 10⁻¹² m to 10³ m */
  private all(pal: Record<string, string>) {
    const cv = this.$('.c-all') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const X = (m: number) => (w * (Math.log10(m) + 12)) / 15;
    const parts: [string, string, number, number][] = [['gamma rays', 'gamma', 1e-12, 1e-11], ['X-rays', 'X', 1e-11, 1e-8], ['ultraviolet', 'UV', 1e-8, 3.9e-7], ['infrared', 'IR', 7e-7, 1e-3], ['microwaves', 'micro', 1e-3, 1], ['radio waves', 'radio', 1, 1e3]];
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let d = -11; d < 3; d++) {
      ctx.beginPath();
      ctx.moveTo(X(10 ** d), h * 0.62);
      ctx.lineTo(X(10 ** d), h);
      ctx.stroke();
    }
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.font = `500 ${w > 560 ? 12 : 11}px ${pal.font}`;
    for (const [long, short, a, b] of parts) {
      ctx.strokeStyle = pal.line;
      ctx.beginPath();
      ctx.moveTo(X(b), 0);
      ctx.lineTo(X(b), h);
      ctx.stroke();
      const room = X(b) - X(a);
      ctx.fillStyle = pal.muted;
      const t = ctx.measureText(long).width < room * (short === 'IR' || short === 'UV' ? 0.55 : 1) - 6 ? long : short;
      // The frame of the camera covers half of the infrared
      if (ctx.measureText(t).width < room - 2) ctx.fillText(t, (X(short === 'IR' ? HIGH * 1e-9 : a) + X(short === 'UV' ? LOW * 1e-9 : b)) / 2, h * 0.36);
    }
    const [a, b] = [X(3.9e-7), X(7e-7)];
    for (let x = a; x < b; x += 0.5) {
      ctx.fillStyle = `rgb(${hue(390 * (700 / 390) ** ((x - a) / (b - a))).join(',')})`;
      ctx.fillRect(x, 0, 0.8, h);
    }
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(X(LOW * 1e-9), 1, X(HIGH * 1e-9) - X(LOW * 1e-9), h - 2);
  }
}

if (!customElements.get('nc-wavelength-camera')) customElements.define('nc-wavelength-camera', WavelengthCameraElement);
