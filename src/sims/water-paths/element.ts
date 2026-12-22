import { SimElement } from '../shared/sim-element';
import { footer, head, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { codeOf } from '../shared/brain/regions';
import { BrainVolume } from '../shared/brain/volume';
import { buildField, centreOf, colorOf, Drop, FIBRES, GX, GZ, shapeOf, TIME, track, VOX, WALL, X0, Y, Z1, type Box, type P2, type Track } from './model';

/**
 * <nc-water-paths>: how far does water get in each box of a slice, and where does the path lead?
 *
 * Attributes: preset, x, z (mm), two, real, present, lab-href.
 */

interface Setup {
  at: P2;
  two?: boolean;
  real?: boolean;
}
export const WATER_PRESETS: Record<string, Setup> = {
  start: { at: [2, 27] },
  capsule: { at: [25, 4] },
  chamber: { at: [12, 18] },
  crossing: { at: [22, 32] },
  leg: { at: [24, 55] },
  hand: { at: [36, 47] },
  two: { at: [36, 47], two: true },
};
const CHAMBERS = [codeOf('lateral-ventricle'), codeOf('third-ventricle')];
const DOTS = 160;
/** Half of the width that the microscope shows, in µm */
const VIEW = 34;
const PLACES: [string, string][] = [['start', 'The bridge'], ['capsule', 'Deep white matter'], ['chamber', 'A ventricle'], ['crossing', 'A crossing'], ['leg', 'Below the top of the motor cortex'], ['hand', 'Below the hand area']];

export class WaterPathsElement extends SimElement {
  private vol: BrainVolume | null = null;
  private field: Box[] = [];
  private at: P2 = [2, 27];
  private two = false;
  private real = false;
  private way: Track | null = null;
  private drop: Drop | null = null;
  private grown = 0;
  private back = document.createElement('canvas');

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
        .c-map { aspect-ratio: 150 / 140; cursor: crosshair; } .c-box { aspect-ratio: 1; }
        .places { gap: 0.35rem; margin: 0 0 0.8rem; } .places button { min-height: 2.2rem; padding: 0.2rem 0.75rem; } .again { margin-top: 0.7rem; }
        .say { min-height: 8em; margin-top: 0.8rem; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        .legend i.r { background: #ff3c3c; } .legend i.b { background: #3c3cff; } .legend i.g { background: #3cff3c; } .legend i.n { background: #969696; }
        @container (max-width: 620px) { .main { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Follow the water', 'Click a box in the slice. Water shows which way the axons run, and the path starts from there.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <p class="wait">Loading the brain…</p>
        <div class="all" hidden>
          <div class="row places">${PLACES.map(([k, t]) => `<button type="button" class="p-${k}">${t}</button>`).join('')}</div>
          <div class="main">
            <figure><canvas class="c-map" tabindex="0" role="application" aria-label="A slice through the brain from ear to ear, divided into boxes. Choose a box with the arrow keys."></canvas>
              <figcaption><span class="legend"><span><i class="r"></i>left to right</span><span><i class="b"></i>up and down</span><span><i class="g"></i>front to back</span><span><i class="n"></i>no direction wins</span></span></figcaption></figure>
            <div>
              <figure><canvas class="c-box" role="img" aria-label="Water molecules in the chosen box, after they started in the middle"></canvas><figcaption class="cap"></figcaption></figure>
              <div class="row again"><button type="button" class="drop primary">Release the water</button></div>
            </div>
          </div>
          <div class="controls"><div>${toggle('two', 'Allow two directions in one box', 'Needs a longer scan with more measurements')}</div><div>${toggle('real', 'Show the real axons', 'In a living person nobody can see them')}</div></div>
          <div class="caption say" aria-live="polite"></div>
        </div>
        ${footer([['← ↑ ↓ →', 'choose a box'], ['W', 'release the water'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ w: () => this.release() });
    for (const [k] of PLACES) this.on(`.p-${k}`, 'click', () => this.go(WATER_PRESETS[k].at));
    this.on('.drop', 'click', () => this.release());
    this.on('.two', 'change', (e) => {
      this.two = (e.target as HTMLInputElement).checked;
      this.go(this.at);
    });
    this.on('.real', 'change', (e) => {
      this.real = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    const cv = this.$('.c-map') as HTMLCanvasElement;
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      this.go([X0 + ((e.clientX - r.left) / r.width) * GX * VOX, Z1 - ((e.clientY - r.top) / r.height) * GZ * VOX]);
    });
    cv.addEventListener('keydown', (e) => {
      const d: Record<string, P2> = { ArrowLeft: [-VOX, 0], ArrowRight: [VOX, 0], ArrowUp: [0, VOX], ArrowDown: [0, -VOX] };
      if (!d[e.key]) return;
      e.preventDefault();
      this.go([this.at[0] + d[e.key][0], this.at[1] + d[e.key][1]]);
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-box') as HTMLCanvasElement], 'Follow the water', 'water.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ x: Math.round(this.at[0]), z: Math.round(this.at[1]), two: this.two, real: this.real }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (['x', 'z', 'two', 'real'].some((k) => this.hasAttribute(k))) {
      this.two = this.getAttribute('two') === '1' || this.two;
      this.real = this.getAttribute('real') === '1';
      this.go([this.numAttr('x', X0 + 1, -X0 - 1, this.at[0]), this.numAttr('z', Z1 - GZ * VOX + 1, Z1 - 1, this.at[1])]);
    }
    void BrainVolume.load().then(
      (v) => {
        this.vol = v;
        this.field = buildField(
          (x, z) => v.toneAt(x, Y, z),
          (x, z) => CHAMBERS.includes(v.codeAt(x, Y, z)),
        );
        const W = GX * VOX * 4;
        const H = GZ * VOX * 4;
        this.back.width = W;
        this.back.height = H;
        const ctx = this.back.getContext('2d')!;
        const im = ctx.createImageData(W, H);
        for (let y = 0, q = 0; y < H; y++)
          for (let x = 0; x < W; x++, q += 4) {
            const t = v.toneAt(X0 + (x + 0.5) / 4, Y, Z1 - (y + 0.5) / 4) * 0.46;
            im.data[q] = t;
            im.data[q + 1] = t;
            im.data[q + 2] = t * 1.05;
            im.data[q + 3] = 255;
          }
        ctx.putImageData(im, 0, 0);
        this.$('.wait').hidden = true;
        this.$('.all').hidden = false;
        this.go(this.at);
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = WATER_PRESETS[name] ?? WATER_PRESETS.start;
    this.two = !!p.two;
    this.real = !!p.real;
    this.go(p.at);
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}

  private box(): Box | null {
    const i = Math.floor((this.at[0] - X0) / VOX);
    const k = Math.floor((Z1 - this.at[1]) / VOX);
    return this.field[k * GX + i] ?? null;
  }
  private go(p: P2) {
    this.at = [Math.max(X0 + 1, Math.min(-X0 - 1, p[0])), Math.max(Z1 - GZ * VOX + 1, Math.min(Z1 - 1, p[1]))];
    if (!this.vol) return;
    const b = this.box();
    this.way = b && b.tissue !== 'none' ? track(this.field, this.at, this.two) : null;
    this.release();
  }
  private release() {
    const b = this.box();
    if (!b || b.tissue === 'none') {
      this.drop = null;
      this.pause();
      this.grown = 1;
      this.sync();
      return;
    }
    this.drop = new Drop(b, DOTS, rng(11));
    this.grown = 0;
    if (this.reducedMotion) {
      while (this.drop.t < TIME) this.drop.step(1);
      this.grown = 1;
      this.pause();
    } else this.play();
    this.sync();
  }
  protected tick(dt: number): void {
    const d = this.drop;
    if (d && d.t < TIME) {
      const goal = Math.min(TIME, d.t + dt * 26);
      while (d.t < goal - 1e-6) d.step(Math.min(1, goal - d.t));
    }
    this.grown = Math.min(1, this.grown + dt / 1.6);
    if ((!d || d.t >= TIME - 1e-6) && this.grown >= 1) {
      this.pause();
      this.sync();
    }
  }

  private sync() {
    this.setChecked('two', this.two);
    this.setChecked('real', this.real);
    if (!this.vol) return;
    const b = this.box();
    const s = b ? shapeOf(b) : null;
    let t: string;
    const flat = b?.peaks.filter((p) => p.d) ?? [];
    if (!b || b.tissue === 'none' || !s) t = 'Here is nothing but air, skull or a little fluid. Choose a box inside the brain.';
    else if (b.tissue === 'fluid') t = '<strong>Fluid.</strong> Nothing is in the way. Water spreads the same in all directions, and far. The cloud is round, and no path begins here.';
    else if (b.tissue === 'grey') t = '<strong>Grey matter.</strong> Cell bodies and branches are in the way on all sides. The cloud is small and nearly round.';
    else if (!b.peaks.length) t = '<strong>White matter, but without one clear direction.</strong> Short fibres run everywhere.';
    else if (s.through) t = '<strong>These axons run towards you.</strong> The water moves along them, out of the picture. That is why the cloud looks small.';
    else {
      const angle = Math.abs(Math.sin(s.angle));
      const where = angle > 0.85 ? 'up and down' : angle < 0.5 ? 'from left to right' : 'at an angle';
      const crossing = flat.length > 1 && s.win < 0.5;
      t = crossing
        ? `<strong>Two bundles cross in this box.</strong> The water follows both of them. ${this.two ? 'Now the computer may keep both directions.' : 'The computer looks for one direction and gets something in between, or nothing.'}`
        : `<strong>One bundle, ${where}.</strong> Along the axons water is free. Across, the walls hold it back. The long side of the cloud shows the direction.`;
      const e = this.way?.end;
      if (e === 'brainstem') t += ' <strong>The path</strong> goes from the cortex down into the brainstem: this is the way to your muscles.';
      else if (e === 'other side') t += ' <strong>The path</strong> leads through the corpus callosum into the other hemisphere.';
      else if (e === 'cortex' && !crossing) t += ` <strong>The path</strong> starts below the cortex and ends in the middle of nowhere. ${this.two ? '' : 'Look at the box where it stops.'}`;
    }
    const el = this.$('.say');
    if (el.innerHTML !== t) el.innerHTML = t;
    const cap = this.drop ? `Water after ${Math.round(this.drop.t)} thousandths of a second. The picture is ${2 * VIEW} thousandths of a millimetre wide.` : 'No water here.';
    if (!this.playing) this.text('.cap', cap);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-map') as HTMLCanvasElement;
    if (!this.vol || !cv.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const k = w / (GX * VOX);
    const X = (x: number) => (x - X0) * k;
    const Z = (z: number) => (Z1 - z) * k;
    ctx.drawImage(this.back, 0, 0, w, h);
    if (this.real) {
      ctx.lineWidth = 1;
      for (const f of FIBRES) {
        ctx.strokeStyle = f.kind === 'down' ? 'rgba(110, 150, 255, 0.5)' : 'rgba(255, 110, 110, 0.5)';
        ctx.beginPath();
        for (let q = 0; q < f.path.length; q += 2) ctx.lineTo(X(f.path[q][0]), Z(f.path[q][1]));
        ctx.stroke();
      }
    } else {
      const m = (VOX * k * 0.5) / Math.sqrt(3);
      this.field.forEach((b, q) => {
        if (b.tissue === 'none') return;
        const [x, z] = centreOf(q % GX, Math.floor(q / GX));
        const s = shapeOf(b);
        const [r, g, bl] = colorOf(s);
        ctx.fillStyle = `rgba(${r}, ${g}, ${bl}, ${b.tissue === 'white' ? 1 : 0.24})`;
        const flat = b.peaks.filter((p) => p.d);
        if (this.two && flat.length > 1) {
          for (const p of flat) {
            const a = Math.atan2(p.d![1], p.d![0]);
            const c = Math.abs(p.d![0]);
            ctx.fillStyle = `rgb(${60 + 195 * c}, 60, ${60 + 195 * Math.abs(p.d![1])})`;
            ctx.beginPath();
            ctx.ellipse(X(x), Z(z), Math.sqrt(1.7) * m * 1.15, Math.sqrt(0.3) * m, -a, 0, 7);
            ctx.fill();
          }
        } else {
          ctx.beginPath();
          ctx.ellipse(X(x), Z(z), Math.sqrt(s.l1) * m * 1.15, Math.sqrt(Math.max(0.1, s.l2)) * m * 1.15, -s.angle, 0, 7);
          ctx.fill();
        }
      });
    }
    // The path, growing from the chosen box
    if (this.way && this.way.path.length > 6) {
      const path = this.way.path;
      const mid = path.reduce((a, p, i) => (Math.hypot(p[0] - this.at[0], p[1] - this.at[1]) < Math.hypot(path[a][0] - this.at[0], path[a][1] - this.at[1]) ? i : a), 0);
      const a = Math.max(0, Math.floor(mid - this.grown * path.length));
      const b = Math.min(path.length - 1, Math.ceil(mid + this.grown * path.length));
      const draw = (color: string, wide: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = wide;
        ctx.lineJoin = ctx.lineCap = 'round';
        ctx.beginPath();
        for (let q = a; q <= b; q++) ctx.lineTo(X(path[q][0]), Z(path[q][1]));
        ctx.stroke();
      };
      draw('#0b0f1a', 7);
      draw('#ffd34d', 3.5);
      if (this.grown >= 1 && this.way.end === 'cortex') {
        const low = path[0][1] < path[path.length - 1][1] ? path[0] : path[path.length - 1];
        ctx.fillStyle = '#ffd34d';
        ctx.font = `700 13px ${pal.font}`;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.beginPath();
        ctx.arc(X(low[0]), Z(low[1]), 8, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#0b0f1a';
        ctx.fillText('?', X(low[0]), Z(low[1]) + 0.5);
      }
    }
    // The chosen box
    const i = Math.floor((this.at[0] - X0) / VOX);
    const kk = Math.floor((Z1 - this.at[1]) / VOX);
    ctx.strokeStyle = '#0b0f1a';
    ctx.lineWidth = 5;
    ctx.strokeRect(i * VOX * k, kk * VOX * k, VOX * k, VOX * k);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(i * VOX * k, kk * VOX * k, VOX * k, VOX * k);
    ctx.fillStyle = '#c9d1e2';
    ctx.font = `600 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('left', 10, 16);
    ctx.textAlign = 'right';
    ctx.fillText('right', w - 10, 16);
    this.drawBox(pal);
    if (this.playing && this.drop) this.text('.cap', `Water after ${Math.round(this.drop.t)} thousandths of a second. The picture is ${2 * VIEW} thousandths of a millimetre wide.`);
  }

  private drawBox(pal: { muted: string; font: string }) {
    const cv = this.$('.c-box') as HTMLCanvasElement;
    const { w } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(0, 0, w, w);
    const b = this.box();
    const d = this.drop;
    if (!b || !d) return;
    const k = w / (2 * VIEW);
    const P = (x: number, z: number): P2 => [w / 2 + x * k, w / 2 - z * k];
    const r = rng(29);
    if (b.tissue === 'grey') {
      for (let q = 0; q < 26; q++) {
        ctx.fillStyle = 'rgba(214, 140, 110, 0.22)';
        ctx.beginPath();
        ctx.arc(r() * w, r() * w, (3 + r() * 5) * k, 0, 7);
        ctx.fill();
      }
    }
    // Axons, seen from the side or end-on
    for (const p of b.peaks) {
      const many = Math.max(1, Math.round(p.share * 7));
      if (!p.d) {
        for (let q = 0; q < 60 * p.share; q++) {
          ctx.strokeStyle = 'rgba(90, 220, 120, 0.4)';
          ctx.lineWidth = k * 1.4;
          ctx.beginPath();
          ctx.arc(r() * w, r() * w, WALL * 0.8 * k, 0, 7);
          ctx.stroke();
        }
        continue;
      }
      const n: P2 = [-p.d[1], p.d[0]];
      const c = `rgba(${Math.round(90 + 165 * Math.abs(p.d[0]))}, 110, ${Math.round(90 + 165 * Math.abs(p.d[1]))}, 0.42)`;
      ctx.strokeStyle = c;
      ctx.lineWidth = k * 1.8;
      const lanes = b.peaks.length > 1 ? many : 6;
      for (let q = -lanes; q <= lanes; q++) {
        const o = (q + 0.5) * 2 * WALL;
        if (Math.abs(o) > VIEW * 1.5) continue;
        const [x0, y0] = P(n[0] * o - p.d[0] * 60, n[1] * o - p.d[1] * 60);
        const [x1, y1] = P(n[0] * o + p.d[0] * 60, n[1] * o + p.d[1] * 60);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#7fd3ff';
    for (let q = 0; q < d.n; q++) {
      const [x, y] = P(d.x[q], d.z[q]);
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const c = d.cloud();
    if (d.t > 4) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(w / 2, w / 2, c.a * 1.6 * k, Math.max(2, c.b * 1.6 * k), -c.angle, 0, 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9d1e2';
    ctx.font = `600 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('inside this box', 10, 16);
  }
}

if (!customElements.get('nc-water-paths')) customElements.define('nc-water-paths', WaterPathsElement);
