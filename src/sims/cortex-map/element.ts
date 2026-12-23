import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { eccentricityAt, LETTER, magnification, toCortex, toField, WAVE, type Side, type Spot } from './model';
import { FH, FW, paint, type Picture } from './pictures';

/**
 * <nc-cortex-map>: what lies on V1 while you look at something; what you see when somebody touches V1; and a slow wave over V1.
 *
 * Attributes: preset (start | page | friends | letters | touch | write | migraine), lab-href.
 */
type Mode = 'see' | 'touch' | 'wave';
interface Preset {
  mode: Mode;
  picture?: Picture;
  gaze?: [number, number];
  guide?: boolean;
  minute?: number;
}
export const MAP_PRESETS: Record<string, Preset> = {
  start: { mode: 'see', picture: 'rings' },
  page: { mode: 'see', picture: 'page', gaze: [-20, -10] },
  friends: { mode: 'see', picture: 'friends', gaze: [0, 1] },
  letters: { mode: 'see', picture: 'letters' },
  touch: { mode: 'touch' },
  write: { mode: 'touch', guide: true },
  migraine: { mode: 'wave', picture: 'page', gaze: [-6, 0] },
};
const PICTURES: [Picture, string][] = [['rings', 'Rings'], ['page', 'A page'], ['friends', 'Three friends'], ['letters', 'Letters that grow']];
const REACH = 36;
/** The flattened sheets, in mm: length and half of the width */
const LONG = 66;
const HALF = 22;
const GAP = 6;
const WIDE = 2 * LONG + GAP;
/** Pixels per mm of the painted sheets */
const S = 5;
const COARSE = 14;
const FINE = 90;
const FOVEA = 4;
const MINUTES = 24;

export class CortexMapElement extends SimElement {
  private mode: Mode = 'see';
  private picture: Picture = 'rings';
  /** In degrees on the picture, y downwards */
  private gaze: [number, number] = [0, 0];
  private touches: Spot[] = [];
  private guide = false;
  private minute = 0;
  private twin: [number, number] | null = null;
  private cursor: Spot = { side: 'L', u: 25, v: 0 };
  private drag = false;
  private whole: HTMLCanvasElement | null = null;
  private wholeData: ImageData | null = null;
  private wholeFor = '';
  private fine: HTMLCanvasElement | null = null;
  private sheets: HTMLCanvasElement | null = null;
  private sheetsFor = '';
  /** For each pixel of both sheets: degrees from the gaze, y downwards */
  private static where: Float32Array | null = null;
  private drawn = '';

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 1rem; margin-top: 0.8rem; } .c-field { aspect-ratio: ${FW} / ${FH}; cursor: crosshair; touch-action: none; } .c-sheet { aspect-ratio: ${WIDE} / ${2 * HALF + 4}; cursor: crosshair; margin-top: 0.8rem; } .say { min-height: 9em; margin: 0; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.7rem; } h4 { margin: 0.9rem 0 0; font-size: 0.95em; }
        @container (max-width: 700px) { .two { grid-template-columns: minmax(0, 1fr); } .say { min-height: 7em; } }
      </style>
      <div class="sim" part="sim">
        ${head('The picture on your cortex', 'Above: what you look at. Below: what lies on V1 at this moment.', transport({}))}
        ${seg('mode', 'What to do', [['see', 'Look at something'], ['touch', 'Touch the cortex'], ['wave', 'A migraine']])}
        <div class="pics">${seg('picture', 'Picture', PICTURES)}</div>
        <div class="two">
          <figure><canvas class="c-field" tabindex="0" role="application"></canvas><figcaption class="under"></figcaption></figure>
          <div><div class="caption say" aria-live="polite"></div>
            <div class="bar touchbar"><button type="button" class="letter">Show me how to write a T</button><button type="button" class="wipe">Take the needles out</button></div>
            <div class="wavebar">${slider('minute', 'Minutes since it began', 0, MINUTES, 0.25)}</div>
          </div>
        </div>
        <canvas class="c-sheet" tabindex="0" role="application"></canvas>
        <figcaption>V1 of both halves of the brain, unfolded and flattened. Left: left half. Right: right half. In reality, most of it is hidden in a deep fold at the back.</figcaption>
        ${footer([['←→↑↓', 'move the gaze, or the needle'], ['Enter', 'touch'], ['Space', 'play'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('mode', (v) => this.applyPreset(v === 'see' ? 'start' : v === 'touch' ? 'touch' : 'migraine'));
    this.onRadio('picture', (v) => {
      this.picture = v as Picture;
      this.gaze = [0, 0];
      if (v === 'page' && this.mode === 'see') this.gaze = [-20, -10];
      this.sync();
    });
    this.onRange('minute', (v) => (this.pause(), (this.minute = v), this.sync()));
    this.on('.letter', 'click', () => ((this.guide = !this.guide), this.sync()));
    this.on('.wipe', 'click', () => ((this.touches = []), this.sync()));
    this.on('.png', 'click', () => this.savePng([this.$('.c-field'), this.$('.c-sheet')] as HTMLCanvasElement[], 'The picture on the cortex', 'v1-map.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'wave' ? 'migraine' : this.mode === 'touch' ? (this.guide ? 'write' : 'touch') : this.picture === 'rings' ? 'start' : this.picture }));
    this.wirePointers();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  private wirePointers() {
    const f = this.$('.c-field') as HTMLCanvasElement;
    const s = this.$('.c-sheet') as HTMLCanvasElement;
    const deg = (e: PointerEvent): [number, number] => {
      const r = f.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width - 0.5) * FW, ((e.clientY - r.top) / r.height - 0.5) * FH];
    };
    f.addEventListener('pointerdown', (e) => {
      f.setPointerCapture(e.pointerId);
      this.drag = true;
      this.look(...deg(e));
    });
    f.addEventListener('pointermove', (e) => {
      const p = deg(e);
      if (this.drag) return this.look(...p);
      this.twin = this.mode === 'touch' ? null : [p[0] - this.gaze[0], this.gaze[1] - p[1]];
      this.drawn = '';
      this.render();
    });
    for (const n of ['pointerup', 'pointercancel']) f.addEventListener(n, () => (this.drag = false));
    const spot = (e: PointerEvent): Spot | null => {
      const r = s.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * WIDE;
      const v = HALF + 2 - ((e.clientY - r.top) / r.width) * WIDE;
      const side: Side = x < WIDE / 2 ? 'L' : 'R';
      const u = Math.abs(x - WIDE / 2) - GAP / 2;
      return u < 0 ? null : { side, u, v };
    };
    s.addEventListener('pointerdown', (e) => {
      const p = spot(e);
      if (p) (this.cursor = p), this.touch(p);
    });
    s.addEventListener('pointermove', (e) => {
      const p = spot(e);
      this.twin = p && this.mode !== 'touch' ? toField(p, REACH) : null;
      this.drawn = '';
      this.render();
    });
    for (const c of [f, s]) c.addEventListener('pointerleave', () => ((this.twin = null), (this.drawn = ''), this.render()));
    f.addEventListener('keydown', (e) => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      this.look(this.gaze[0] + d[0], this.gaze[1] - d[1]);
    });
    s.addEventListener('keydown', (e) => {
      const d = ARROWS[e.key];
      const c = this.cursor;
      if (d) {
        const out = c.side === 'R' ? d[0] : -d[0];
        const u = c.u + out * 2;
        this.cursor = u < 0 ? { ...c, side: c.side === 'L' ? 'R' : 'L', u: 1 } : { ...c, u: Math.min(LONG - 2, u), v: clamp(c.v + d[1] * 2, -HALF, HALF) };
        this.twin = this.mode === 'touch' ? null : toField(this.cursor, REACH);
      } else if (e.key === 'Enter' && this.mode === 'touch') this.touch(c);
      else return;
      e.preventDefault();
      this.sync();
    });
    for (const n of ['focus', 'blur']) s.addEventListener(n, () => ((this.drawn = ''), this.render()));
  }
  private look(x: number, y: number) {
    this.gaze = [clamp(x, -FW / 2 + 1, FW / 2 - 1), clamp(y, -FH / 2 + 1, FH / 2 - 1)];
    this.twin = null;
    this.sync();
  }
  private touch(p: Spot) {
    if (this.mode !== 'touch' || !toField(p, REACH)) return;
    this.touches = [...this.touches, p].slice(-24);
    this.sync();
  }

  applyPreset(name: string): void {
    const p = MAP_PRESETS[name] ?? MAP_PRESETS.start;
    this.mode = p.mode;
    this.picture = p.picture ?? this.picture;
    this.gaze = p.gaze ? [...p.gaze] : [0, 0];
    this.guide = !!p.guide;
    this.touches = [];
    this.minute = p.minute ?? 0;
    this.twin = null;
    this.pause();
    this.sync();
    if (this.mode === 'wave' && this.isConnected && !this.reducedMotion && this.built2) this.play();
    this.built2 = true;
  }
  private built2 = false;
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}

  protected tick(dt: number): void {
    if (this.mode === 'wave') {
      this.minute += dt * 1.2;
      if (this.minute >= MINUTES) {
        this.minute = MINUTES;
        this.pause();
      }
    } else if (this.mode === 'see') {
      // The gaze jumps about, as eyes do: three times per second
      this.wait -= dt;
      if (this.wait <= 0) {
        this.wait = 0.55;
        if (this.picture === 'page') this.gaze = this.gaze[0] > 24 ? [-28, this.gaze[1] > 18 ? -19.5 : this.gaze[1] + 4.3] : [this.gaze[0] + 7, this.gaze[1]];
        else {
          this.hop = (this.hop + 1) % HOPS.length;
          this.gaze = [...HOPS[this.hop]];
        }
      }
    } else this.pause();
    this.sync();
  }
  private wait = 0;
  private hop = 0;

  private sync() {
    const { mode } = this;
    this.setRadio('mode', mode);
    this.setRadio('picture', this.picture);
    this.$('.pics').hidden = mode === 'touch';
    this.$('.touchbar').hidden = mode !== 'touch';
    this.$('.wavebar').hidden = mode !== 'wave';
    this.$('.play').hidden = mode === 'touch';
    this.setRange('minute', this.minute, `${Math.floor(this.minute)} min`);
    this.text('.letter', this.guide ? 'Hide the help' : 'Show me how to write a T');
    this.text('.under', mode === 'touch' ? 'The person sits in the dark. This is what they report.' : mode === 'wave' ? 'Drag the gaze. The arc comes along.' : 'Drag the white cross. Point at anything to find it on the map below.');
    const s = this.words();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-field').setAttribute('aria-label', mode === 'touch' ? `What the person sees: ${this.touches.length} points of light.` : `${PICTURES.find(([k]) => k === this.picture)![1]}. The gaze is ${Math.round(this.gaze[0])} degrees to the right of the middle and ${Math.round(-this.gaze[1])} above it. Arrow keys move it.`);
    this.$('.c-sheet').setAttribute('aria-label', `The two flattened maps of V1.${mode === 'touch' ? ` Arrow keys move the needle, Enter touches. ${this.touches.length} places touched.` : ''}`);
    this.drawn = '';
    this.render();
  }
  private words(): string {
    if (this.mode === 'touch') {
      if (!this.touches.length) return this.guide ? '<strong>Touch the nine small circles below.</strong> They look like anything but a letter. Then look at what the person sees.' : '<strong>Click somewhere on the cortex below.</strong> A weak current there makes a small light in the view, although the eyes get nothing. Such a light is called a <em>phosphene</em>.';
      const last = this.touches[this.touches.length - 1];
      const p = toField(last, REACH)!;
      const done = LETTER.filter((l) => this.touches.some((t) => near(t, toCortex(...l)))).length;
      if (done === LETTER.length) return '<strong>The person reads a T.</strong> With implants of about a hundred electrodes, blind people have really recognised a few letters in this way. For a face or a street, it is not nearly enough.';
      const e = Math.hypot(...p);
      const size = 2.2 / magnification(e);
      return `<strong>“A light, ${Math.abs(p[0]) < 1 ? 'nearly in the middle' : p[0] < 0 ? 'on the left' : 'on the right'}${Math.abs(p[1]) < 1 ? '' : p[1] > 0 ? ', and up' : ', and down'}.”</strong> You touched the ${last.side === 'L' ? 'left' : 'right'} half of the brain, on its ${last.v < 0 ? 'lower' : 'upper'} side. The light is ${e < 4 ? 'as small as a star' : `about ${size < 1.5 ? 'as wide as a finger at arm’s length' : 'as wide as three fingers at arm’s length'}`}.${this.guide ? ` ${done} of 9 circles.` : ' Now touch a second place 1 cm away. Try it near the middle and far out.'}`;
    }
    if (this.mode === 'wave') {
      const m = this.minute;
      const e = eccentricityAt(m * WAVE);
      if (m < 0.3) return '<strong>A small bright spot, just beside the centre.</strong> Perhaps you have looked into a lamp? No. A wave of overexcited cells has started on the left half of your cortex. Press play. One second is about one minute.';
      if (e < 34) return `<strong>${Math.floor(m)} minutes. A bright zigzag, ${e < 1 ? 'less than one degree' : `${Math.round(e)} degrees`} from the centre.</strong> Below, the wave runs at the same speed all the time: 3 mm per minute. In the view, the zigzag gets larger and faster. Behind it, the cells are exhausted, and there is a hole for some time.`;
      return '<strong>It leaves the view at the side.</strong> For many people, the headache begins now. Karl Lashley drew his own zigzags in 1941 and calculated the speed of the wave from them, years before anybody could see it in a brain.';
    }
    const s: Record<Picture, string> = {
      rings: Math.hypot(...this.gaze) < 0.6 ? '<strong>The rings have become stripes.</strong> The red disc in the middle is only 4 degrees wide, like two fingers at arm’s length, and it gets a quarter of the map. Now look for the dark lower halves. They are on top.' : '<strong>Now something else is in the centre,</strong> and it gets all the room. The rings are still there, but only as a few narrow stripes.',
      page: '<strong>One word is huge.</strong> The words around it have to share what is left, and the edge of the page is only a thin grey border. Press play and read.',
      friends: '<strong>Whom do you look at?</strong> Drag the cross from friend to friend. The face that you look at fills your cortex, and its two halves lie in two different halves of the brain.',
      letters: '<strong>All letters have the same size,</strong> at least down there. If you look at the dot in the middle, you should be able to read all of them, the smallest and the largest, equally well. Now look somewhere else.',
    };
    return s[this.picture];
  }

  /** Degrees from the gaze for each pixel of the two sheets */
  private static lut(): Float32Array {
    if (this.where) return this.where;
    const w = WIDE * S;
    const h = (2 * HALF + 4) * S;
    const a = new Float32Array(w * h * 2).fill(NaN);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = (i + 0.5) / S - WIDE / 2;
        const u = Math.abs(x) - GAP / 2;
        if (u < 0) continue;
        const p = toField({ side: x < 0 ? 'L' : 'R', u, v: HALF + 2 - (j + 0.5) / S }, REACH);
        if (!p) continue;
        a[(j * w + i) * 2] = p[0];
        a[(j * w + i) * 2 + 1] = -p[1];
      }
    return (this.where = a);
  }
  private paintSheets(empty: string) {
    const key = `${this.picture}|${this.mode === 'touch'}|${this.gaze}|${empty}`;
    if (key === this.sheetsFor) return;
    this.sheetsFor = key;
    this.paintWhole();
    const w = WIDE * S;
    const h = (2 * HALF + 4) * S;
    this.sheets ??= Object.assign(document.createElement('canvas'), { width: w, height: h });
    const c = this.sheets.getContext('2d')!;
    const im = c.createImageData(w, h);
    const lut = CortexMapElement.lut();
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(empty.slice(i, i + 2), 16));
    let near: Uint8ClampedArray | null = null;
    const n = 2 * FOVEA * FINE;
    if (this.mode !== 'touch') {
      this.fine ??= Object.assign(document.createElement('canvas'), { width: n, height: n });
      const f = this.fine.getContext('2d', { willReadFrequently: true })!;
      f.setTransform(FINE, 0, 0, FINE, (FOVEA - this.gaze[0]) * FINE, (FOVEA - this.gaze[1]) * FINE);
      paint(f, this.picture);
      near = f.getImageData(0, 0, n, n).data;
    }
    const far = this.wholeData!;
    const [gx, gy] = this.gaze;
    for (let k = 0; k < w * h; k++) {
      const dx = lut[k * 2];
      if (dx !== dx) continue;
      const dy = lut[k * 2 + 1];
      const o = k * 4;
      im.data[o + 3] = 255;
      let src: Uint8ClampedArray | null = null;
      let q = 0;
      const [x, y] = [gx + dx, gy + dy];
      if (near && Math.abs(x) < FW / 2 && Math.abs(y) < FH / 2) {
        if (Math.abs(dx) < FOVEA && Math.abs(dy) < FOVEA) {
          src = near;
          q = (((dy + FOVEA) * FINE) | 0) * n + (((dx + FOVEA) * FINE) | 0);
        } else {
          src = far.data;
          q = (((y + FH / 2) * COARSE) | 0) * far.width + (((x + FW / 2) * COARSE) | 0);
        }
      }
      im.data[o] = src ? src[q * 4] : r;
      im.data[o + 1] = src ? src[q * 4 + 1] : g;
      im.data[o + 2] = src ? src[q * 4 + 2] : b;
    }
    c.putImageData(im, 0, 0);
  }
  private paintWhole() {
    if (this.wholeFor === this.picture) return;
    this.wholeFor = this.picture;
    this.whole ??= Object.assign(document.createElement('canvas'), { width: FW * COARSE, height: FH * COARSE });
    const c = this.whole.getContext('2d', { willReadFrequently: true })!;
    c.setTransform(COARSE, 0, 0, COARSE, (FW / 2) * COARSE, (FH / 2) * COARSE);
    paint(c, this.picture);
    this.wholeData = c.getImageData(0, 0, FW * COARSE, FH * COARSE);
  }

  /** The zigzag on the cortex, as points in mm */
  private zigzag(shift: number): Spot[] {
    const d = this.minute * WAVE;
    const p: Spot[] = [];
    for (let v = -HALF; v <= HALF; v += 1.3) p.push({ side: 'L', u: Math.max(0, d + shift + (Math.round((v + HALF) / 1.3) % 2 ? 1.3 : -1.3)), v });
    return p;
  }

  protected render(): void {
    const f = this.$('.c-field') as HTMLCanvasElement;
    if (!f.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', accent: '--accent', surface: '--surface-3' });
    const key = `${f.offsetWidth}|${pal.bg}`;
    if (this.drawn === key) return;
    this.drawn = key;
    this.paintSheets(/^#[0-9a-f]{6}$/i.test(pal.surface) ? pal.surface : '#223');
    this.drawField(f);
    this.drawSheets(this.$('.c-sheet') as HTMLCanvasElement, pal);
  }

  private drawField(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / FW;
    const [gx, gy] = this.gaze;
    const X = (x: number) => (FW / 2 + gx + x) * z;
    const Y = (y: number) => (FH / 2 + gy - y) * z;
    if (this.mode === 'touch') {
      c.fillStyle = '#05070d';
      c.fillRect(0, 0, w, h);
      for (const t of this.touches) {
        const p = toField(t, REACH);
        if (!p) continue;
        const r = Math.max(2.2, (1.3 / magnification(Math.hypot(...p))) * z);
        const g = c.createRadialGradient(X(p[0]), Y(p[1]), 0, X(p[0]), Y(p[1]), r * 1.8);
        g.addColorStop(0, '#fffbe2');
        g.addColorStop(0.5, 'rgba(255, 236, 160, 0.75)');
        g.addColorStop(1, 'rgba(255, 220, 120, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(X(p[0]), Y(p[1]), r * 1.8, 0, 7);
        c.fill();
      }
    } else {
      this.paintWhole();
      c.imageSmoothingQuality = 'high';
      c.drawImage(this.whole!, 0, 0, w, h);
    }
    if (this.mode === 'wave' && this.minute > 0.05) {
      const d = this.minute * WAVE;
      // The hole behind the wave
      const edge = (u: number): [number, number][] => Array.from({ length: 41 }, (_, i) => toField({ side: 'L', u: Math.max(0, u), v: ((i - 20) / 20) * 21 })).filter((p): p is [number, number] => !!p);
      const out = edge(d - 0.8);
      const inn = edge(d - 11);
      c.save();
      c.filter = `blur(${z * 0.35}px)`;
      c.beginPath();
      [...out, ...inn.reverse()].forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))));
      c.fillStyle = 'rgba(150, 150, 150, 0.93)';
      c.fill();
      c.restore();
      for (const [k, col] of [['#10131c'], ['#ffffff'], ['#ffd34d'], ['#6fb7ff']].map((q, i) => [i, q[0]] as const)) {
        const pts = this.zigzag((k - 1.5) * 1.1);
        c.beginPath();
        let begun = false;
        for (const s of pts) {
          const p = toField(s);
          if (!p) continue;
          if (begun) c.lineTo(X(p[0]), Y(p[1]));
          else c.moveTo(X(p[0]), Y(p[1]));
          begun = true;
        }
        c.lineJoin = 'miter';
        c.strokeStyle = col;
        c.lineWidth = Math.max(1, (0.8 / magnification(eccentricityAt(d))) * z);
        c.stroke();
      }
    }
    if (this.twin) dot(c, X(this.twin[0]), Y(this.twin[1]));
    // The gaze
    for (const [col, lw] of [['#10131c', 5], ['#ffffff', 2.2]] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(X(0) - 9, Y(0));
      c.lineTo(X(0) - 3, Y(0));
      c.moveTo(X(0) + 3, Y(0));
      c.lineTo(X(0) + 9, Y(0));
      c.moveTo(X(0), Y(0) - 9);
      c.lineTo(X(0), Y(0) - 3);
      c.moveTo(X(0), Y(0) + 3);
      c.lineTo(X(0), Y(0) + 9);
      c.stroke();
    }
  }

  private drawSheets(cv: HTMLCanvasElement, pal: { text: string; muted: string; accent: string; bg: string }) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / WIDE;
    const X = (s: Spot) => (WIDE / 2 + (s.side === 'L' ? -1 : 1) * (GAP / 2 + s.u)) * z;
    const Y = (s: Spot) => (HALF + 2 - s.v) * z;
    c.clearRect(0, 0, w, h);
    c.imageSmoothingQuality = 'high';
    c.drawImage(this.sheets!, 0, 0, w, h);
    const path = (pts: ([number, number] | null)[], close = false) => {
      c.beginPath();
      pts.forEach((p, i) => {
        const s = toCortex(p![0], p![1]);
        if (i) c.lineTo(X(s), Y(s));
        else c.moveTo(X(s), Y(s));
      });
      if (close) c.closePath();
      c.stroke();
    };
    const arc = (e: number, m: number): [number, number][] => Array.from({ length: 31 }, (_, i) => ((a) => [m * Math.max(1e-6, e * Math.cos(a)), e * Math.sin(a)] as [number, number])(((i - 15) / 15) * (Math.PI / 2)));
    const ray = (m: number, up: number): [number, number][] => Array.from({ length: 30 }, (_, i) => [m * 1e-6, up * REACH * (i / 29) ** 2]);
    const small = w < 520;
    for (const m of [-1, 1]) {
      c.strokeStyle = this.mode === 'touch' ? withAlpha(pal.text, 0.3) : 'rgba(255,255,255,0.4)';
      c.lineWidth = 1;
      c.setLineDash([3, 4]);
      if (this.mode !== 'see' || this.picture !== 'rings') for (const e of [2, 5, 10, 20]) path(arc(e, m));
      path(Array.from({ length: 20 }, (_, i) => [m * REACH * ((i + 0.01) / 19) ** 2, 0]));
      c.setLineDash([]);
      c.strokeStyle = pal.text;
      c.lineWidth = 1.8;
      path(ray(m, 1));
      path(ray(m, -1));
      path(arc(REACH, m));
    }
    c.font = `600 ${small ? 9.5 : 12}px system-ui, sans-serif`;
    c.textAlign = 'center';
    const tag = (t: string, x: number, y: number, col = pal.muted) => {
      c.lineWidth = 3.5;
      c.strokeStyle = pal.bg;
      c.strokeText(t, x, y);
      c.fillStyle = col;
      c.fillText(t, x, y);
    };
    if (!small) for (const e of [2, 5, 10, 20]) for (const m of [-1, 1]) {
      const s = toCortex(m * 1e-6, e);
      tag(`${e}°`, X(s), Y(s) + 15);
    }
    tag('centre of', w / 2, h * 0.2, pal.text);
    tag('the view', w / 2, h * 0.2 + (small ? 11 : 15), pal.text);
    c.strokeStyle = pal.text;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(w / 2, h * 0.2 + (small ? 16 : 24));
    c.lineTo(w / 2, h * 0.46);
    c.moveTo(w / 2 - 4, h * 0.46 - 5);
    c.lineTo(w / 2, h * 0.46);
    c.lineTo(w / 2 + 4, h * 0.46 - 5);
    c.stroke();
    tag(small ? 'left half' : 'left half of the brain', w * 0.13, small ? 10 : 15);
    tag(small ? 'right half' : 'right half of the brain', w * 0.87, small ? 10 : 15);
    if (this.mode === 'touch') {
      if (this.guide)
        for (const l of LETTER) {
          const s = toCortex(...l);
          c.beginPath();
          c.arc(X(s), Y(s), 7, 0, 7);
          c.strokeStyle = this.touches.some((t) => near(t, s)) ? withAlpha(pal.text, 0.3) : pal.accent;
          c.lineWidth = 2;
          c.stroke();
        }
      for (const t of this.touches) dot(c, X(t), Y(t));
    }
    if (this.mode === 'wave') {
      const d = this.minute * WAVE;
      c.save();
      // Only where there is cortex
      c.beginPath();
      const rim = [...ray(1, 1), ...arc(REACH, 1).reverse(), ...ray(1, -1).reverse()].map((p) => toCortex(p[0], p[1]));
      rim.forEach((s, i) => (i ? c.lineTo(X(s), Y(s)) : c.moveTo(X(s), Y(s))));
      c.clip();
      const x = (u: number) => X({ side: 'L', u, v: 0 });
      const g = c.createLinearGradient(x(d - 13), 0, x(d + 2), 0);
      g.addColorStop(0, 'rgba(20, 24, 40, 0)');
      g.addColorStop(0.35, 'rgba(20, 24, 40, 0.75)');
      g.addColorStop(0.8, 'rgba(20, 24, 40, 0.8)');
      g.addColorStop(0.87, '#ffd34d');
      g.addColorStop(0.93, '#ffffff');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = g;
      c.fillRect(x(d + 2), 0, x(d - 13) - x(d + 2), h);
      c.restore();
    }
    if (this.twin) {
      const s = toCortex(...this.twin);
      if (Math.hypot(...this.twin) < REACH) dot(c, X(s), Y(s));
    }
    if (this.root.activeElement === cv && cv.matches(':focus-visible')) {
      c.strokeStyle = pal.text;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(X(this.cursor), Y(this.cursor), 9, 0, 7);
      c.stroke();
    }
  }
}
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const HOPS: [number, number][] = [[0, 0], [-20, 3], [-18, 2], [20, 4], [1, 2], [29, -17], [-3, -8], [12, 12]];
const near = (a: Spot, b: Spot) => a.side === b.side && Math.hypot(a.u - b.u, a.v - b.v) < 2.6;
function dot(c: CanvasRenderingContext2D, x: number, y: number) {
  c.beginPath();
  c.arc(x, y, 5, 0, 7);
  c.fillStyle = '#ff5fa2';
  c.fill();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.8;
  c.stroke();
}

if (!customElements.get('nc-cortex-map')) customElements.define('nc-cortex-map', CortexMapElement);
