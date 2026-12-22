import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { BrainVolume } from '../shared/brain/volume';
import { HeadSlice, type Spot } from '../shared/brain/head-slice';
import { all, CLOCKS, GOALS, inStep, quietTime, ready, start, TE, TR, type Goal, type Part } from './model';

/**
 * <nc-two-clocks>: choose the two waiting times of an MRI and see the same head change.
 *
 * Attributes: preset, tr, te (milliseconds), quiet, patches, present, lab-href.
 */

interface State {
  tr: number;
  te: number;
  quiet?: boolean;
  patches?: boolean;
}
export const CLOCK_PRESETS: Record<string, State> = {
  start: { tr: 8000, te: 10 },
  t1: { tr: 500, te: 10 },
  t2: { tr: 4500, te: 100 },
  late: { tr: 500, te: 200 },
  hunt: { tr: 500, te: 10, patches: true },
  flair: { tr: 9000, te: 120, quiet: true, patches: true },
};
const Z = 24;
/** Inflamed patches: most of them touch the ventricles, as they do in real life. */
const PATCHES: Spot[] = [
  { tissue: 'patch', at: [17, 17, 25], size: [6, 9, 6], rough: 0.4, inside: true },
  { tissue: 'patch', at: [-16, 9, 24], size: [5, 8, 6], rough: 0.4, inside: true },
  { tissue: 'patch', at: [22, -33, 24], size: [7, 7, 6], rough: 0.5, inside: true },
  { tissue: 'patch', at: [-25, -32, 23], size: [6, 9, 6], rough: 0.4, inside: true },
  { tissue: 'patch', at: [-40, 6, 25], size: [4, 5, 5], rough: 0.3, inside: true },
];
const COLOR: Record<Part, string> = { fluid: '#3d9be0', grey: '#e0803a', white: '#35a878', patch: '#d94f7c', fat: '#999999' };
const NAME: Record<Part, string> = { fluid: 'fluid', grey: 'grey matter', white: 'white matter', patch: 'patch', fat: 'fat' };
/** Constant hiss of the machine, in units of the signal */
const HISS = 0.012;
const steps = 200;
const toSlider = (v: number, r: { lo: number; hi: number }) => Math.round((Math.log(v / r.lo) / Math.log(r.hi / r.lo)) * steps);
const fromSlider = (s: number, r: { lo: number; hi: number }) => {
  const v = r.lo * Math.pow(r.hi / r.lo, s / steps);
  const n = v < 100 ? 5 : v < 1000 ? 10 : 100;
  return clamp(Math.round(v / n) * n, r.lo, r.hi);
};

export class TwoClocksElement extends SimElement {
  private s: State = { ...CLOCK_PRESETS.start };
  private vol: BrainVolume | null = null;
  private slices: (HeadSlice | null)[] = [null, null];
  private pic = document.createElement('canvas');
  private values: Float32Array<ArrayBuffer> | null = null;
  private grain: Float32Array | null = null;
  private won = new Set<Goal['id']>();
  private dirty = true;

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 0.78fr) minmax(0, 1.22fr); gap: 0.9rem; align-items: start; }
        .c-head { aspect-ratio: 184 / 222; } .c-curves { aspect-ratio: 1.75; } .c-needles { aspect-ratio: 5; margin-top: 0.7rem; }
        .goals { list-style: none; margin: 0.8rem 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem 0.6rem; } .goals li { border: 1px solid var(--border); border-radius: 999px; padding: 0.25rem 0.75rem; font-size: 0.9em; }
        .goals li.ok { border-color: var(--good); background: color-mix(in srgb, var(--good) 14%, transparent); } .goals b { display: inline-block; width: 1.2em; }
        .say { min-height: 6em; margin-top: 0.8rem; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 620px) { .main { grid-template-columns: minmax(0, 1fr); } .c-head { max-width: 20rem; margin: 0 auto; } .c-curves { aspect-ratio: 1.3; } .c-needles { aspect-ratio: 3.4; } }
      </style>
      <div class="sim" part="sim">
        ${head('Two waiting times', 'The same head, the same machine. Only your two choices change the picture.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <p class="wait">Loading the head…</p>
        <div class="main" hidden>
          <figure><canvas class="c-head" role="img" aria-label="A slice through the head, drawn with your two waiting times"></canvas><figcaption>Your picture. The front of the head is at the top.</figcaption></figure>
          <div>
            <figure><canvas class="c-curves" role="img" aria-label="Left: the protons get ready again while you wait. Right: after the push the signal fades until you listen."></canvas></figure>
            <figure><canvas class="c-needles" role="img" aria-label="Twelve protons of each tissue: how many are ready before the push, and how well they keep in step when you listen"></canvas><figcaption>Twelve protons of each tissue. Standing: ready for the push. In the circles: still in step, or spread out?</figcaption></figure>
          </div>
        </div>
        <div class="controls"><div>${slider('tr', 'First wait: until the next push (TR)', 0, steps, 1)}</div><div>${slider('te', 'Second wait: until you listen (TE)', 0, steps, 1)}</div></div>
        <div class="controls"><div>${toggle('patches', 'A person with inflamed patches', 'As in multiple sclerosis')}</div><div>${toggle('quiet', 'Silence the fluid first', 'An extra push, timed so that fluid gives no signal')}</div></div>
        <ul class="goals">${GOALS.map((g) => `<li class="g-${g.id}"><b aria-hidden="true">○</b>${g.label}<span class="visually-hidden"></span></li>`).join('')}</ul>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRange('tr', (v) => this.set({ tr: fromSlider(v, TR) }));
    this.onRange('te', (v) => this.set({ te: fromSlider(v, TE) }));
    for (const k of ['patches', 'quiet'] as const) this.on(`.${k}`, 'change', (e) => this.set({ [k]: (e.target as HTMLInputElement).checked }));
    this.on('.png', 'click', () => this.savePng([this.$('.c-head') as HTMLCanvasElement, this.$('.c-curves') as HTMLCanvasElement], `TR ${this.s.tr} ms, TE ${this.s.te} ms`, 'mri.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ tr: this.s.tr, te: this.s.te, quiet: this.s.quiet, patches: this.s.patches }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (['tr', 'te', 'quiet', 'patches'].some((k) => this.hasAttribute(k)))
      this.set({ tr: this.numAttr('tr', TR.lo, TR.hi, this.s.tr), te: this.numAttr('te', TE.lo, TE.hi, this.s.te), quiet: this.getAttribute('quiet') === '1' || this.s.quiet, patches: this.getAttribute('patches') === '1' || this.s.patches });
    void BrainVolume.load().then(
      (v) => {
        this.vol = v;
        this.$('.wait').hidden = true;
        this.$('.main').hidden = false;
        this.dirty = true;
        this.sync();
      },
      () => this.text('.wait', 'The head could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    this.s = { quiet: false, patches: false, ...(CLOCK_PRESETS[name] ?? CLOCK_PRESETS.start) };
    this.won.clear();
    this.dirty = true;
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private set(p: Partial<State>) {
    Object.assign(this.s, p);
    this.dirty = true;
    this.sync();
  }

  private sync() {
    const { tr, te, quiet, patches } = this.s;
    this.setRange('tr', toSlider(tr, TR), tr >= 1000 ? `${(tr / 1000).toFixed(1)} s` : `${tr} ms`);
    this.setRange('te', toSlider(te, TE), `${te} ms`);
    this.setChecked('patches', !!patches);
    this.setChecked('quiet', !!quiet);
    const v = all(tr, te, !!quiet);
    for (const g of GOALS) {
      const now = g.done(v) && (g.id !== 'flair' || !!patches);
      if (now) this.won.add(g.id);
      const li = this.$(`.g-${g.id}`);
      li.classList.toggle('ok', this.won.has(g.id));
      li.querySelector('b')!.textContent = this.won.has(g.id) ? '✓' : '○';
      li.querySelector('span')!.textContent = this.won.has(g.id) ? ' (done)' : '';
    }
    const best = Math.max(v.fluid, v.grey, v.white);
    let s: string;
    if (GOALS[2].done(v) && patches) s = '<strong>Now nothing competes with the patches.</strong> Radiologists call this picture FLAIR. It is the first one they look at when they suspect multiple sclerosis.';
    else if (quiet && tr < 5000) s = '<strong>The extra push needs time.</strong> With a short first wait, there is not much left of any tissue. Wait longer.';
    else if (best < 0.13) s = '<strong>Hardly any signal.</strong> The protons were not ready, and those that were have lost their step. What you see is mostly the hiss of the machine.';
    else if (GOALS[0].done(v)) s = `<strong>A T1 picture.</strong> White matter is ready again first, fluid last. White matter is white, grey matter is grey: good for looking at the shape of a brain.${patches ? ' The patches hardly show.' : ''}`;
    else if (GOALS[1].done(v)) s = `<strong>A T2 picture.</strong> Everybody was ready. But in fluid the protons stay in step for longest, so fluid is white. ${patches ? 'The patches are bright, because they contain more water. But so is the ventricle right next to them.' : 'Everything that swells with water lights up here.'}`;
    else if (tr >= 3500 && te <= 30) s = '<strong>All tissues are ready, and nobody has lost the step yet.</strong> So you only see how much hydrogen there is, and that is nearly the same everywhere.';
    else if (tr < 1000 && te > 40) s = '<strong>Two effects that work against each other.</strong> White matter wins the first wait and loses the second. The difference goes away.';
    else s = '<strong>Somewhere in between.</strong> Follow the curves: the points at the right end are the brightness in your picture.';
    s += ` <span class="n">Without tricks, this picture takes ${Math.max(1, Math.round((tr * 256) / 60000))} minutes.</span>`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  private scan(top: number) {
    const k = this.s.patches ? 1 : 0;
    const sl = (this.slices[k] ??= new HeadSlice(this.vol!, Z, k ? PATCHES : []));
    const v = all(this.s.tr, this.s.te, !!this.s.quiet);
    this.values = sl.look({ fluid: v.fluid, grey: v.grey, white: v.white, skull: 0.005, scalp: v.fat, blood: 0, swelling: 0, fresh: 0, scar: 0, tumour: 0, patch: v.patch }, this.values ?? undefined);
    if (!this.grain) {
      const r = rng(9);
      this.grain = Float32Array.from({ length: sl.w * sl.h * 2 }, () => (r() + r() + r() - 1.5) * 1.6);
    }
    if (this.pic.width !== sl.w) {
      this.pic.width = sl.w;
      this.pic.height = sl.h;
    }
    const ctx = this.pic.getContext('2d')!;
    const im = ctx.createImageData(sl.w, sl.h);
    for (let q = 0; q < this.values.length; q++) {
      // The machine measures the length of a signal, so its hiss is never below zero
      const g = clamp((Math.hypot(this.values[q] + this.grain[q * 2] * HISS, this.grain[q * 2 + 1] * HISS) / top) * 235, 0, 255);
      im.data[q * 4] = im.data[q * 4 + 1] = im.data[q * 4 + 2] = g;
      im.data[q * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }

  protected render(): void {
    const cv = this.$('.c-head') as HTMLCanvasElement;
    if (!this.vol || !cv.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const { tr, te, quiet, patches } = this.s;
    const v = all(tr, te, !!quiet);
    const parts: Part[] = patches ? ['fluid', 'grey', 'white', 'patch'] : ['fluid', 'grey', 'white'];
    const top = Math.max(...parts.map((p) => v[p]), 0.02);
    if (this.dirty) this.scan(top);
    this.dirty = false;
    {
      const { w, h } = fitCanvas(cv);
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.pic, 0, 0, w, h);
    }
    // Curves: getting ready, push, fading
    const c2 = this.$('.c-curves') as HTMLCanvasElement;
    const { w, h } = fitCanvas(c2);
    const ctx = c2.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const small = w < 420;
    const [t, b] = [46, h - 30];
    const [l1, r1] = [14, w * 0.5];
    const [l2, r2] = [w * 0.545, w - (small ? 24 : 122)];
    const Y = (s: number) => b - s * (b - t);
    const X1 = (ms: number) => l1 + (ms / TR.hi) * (r1 - l1);
    const X2 = (ms: number) => l2 + (ms / TE.hi) * (r2 - l2);
    ctx.font = `600 13px ${pal.font}`;
    ctx.fillStyle = pal.text;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(small ? 'getting ready' : 'First wait: getting ready', l1, 17);
    ctx.fillText(small ? 'fading' : 'Second wait: fading', l2, 17);
    ctx.font = `500 11px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.fillText('0', l1, h - 14);
    ctx.fillText('0', l2, h - 14);
    ctx.textAlign = 'right';
    ctx.fillText('9 s', r1, h - 14);
    ctx.fillText('0.4 s', r2, h - 14);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [l, r] of [[l1, r1], [l2, r2]]) {
      ctx.moveTo(l, t);
      ctx.lineTo(l, b);
      ctx.lineTo(r, b);
    }
    ctx.stroke();
    // The two moments
    const mark = (x: number, text: string, left: boolean) => {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, t - 8);
      ctx.lineTo(x, b);
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.font = `700 12px ${pal.font}`;
      const tw = ctx.measureText(text).width;
      ctx.textAlign = 'left';
      ctx.fillText(text, left ? clamp(x - tw / 2, l1, r1 - tw) : clamp(x - tw / 2, l2, w - tw - 6), t - 16);
    };
    const line = (p: Part, f: (ms: number) => number, X: (ms: number) => number, from: number, to: number, dim: boolean) => {
      ctx.strokeStyle = COLOR[p];
      ctx.lineWidth = dim ? 1.5 : 3;
      ctx.setLineDash(dim ? [3, 4] : []);
      ctx.beginPath();
      for (let q = 0; q <= 60; q++) {
        const ms = from + ((to - from) * q) / 60;
        ctx.lineTo(X(ms), Y(f(ms)));
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    for (const p of parts) {
      const c = CLOCKS[p];
      // With the extra push the protons start upside down; what counts is how far they are from the middle
      const back = quiet ? quietTime(tr) : 0;
      const grow = quiet ? (ms: number) => c.pd * Math.abs(1 - (2 - Math.exp(-(tr - back) / c.t1)) * Math.exp(-ms / c.t1)) : (ms: number) => c.pd * ready(c, ms);
      const end = quiet ? back : tr;
      line(p, grow, X1, 0, end, false);
      line(p, grow, X1, end, TR.hi, true);
      const s0 = start(p, tr, !!quiet);
      line(p, (ms) => s0 * inStep(c, ms), X2, 0, te, false);
      line(p, (ms) => s0 * inStep(c, ms), X2, te, TE.hi, true);
    }
    mark(X1(quiet ? quietTime(tr) : tr), 'push', true);
    mark(X2(te), 'listen', false);
    for (const p of parts) {
      ctx.fillStyle = COLOR[p];
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X2(te), Y(v[p]), 6, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    // What each tissue looks like now
    if (!small) {
      const order = [...parts].sort((p, q) => v[q] - v[p]);
      ctx.textAlign = 'left';
      ctx.font = `600 12px ${pal.font}`;
      order.forEach((p, i) => {
        const y = t + 6 + i * 34;
        const g = Math.round(clamp((v[p] / top) * 235, 0, 255));
        ctx.fillStyle = `rgb(${g}, ${g}, ${g})`;
        ctx.fillRect(r2 + 14, y, 24, 24);
        ctx.strokeStyle = COLOR[p];
        ctx.lineWidth = 2.5;
        ctx.strokeRect(r2 + 14, y, 24, 24);
        ctx.fillStyle = pal.text;
        const words = NAME[p].split(' ');
        words.forEach((x, k) => ctx.fillText(x, r2 + 45, y + 12 + (k - (words.length - 1) / 2) * 13));
      });
    }
    // Twelve protons of each tissue
    const c3 = this.$('.c-needles') as HTMLCanvasElement;
    const n = fitCanvas(c3);
    const nx = c3.getContext('2d')!;
    nx.fillStyle = pal.bg;
    nx.fillRect(0, 0, n.w, n.h);
    const col = n.w / parts.length;
    parts.forEach((p, i) => {
      const x0 = i * col;
      const c = CLOCKS[p];
      nx.font = `600 12px ${pal.font}`;
      nx.textAlign = 'left';
      nx.textBaseline = 'middle';
      nx.fillStyle = pal.text;
      nx.fillText(NAME[p], x0 + 10, 13);
      const up = quiet ? start(p, tr, true) / c.pd : ready(c, tr);
      const R = Math.min(n.h * 0.32, col * 0.17);
      const cy = 24 + (n.h - 24) / 2;
      const gx = Math.min((col - 2 * R - 34) / 6, 15);
      nx.lineCap = 'round';
      nx.lineWidth = 2.5;
      for (let q = 0; q < 12; q++) {
        const [x, y] = [x0 + 16 + (q % 6) * gx, cy + (q < 6 ? -1 : 1) * R * 0.52];
        const on = q < Math.round(up * 12);
        nx.strokeStyle = on ? COLOR[p] : pal.line;
        const a = on ? -Math.PI / 2 : 0.15;
        const k = R * 0.36;
        nx.beginPath();
        nx.moveTo(x - Math.cos(a) * k * (on ? 1 : 0.6), y - Math.sin(a) * k + (on ? 0 : k * 0.8));
        nx.lineTo(x + Math.cos(a) * k * (on ? 1 : 0.6), y + Math.sin(a) * k + (on ? 0 : k * 0.8));
        nx.stroke();
      }
      const cx = x0 + 22 + 5 * gx + R + 4;
      nx.strokeStyle = pal.line;
      nx.lineWidth = 1.5;
      nx.beginPath();
      nx.arc(cx, cy, R, 0, 7);
      nx.stroke();
      // A fan whose mean is as long as the signal that is left
      const wide = Math.min(Math.PI, Math.sqrt(-6 * Math.log(Math.max(0.02, inStep(c, te))) * 0.55));
      nx.strokeStyle = COLOR[p];
      nx.lineWidth = 2;
      for (let q = 0; q < 12; q++) {
        const a = -Math.PI / 2 + ((q - 5.5) / 5.5) * wide;
        nx.beginPath();
        nx.moveTo(cx, cy);
        nx.lineTo(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9);
        nx.stroke();
      }
    });
  }
}

if (!customElements.get('nc-two-clocks')) customElements.define('nc-two-clocks', TwoClocksElement);
