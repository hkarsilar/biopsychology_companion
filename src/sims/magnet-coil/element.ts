import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { BrainVolume, slice, WINDOW } from '../shared/brain/volume';
import { PLAIN } from '../shared/brain/palette';
import { infoOf } from '../shared/brain/regions';
import { place } from '../shared/brain/views';
import { coilAt, COUNTS, fieldAt, FIRE, isDoctorsSpot, MID, push, RADII, surfaceOf, targetsOf, twitch, way, type Coil, type Shape, type Surface, type Target, type Targets, type V3 } from './model';

/**
 * <nc-magnet-coil>: hold a magnetic coil to the head, look where its field goes, and press.
 *
 * Attributes: preset, y, z (place of the coil in mm), power (percent), shape (eight | round), present, lab-href.
 */

interface Setup {
  y: number;
  z: number;
  power: number;
  shape?: Shape;
}
export const COIL_PRESETS: Record<string, Setup> = {
  start: { y: 14, z: 60, power: 60 },
  threshold: { y: -14, z: 50, power: 60 },
  flash: { y: -70, z: 40, power: 80 },
  speech: { y: -10, z: 30, power: 60 },
  deep: { y: -22, z: -20, power: 100 },
  round: { y: 2, z: 46, power: 90, shape: 'round' },
  doctor: { y: -14, z: 50, power: 60 },
};
const GOALS = ['Make her right thumb jump', 'Threshold: 4 to 6 jumps in ten pulses', 'Let her see a flash', 'Stop her counting', 'The doctors’ spot: 6 cm in front of the hand spot'];
type Kind = 'one' | 'slow' | 'fast';

export class MagnetCoilElement extends SimElement {
  private y = 14;
  private z = 60;
  private power = 60;
  private shape: Shape = 'eight';
  private coil: Coil = coilAt(14, 60);
  private pic: BrainPicture | null = null;
  private vol: BrainVolume | null = null;
  private cells: Targets | null = null;
  private surf: Surface | null = null;
  private box = { x: 0, y: 0, w: 1 };
  private paintOver = document.createElement('canvas');
  private cut = document.createElement('canvas');
  private stale = true;
  /** Where on the picture the field is strongest */
  private peak: [number, number] = [0.5, 0.5];
  private luck = rng(3);
  /** Answers of the thumb muscle, in mV: all pulses of the last series */
  private series: number[] = [];
  private dots: { u: number; v: number; mv: number }[] = [];
  private best: { mv: number; coil: Coil } | null = null;
  private left = 0;
  private kind: Kind = 'one';
  private wait = 0;
  /** Seconds since the last pulse */
  private t = 9;
  private now: Partial<Record<Target, boolean>> = {};
  private won = new Set<number>();
  private told = '';

  protected build(): void {
    this.html(`
      <style>
        .goals { display: flex; flex-wrap: wrap; gap: 0.3rem 0.45rem; margin: 0 0 0.9rem; padding: 0; list-style: none; font-size: 0.9em; } .goals li { border: 1px solid var(--border-strong); border-radius: 999px; padding: 0.15rem 0.75rem; } .goals .won { background: color-mix(in srgb, var(--good) 22%, transparent); border-color: var(--good); }
        .main { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 0.8rem; } .side { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.6rem; align-content: start; }
        .c-brain { aspect-ratio: 1.01; cursor: grab; } .c-cut { aspect-ratio: 1.12; } .c-hand { aspect-ratio: 1.75; }
        .press { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.9rem 0; } .knobs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem 1.6rem; align-items: end; }
        .say { min-height: 6.4em; margin-top: 0.9rem; } .say p { margin: 0 0 0.35rem; } .say p:last-child { margin: 0; } .say q { font-weight: 600; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .main, .knobs { grid-template-columns: minmax(0, 1fr); } .side { grid-template-columns: repeat(2, minmax(0, 1fr)); } .c-hand { aspect-ratio: 1.12; } .c-brain { aspect-ratio: 1.12; } }
      </style>
      <div class="sim" part="sim">
        ${head('The magnetic coil', 'She is awake, counts aloud and keeps her right hand still. Move the coil, then press.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <ul class="goals" aria-label="Goals">${GOALS.map((g) => `<li>${g}</li>`).join('')}</ul>
        <p class="wait">Loading the brain…</p>
        <div class="all" hidden>
          <div class="main">
            <figure><canvas class="c-brain" tabindex="0" role="application" aria-label="The left side of the brain with the coil. Move the coil with the arrow keys and press Enter for a pulse."></canvas><figcaption class="where"></figcaption></figure>
            <div class="side">
              <figure><canvas class="c-cut" role="img" aria-label="A cut through the head below the coil. The field is strong at the surface and fades quickly with depth."></canvas><figcaption>A cut below the coil. White line: inside it, cells fire.</figcaption></figure>
              <figure><canvas class="c-hand" role="img" aria-label="Her right hand, and the electrical answer of the thumb muscle"></canvas><figcaption class="mv"></figcaption></figure>
            </div>
          </div>
          <div class="press"><button type="button" class="step primary">One pulse</button><button type="button" class="slow">Ten single pulses</button><button type="button" class="fast">Ten pulses in one second</button></div>
          <div class="knobs"><div>${slider('power', 'Strength of the pulse', 20, 100, 1)}</div><div>${seg('shape', 'Coil', [['eight', 'Two rings'], ['round', 'One large ring']])}</div></div>
          <div class="caption say" aria-live="polite"></div>
        </div>
        ${footer([['← → ↑ ↓', 'move the coil'], ['Enter', 'one pulse'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.on('.slow', 'click', () => this.fire('slow'));
    this.on('.fast', 'click', () => this.fire('fast'));
    this.onRange('power', (v) => {
      this.power = v;
      this.moved();
    });
    this.onRadio('shape', (v) => {
      this.shape = v as Shape;
      this.moved();
    });
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    const to = (e: MouseEvent) => {
      if (!this.pic) return;
      const r = cv.getBoundingClientRect();
      const [u, v] = [(e.clientX - r.left - this.box.x) / this.box.w, (e.clientY - r.top - this.box.y) / (this.box.w / this.pic.aspect)];
      this.y = clamp(80 - u * 192, -126, 84);
      this.z = clamp(84 - v * 160, -56, 92);
      this.moved();
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && e.buttons & 1) to(e);
    });
    cv.addEventListener('click', to);
    cv.addEventListener('keydown', (e) => {
      const d: Record<string, [number, number]> = { ArrowLeft: [4, 0], ArrowRight: [-4, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] };
      if (d[e.key]) {
        this.y = clamp(this.y + d[e.key][0], -126, 84);
        this.z = clamp(this.z + d[e.key][1], -56, 92);
        this.moved();
      } else if (e.key === 'Enter') this.fire('one');
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-cut') as HTMLCanvasElement], 'The magnetic coil', 'coil.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ y: Math.round(this.y), z: Math.round(this.z), power: this.power, shape: this.shape }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    this.y = this.numAttr('y', -126, 84, this.y);
    this.z = this.numAttr('z', -56, 92, this.z);
    this.power = Math.round(this.numAttr('power', 20, 100, this.power));
    const s = this.getAttribute('shape');
    if (s === 'eight' || s === 'round') this.shape = s;
    this.moved();
    void Promise.all([BrainPicture.load('lateral'), BrainVolume.load()]).then(
      ([pic, vol]) => {
        this.pic = pic;
        this.vol = vol;
        this.cells = targetsOf(vol);
        this.surf = surfaceOf(vol);
        this.$('.wait').hidden = true;
        this.$('.all').hidden = false;
        this.moved();
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = COIL_PRESETS[name] ?? COIL_PRESETS.start;
    this.y = p.y;
    this.z = p.z;
    this.power = p.power;
    this.shape = p.shape ?? 'eight';
    this.dots = [];
    this.moved();
  }
  reset(): void {
    this.won.clear();
    this.best = null;
    this.luck = rng(3);
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {
    this.fire('one');
  }

  private moved() {
    this.coil = coilAt(this.y, this.z, this.shape);
    this.stale = true;
    this.left = 0;
    this.series = [];
    this.now = {};
    this.t = 9;
    this.told = '<p>Press, and see what happens.</p>';
    this.sync();
  }

  private fire(kind: Kind) {
    if (!this.cells) return;
    this.kind = kind;
    this.series = [];
    this.left = kind === 'one' ? 1 : 10;
    this.wait = 0;
    if (this.reducedMotion) {
      while (this.left > 0) this.pulse();
      this.t = 0.05;
      this.tell();
      this.sync();
    } else if (!this.playing) this.play();
  }

  private pulse() {
    const c = this.cells!;
    const s = (k: Target) => push(this.coil, c[k], this.power);
    // Two random numbers make one that is close to a bell curve
    const mv = twitch(s('hand'), (this.luck() + this.luck() + this.luck() - 1.5) * 2);
    this.left--;
    this.t = 0;
    this.series.push(mv);
    this.now = { hand: mv > COUNTS, face: s('face') > 1.05, leg: s('leg') > 1.08, v1: s('v1') > 1, speech: this.kind === 'fast' && s('speech') > 1, prefrontal: s('prefrontal') > 1 };
    if (mv > (this.best?.mv ?? COUNTS)) this.best = { mv, coil: this.coil };
    const [u, v] = place('lateral', this.coil.at);
    this.dots = [...this.dots, { u, v, mv }].slice(-120);
    if (mv > COUNTS) this.won.add(0);
    if (this.now.v1) this.won.add(2);
    if (this.now.speech) this.won.add(3);
  }

  protected tick(dt: number): void {
    this.t += dt;
    if (this.left > 0) {
      this.wait -= dt;
      if (this.wait <= 0) {
        this.pulse();
        this.wait = this.kind === 'fast' ? 0.1 : 0.45;
        if (!this.left) this.tell();
        this.sync();
      }
    } else if (this.t > 1.2) this.pause();
  }

  private tell() {
    const n = this.series.filter((m) => m > COUNTS).length;
    const many = this.kind !== 'one';
    const said: string[] = [];
    const why: string[] = [];
    if (this.now.speech) {
      said.push('Five, six, sev…… eight. I knew the word, but it did not come out!');
      why.push('<strong>Broca’s area</strong> was disturbed for one second. A single pulse would not have been enough.');
    }
    if (n) {
      said.push(many ? `My thumb jumped ${n === 1 ? 'once' : `${n} times`}.` : 'My right thumb just jumped. I did not do that!');
      why.push(`The <strong>motor cortex</strong> of the left side sent a signal down to the right hand${many ? `: ${n} of 10` : ''}.`);
    }
    if (this.now.face) {
      said.push('My lip twitched.');
      why.push('The face area lies below the hand area.');
    }
    if (this.now.leg) {
      said.push('My right foot moved.');
      why.push('The leg area hides between the hemispheres. You reach it only from the top and with much power.');
    }
    if (this.now.v1) {
      said.push('A flash, on the right! With my eyes closed!');
      why.push('This is a <strong>phosphene</strong>, light without light, made in the visual cortex.');
    }
    const goal = many && this.kind === 'slow' && n >= 4 && n <= 6;
    if (goal) {
      this.won.add(1);
      why.push(`<strong>This is her threshold: ${this.power} percent.</strong> Everybody has a different one, so every session starts with this search.`);
    }
    const doc = this.best && isDoctorsSpot(this.best.coil, this.coil);
    if (doc && this.now.prefrontal && !this.now.speech) {
      if (this.kind === 'fast') this.won.add(4);
      if (!said.length) said.push('I feel a tapping on my forehead. Nothing else.');
      why.push(this.kind === 'fast' ? '<strong>This is the doctors’ spot</strong>, the prefrontal cortex. You see no effect at all. But 3,000 pulses a day, for some weeks, help some people with depression.' : 'The right spot. The treatment uses many pulses in a row.');
    }
    if (!said.length) {
      said.push(this.kind === 'fast' ? 'A loud rattle, and something taps on my head. Nothing else.' : 'A click, and a tap on my head. Nothing else.');
      const strong = this.cells && Math.max(...(['hand', 'face', 'leg', 'v1', 'speech', 'prefrontal'] as Target[]).map((k) => push(this.coil, this.cells![k], this.power))) > 1;
      why.push(this.now.prefrontal || strong ? 'Some cells did fire. But most of the cortex is silent when you push it like this: she notices nothing.' : 'Either the pulse is too weak here, or these cells have nothing to say that she could notice. Most of the cortex is like that.');
    }
    this.told = `<p><q>${said.join(' ')}</q></p><p>${why.join(' ')}</p>`;
    this.announce(said.join(' '));
  }

  private sync() {
    this.setRange('power', this.power, `${this.power}%`);
    this.setRadio('shape', this.shape);
    this.$('.goals').querySelectorAll('li').forEach((li, i) => {
      const w = this.won.has(i);
      li.classList.toggle('won', w);
      const t = `${w ? '✓ ' : ''}${GOALS[i]}`;
      if (li.textContent !== t) li.textContent = t;
    });
    const el = this.$('.say');
    if (el.innerHTML !== this.told) el.innerHTML = this.told;
    if (this.pic) {
      if (this.stale) this.paintField();
      const info = infoOf(this.pic.codeAt(...this.peak, 2));
      const w = this.best ? way(this.best.coil, this.coil) : null;
      this.text('.where', `The field is strongest here: ${info ? info.name.toLowerCase().replace(/broca/, 'Broca').replace(/wernicke/, 'Wernicke').replace('mt (v5)', 'MT (V5)').replace('v4', 'V4').replace('v1', 'V1') : 'nowhere'}.${w && w.all > 6 ? ` ${(w.all / 10).toFixed(1)} cm from the hand spot (×).` : ''}`);
      const m = this.series.length ? this.series[this.series.length - 1] : 0;
      this.text('.mv', this.series.length ? (m > COUNTS ? `The thumb muscle answers with ${m.toFixed(m < 1 ? 2 : 1)} millivolt.` : 'The thumb muscle does not answer.') : 'Her right hand and its thumb muscle.');
    }
    this.render();
  }

  /** Paint the field on the cortex and into the cut. Only needed when the coil or its power has changed. */
  private paintField() {
    const [s, vol] = [this.surf!, this.vol!];
    const a = this.paintOver;
    a.width = s.cols;
    a.height = s.rows;
    const im = new ImageData(s.cols, s.rows);
    const ink = (f: number, d: Uint8ClampedArray, o: number) => {
      const hot = f >= 1;
      d[o] = 255;
      d[o + 1] = hot ? 226 : 150;
      d[o + 2] = hot ? 110 : 40;
      d[o + 3] = hot ? 205 : 170 * Math.max(0, (f - 0.3) / 0.7) ** 1.3;
    };
    let most = 0;
    for (let i = 0; i < s.x.length; i++) {
      if (!s.x[i]) continue;
      const p: V3 = [s.x[i] + 1.5, s.y0 - ((i % s.cols) + 0.5) * s.step, s.z0 - (Math.floor(i / s.cols) + 0.5) * s.step];
      const f = (fieldAt(this.coil, p) * this.power) / 100 / FIRE;
      ink(f, im.data, i * 4);
      if (f > most) {
        most = f;
        this.peak = [((i % s.cols) + 0.5) / s.cols, (Math.floor(i / s.cols) + 0.5) / s.rows];
      }
    }
    a.getContext('2d')!.putImageData(im, 0, 0);
    // The cut
    const [W, H] = [234, 240];
    const at = clamp(this.coil.at[1], -92, 60);
    const cut = new ImageData(W, H);
    slice(vol, 'coronal', at, cut, (tone, _code, d, o) => {
      const g = tone < 40 ? 24 : 50 + tone * 0.66;
      d[o] = d[o + 1] = d[o + 2] = g;
      d[o + 3] = tone < 40 ? 0 : 255;
    }, false);
    const c = this.cut;
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.putImageData(cut, 0, 0);
    const [l, r, b, t] = WINDOW.coronal;
    const small = document.createElement('canvas');
    const [w, h] = [W / 3, H / 3];
    small.width = w;
    small.height = h;
    const f = new ImageData(w, h);
    const strength = new Float32Array(w * h);
    for (let i = 0; i < strength.length; i++) {
      const p: V3 = [l + (((i % w) + 0.5) / w) * (r - l), at, t + ((Math.floor(i / w) + 0.5) / h) * (b - t)];
      strength[i] = (fieldAt(this.coil, p) * this.power) / 100 / FIRE;
      ink(Math.min(0.99, strength[i]), f.data, i * 4);
    }
    small.getContext('2d')!.putImageData(f, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, W, H);
    // The line where cells begin to fire, cell by cell
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const S = (x: number, y: number) => strength[y * w + x];
    for (let y = 0; y + 1 < h; y++)
      for (let x = 0; x + 1 < w; x++) {
        const v = [S(x, y), S(x + 1, y), S(x + 1, y + 1), S(x, y + 1)];
        const pts: [number, number][] = [];
        const edge = (i: number, j: number, p: [number, number], q: [number, number]) => {
          if (v[i] >= 1 === v[j] >= 1) return;
          const k = (1 - v[i]) / (v[j] - v[i]);
          pts.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]);
        };
        edge(0, 1, [x, y], [x + 1, y]);
        edge(1, 2, [x + 1, y], [x + 1, y + 1]);
        edge(2, 3, [x + 1, y + 1], [x, y + 1]);
        edge(3, 0, [x, y + 1], [x, y]);
        if (pts.length < 2) continue;
        ctx.moveTo((pts[0][0] + 0.5) * 3, (pts[0][1] + 0.5) * 3);
        ctx.lineTo((pts[1][0] + 0.5) * 3, (pts[1][1] + 0.5) * 3);
      }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    this.stale = false;
  }

  protected render(): void {
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    if (!this.pic || !this.vol || !this.surf || !cv.offsetWidth) return;
    if (this.stale) this.paintField();
    this.drawBrain(cv);
    this.drawCut();
    this.drawHand();
  }

  private drawBrain(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', surface: '--surface', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pic = this.pic!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const wide = Math.min(w, h * pic.aspect) * 0.94;
    const tall = wide / pic.aspect;
    const [x0, y0] = [(w - wide) / 2, (h - tall) / 2 + h * 0.02];
    this.box = { x: x0, y: y0, w: wide };
    pic.paint(PLAIN, () => null, 'plain');
    pic.draw(ctx, x0, y0, wide);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.85;
    ctx.drawImage(this.paintOver, x0, y0, wide, tall);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.5;
    ctx.drawImage(this.paintOver, x0, y0, wide, tall);
    ctx.restore();
    const at = (p: V3): [number, number] => {
      const [u, v] = place('lateral', p);
      return [x0 + u * wide, y0 + v * tall];
    };
    const mm = wide / 192;
    for (const d of this.dots) {
      const r = d.mv > COUNTS ? 2.4 + 4.2 * Math.sqrt(d.mv / 3.4) * mm : 2;
      ctx.beginPath();
      ctx.arc(x0 + d.u * wide, y0 + d.v * tall, r, 0, Math.PI * 2);
      ctx.fillStyle = d.mv > COUNTS ? 'rgba(74, 32, 140, 0.55)' : 'rgba(20, 24, 40, 0.5)';
      ctx.fill();
    }
    if (this.best) {
      const [x, y] = at(this.best.coil.at);
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      for (const [lw, c] of [[5.5, '#1b1030'], [2.6, '#ffffff']] as const) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(x - 6, y - 6);
        ctx.lineTo(x + 6, y + 6);
        ctx.moveTo(x + 6, y - 6);
        ctx.lineTo(x - 6, y + 6);
        ctx.stroke();
      }
    }
    // The coil, seen from outside
    const c = this.coil;
    const flash = Math.max(0, 1 - this.t / 0.22);
    const [cx, cy] = at(c.at);
    const end = at([c.at[0] + c.handle[0] * 92 + c.out[0] * 20, c.at[1] + c.handle[1] * 92 + c.out[1] * 20, c.at[2] + c.handle[2] * 92 + c.out[2] * 20]);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#2d3350';
    ctx.lineWidth = 13 * mm;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(...end);
    ctx.stroke();
    for (const ring of c.rings) {
      const pts = ring.map(at);
      const path = new Path2D();
      pts.forEach((p, i) => (i ? path.lineTo(...p) : path.moveTo(...p)));
      path.closePath();
      ctx.strokeStyle = '#2d3350';
      ctx.lineWidth = 13 * mm;
      ctx.stroke(path);
      ctx.strokeStyle = flash > 0 ? `rgb(${120 + 135 * flash}, ${140 + 110 * flash}, 255)` : '#8a93d6';
      ctx.lineWidth = (5.5 + 3 * flash) * mm;
      ctx.stroke(path);
    }
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1b1030';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (c.shape === 'eight') ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.font = `600 ${Math.max(11, Math.min(13, w / 44))}px ${pal.font}`;
    ctx.fillStyle = pal.text;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('← forehead', 12, 16);
    ctx.textAlign = 'right';
    ctx.fillText('left hemisphere', w - 12, 16);
  }

  private drawCut() {
    const cv = this.$('.c-cut') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#0a0c16';
    ctx.fillRect(0, 0, w, h);
    const [l, r, b, t] = WINDOW.coronal;
    const k = Math.min(w / 212, h / 196);
    const X = (x: number) => w / 2 + 8 * k + x * k;
    const Z = (z: number) => h / 2 + 4 * k - (z - 4) * k;
    const v = clamp((clamp(this.coil.at[1], -92, 60) - MID[1]) / RADII[1], -0.98, 0.98);
    const q = Math.sqrt(1 - v * v);
    ctx.beginPath();
    ctx.ellipse(X(0), Z(MID[2]), (RADII[0] + 1) * q * k, (RADII[2] + 1) * q * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#23262f';
    ctx.fill();
    ctx.strokeStyle = '#8d8a92';
    ctx.lineWidth = 5 * k;
    ctx.stroke();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.cut, X(l), Z(t), (r - l) * k, (t - b) * k);
    const flash = Math.max(0, 1 - this.t / 0.22);
    ctx.lineCap = 'round';
    for (const ring of this.coil.rings) {
      const path = new Path2D();
      ring.forEach((p, i) => (i ? path.lineTo(X(p[0] + this.coil.out[0] * 5), Z(p[2] + this.coil.out[2] * 5)) : path.moveTo(X(p[0] + this.coil.out[0] * 5), Z(p[2] + this.coil.out[2] * 5))));
      path.closePath();
      ctx.strokeStyle = '#2d3350';
      ctx.lineWidth = 9 * k;
      ctx.stroke(path);
      ctx.strokeStyle = flash > 0 ? '#dfe6ff' : '#8a93d6';
      ctx.lineWidth = 3.6 * k;
      ctx.stroke(path);
    }
    ctx.lineCap = 'butt';
  }

  private drawHand() {
    const cv = this.$('.c-hand') as HTMLCanvasElement;
    const pal = readPalette(this, { bg: '--bg', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const last = this.series[this.series.length - 1] ?? 0;
    // The hand: palm, four fingers, a thumb that jumps
    const k = Math.min(w / 300, h / 172);
    const jump = this.t < 0.4 ? Math.sin(Math.min(1, this.t / 0.4) * Math.PI) * Math.min(1, Math.sqrt(last / 2.4)) : 0;
    ctx.save();
    ctx.translate(74 * k, h * 0.56);
    ctx.scale(k, k);
    ctx.strokeStyle = ctx.fillStyle = '#c98f6c';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [x, len, a] of [[-19, 44, -0.16], [-6.5, 52, -0.05], [6.5, 49, 0.06], [19, 37, 0.2]] as const) {
      ctx.lineWidth = 11.5;
      ctx.beginPath();
      ctx.moveTo(x, -14);
      ctx.lineTo(x + Math.sin(a) * len, -14 - Math.cos(a) * len);
      ctx.stroke();
    }
    roundRect(ctx, -25, -22, 50, 56, 15);
    ctx.fill();
    ctx.fillRect(-16, 26, 32, 60);
    ctx.save();
    ctx.translate(-16, 20);
    ctx.rotate(-0.95 + jump * 0.85);
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -40);
    ctx.stroke();
    // The electrode on the thumb muscle
    ctx.fillStyle = '#f2f2f6';
    ctx.strokeStyle = '#30344a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1, -10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    // The muscle: all answers of this series, one over the other
    const [x0, x1, y0] = [w * 0.5, w - 10, h * 0.55];
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y0);
    ctx.stroke();
    const X = (ms: number) => x0 + (ms / 50) * (x1 - x0);
    ctx.strokeStyle = pal.muted;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(X(5), h * 0.16);
    ctx.lineTo(X(5), h * 0.86);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineJoin = 'round';
    this.series.forEach((mv, n) => {
      const amp = h * 0.36 * (mv < COUNTS ? 0 : 0.12 + 0.88 * Math.sqrt(mv / 3.4));
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = n === this.series.length - 1 ? 1 : 0.4;
      ctx.lineWidth = n === this.series.length - 1 ? 2.2 : 1.4;
      ctx.beginPath();
      for (let ms = 0; ms <= 50; ms += 0.5) {
        const d = ms - 26;
        const s = d > -1 && d < 13 ? Math.sin(((d + 1) / 14) * 2 * Math.PI) * Math.sin(((d + 1) / 14) * Math.PI) : 0;
        const y = y0 - s * amp + Math.sin(ms * 5.1 + n) * 0.9;
        if (ms) ctx.lineTo(X(ms), y);
        else ctx.moveTo(X(ms), y);
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.muted;
    ctx.font = `600 ${Math.max(10.5, Math.min(12.5, w / 26))}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('pulse', X(5) - 3, h * 0.09);
    ctx.textAlign = 'right';
    ctx.fillText('50 ms', x1, h - 11);
  }
}

if (!customElements.get('nc-magnet-coil')) customElements.define('nc-magnet-coil', MagnetCoilElement);
