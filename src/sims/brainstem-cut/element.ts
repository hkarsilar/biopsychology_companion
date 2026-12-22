import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { PLAIN } from '../shared/brain/palette';
import { codeOf } from '../shared/brain/regions';
import { breath, eeg, heart, HEIGHT, sleeping, stateOf, zoneAt, type Mark, type Zone } from './model';

/**
 * <nc-brainstem-cut>: one cut through the brainstem at different heights. What does the brain above do, what the body below?
 *
 * Attributes: preset, cut (none | midbrain | pons | medulla | neck), front, present, lab-href.
 */

export const STEM_PRESETS: Record<string, { cut: Zone; front?: boolean }> = {
  start: { cut: 'none' },
  midbrain: { cut: 'midbrain' },
  pons: { cut: 'pons' },
  medulla: { cut: 'medulla' },
  neck: { cut: 'neck' },
  locked: { cut: 'pons', front: true },
};
const CUTS: [Zone, string][] = [['none', 'No cut'], ['midbrain', 'Midbrain'], ['pons', 'Middle of the pons'], ['medulla', 'Top of the medulla'], ['neck', 'Below the medulla']];
/** The piece of the midline picture that is shown: u and v of the top left corner, and the width */
const CROP = { u: 0.19, v: 0.105, w: 0.74 };
const WINDOW = 14;
const WAKE = '#ffd166';
const AIR = '#5ab8f0';
const MOVE = '#f0914a';

export class BrainstemCutElement extends SimElement {
  private cut: Zone = 'none';
  private s = 0.4;
  private front = false;
  private t = 0;
  /** Since when the present state has lasted; the old traces stay on the screen */
  private past: { from: number; cut: Zone; front: boolean }[] = [{ from: -100, cut: 'none', front: false }];
  private pic: BrainPicture | null = null;
  /** Middle of the brainstem: [u, v, half width] for rows from top to bottom */
  private stem: [number, number, number][] = [];
  private keys: [number, number][] = [];

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.4rem; align-items: end; margin-bottom: 0.8rem; } .bar span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 0.9rem; align-items: start; }
        .c-stem { aspect-ratio: 1; cursor: ns-resize; touch-action: none; } .c-trace { aspect-ratio: 1.55; }
        ul.can { list-style: none; margin: 0.8rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; } ul.can li { border: 1px solid var(--border); border-radius: 10px; padding: 0.45rem 0.6rem; font-size: 0.9em; } ul.can b { display: block; }
        .say { min-height: 6em; margin: 0.8rem 0 0; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('One cut', 'The brainstem carries everything between brain and body. Where you cut it decides what is left.', transport({ reset: 'Start again' }))}
        <div class="bar"><div><span>Where is the cut?</span>${seg('cut', 'Where is the cut', CUTS)}</div>${toggle('front', 'Only the front half', 'As after some strokes')}</div>
        <p class="wait">Loading the brain…</p>
        <div class="main" hidden>
          <figure><canvas class="c-stem" role="img" aria-label="The brainstem in the middle of the brain, with the cut"></canvas><figcaption>The brain from the midline, forehead on the left. Yellow: wake-up signals. Orange: commands from the motor cortex. Blue: the rhythm for breathing. Drag the cut up and down.</figcaption></figure>
          <div>
            <figure><canvas class="c-trace" role="img" aria-label="Three recordings: the cortex, breathing and the heart"></canvas></figure>
            <ul class="can"><li><b class="eyes"></b>Eyes follow you</li><li><b class="face"></b>Face moves and feels</li><li><b class="limbs"></b>Arms and legs obey</li></ul>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('cut', (v) => this.go(v as Zone, this.front));
    this.on('.front', 'change', (e) => this.go(this.cut === 'none' ? 'pons' : this.cut, (e.target as HTMLInputElement).checked));
    const cv = this.$('.c-stem') as HTMLCanvasElement;
    let down = false;
    const move = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const v = CROP.v + ((e.clientY - r.top) / r.width) * CROP.w * (this.pic?.aspect ?? 1.2);
      const k = this.keys;
      if (!k.length) return;
      let s = 0.02;
      for (let i = 1; i < k.length; i++) if (v >= k[i - 1][1]) s = k[i - 1][0] + ((k[i][0] - k[i - 1][0]) * (Math.min(v, k[i][1]) - k[i - 1][1])) / (k[i][1] - k[i - 1][1]);
      this.s = s;
      this.go(zoneAt(s), this.front, false);
    };
    cv.addEventListener('pointerdown', (e) => {
      down = true;
      cv.setPointerCapture(e.pointerId);
      move(e);
    });
    cv.addEventListener('pointermove', (e) => down && move(e));
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (down = false));
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-trace') as HTMLCanvasElement], 'One cut', 'brainstem.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ cut: this.cut, front: this.front ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const c = this.getAttribute('cut');
    if (CUTS.some(([z]) => z === c)) this.go(c as Zone, this.hasAttribute('front'));
    void BrainPicture.load('medial').then(
      (p) => {
        this.pic = p;
        this.measure();
        this.$('.wait').hidden = true;
        this.$('.main').hidden = false;
        this.render();
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = STEM_PRESETS[name] ?? STEM_PRESETS.start;
    if (name === 'start') {
      this.t = 0;
      this.past = [{ from: -100, cut: 'none', front: false }];
    }
    this.go(p.cut, !!p.front);
    if (this.reducedMotion) {
      this.t += WINDOW;
      this.render();
    } else this.play();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {
    this.tick(0.2);
    this.render();
  }
  protected tick(dt: number): void {
    this.t += dt;
  }

  private go(cut: Zone, front: boolean, snap = true) {
    if (snap && cut !== 'none') this.s = HEIGHT[cut];
    if (cut !== this.cut || front !== this.front) this.past = [...this.past, { from: this.t, cut, front }].slice(-6);
    this.cut = cut;
    this.front = front;
    this.setRadio('cut', cut);
    this.setChecked('front', front);
    const st = stateOf(cut, front);
    const sign: Record<Mark, string> = { yes: '✓ yes', part: '~ a little', no: '✗ no' };
    for (const k of ['eyes', 'face', 'limbs'] as const) this.text(`.${k}`, sign[st[k]]);
    const html = `<strong>${st.title}</strong> ${st.text}`;
    const el = this.$('.say');
    if (el.innerHTML !== html) el.innerHTML = html;
    this.render();
  }

  /** Find the brainstem in the picture */
  private measure() {
    const p = this.pic!;
    const rows = (ids: string[]) => {
      const codes = new Set(ids.map(codeOf));
      const out: [number, number, number][] = [];
      for (let y = 0; y < p.h; y++) {
        let [n, sum, lo, hi] = [0, 0, p.w, 0];
        for (let x = 0; x < p.w; x++)
          if (codes.has(p.codes[y * p.w + x])) {
            n++;
            sum += x;
            lo = Math.min(lo, x);
            hi = Math.max(hi, x);
          }
        if (n > 3) out.push([sum / n / p.w, (y + 0.5) / p.h, (hi - lo) / 2 / p.w]);
      }
      return out;
    };
    const mid = rows(['midbrain', 'colliculi', 'red-nucleus', 'substantia-nigra', 'periaqueductal-grey', 'aqueduct']);
    const pons = rows(['pons', 'pontine-nuclei']);
    const med = rows(['medulla', 'olive']);
    const cord = rows(['spinal-cord']);
    const end = (r: [number, number, number][], k: number) => r[Math.min(r.length - 1, Math.max(0, Math.round(k * (r.length - 1))))][1];
    const all = rows(['midbrain', 'colliculi', 'red-nucleus', 'substantia-nigra', 'periaqueductal-grey', 'aqueduct', 'pons', 'pontine-nuclei', 'medulla', 'olive', 'spinal-cord']);
    // Smooth the middle line
    this.stem = all.map((_, i) => {
      const near = all.slice(Math.max(0, i - 14), i + 15);
      return [near.reduce((s, r) => s + r[0], 0) / near.length, all[i][1], near.reduce((s, r) => s + r[2], 0) / near.length];
    });
    const last = cord.length ? end(cord, 0.55) : end(med, 1);
    this.keys = [[0.02, end(mid, 0.12)], [0.13, end(mid, 0.5)], [0.4, end(pons, 0.5)], [0.66, end(med, 0.2)], [0.92, last], [1, cord.length ? end(cord, 0.85) : last + 0.01]];
  }
  private rowAt(s: number): number {
    const k = this.keys;
    for (let i = 1; i < k.length; i++) if (s <= k[i][0]) return k[i - 1][1] + ((k[i][1] - k[i - 1][1]) * (s - k[i - 1][0])) / (k[i][0] - k[i - 1][0]);
    return k[k.length - 1][1];
  }
  private at(v: number): [number, number, number] {
    const st = this.stem;
    if (v <= st[0][1]) return st[0];
    const i = Math.min(st.length - 1, Math.round(((v - st[0][1]) / (st[st.length - 1][1] - st[0][1])) * (st.length - 1)));
    return st[i];
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    if (this.$('.main').hidden) return;
    this.picture(pal);
    this.traces(pal);
  }

  private picture(pal: Record<string, string>) {
    const p = this.pic;
    const cv = this.$('.c-stem') as HTMLCanvasElement;
    if (!p || !cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const wide = w / CROP.w;
    const X = (u: number) => (u - CROP.u) * wide;
    const Y = (v: number) => ((v - CROP.v) * wide) / p.aspect;
    const st = stateOf(this.cut, this.front);
    const asleep = sleeping(st.mind, this.t);
    const tone = { mid: '#e58a8f', pons: '#7ccfa2', med: '#7fb0ea' };
    p.paint(PLAIN, (c) => {
      if (c < 64) return asleep ? '#5d6488' : null;
      if ([codeOf('midbrain'), codeOf('colliculi')].includes(c)) return tone.mid;
      if ([codeOf('pons'), codeOf('pontine-nuclei')].includes(c)) return tone.pons;
      if ([codeOf('medulla'), codeOf('olive')].includes(c)) return tone.med;
      return null;
    }, `${asleep}`);
    p.draw(ctx, X(0), Y(0), wide);
    const cutV = this.rowAt(this.s);
    const isCut = this.cut !== 'none';
    /** Dots that travel along a way and stop at the cut */
    const stream = (pts: [number, number][], color: string, on: boolean, blocked: (v: number) => boolean, speed = 0.16) => {
      ctx.strokeStyle = withAlpha(color, 0.5);
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([u, v], i) => (i ? ctx.lineTo(X(u), Y(v)) : ctx.moveTo(X(u), Y(v))));
      ctx.stroke();
      if (!on) return;
      const len = [0];
      for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], (pts[i][1] - pts[i - 1][1]) / p.aspect));
      const total = len[len.length - 1];
      let stop = total;
      for (let i = 1; i < pts.length; i++)
        if (blocked(pts[i][1]) !== blocked(pts[0][1])) {
          stop = len[i];
          break;
        }
      const gap = 0.055;
      for (let d = (this.t * speed) % gap; d < stop; d += gap) {
        let i = 1;
        while (i < len.length - 1 && len[i] < d) i++;
        const k = (d - len[i - 1]) / (len[i] - len[i - 1]);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(X(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k), Y(pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k), Math.max(2.6, w * 0.008), 0, 7);
        ctx.fill();
      }
    };
    const back = (from: number, to: number, side: number, n = 26): [number, number][] =>
      Array.from({ length: n }, (_, i) => {
        const v = from + ((to - from) * i) / (n - 1);
        const [u, , r] = this.at(v);
        return [u + side * r, v];
      });
    const top = this.stem[0][1];
    const bottom = this.stem[this.stem.length - 1][1];
    const below = (v: number) => isCut && v > cutV;
    const behind = (v: number) => (this.front ? false : below(v));
    const wake = this.rowAt(0.3);
    const [tu, tv] = p.centre('thalamus') ?? [0.45, 0.42];
    // Wake-up cells sit in the upper pons and the midbrain
    for (const [u, v] of [[tu - 0.16, tv - 0.22], [tu + 0.04, tv - 0.26], [tu + 0.2, tv - 0.14]]) stream([...back(wake, top, 0.25), [tu, tv], [u, v]], WAKE, !sleeping(isCut && !this.front && this.cut === 'midbrain' ? 'normal' : st.mind, this.t), behind);
    const [mu, mv] = [tu - 0.02, tv - 0.27];
    stream([[mu, mv], [tu - 0.075, tv - 0.02], ...back(top + 0.02, bottom, -0.55)], MOVE, !asleep, below);
    const centre = this.rowAt(0.76);
    stream(back(centre, bottom, 0.35), AIR, true, behind);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#1b2233';
    for (const [v, side, c] of [[wake, 0.25, WAKE], [centre, 0.35, AIR]] as const) {
      const [u, , r] = this.at(v);
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(X(u + side * r), Y(v), w * 0.019, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    const size = Math.max(11, Math.min(14, w / 36));
    ctx.font = `600 ${size}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    const tag = (text: string, x: number, y: number, fill: string, ink = '#1b2233', align: 'left' | 'right' = 'left') => {
      const tw = ctx.measureText(text).width + size;
      const x0 = align === 'left' ? x : x - tw;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x0, y - size * 0.82, tw, size * 1.64, size * 0.6);
      ctx.fill();
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.fillText(text, x0 + tw / 2, y + 0.5);
    };
    for (const [name, s, c] of [['midbrain', 0.13, tone.mid], ['pons', 0.4, tone.pons], ['medulla', 0.7, tone.med]] as const) tag(name, w * 0.02, Y(this.rowAt(s)), c);
    tag(asleep ? 'cortex: asleep' : 'cortex: awake', w * 0.98, size * 1.3, asleep ? '#39406a' : '#fff3cd', asleep ? '#ffffff' : '#1b2233', 'right');
    // The cut
    if (isCut) {
      const [u, , r] = this.at(cutV);
      const [u2] = this.at(cutV + 0.03);
      const slope = Math.max(-0.5, Math.min(0.5, (u2 - u) / 0.03 / p.aspect)) * -1;
      const [x0, x1] = this.front ? [-1.35, -0.1] : [-1.35, 1.35];
      const pt = (k: number): [number, number] => [X(u + k * r), Y(cutV) + k * r * wide * slope];
      for (const [c, lw] of [['#141a2a', 9], ['#ff6b5e', 4.5]] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(...pt(x0));
        ctx.lineTo(...pt(x1));
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
    }
  }

  private traces(pal: Record<string, string>) {
    const cv = this.$('.c-trace') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const row = h / 3;
    const X = (t: number) => ((t - this.t + WINDOW) / WINDOW) * (w - 14) + 4;
    const stateBack = (t: number) => {
      let s = this.past[0];
      for (const p of this.past) if (t >= p.from) s = p;
      return s;
    };
    const names = ['Cortex (EEG)', 'Breathing', 'Heart'];
    const colors = [WAKE, AIR, '#f2788f'];
    ctx.font = `600 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    for (let k = 0; k < 3; k++) {
      if (k) {
        ctx.strokeStyle = pal.line;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, k * row);
        ctx.lineTo(w, k * row);
        ctx.stroke();
      }
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'left';
      ctx.fillText(names[k], 8, k * row + 13);
      ctx.strokeStyle = document.documentElement.dataset.theme === 'light' ? ['#a87b00', '#1f78b8', '#c03a58'][k] : colors[k];
      ctx.lineWidth = k === 0 ? 1.2 : 1.9;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      const n = Math.round(w * (k === 0 ? 1.6 : 1));
      for (let i = 0; i <= n; i++) {
        const t = this.t - WINDOW + (i / n) * WINDOW;
        const s = stateBack(t);
        const st = stateOf(s.cut, s.front);
        const v = k === 0 ? eeg(t, sleeping(st.mind, t)) * 0.36 : k === 1 ? breath(t, st.air) * 0.62 - 0.36 : heart(t) * 0.44 - 0.2;
        const y = (k + 0.58) * row - v * row;
        if (i) ctx.lineTo(X(t), y);
        else ctx.moveTo(X(t), y);
      }
      ctx.stroke();
    }
    for (const p of this.past) {
      if (p.from < this.t - WINDOW || p.from < 0) continue;
      ctx.strokeStyle = withAlpha('#ff6b5e', 0.9);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(X(p.from), 0);
      ctx.lineTo(X(p.from), h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const st = stateOf(this.cut, this.front);
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.text;
    ctx.fillText(sleeping(st.mind, this.t) ? 'large and slow: asleep' : 'small and fast: awake', w - 8, 13);
    ctx.fillText({ normal: 'calm', slow: 'long, slow breaths', gasps: 'gasps', none: 'none' }[st.air], w - 8, row + 13);
    ctx.fillText('beats by itself', w - 8, 2 * row + 13);
  }
}

if (!customElements.get('nc-brainstem-cut')) customElements.define('nc-brainstem-cut', BrainstemCutElement);
