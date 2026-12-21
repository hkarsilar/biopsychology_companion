import { SimElement, fmt } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, roundRect, smoothstep, withAlpha } from '../shared/canvas';
import { FieldImage, mix, parseColor, ramp } from '../shared/field-image';
import { clamp, footer, head, seg, slider, transport } from '../shared/kit';
import { CoatModel, describe, type CoatParams, type PatternKind } from './model';

/**
 * <nc-coat-patterns>: animal coat patterns from cells that help their neighbours make pigment and
 * hold back cells further away. A patch of skin, a big cat with a tapering tail, or a growing fish.
 *
 * Attributes: preset, surface (patch | cat | fish), k, near, far, stripes (free | upright | level),
 * coat, present, lab-href.
 */

type Surface = 'patch' | 'cat' | 'fish';
type Stripes = 'free' | 'upright' | 'level';
type Tool = 'look' | 'wipe' | 'add';
type Coat = 'leopard' | 'zebra' | 'giraffe' | 'reef' | 'jaguar';

const COATS: Record<Coat, { label: string; skin: string; pigment: string }> = {
  leopard: { label: 'Leopard', skin: '#e2b266', pigment: '#33241a' },
  zebra: { label: 'Zebra', skin: '#f4f0e6', pigment: '#23211f' },
  giraffe: { label: 'Giraffe', skin: '#f1dfb6', pigment: '#a4622c' },
  reef: { label: 'Reef fish', skin: '#1f4f9b', pigment: '#f4cf57' },
  jaguar: { label: 'Black cat', skin: '#4a3f3a', pigment: '#17130f' },
};

const STRETCH: Record<Stripes, number> = { free: 1, upright: 1.7, level: 0.55 };
const PATCH = { w: 150, h: 94 };
const CAT = { w: 200, h: 110 };
const FISH = { w: 54, h: 34, max: 168 };

interface CoatPreset {
  surface: Surface;
  k: number;
  near?: number;
  far?: number;
  stripes?: Stripes;
  coat: Coat;
  tool?: Tool;
  /** Run this many steps before showing anything */
  ready?: number;
  /** Wipe a hole once the pattern is there */
  hole?: boolean;
  caption: string;
}

export const COAT_PRESETS: Record<string, CoatPreset> = {
  leopard: {
    surface: 'cat',
    k: 1.45,
    coat: 'leopard',
    caption: 'A cat’s skin starts with pigment cells at random. Every cell follows the same rule. Watch the body and the tail: they do not end up with the same pattern.',
  },
  random: {
    surface: 'patch',
    k: 1.35,
    coat: 'leopard',
    caption: 'A patch of skin, sprinkled with pigment at random. Press Play and watch it sort itself out.',
  },
  zebra: {
    surface: 'patch',
    k: 1,
    stripes: 'upright',
    coat: 'zebra',
    caption: 'Weaker inhibition, reaching further sideways than up and down. The spots join up into stripes.',
  },
  labyrinth: {
    surface: 'patch',
    k: 1,
    coat: 'zebra',
    caption: 'Inhibition of medium strength, equal in all directions: a maze of stripes with no preferred direction.',
  },
  giraffe: {
    surface: 'patch',
    k: 0.86,
    near: 3,
    far: 7,
    coat: 'giraffe',
    caption: 'Weak inhibition. Pigment wins almost everywhere and only light spots and lines are left over.',
  },
  plain: {
    surface: 'patch',
    k: 0.4,
    coat: 'jaguar',
    caption: 'With hardly any inhibition, the help between neighbours wins everywhere. The skin turns one plain colour.',
  },
  heal: {
    surface: 'patch',
    k: 1,
    stripes: 'upright',
    coat: 'reef',
    ready: 160,
    hole: true,
    tool: 'wipe',
    caption: 'The stripes were finished, and then a hole was wiped in them. Press Play. Nothing in the skin remembers the picture, yet the stripes come back.',
  },
  grow: {
    surface: 'fish',
    k: 1,
    stripes: 'upright',
    coat: 'reef',
    ready: 120,
    caption: 'A young fish with a few stripes. Press Play and let it grow. Do the stripes get wider, or do new ones appear?',
  },
};

export class CoatPatternsElement extends SimElement {
  private surface: Surface = 'patch';
  private coat: Coat = 'leopard';
  private stripes: Stripes = 'free';
  private tool: Tool = 'look';
  private params: CoatParams = { near: 3, far: 6, k: 1.35 };
  private model!: CoatModel;
  private rand = rng(5);
  private seed = 5;
  private acc = 0;
  private still = 0;
  private kind: PatternKind = 'spots';
  private basic = '';
  private cursor: { x: number; y: number } | null = null;
  private dabbing = false;
  private image = new FieldImage();
  private soft = new Float32Array(0);
  private colours: Uint8ClampedArray | null = null;
  private colourKey = '';
  private catShape: { mask: Uint8Array; path: Path2D } | null = null;
  private canvas!: HTMLCanvasElement;
  private reachPlot!: HTMLCanvasElement;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .stage { display: grid; gap: var(--sim-gap); }
        @container (min-width: 760px) { .stage { grid-template-columns: 1fr 15rem; align-items: start; } canvas.reach { aspect-ratio: 1.15 / 1 !important; } }
        canvas.reach { aspect-ratio: 2.4 / 1; }
        canvas.skin { cursor: crosshair; touch-action: pan-y; }
        canvas.skin.dab { touch-action: none; }
        .swatches label i { display: inline-block; width: 1.1rem; height: 1.1rem; border-radius: 50%; border: 1px solid var(--border-strong); }
      </style>
      <div class="sim" part="sim">
        ${head('Coat pattern lab', 'Help your neighbours, hold back the ones further away', transport({ step: 'Step', reset: 'New random start' }))}
        <p class="caption" aria-live="off"></p>
        <div class="stage">
          <figure>
            <canvas class="skin" tabindex="0" role="application" style="aspect-ratio: 200 / 115" aria-label="An animal's skin. Use the arrow keys to move a cell pointer, and Enter to use the chosen tool."></canvas>
          </figure>
          <figure>
            <canvas class="reach" role="img" aria-label="What a pigmented cell does to cells at different distances: help nearby, inhibition further away"></canvas>
            <figcaption>What a pigmented cell does to the cells around it</figcaption>
          </figure>
        </div>
        <div class="readouts" role="group" aria-label="Readouts">
          <span class="kind-out"><b>Pattern</b><span class="r-kind"></span></span>
          <span><b>Pigmented</b><span class="r-cover"></span></span>
          <span class="size-out"><b>Fish length</b><span class="r-size"></span></span>
        </div>
        <div class="controls">
          <fieldset>
            <legend>The rule for every cell</legend>
            ${slider('k', 'Strength of the far inhibition', 0.4, 2.6, 0.05)}
            ${slider('near', 'How far the help reaches', 2, 5, 0.5)}
            ${slider('far', 'How far the inhibition reaches', 4, 11, 0.5)}
          </fieldset>
          <fieldset>
            <legend>The animal</legend>
            ${seg('surface', 'Surface', [
              ['patch', 'A patch of skin'],
              ['cat', 'A big cat'],
              ['fish', 'A growing fish'],
            ])}
            <div style="height: 0.5rem"></div>
            ${seg('stripes', 'Which way the inhibition reaches further', [
              ['free', 'Equal reach'],
              ['upright', 'Wider sideways'],
              ['level', 'Wider up and down'],
            ])}
            <div style="height: 0.5rem"></div>
            <div class="swatches">${seg('coat', 'Colours', (Object.keys(COATS) as Coat[]).map((c) => [c, `<i aria-hidden="true" style="background: linear-gradient(90deg, ${COATS[c].skin} 50%, ${COATS[c].pigment} 50%)"></i><span class="visually-hidden">${COATS[c].label}</span>`]))}</div>
          </fieldset>
          <fieldset>
            <legend>Pointing at the skin will…</legend>
            ${seg('tool', 'Pointing at the skin will', [
              ['look', 'Show what a cell feels'],
              ['wipe', 'Wipe pigment away'],
              ['add', 'Add pigment'],
            ])}
            <p class="note tight">While the simulation runs, the pattern repairs itself.</p>
          </fieldset>
        </div>
        ${footer([
          ['Space', 'play or pause'],
          ['S', 'step'],
          ['R', 'new random start'],
        ])}
      </div>`);
    this.canvas = this.$('.skin') as HTMLCanvasElement;
    this.reachPlot = this.$('.reach') as HTMLCanvasElement;
    const name = this.getAttribute('preset') ?? '';
    const p: CoatPreset = { ...(COAT_PRESETS[name] ?? COAT_PRESETS.random) };
    const custom = ['k', 'surface', 'stripes', 'near', 'far'].some((a) => this.getAttribute(a) !== null);
    if (custom) {
      const pick = <T extends string>(attr: string, all: readonly T[], fallback: T): T => (all.includes(this.getAttribute(attr) as T) ? (this.getAttribute(attr) as T) : fallback);
      p.surface = pick('surface', ['patch', 'cat', 'fish'] as const, p.surface);
      p.stripes = pick('stripes', ['free', 'upright', 'level'] as const, p.stripes ?? 'free');
      p.coat = pick('coat', Object.keys(COATS) as Coat[], p.coat);
      p.k = this.numAttr('k', 0.4, 2.6, p.k);
      p.near = this.numAttr('near', 2, 5, p.near ?? 3);
      p.far = this.numAttr('far', 4, 11, p.far ?? 6);
      p.caption = '';
    }
    this.load(p);
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = COAT_PRESETS[name];
    if (!p) return;
    this.pause();
    this.load(p);
    this.sync();
    this.render();
    this.play();
  }

  private load(p: CoatPreset) {
    this.surface = p.surface;
    this.coat = p.coat;
    this.stripes = p.stripes ?? 'free';
    this.tool = p.tool ?? 'look';
    this.params = { near: p.near ?? 3, far: p.far ?? 6, k: p.k };
    this.basic = p.caption;
    this.cursor = null;
    this.fresh();
    for (let i = 0; i < (p.ready ?? 0); i++) this.model.step(0.5);
    if (p.hole) this.model.dab(PATCH.w * 0.5, PATCH.h * 0.5, 21, 0);
    this.still = 0;
  }

  private get kernel(): CoatParams {
    return { ...this.params, far: Math.max(this.params.far, this.params.near + 1), stretch: STRETCH[this.stripes] };
  }

  private fresh() {
    this.rand = rng(this.seed * 7907);
    for (let i = 0; i < 20; i++) this.rand();
    if (this.surface === 'cat') {
      this.catShape ??= catShape();
      this.model = new CoatModel(CAT.w, CAT.h, this.kernel, false, this.catShape.mask);
    } else if (this.surface === 'fish') this.model = new CoatModel(FISH.w, FISH.h, this.kernel, true);
    else this.model = new CoatModel(PATCH.w, PATCH.h, this.kernel, true);
    this.model.sprinkle(this.rand, 0.36);
    this.model.field.sums();
    this.acc = 0;
    this.still = 0;
  }

  // ---------- Contract ----------

  private advance() {
    const change = this.model.step(0.22);
    if (this.surface === 'fish' && this.model.w < FISH.max && this.model.t % 2 === 0) {
      const at = (n: number) => Math.floor(this.rand() * n);
      this.model.grow([at(this.model.w)], this.model.t % 4 === 0 && this.rand() < (2 * FISH.h) / FISH.w ? [at(this.model.h)] : []);
      this.still = 0;
    } else this.still = change < 1e-4 ? this.still + 1 : 0;
  }

  protected tick(dt: number): void {
    this.acc += dt * 24;
    let n = 0;
    while (this.acc >= 1 && n < 3) {
      this.advance();
      this.acc -= 1;
      n++;
    }
    if (n) this.updateReadouts();
    if (this.still > 12 && !this.dabbing) {
      this.pause();
      this.announce(`The pattern has settled: ${this.kind}.`, true);
      this.updateReadouts();
    }
  }

  stepOnce(): void {
    this.advance();
    this.updateReadouts();
    this.announce(`Pattern: ${this.kind}`, true);
  }

  reset(): void {
    this.seed++;
    this.pause();
    this.fresh();
    this.basic = '';
    this.sync();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport();
    const kernel = () => {
      this.model.setParams(this.kernel);
      this.model.field.sums();
      this.basic = '';
      this.still = 0;
      this.sync();
      this.render();
      this.play();
    };
    this.onRange('k', (v) => {
      this.params.k = v;
      kernel();
    });
    this.onRange('near', (v) => {
      this.params.near = v;
      this.params.far = Math.max(this.params.far, v + 1);
      kernel();
    });
    this.onRange('far', (v) => {
      this.params.far = Math.max(v, this.params.near + 1);
      kernel();
    });
    this.onRadio('stripes', (v) => {
      this.stripes = v as Stripes;
      kernel();
    });
    this.onRadio('surface', (v) => {
      this.surface = v as Surface;
      this.basic = '';
      this.fresh();
      if (v === 'fish') for (let i = 0; i < 80; i++) this.model.step(0.5);
      this.sync();
      this.render();
      this.play();
    });
    this.onRadio('coat', (v) => {
      this.coat = v as Coat;
      this.render();
    });
    this.onRadio('tool', (v) => {
      this.tool = v as Tool;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.canvas], 'Coat pattern lab', 'coat-pattern.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ surface: this.surface, k: this.params.k, near: this.params.near, far: this.params.far, stripes: this.stripes, coat: this.coat }));

    const c = this.canvas;
    c.addEventListener('pointermove', (e) => {
      this.moveTo(this.cellAt(e));
      if (this.dabbing) this.dab();
    });
    c.addEventListener('pointerleave', () => !this.dabbing && this.moveTo(null));
    c.addEventListener('pointerdown', (e) => {
      this.moveTo(this.cellAt(e));
      if (this.tool === 'look') return;
      this.dabbing = true;
      c.setPointerCapture(e.pointerId);
      this.dab();
    });
    const stop = () => (this.dabbing = false);
    c.addEventListener('pointerup', stop);
    c.addEventListener('pointercancel', stop);
    c.addEventListener('blur', () => this.moveTo(null));
    c.addEventListener('keydown', (e) => {
      const d = ({ ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] } as Record<string, [number, number]>)[e.key];
      if (d) {
        e.preventDefault();
        const at = this.cursor ?? { x: Math.round(this.model.w / 2), y: Math.round(this.model.h / 2) };
        this.moveTo(this.cursor ? { x: clamp(at.x + d[0], 0, this.model.w - 1), y: clamp(at.y + d[1], 0, this.model.h - 1) } : at);
        this.announce(this.feel() ?? '', true);
      } else if (e.key === 'Enter' && this.cursor && this.tool !== 'look') this.dab();
    });
  }

  private dab() {
    if (!this.cursor) return;
    this.model.dab(this.cursor.x, this.cursor.y, 7, this.tool === 'add' ? 1 : 0);
    this.model.field.sums();
    this.still = 0;
    this.updateReadouts();
    this.render();
  }

  private moveTo(cell: { x: number; y: number } | null) {
    this.cursor = cell && this.model.inside(cell.y * this.model.w + cell.x) ? cell : null;
    this.updateCaption();
    this.render();
  }

  private sync() {
    this.setRadio('surface', this.surface);
    this.setRadio('stripes', this.stripes);
    this.setRadio('coat', this.coat);
    this.setRadio('tool', this.tool);
    this.setRange('k', this.params.k, `${fmt(this.params.k, 2)}×`);
    this.setRange('near', this.params.near, `${fmt(this.params.near, 1)} cells`);
    this.setRange('far', this.params.far, `${fmt(this.params.far, 1)} cells`);
    this.canvas.classList.toggle('dab', this.tool !== 'look');
    this.$('.size-out').hidden = this.surface !== 'fish';
    this.$('.kind-out').hidden = this.surface === 'cat';
    this.updateReadouts();
    this.updateCaption();
  }

  private lastDescribe = 0;
  private updateReadouts() {
    const now = performance.now();
    if (!this.playing || now - this.lastDescribe > 250) {
      this.lastDescribe = now;
      this.kind = describe(this.model);
      const words: Record<PatternKind, string> = {
        'plain light': 'no pigment left',
        spots: 'spots',
        stripes: 'stripes',
        net: 'light spots on dark',
        'plain dark': 'plain dark',
      };
      const early = this.model.t < 8;
      this.text('.r-kind', early ? 'random' : words[this.kind]);
      this.text('.r-cover', `${Math.round(this.model.coverage() * 100)}%`);
      this.text('.r-size', `${this.model.w} cells`);
    }
  }

  private feel(): string | null {
    if (!this.cursor) return null;
    const { model } = this;
    const i = this.cursor.y * model.w + this.cursor.x;
    const near = model.field.near[i];
    const far = model.field.far[i];
    const total = near - this.params.k * far;
    const verdict = Math.abs(total) < 0.01 ? 'a tie, so the cell stays as it is' : total > 0 ? 'help wins, so it makes pigment' : 'inhibition wins, so it makes none';
    return `Near disc ${Math.round(near * 100)}% pigmented: ${fmt(near, 2)} of help. Ring ${Math.round(far * 100)}% pigmented: ${fmt(far, 2)} × ${fmt(this.params.k, 2)} = ${fmt(this.params.k * far, 2)} of inhibition. ${verdict[0].toUpperCase()}${verdict.slice(1)}.`;
  }

  private updateCaption() {
    this.text(
      '.caption',
      (this.tool === 'look' && this.feel()) ||
        this.basic ||
        (this.tool === 'look' ? 'Point at the skin to see what one cell feels from its near disc and its far ring.' : 'Click or drag over the skin. Then watch what happens to the gap or the blot.'),
    );
  }

  // ---------- Geometry and drawing ----------

  /** Where the model sits on the canvas: left, top and pixels per cell. */
  private place(w: number, h: number): { x: number; y: number; s: number } {
    const { model } = this;
    if (this.surface === 'fish') {
      const s = Math.min((w * 0.8) / FISH.max, (h * 0.92) / ((FISH.max * FISH.h) / FISH.w));
      return { x: w * 0.53 - (model.w * s) / 2, y: h / 2 - (model.h * s) / 2, s };
    }
    if (this.surface === 'cat') {
      const s = Math.min(w / CAT.w, h / CAT.h);
      return { x: (w - CAT.w * s) / 2, y: (h - CAT.h * s) / 2, s };
    }
    // The patch wraps around, so it can simply fill the frame.
    return { x: 0, y: 0, s: Math.max(w / model.w, h / model.h) };
  }

  private cellAt(e: PointerEvent): { x: number; y: number } | null {
    const r = this.canvas.getBoundingClientRect();
    const p = this.place(r.width, r.height);
    const x = Math.floor((e.clientX - r.left - p.x) / p.s);
    const y = Math.floor((e.clientY - r.top - p.y) / p.s);
    return x < 0 || y < 0 || x >= this.model.w || y >= this.model.h ? null : { x, y };
  }

  protected render(): void {
    if (!this.canvas || !this.model) return;
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', faint: '--text-faint', focus: '--warn', bg: '--bg', on: '--accent', good: '--good', bad: '--bad', grid: '--border-strong', surface: '--surface-2' });
    const coat = COATS[this.coat];
    if (this.colourKey !== this.coat) {
      const a = parseColor(coat.skin);
      const b = parseColor(coat.pigment);
      this.colours = ramp((t) => mix(a, b, smoothstep(0.43, 0.57, t)));
      this.colourKey = this.coat;
    }
    const { model } = this;
    const img = this.image.paint(this.softened(), model.w, model.h, this.colours!, 4, 0, 1, model.wrap);
    const p = this.place(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    if (this.surface === 'cat') {
      const path = new Path2D();
      path.addPath(this.catShape!.path, new DOMMatrix([p.s, 0, 0, p.s, p.x, p.y]));
      ctx.save();
      ctx.clip(path);
      ctx.drawImage(img, p.x, p.y, model.w * p.s, model.h * p.s);
      ctx.restore();
      ctx.strokeStyle = withAlpha(pal.text, 0.55);
      // The outline only: draw it behind, so inner joints do not show.
      ctx.globalCompositeOperation = 'destination-over';
      ctx.lineWidth = 3;
      ctx.stroke(path);
      ctx.globalCompositeOperation = 'source-over';
      this.drawCatFace(ctx, p, coat);
    } else if (this.surface === 'fish') this.drawFish(ctx, p, img, coat);
    else ctx.drawImage(img, p.x, p.y, model.w * p.s, model.h * p.s);
    ctx.restore();
    this.drawCursor(ctx, p, pal);
    this.drawReach(pal);
  }

  /** The pigment, lightly smoothed for the eye, so that round spots look round. */
  private softened(): Float32Array {
    const { w, h, u, wrap } = this.model;
    const n = w * h;
    if (this.soft.length !== n) this.soft = new Float32Array(n);
    const K = [
      [-1, -1, 1], [0, -1, 2], [1, -1, 1], [-1, 0, 2], [0, 0, 3], [1, 0, 2], [-1, 1, 1], [0, 1, 2], [1, 1, 1], [-2, 0, 1], [2, 0, 1], [0, -2, 1], [0, 2, 1],
    ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        let sum = 0;
        let weight = 0;
        for (const [dx, dy, k] of K) {
          let X = x + dx;
          let Y = y + dy;
          if (wrap) {
            X = (X + w) % w;
            Y = (Y + h) % h;
          } else if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const j = Y * w + X;
          if (!this.model.inside(j)) continue;
          sum += k * u[j];
          weight += k;
        }
        this.soft[i] = weight ? sum / weight : 0;
      }
    return this.soft;
  }

  private drawCatFace(ctx: CanvasRenderingContext2D, p: { x: number; y: number; s: number }, coat: { skin: string; pigment: string }) {
    const at = (x: number, y: number): [number, number] => [p.x + x * p.s, p.y + y * p.s];
    ctx.fillStyle = '#fdf6dc';
    ctx.strokeStyle = '#17130f';
    ctx.lineWidth = Math.max(1, 0.5 * p.s);
    ctx.beginPath();
    ctx.ellipse(...at(28.5, 32), 2.6 * p.s, 2 * p.s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#17130f';
    ctx.beginPath();
    ctx.ellipse(...at(28, 32), 0.9 * p.s, 1.6 * p.s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(...at(14.6, 36), 1.8 * p.s, 1.3 * p.s, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = coat.pigment;
    ctx.lineWidth = Math.max(1, 0.7 * p.s);
    ctx.beginPath();
    ctx.moveTo(...at(15.5, 40.5));
    ctx.quadraticCurveTo(...at(20, 43.5), ...at(24.5, 41));
    ctx.stroke();
  }

  private drawFish(ctx: CanvasRenderingContext2D, p: { x: number; y: number; s: number }, img: HTMLCanvasElement, coat: { skin: string; pigment: string }) {
    const W = this.model.w * p.s;
    const H = this.model.h * p.s;
    const cx = p.x + W / 2;
    const cy = p.y + H / 2;
    // Tail and fins behind the body, in the skin colour.
    ctx.fillStyle = coat.skin;
    ctx.beginPath();
    ctx.moveTo(p.x + W * 0.07, cy);
    ctx.quadraticCurveTo(p.x - W * 0.06, cy - H * 0.12, p.x - W * 0.15, cy - H * 0.36);
    ctx.quadraticCurveTo(p.x - W * 0.09, cy, p.x - W * 0.15, cy + H * 0.36);
    ctx.quadraticCurveTo(p.x - W * 0.06, cy + H * 0.12, p.x + W * 0.07, cy);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx - W * 0.1, cy - H * 0.4, W * 0.3, H * 0.17, 0.08, 0, Math.PI * 2);
    ctx.ellipse(cx - W * 0.13, cy + H * 0.4, W * 0.24, H * 0.15, -0.08, 0, Math.PI * 2);
    ctx.fill();
    const body = new Path2D();
    body.moveTo(p.x + W, cy + H * 0.04);
    body.bezierCurveTo(p.x + W * 0.88, cy - H * 0.5, p.x + W * 0.32, cy - H * 0.62, p.x, cy - H * 0.06);
    body.lineTo(p.x, cy + H * 0.06);
    body.bezierCurveTo(p.x + W * 0.32, cy + H * 0.62, p.x + W * 0.88, cy + H * 0.52, p.x + W, cy + H * 0.04);
    ctx.save();
    ctx.clip(body);
    ctx.drawImage(img, p.x, p.y, W, H);
    ctx.restore();
    const r = H * 0.055;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(p.x + W * 0.87, cy - H * 0.08, r * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(p.x + W * 0.875, cy - H * 0.08, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCursor(ctx: CanvasRenderingContext2D, p: { x: number; y: number; s: number }, pal: Record<string, string>) {
    if (!this.cursor) return;
    const x = p.x + (this.cursor.x + 0.5) * p.s;
    const y = p.y + (this.cursor.y + 0.5) * p.s;
    const halo = (draw: () => void, colour: string, dash: number[]) => {
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 5;
      draw();
      ctx.setLineDash(dash);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 2.5;
      draw();
      ctx.setLineDash([]);
    };
    if (this.tool !== 'look') {
      halo(() => (ctx.beginPath(), ctx.arc(x, y, 7 * p.s, 0, Math.PI * 2), ctx.stroke()), '#111', []);
      return;
    }
    const s = Math.sqrt(STRETCH[this.stripes]);
    const k = this.kernel;
    halo(() => (ctx.beginPath(), ctx.arc(x, y, (k.near + 0.5) * p.s, 0, Math.PI * 2), ctx.stroke()), '#1a7d4f', []);
    halo(() => (ctx.beginPath(), ctx.ellipse(x, y, (k.far * s + 0.5) * p.s, (k.far / s + 0.5) * p.s, 0, 0, Math.PI * 2), ctx.stroke()), '#b3261e', [6, 5]);
    ctx.fillStyle = pal.focus;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, p.s * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  /** Side view of the rule: help close by, inhibition further away. */
  private drawReach(pal: Record<string, string>) {
    const { w, h } = fitCanvas(this.reachPlot);
    const ctx = this.reachPlot.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const k = this.kernel;
    const s = Math.sqrt(k.stretch ?? 1);
    const far = k.far * Math.max(s, 1);
    const mid = h * 0.44;
    const unit = (w * 0.46) / 13;
    const cx = w / 2;
    const depth = clamp(this.params.k * h * 0.17, 4, h * 0.46);
    ctx.font = `500 12px ${getComputedStyle(this).getPropertyValue('--font-body')}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = withAlpha(pal.bad, 0.4);
    for (const side of [-1, 1]) {
      const x0 = cx + side * k.near * unit;
      const x1 = cx + side * far * unit;
      ctx.fillRect(Math.min(x0, x1), mid, Math.abs(x1 - x0), depth);
    }
    ctx.fillStyle = withAlpha(pal.good, 0.55);
    ctx.fillRect(cx - k.near * unit, mid - h * 0.26, 2 * k.near * unit, h * 0.26);
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, mid);
    ctx.lineTo(w - 8, mid);
    ctx.stroke();
    ctx.fillStyle = pal.text;
    ctx.fillText('+ help', cx, mid - h * 0.26 - 7);
    ctx.fillText('− inhibition', cx, Math.min(h - 26, mid + depth + 17));
    ctx.fillStyle = pal.faint;
    ctx.fillText('distance from the cell', cx, h - 8);
    roundRect(ctx, cx - 4, mid - 4, 8, 8, 2);
    ctx.fillStyle = pal.focus;
    ctx.fill();
  }
}

/** The outline of a big cat, drawn from simple parts, as a path and as a mask of cells. */
function catShape(): { mask: Uint8Array; path: Path2D } {
  const p = new Path2D();
  const blob = (x: number, y: number, rx: number, ry: number, rot = 0) => {
    const e = new Path2D();
    e.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    p.addPath(e);
  };
  // Body
  const body = new Path2D();
  body.moveTo(40, 26);
  body.bezierCurveTo(60, 24, 72, 27, 92, 28);
  body.bezierCurveTo(112, 29, 134, 22, 148, 32);
  body.bezierCurveTo(156, 40, 154, 58, 148, 68);
  body.bezierCurveTo(130, 72, 112, 66, 96, 67);
  body.bezierCurveTo(80, 68, 66, 74, 52, 68);
  body.bezierCurveTo(44, 62, 40, 52, 38, 46);
  body.closePath();
  p.addPath(body);
  // Head, muzzle and ears
  blob(32, 33, 14.5, 13);
  blob(20, 38, 7.5, 5.5, 0.15);
  blob(25, 20.5, 4.6, 5, -0.3);
  blob(40, 20, 4.6, 5, 0.3);
  // Legs
  const leg = (x: number, top: number, bottom: number, a: number, b: number, lean: number) => {
    const l = new Path2D();
    // Drawn clockwise like the other parts, so overlapping parts do not cancel out.
    l.moveTo(x - a, top);
    l.lineTo(x + a, top);
    l.bezierCurveTo(x + a, top + 18, x + b + lean + 1, bottom - 18, x + b + lean, bottom + 1);
    l.lineTo(x - b + lean - 1, bottom + 1);
    l.quadraticCurveTo(x - b + lean - 4, bottom, x - b + lean, bottom - 4);
    l.bezierCurveTo(x - b + lean, bottom - 20, x - a, top + 16, x - a, top);
    l.closePath();
    p.addPath(l);
  };
  leg(56, 58, 103, 8, 4.4, -2);
  leg(72, 58, 103, 7.5, 4.4, 2);
  leg(128, 56, 103, 9, 4.4, -3);
  leg(143, 52, 103, 10, 4.6, 5);
  // Tail: a chain of discs that gets thinner
  const P = [
    [150, 38],
    [178, 26],
    [166, 84],
    [193, 70],
  ];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const m = 1 - t;
    const q = (j: number) => m * m * m * P[0][j] + 3 * m * m * t * P[1][j] + 3 * m * t * t * P[2][j] + t * t * t * P[3][j];
    blob(q(0), q(1), 5 - 1.4 * t, 5 - 1.4 * t);
  }
  const c = document.createElement('canvas');
  c.width = CAT.w;
  c.height = CAT.h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fill(p);
  const d = ctx.getImageData(0, 0, CAT.w, CAT.h).data;
  const mask = new Uint8Array(CAT.w * CAT.h);
  for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] > 90 ? 1 : 0;
  return { mask, path: p };
}

if (!customElements.get('nc-coat-patterns')) customElements.define('nc-coat-patterns', CoatPatternsElement);
