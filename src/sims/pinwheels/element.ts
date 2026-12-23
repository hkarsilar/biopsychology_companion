import { SimElement } from '../shared/sim-element';
import { click, unlockAudio } from '../shared/audio';
import { setSetting, soundOn } from '../shared/settings';
import { clamp, footer, head, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { angle, BACK, DEEP, eye, track, turned, WIDE, type Unit } from './model';

/**
 * <nc-pinwheels>: a block of visual cortex and an electrode. What do the cells on its way like?
 *
 * Attributes: preset (down | along | eyes | top), x, lean, lab-href.
 */
interface Preset {
  x: number;
  lean: number;
  eyes?: boolean;
  done?: boolean;
}
export const PIN_PRESETS: Record<string, Preset> = {
  down: { x: 1.1, lean: 0 },
  along: { x: 0.3, lean: 60 },
  eyes: { x: 0.3, lean: 60, eyes: true, done: true },
};
/** mm per second */
const SPEED = 0.45;
/** Geometry of the drawing, in mm: the front is WIDE × DEEP, the top leans back */
const SKEW = 0.42;
const FLAT = 0.42;
const PAD = 0.14;
const VW = WIDE + BACK * SKEW + 2 * PAD;
const VH = DEEP + BACK * FLAT + 2 * PAD + 0.42;
const hue = (a: number): string => `hsl(${(((a % 180) + 180) % 180) * 2} 62% 58%)`;

export class PinwheelsElement extends SimElement {
  private x = 1.1;
  private lean = 0;
  private eyes = false;
  private reached = 0;
  private units: Unit[] = [];
  private top: HTMLCanvasElement | null = null;
  private front: HTMLCanvasElement | null = null;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 1rem; margin-top: 0.8rem; align-items: start; } .c-block { aspect-ratio: ${VW} / ${VH}; cursor: crosshair; touch-action: pan-y; } .c-graph { aspect-ratio: 1.25; } .say { min-height: 7.4em; margin: 0 0 0.8rem; } .ctl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem 1.6rem; margin-top: 0.4rem; }
        @container (max-width: 700px) { .two, .ctl { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('A walk through the cortex', 'Every small bar shows the favourite line of one cell.', transport({}))}
        <div class="two">
          <figure><canvas class="c-block" role="img"></canvas><figcaption>A block of V1, about 3 mm wide. The colours stand for the favourite line. Drag inside the front side to aim the electrode.</figcaption></figure>
          <div><div class="caption say" aria-live="polite"></div><figure><canvas class="c-graph" role="img"></canvas><figcaption>Cell after cell: what each of them likes.</figcaption></figure></div>
        </div>
        <div class="ctl"><div>${slider('x', 'Where the electrode goes in', 0.1, 3, 0.05)}${slider('lean', 'How much it leans', 0, 75, 1)}</div><div>${toggle('eyes', 'Show which eye the cells listen to', 'Dark bands: mainly the left eye. Bright bands: mainly the right eye.')}${toggle('sound', 'Listen to the cells', 'One click for each cell on the way.')}</div></div>
        ${footer([['Space', 'push or stop'], ['E', 'eyes'], ['R', 'pull it out']])}
      </div>`);
    this.wireTransport({ e: () => ((this.eyes = !this.eyes), this.sync()) });
    this.onRange('x', (v) => ((this.x = v), this.aim()));
    this.onRange('lean', (v) => ((this.lean = v), this.aim()));
    this.on('.eyes', 'change', (e) => ((this.eyes = (e.target as HTMLInputElement).checked), this.sync()));
    this.on('.sound', 'change', (e) => {
      unlockAudio();
      setSetting('sound', (e.target as HTMLInputElement).checked);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-block'), this.$('.c-graph')] as HTMLCanvasElement[], 'A walk through the cortex', 'columns.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ x: this.x, lean: this.lean }));
    const cv = this.$('.c-block') as HTMLCanvasElement;
    let drag = false;
    const point = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * VW - PAD;
      const pz = ((e.clientY - r.top) / r.width) * VW - PAD - BACK * FLAT;
      if (pz < 0.05) this.x = clamp(px - Math.max(0, -pz) * (SKEW / FLAT), 0.1, 3);
      else this.lean = clamp((Math.atan2(px - this.x, pz) * 180) / Math.PI, 0, 75);
      this.aim();
    };
    cv.addEventListener('pointerdown', (e) => {
      drag = true;
      cv.setPointerCapture(e.pointerId);
      point(e);
    });
    cv.addEventListener('pointermove', (e) => drag && point(e));
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (drag = false));
    this.applyPreset(this.getAttribute('preset') ?? 'down');
    this.x = this.numAttr('x', 0.1, 3, this.x);
    this.lean = this.numAttr('lean', 0, 75, this.lean);
    if (this.hasAttribute('x') || this.hasAttribute('lean')) this.aim();
  }
  applyPreset(name: string): void {
    const p = PIN_PRESETS[name] ?? PIN_PRESETS.down;
    this.x = p.x;
    this.lean = p.lean;
    this.eyes = !!p.eyes;
    this.aim();
    if (p.done) this.reached = this.end;
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'down');
  }
  stepOnce(): void {}
  private aim() {
    this.pause();
    this.units = track(this.x, this.lean);
    this.reached = 0;
    this.sync();
  }
  private get end() {
    return this.units[this.units.length - 1]?.d ?? 0;
  }
  play(): void {
    if (this.reached >= this.end) this.reached = 0;
    if (this.reducedMotion) {
      this.reached = this.end;
      return this.sync();
    }
    super.play();
  }
  protected onSettings(): void {
    this.setChecked('sound', soundOn());
  }
  protected tick(dt: number): void {
    const before = this.met.length;
    this.reached = Math.min(this.end, this.reached + dt * SPEED);
    if (this.met.length !== before) {
      if (soundOn()) click(0.8 + ((this.met[this.met.length - 1].angle + 90) / 180) * 0.9, 0.25);
      this.words();
    }
    if (this.reached >= this.end) this.pause();
  }
  private get met(): Unit[] {
    return this.units.filter((u) => u.d <= this.reached + 1e-9);
  }

  private sync() {
    this.setRange('x', this.x, `${this.x.toFixed(2)} mm`);
    this.setRange('lean', this.lean, this.lean < 1 ? 'straight' : `${Math.round(this.lean)}°`);
    this.setChecked('eyes', this.eyes);
    this.setChecked('sound', soundOn());
    this.words();
    this.render();
  }
  private words() {
    const m = this.met;
    const t = turned(m);
    const done = this.reached >= this.end && m.length > 0;
    const sides = m.filter((u, i) => i && u.eye !== m[i - 1].eye).length;
    let s: string;
    if (!m.length) s = `<strong>Press play</strong> to push the electrode in${this.lean < 5 ? ', straight down' : ' at an angle, so that it travels along the surface'}. It stops at every cell and finds out which line this cell likes.`;
    else if (!done) s = `<strong>Cell ${m.length}.</strong> It likes ${name(m[m.length - 1].angle)}. ${t < 12 ? 'All cells so far like nearly the same.' : `Since the first cell, the favourite line has turned by ${Math.round(t)} degrees.`}`;
    else if (t < 25) s = `<strong>${m.length} cells, and all of them like the same line.</strong> Cells that sit below each other form a <em>column</em>, from the surface down to the white matter.`;
    else s = `<strong>${m.length} cells. Step by step, the favourite line has turned${t > 340 ? `, ${Math.floor(t / 180)} times through all directions` : ` by ${Math.round(t)} degrees`}.</strong> Neighbours like nearly the same. ${this.eyes ? `And on the way, the electrode has changed ${sides} times from one eye to the other.` : 'It takes about a millimetre until every direction has had its turn.'}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-block').setAttribute('aria-label', `A block of cortex with an electrode that goes in at ${this.x.toFixed(1)} millimetres and leans by ${Math.round(this.lean)} degrees. It has met ${m.length} cells.`);
    this.$('.c-graph').setAttribute('aria-label', m.length ? `The favourite line of ${m.length} cells, which turns by ${Math.round(t)} degrees in total.` : 'An empty graph.');
  }

  private paint() {
    const P = 110;
    const make = (h: number, f: (x: number, y: number) => number) => {
      const cv = Object.assign(document.createElement('canvas'), { width: Math.round(WIDE * P), height: Math.round(h * P) });
      const c = cv.getContext('2d')!;
      const n = 3;
      for (let j = 0; j < cv.height; j += n)
        for (let i = 0; i < cv.width; i += n) {
          c.fillStyle = hue(f(i / P, j / P));
          c.fillRect(i, j, n, n);
        }
      return cv;
    };
    // The back of the block is at the top of the picture
    this.top = make(BACK, (x, y) => angle(x, y - BACK));
    this.front = make(DEEP, (x) => angle(x, 0));
  }

  protected render(): void {
    const cv = this.$('.c-block') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    if (!this.top) this.paint();
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', bg: '--bg', line: '--border-strong' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / VW;
    c.clearRect(0, 0, w, h);
    const [ox, oy] = [PAD * z, (PAD + BACK * FLAT) * z];
    const bar = (x: number, y: number, a: number, len: number, lw: number, col: string) => {
      const q = (a * Math.PI) / 180;
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(x - Math.sin(q) * len, y + Math.cos(q) * len);
      c.lineTo(x + Math.sin(q) * len, y - Math.cos(q) * len);
      c.stroke();
    };
    // Top
    c.save();
    c.transform(1, 0, -SKEW, FLAT, ox + BACK * SKEW * z, PAD * z);
    c.drawImage(this.top!, 0, 0, WIDE * z, BACK * z);
    c.fillStyle = 'rgba(0,0,0,0.08)';
    c.fillRect(0, 0, WIDE * z, BACK * z);
    if (this.eyes) {
      const n = 0.05;
      for (let y = 0; y < BACK; y += n)
        for (let x = 0; x < WIDE; x += n) {
          c.fillStyle = eye(x, y - BACK) === 'L' ? 'rgba(10,14,28,0.6)' : 'rgba(255,255,255,0.28)';
          c.fillRect(x * z, y * z, n * z + 0.6, n * z + 0.6);
        }
    }
    for (let y = 0.13; y < BACK; y += 0.21) for (let x = 0.1; x < WIDE; x += 0.18) bar(x * z, y * z, angle(x, y - BACK), 0.062 * z, 1.6, 'rgba(12,16,28,0.85)');
    c.restore();
    // Front
    c.drawImage(this.front!, ox, oy, WIDE * z, DEEP * z);
    if (this.eyes)
      for (let x = 0; x < WIDE; x += 0.02) {
        c.fillStyle = eye(x, 0) === 'L' ? 'rgba(10,14,28,0.6)' : 'rgba(255,255,255,0.28)';
        c.fillRect(ox + x * z, oy, 0.02 * z + 0.6, DEEP * z);
      }
    for (let d = 0.14; d < DEEP; d += 0.19) for (let x = 0.09; x < WIDE; x += 0.18) bar(ox + x * z, oy + d * z, angle(x, 0), 0.052 * z, 1.5, 'rgba(12,16,28,0.6)');
    // White matter below, and the edges
    c.fillStyle = withAlpha(pal.text, 0.12);
    c.fillRect(ox, oy + DEEP * z, WIDE * z, 0.3 * z);
    c.strokeStyle = pal.text;
    c.lineWidth = 1.5;
    c.strokeRect(ox, oy, WIDE * z, DEEP * z);
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(ox + BACK * SKEW * z, PAD * z);
    c.lineTo(ox + (WIDE + BACK * SKEW) * z, PAD * z);
    c.lineTo(ox + WIDE * z, oy);
    c.stroke();
    c.font = `600 ${Math.max(10, 0.115 * z)}px system-ui, sans-serif`;
    c.fillStyle = pal.muted;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('white matter', ox + 0.08 * z, oy + (DEEP + 0.15) * z);
    c.textAlign = 'right';
    c.fillText('1 mm', ox + (WIDE - 1.08) * z, oy + (DEEP + 0.15) * z);
    c.fillStyle = pal.text;
    c.fillRect(ox + (WIDE - 1.02) * z, oy + (DEEP + 0.13) * z, 1 * z, 3);
    // Electrode
    const a = (this.lean * Math.PI) / 180;
    const at = (d: number): [number, number] => [ox + (this.x + Math.sin(a) * d) * z, oy + Math.cos(a) * d * z];
    const [ex, ey] = at(this.end);
    c.setLineDash([4, 4]);
    c.strokeStyle = 'rgba(255,255,255,0.85)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(...at(0));
    c.lineTo(ex, ey);
    c.stroke();
    c.setLineDash([]);
    c.lineCap = 'round';
    for (const [col, lw] of [['#10131c', 6], ['#e9eef8', 3]] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(...at(-0.7));
      c.lineTo(...at(this.reached));
      c.stroke();
    }
    c.lineCap = 'butt';
    this.met.forEach((u, i, all) => {
      const [x, y] = [ox + u.x * z, oy + u.z * z];
      const last = i === all.length - 1;
      if (i % 2 && !last) return;
      const r = (last && this.playing ? 0.095 : 0.066) * z;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fillStyle = '#ffffff';
      c.fill();
      c.strokeStyle = '#10131c';
      c.lineWidth = 1;
      c.stroke();
      bar(x, y, u.angle, r * 0.75, Math.max(2, r * 0.28), '#10131c');
    });
    this.drawGraph(pal);
  }
  private drawGraph(pal: { text: string; muted: string; line: string }) {
    const cv = this.$('.c-graph') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const [l, r, t, b] = [40, 12, 14, 38];
    const strip = this.eyes ? 20 : 0;
    const X = (d: number) => l + (d / Math.max(1, this.end)) * (w - l - r);
    const Y = (a: number) => t + ((90 - a) / 180) * (h - t - b - strip);
    c.strokeStyle = pal.line;
    c.lineWidth = 1;
    c.strokeRect(l, t, w - l - r, h - t - b);
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (const a of [90, 45, 0, -45, -90]) {
      c.save();
      c.translate(l - 18, Y(a));
      c.rotate((a * Math.PI) / 180);
      c.fillStyle = pal.text;
      c.fillRect(-1.5, -9, 3, 18);
      c.restore();
      c.strokeStyle = withAlpha(pal.muted, 0.25);
      c.beginPath();
      c.moveTo(l, Y(a));
      c.lineTo(w - r, Y(a));
      c.stroke();
    }
    c.fillStyle = pal.muted;
    for (let d = 0; d <= this.end; d += 0.5) c.fillText(d.toFixed(1), X(d), h - b + 15);
    c.fillText('distance along the electrode, mm', l + (w - l - r) / 2, h - 7);
    if (this.eyes) {
      const m = this.met;
      const y = h - b - 16;
      for (let i = 0; i < m.length; ) {
        let j = i;
        while (j + 1 < m.length && m[j + 1].eye === m[i].eye) j++;
        const [x0, x1] = [X(m[i].d - 0.03), X(m[j].d + 0.03)];
        c.fillStyle = m[i].eye === 'L' ? '#10131c' : '#f2f2f2';
        c.fillRect(x0, y, x1 - x0, 16);
        c.strokeStyle = pal.muted;
        c.lineWidth = 0.8;
        c.strokeRect(x0, y, x1 - x0, 16);
        c.fillStyle = m[i].eye === 'L' ? '#f2f2f2' : '#10131c';
        if (x1 - x0 > 12) c.fillText(m[i].eye, (x0 + x1) / 2, y + 12);
        i = j + 1;
      }
    }
    for (const u of this.met) {
      const a = (((u.angle + 90) % 180) + 180) % 180 - 90;
      c.beginPath();
      c.arc(X(u.d), Y(a), 4.2, 0, 7);
      c.fillStyle = hue(u.angle);
      c.fill();
      c.strokeStyle = pal.text;
      c.lineWidth = 0.8;
      c.stroke();
    }
  }
}
function name(a: number): string {
  const v = (((a + 90) % 180) + 180) % 180 - 90;
  if (Math.abs(v) < 12) return 'upright lines';
  if (Math.abs(v) > 78) return 'flat lines';
  return `lines that lean to the ${v > 0 ? 'right' : 'left'}`;
}

if (!customElements.get('nc-pinwheels')) customElements.define('nc-pinwheels', PinwheelsElement);
