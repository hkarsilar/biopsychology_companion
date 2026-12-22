import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { aspectOf, BrainVolume, pointIn, RANGE, slice, WINDOW, type Plane } from '../shared/brain/volume';
import { BrainPicture, rgb } from '../shared/brain/picture';
import { colorOf, PLAIN } from '../shared/brain/palette';
import { codeOf, infoOf } from '../shared/brain/regions';
import { address, hint, hit, nearest, TARGETS, type Point } from './model';

/**
 * <nc-brain-slicer>: one point in the brain, three cuts through it, and a game of hide and seek.
 *
 * Attributes: preset, view (all | coronal | horizontal | sagittal), look (tissue | scan | parts), x, y, z (mm), present, lab-href.
 */

type Show = 'all' | Plane;
type Look = 'tissue' | 'scan' | 'parts';

const PLANES: Plane[] = ['sagittal', 'coronal', 'horizontal'];
const INFO: Record<Plane, { name: string; also: string; low: string; high: string; edges: [string, string, string, string]; axis: 0 | 1 | 2 }> = {
  sagittal: { name: 'Sagittal', also: 'left from right', low: 'left', high: 'right', edges: ['anterior', 'posterior', 'dorsal', 'ventral'], axis: 0 },
  coronal: { name: 'Coronal', also: 'also called frontal: front from back', low: 'posterior', high: 'anterior', edges: ['left', 'right', 'dorsal', 'ventral'], axis: 1 },
  horizontal: { name: 'Horizontal', also: 'also called axial: top from bottom', low: 'ventral', high: 'dorsal', edges: ['left', 'right', 'anterior', 'posterior'], axis: 2 },
};

export const SLICER_PRESETS: Record<string, { view: Show; look: Look; at: Point; find?: boolean }> = {
  start: { view: 'all', look: 'tissue', at: [14, -18, 8] },
  coronal: { view: 'coronal', look: 'tissue', at: [14, 40, 8] },
  sagittal: { view: 'sagittal', look: 'tissue', at: [40, -18, 8] },
  horizontal: { view: 'horizontal', look: 'tissue', at: [14, -18, 60] },
  scan: { view: 'all', look: 'scan', at: [0, -4, 6] },
  parts: { view: 'all', look: 'parts', at: [26, -14, -14] },
  find: { view: 'all', look: 'tissue', at: [30, 20, 30], find: true },
};

export class BrainSlicerElement extends SimElement {
  static observedAttributes = ['present'];
  private vol: BrainVolume | null = null;
  private outside: Partial<Record<'lateral' | 'top', BrainPicture>> = {};
  private view: Show = 'all';
  private look: Look = 'tissue';
  private at: Point = [14, -18, 8];
  private last: Plane = 'coronal';
  private target = -1;
  private found = 0;
  private done = false;
  private cache: Record<Plane, { key: string; cv: HTMLCanvasElement }> = {} as Record<Plane, { key: string; cv: HTMLCanvasElement }>;

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.35rem 1.2rem; margin-bottom: var(--sim-gap); }
        .cuts { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; position: relative; }
        .cuts figure { min-width: 0; display: flex; flex-direction: column; }
        .cuts figcaption { margin: 0 0 0.3rem; font-size: 0.9em; color: var(--text); min-height: 2.7em; }
        .cuts figcaption small { display: block; color: var(--text-muted); font-size: 0.88em; }
        .chip { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; margin-right: 0.4em; background: var(--c); vertical-align: -0.05em; }
        .cuts canvas { cursor: crosshair; background: transparent; border-color: var(--border); }
        .ends { display: flex; justify-content: space-between; font-size: 0.78em; color: var(--text-muted); }
        .cuts input[type='range'] { accent-color: var(--c); margin-top: 0.25rem; }
        .cuts[data-view='coronal'], .cuts[data-view='horizontal'], .cuts[data-view='sagittal'] { grid-template-columns: 1.7fr 1fr; align-items: start; }
        .tip { position: absolute; pointer-events: none; transform: translate(0.9rem, -130%); background: var(--surface-3); color: var(--text); border: 1px solid var(--border-strong); border-radius: 6px; padding: 0.15rem 0.5rem; font-size: 0.82em; white-space: nowrap; z-index: 3; }
        .here { min-height: 5.2em; margin: var(--sim-gap) 0; }
        .here strong { font-family: var(--font-display); font-size: 1.12em; }
        .addr { display: block; font-family: var(--font-mono); font-size: 0.82em; color: var(--text-muted); margin-top: 0.2rem; }
        .find { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.8rem; padding: 0.7rem 0.9rem; border-radius: var(--radius); background: var(--surface-2); }
        .find p { margin: 0; flex: 1 1 18rem; }
        .find[data-done] { box-shadow: inset 4px 0 0 var(--good); }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) {
          .cuts[data-view='coronal'], .cuts[data-view='horizontal'], .cuts[data-view='sagittal'] { grid-template-columns: 1fr; }
          .cuts { gap: 0.6rem; }
          .cuts figcaption { font-size: 0.82em; }
        }
      </style>
      <div class="sim" part="sim">
        ${head('Slice the brain', 'One point, three cuts. Click in any picture to move there')}
        <div class="bar">
          ${seg('view', 'Which cuts', [['all', 'All three'], ['sagittal', 'Sagittal'], ['coronal', 'Coronal'], ['horizontal', 'Horizontal']])}
          ${seg('look', 'How it looks', [['tissue', 'Tissue'], ['scan', 'Scan'], ['parts', 'Colour the parts']])}
        </div>
        <p class="wait">Loading the brain…</p>
        <div class="cuts" hidden>
          ${PLANES.map(
            (p) => `<figure class="f-${p}" style="--c: var(${{ sagittal: '--good', coronal: '--excite', horizontal: '--ion-k' }[p]})">
              <figcaption><span class="chip"></span><strong>${INFO[p].name}</strong><small>${INFO[p].also}</small></figcaption>
              <canvas class="c-${p}" role="img" aria-label="${INFO[p].name} cut through the model brain"></canvas>
              <input type="range" class="r-${p}" min="${RANGE[p][0]}" max="${RANGE[p][1]}" step="1" aria-label="${INFO[p].name} cut: move from ${INFO[p].low} to ${INFO[p].high}" />
              <div class="ends"><span>← ${INFO[p].low}</span><span>${INFO[p].high} →</span></div>
            </figure>`,
          ).join('')}
          <figure class="f-out"><figcaption><strong>From outside</strong><small class="which"></small></figcaption><canvas class="c-out" role="img" aria-label="The brain from outside, with lines where it is cut"></canvas></figure>
          <span class="tip" hidden></span>
        </div>
        <div class="here caption" aria-live="polite"></div>
        <div class="find">
          <p class="ask"></p>
          <button class="clue" type="button">Which way?</button>
          <button class="next primary" type="button">Play hide and seek</button>
        </div>
        ${footer([], { png: true })}
      </div>`);
    const p = SLICER_PRESETS[this.getAttribute('preset') ?? ''] ?? SLICER_PRESETS.start;
    const v = this.getAttribute('view') as Show;
    const l = this.getAttribute('look') as Look;
    this.view = ['all', ...PLANES].includes(v) ? v : p.view;
    this.look = ['tissue', 'scan', 'parts'].includes(l) ? l : p.look;
    this.at = [this.numAttr('x', -66, 66, p.at[0]), this.numAttr('y', -104, 70, p.at[1]), this.numAttr('z', -60, 78, p.at[2])];
    if (this.view !== 'all') this.last = this.view;
    if (p.find) this.target = 0;

    this.onRadio('view', (x) => {
      this.view = x as Show;
      if (this.view !== 'all') this.last = this.view;
      this.sync();
    });
    this.onRadio('look', (x) => {
      this.look = x as Look;
      this.sync();
    });
    for (const pl of PLANES) {
      this.onRange(`r-${pl}`, (x) => {
        this.at[INFO[pl].axis] = x;
        this.last = pl;
        this.arrived();
      });
      this.pointer(pl);
    }
    this.pointer('out');
    this.on('.clue', 'click', () => this.clue());
    this.on('.next', 'click', () => {
      this.target = (this.target + 1) % TARGETS.length;
      this.done = false;
      this.quest();
      this.arrived(false);
    });
    this.on('.png', 'click', () => this.savePng([...this.root.querySelectorAll('canvas')].filter((c) => c.offsetWidth > 0), 'Slices of the NeuroCapybara model brain', 'brain-slices.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ view: this.view, look: this.look, x: this.at[0], y: this.at[1], z: this.at[2] }));
    this.sync();
    void this.fetch();
  }

  private async fetch() {
    try {
      const [vol, lateral, top] = await Promise.all([BrainVolume.load(), BrainPicture.load('lateral'), BrainPicture.load('top')]);
      this.vol = vol;
      this.outside = { lateral, top };
      this.$('.wait').hidden = true;
      this.$('.cuts').hidden = false;
      this.sync();
    } catch {
      this.$('.wait').textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    const p = SLICER_PRESETS[name];
    if (!p) return;
    this.view = p.view;
    this.look = p.look;
    this.at = [...p.at];
    if (p.view !== 'all') this.last = p.view;
    if (p.find) {
      this.target = 0;
      this.found = 0;
    } else this.target = -1;
    this.done = false;
    this.sync();
  }

  /** The place in a picture that belongs to the pointer, as a new point in the brain. */
  private pointAt(which: Plane | 'out', e: PointerEvent): Point {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const u = clamp((e.clientX - r.left) / r.width, 0, 1);
    const v = clamp((e.clientY - r.top) / r.height, 0, 1);
    if (which !== 'out') return pointIn(which, this.at[INFO[which].axis], u, v);
    const top = this.last === 'sagittal';
    const [ox, oy, pw, ph] = this.frame;
    const a = clamp((u * r.width - ox) / pw, 0, 1);
    const b = clamp((v * r.height - oy) / ph, 0, 1);
    return top ? [160 * a - 80, 80 - 192 * b, this.at[2]] : [this.at[0], 80 - 192 * a, 84 - 160 * b];
  }

  private pointer(which: Plane | 'out') {
    const cv = this.$(`.c-${which}`) as HTMLCanvasElement;
    const tip = this.$('.tip');
    const go = (e: PointerEvent) => {
      const p = this.pointAt(which, e);
      this.at = [Math.round(clamp(p[0], -66, 66)), Math.round(clamp(p[1], -104, 70)), Math.round(clamp(p[2], -60, 78))];
      this.arrived();
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);
      go(e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.buttons && e.pointerType === 'mouse') go(e);
      if (!this.vol || which === 'out') return;
      const info = infoOf(this.vol.codeAt(...this.pointAt(which, e)));
      // During the game, the names would give everything away.
      tip.hidden = !info || (this.target >= 0 && !this.done);
      if (!info) return;
      tip.textContent = info.name;
      const box = this.$('.cuts').getBoundingClientRect();
      const x = e.clientX - box.left;
      tip.style.left = `${Math.min(x, box.width - tip.offsetWidth - 20)}px`;
      tip.style.top = `${e.clientY - box.top}px`;
    });
    cv.addEventListener('pointerleave', () => (tip.hidden = true));
  }

  /** The point has moved. */
  private arrived(check = true) {
    if (check && this.vol && this.target >= 0 && !this.done && hit(this.vol, this.at, TARGETS[this.target].id)) {
      this.done = true;
      this.found++;
      this.quest();
    }
    this.sync();
  }

  private quest(extra = '') {
    const box = this.$('.find');
    box.toggleAttribute('data-done', this.done);
    const next = this.$('.next');
    this.$('.clue').hidden = this.target < 0 || this.done;
    if (this.target < 0) {
      this.$('.ask').textContent = 'Ready to find your own way? The game names a part, and you move there.';
      next.textContent = 'Play hide and seek';
      return;
    }
    const t = TARGETS[this.target];
    const name = infoOf0(t.id);
    this.$('.ask').innerHTML = this.done
      ? `<strong>Found: ${name}.</strong> That is ${this.found} so far.`
      : `<strong>Find: ${name}.</strong> ${t.clue}${extra ? ` <em>${extra}</em>` : ''}`;
    next.textContent = this.done ? 'Next one' : 'Skip';
  }

  private clue() {
    if (!this.vol || this.target < 0) return;
    this.quest(hint(this.at, nearest(this.vol, this.at, TARGETS[this.target].id).at));
    this.announce(this.$('.ask').textContent ?? '', true);
  }

  private sync() {
    this.setRadio('view', this.view);
    this.setRadio('look', this.look);
    const cuts = this.$('.cuts');
    cuts.dataset.view = this.view;
    for (const p of PLANES) {
      this.$(`.f-${p}`).hidden = this.view !== 'all' && this.view !== p;
      (this.$(`.r-${p}`) as HTMLInputElement).value = String(this.at[INFO[p].axis]);
    }
    this.text('.which', this.last === 'sagittal' ? 'seen from above' : 'seen from the left');
    this.quest();
    if (this.vol) {
      const info = infoOf(this.vol.codeAt(...this.at));
      const secret = this.target >= 0 && !this.done;
      const what = secret ? '<strong>Are you there yet?</strong> The name appears when you have found it.' : info ? `<strong>${info.name}.</strong> ${info.job}` : '<strong>Outside the tissue.</strong> Here is only fluid, or nothing at all.';
      this.$('.here').innerHTML = `${what}<span class="addr">From the middle of the brain: ${address(this.at)}</span>`;
    }
    this.render();
  }

  private paint(plane: Plane): HTMLCanvasElement {
    const fine = this.view !== 'all';
    const at = this.at[INFO[plane].axis];
    const key = `${at}/${this.look}/${fine}`;
    const c = (this.cache[plane] ??= { key: '', cv: document.createElement('canvas') });
    if (c.key === key) return c.cv;
    c.key = key;
    const w = fine ? 400 : 270;
    const h = Math.round(w / aspectOf(plane));
    c.cv.width = w;
    c.cv.height = h;
    const ctx = c.cv.getContext('2d')!;
    const im = ctx.createImageData(w, h);
    slice(this.vol!, plane, at, im, INK[this.look], this.look === 'parts');
    ctx.putImageData(im, 0, 0);
    return c.cv;
  }

  protected render(): void {
    if (!this.vol || this.$('.cuts').hidden) return;
    const pal = readPalette(this, { sagittal: '--good', coronal: '--excite', horizontal: '--ion-k', text: '--text-muted', font: '--font-body', bg: '--bg' });
    const cross = (ctx: CanvasRenderingContext2D, w: number, h: number, u: number, v: number, cu: string, cv: string) => {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = withAlpha(cu, 0.85);
      ctx.beginPath();
      ctx.moveTo(u * w, 0);
      ctx.lineTo(u * w, h);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(cv, 0.85);
      ctx.beginPath();
      ctx.moveTo(0, v * h);
      ctx.lineTo(w, v * h);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(u * w, v * h, 6, 0, 7);
      ctx.stroke();
      ctx.strokeStyle = '#00000088';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(u * w, v * h, 7.5, 0, 7);
      ctx.stroke();
    };
    const [x, y, z] = this.at;
    for (const p of PLANES) {
      const cv = this.$(`.c-${p}`) as HTMLCanvasElement;
      if (!cv.offsetWidth) continue;
      cv.style.aspectRatio = String(aspectOf(p));
      const { w, h } = fitCanvas(cv);
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = this.look === 'scan' ? '#000' : pal.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.paint(p), 0, 0, w, h);
      const [l, r, b, t] = WINDOW[p];
      const [a, s] = p === 'coronal' ? [x, z] : p === 'horizontal' ? [x, y] : [y, z];
      const across: Record<Plane, [string, string]> = { coronal: [pal.sagittal, pal.horizontal], horizontal: [pal.sagittal, pal.coronal], sagittal: [pal.coronal, pal.horizontal] };
      cross(ctx, w, h, (a - l) / (r - l), (t - s) / (t - b), ...across[p]);
      const e = INFO[p].edges;
      const size = Math.max(10, Math.min(13, w / 26));
      ctx.font = `600 ${size}px ${pal.font}`;
      const put = (s2: string, tx: number, ty: number, align: CanvasTextAlign) => {
        ctx.textAlign = align;
        ctx.lineWidth = 3;
        ctx.strokeStyle = this.look === 'scan' ? '#000' : pal.bg;
        ctx.strokeText(s2, tx, ty);
        ctx.fillStyle = this.look === 'scan' ? '#b9c2d4' : pal.text;
        ctx.fillText(s2, tx, ty);
      };
      put(e[0], 6, h - 8, 'left');
      put(e[1], w - 6, h - 8, 'right');
      put(e[2], 6, size + 4, 'left');
      put(e[3], w / 2, h - 8, 'center');
    }
    const cv = this.$('.c-out') as HTMLCanvasElement;
    const top = this.last === 'sagittal';
    const pic = this.outside[top ? 'top' : 'lateral'];
    if (!pic || !cv.offsetWidth) return;
    const box = this.view === 'all' ? aspectOf('sagittal') : pic.aspect;
    cv.style.aspectRatio = String(box);
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    pic.paint(PLAIN, () => null, 'plain');
    const pw = Math.min(w, h * pic.aspect);
    const ph = pw / pic.aspect;
    const ox = (w - pw) / 2;
    const oy = (h - ph) / 2;
    this.frame = [ox, oy, pw, ph];
    pic.draw(ctx, ox, oy, pw);
    const [u, v] = top ? [(x + 80) / 160, (80 - y) / 192] : [(80 - y) / 192, (84 - z) / 160];
    const line = (vertical: boolean, at: number, color: string, on: boolean) => {
      ctx.strokeStyle = on ? color : withAlpha(color, 0.45);
      ctx.lineWidth = on ? 3 : 1.5;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(ox + at * pw, 4);
        ctx.lineTo(ox + at * pw, h - 4);
      } else {
        ctx.moveTo(4, oy + at * ph);
        ctx.lineTo(w - 4, oy + at * ph);
      }
      ctx.stroke();
    };
    const shows = (p: Plane) => this.view === 'all' || this.view === p;
    if (top) {
      if (shows('coronal')) line(false, v, pal.coronal, this.last === 'coronal');
      if (shows('sagittal')) line(true, u, pal.sagittal, true);
    } else {
      if (shows('horizontal')) line(false, v, pal.horizontal, this.last === 'horizontal');
      if (shows('coronal')) line(true, u, pal.coronal, this.last === 'coronal');
    }
  }
  private frame: [number, number, number, number] = [0, 0, 1, 1];

  attributeChangedCallback(): void {
    if (this.vol) this.render();
  }
  protected tick(): void {}
  stepOnce(): void {}
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
}

const infoOf0 = (id: string): string => {
  const name = infoOf(codeOf(id))!.name;
  return `the ${name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`;
};

const GREY = [204, 146, 134];
const PALE = [247, 236, 218];
const colors = new Map<number, [number, number, number]>();
const INK: Record<Look, (tone: number, code: number, out: Uint8ClampedArray, o: number) => void> = {
  tissue: (t, _c, out, o) => {
    const k = clamp((t - 135) / 95, 0, 1);
    const shade = clamp(t / 120, 0, 1);
    for (let i = 0; i < 3; i++) out[o + i] = (GREY[i] + (PALE[i] - GREY[i]) * k) * (0.72 + 0.28 * shade);
    out[o + 3] = clamp((t - 18) / 70, 0, 1) * 255;
  },
  scan: (t, _c, out, o) => {
    out[o] = out[o + 1] = out[o + 2] = Math.min(255, t * 1.02);
    out[o + 3] = 255;
  },
  parts: (t, c, out, o) => {
    let col = colors.get(c);
    if (!col) colors.set(c, (col = rgb(colorOf(c) ?? '#000000')));
    const fluid = c >= 64 && c < 68;
    const k = fluid ? 1 : 0.62 + 0.38 * clamp(t / 200, 0, 1);
    for (let i = 0; i < 3; i++) out[o + i] = col[i] * k;
    out[o + 3] = c === 0 ? 0 : fluid ? 230 : clamp((t - 18) / 70, 0, 1) * 255;
  },
};

if (!customElements.get('nc-brain-slicer')) customElements.define('nc-brain-slicer', BrainSlicerElement);
