import { SimElement } from '../sims/shared/sim-element';
import { clamp, toggle } from '../sims/shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../sims/shared/canvas';
import { BrainAtlas, type Hit, type Look } from '../sims/shared/brain/atlas';
import { loadMeshes, type Mesh3 } from '../sims/shared/brain/meshes';
import { LOBE_COLOR, PLAIN, WHITE_MATTER } from '../sims/shared/brain/palette';
import { REGIONS, WHITE } from '../sims/shared/brain/regions';
import type { Vec } from '../sims/shared/gl';
import { atlasInfo, isCortex, LEFT_ONLY, placeOf } from './places';
import { extraShapes, ROUND } from './shapes';

/** Blue is the part that you look at, green arrows come in, orange arrows go out. */
export const FOCUS = '#3b8bff';
export const IN = '#2fbf8f';
export const OUT = '#f0873a';
/** A part that does not work */
export const OFF = '#e5484d';

export interface Arrow {
  from: string;
  to: string;
  color: string;
  /** Drawn thick, with the others faded */
  strong?: boolean;
  faint?: boolean;
}
type Side = 'left' | 'right';
export interface Scene {
  /** Colour of every part that is lit */
  lit: Map<string, string>;
  /** Names to write next to parts; the first is written larger */
  names: { id: string; text: string }[];
  arrows: Arrow[];
  solid: boolean;
  /** Only this side is lit */
  side?: Side;
  /** The same for single parts */
  sides?: Map<string, Side>;
  /** Colour the lobes of a brain in which nothing is lit */
  lobes?: boolean;
  /** A cross at this point (mm) */
  cross?: Vec;
}

/** Seen only when it is lit */
const small = (id: string): boolean => !!placeOf(id) || id in ROUND;
/** Large parts that have others inside: they turn to glass when one of those is lit */
const INSIDE: Record<string, string[]> = {
  cerebellum: ['dentate'],
  pons: ['pontine-nuclei', 'locus-coeruleus', 'raphe-nuclei', 'reticular-formation'],
  medulla: ['olive', 'raphe-nuclei', 'reticular-formation'],
  midbrain: ['red-nucleus', 'substantia-nigra', 'periaqueductal-grey', 'ventral-tegmental-area', 'raphe-nuclei', 'reticular-formation', 'aqueduct'],
  hypothalamus: ['suprachiasmatic-nucleus'],
};
const VIEWS: [string, number, number][] = [
  ['Left', 90, 0],
  ['Front', 0, 0],
  ['Top', 180, 89.9],
  ['Below', 0, -89.9],
  ['Back', 180, 0],
];
export const STAGE_CSS = /* css */ `
.stage { position: relative; }
.stage canvas { aspect-ratio: 1.16; }
.c-3d { cursor: grab; touch-action: pan-y; }
.c-3d:active { cursor: grabbing; }
.c-3d.on { cursor: pointer; }
.c-3d:focus-visible { outline: 3px solid var(--focus); }
.c-tags { position: absolute; inset: 0; pointer-events: none; background: none; border-color: transparent; }
.zoom { position: absolute; right: 0.6rem; bottom: 0.6rem; display: flex; gap: 0.3rem; }
.zoom button, .from button { min-height: 2.1rem; min-width: 2.1rem; padding: 0.1rem 0.7rem; font-weight: 500; font-size: 0.9em; }
.under { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1.1rem; margin-top: 0.5rem; }
.under .toggle { margin: 0; }
.from { display: flex; flex-wrap: wrap; gap: 0.3rem; }
.wait { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; margin: 0; padding: 1.5rem; color: var(--text-muted); }
`;

/** The three-dimensional brain of the atlas: glass or solid, with lit parts, arrows between them and names. */
export abstract class AtlasStage extends SimElement {
  protected brain: BrainAtlas | null = null;
  protected view: [number, number] = [62, 12];
  protected zoom = 1;
  /** Glass or solid, when the student has chosen it */
  protected wish: boolean | null = null;
  protected pointing: string | null = null;
  private now: { turn: number; tilt: number; far: number; alpha: number[] } = { turn: 40, tilt: 14, far: 440, alpha: [] };
  private spin = false;
  private clock = 0;
  /** When each arrow begins to grow */
  private born = new Map<string, number>();
  private painted = '';
  private middles = new Map<string, Vec>();
  private busy = true;
  /** When the last step was made, in ms */
  private last = 0;
  /** What a picture of the brain costs, in seconds: a computer without a graphics card needs long for one */
  private cost = 0;
  private drew = false;

  protected abstract scene(): Scene;
  /** Somebody clicked on a part. */
  protected abstract picked(id: string | null): void;

  protected stageHtml(label: string): string {
    return `<div class="stage"><canvas class="c-3d" tabindex="0" role="img" aria-label="${label} Turn it with the arrow keys."></canvas><canvas class="c-tags" aria-hidden="true"></canvas><p class="wait">Loading the brain…</p>
      <div class="zoom"><button type="button" class="out" aria-label="Smaller">−</button><button type="button" class="in" aria-label="Larger">+</button></div></div>`;
  }
  protected underHtml(): string {
    return `<div class="under"><div class="from" role="group" aria-label="Look from">${VIEWS.map(([n], i) => `<button type="button" data-v="${i}">${n}</button>`).join('')}</div>${toggle('glass', 'Glass')}${toggle('spin', 'Spin')}</div>`;
  }

  protected async startStage(): Promise<void> {
    this.root.querySelectorAll<HTMLButtonElement>('.from button').forEach((b) =>
      b.addEventListener('click', () => {
        const [, a, t] = VIEWS[Number(b.dataset.v)];
        this.turnTo(a, t);
      }),
    );
    this.on('.in', 'click', () => this.scale(0.85));
    this.on('.out', 'click', () => this.scale(1 / 0.85));
    this.on('.spin', 'change', (e) => {
      this.spin = (e.target as HTMLInputElement).checked;
      this.wake();
    });
    this.on('.glass', 'change', (e) => {
      this.wish = !(e.target as HTMLInputElement).checked;
      this.wake();
    });
    const wait = this.$('.wait');
    if (!BrainAtlas.supported()) {
      wait.textContent = 'This browser cannot draw in three dimensions (WebGL2 is missing or switched off). The cuts and the text work without it.';
      this.setAttribute('ready', '');
      return;
    }
    try {
      const cv = this.$('.c-3d') as HTMLCanvasElement;
      this.brain = await BrainAtlas.load(cv, extraShapes(await loadMeshes()));
      wait.hidden = true;
      this.pointer(cv);
      this.now.alpha = this.brain.meshes.map((m) => (isCortex(m.id) || small(m.id) ? 0 : 1));
      this.now.turn = this.view[0] - 40;
      this.now.tilt = this.view[1];
      if (this.reducedMotion) this.settle(1);
      this.wake();
    } catch {
      this.brain = null;
      wait.hidden = false;
      wait.textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
    this.setAttribute('ready', '');
  }

  /** Go there at once, and let nothing run: the student wants it so, or the computer is too slow to glide */
  private get calm(): boolean {
    return this.reducedMotion || this.cost > 0.1;
  }
  protected turnTo(turn: number, tilt: number): void {
    this.view = [turn, tilt];
    this.stopSpin();
    this.wake();
  }
  private stopSpin() {
    this.spin = false;
    this.setChecked('spin', false);
  }
  private scale(k: number) {
    this.zoom = clamp(this.zoom * k, 0.4, 1.5);
    this.wake();
  }
  /** Something changed: draw again, and move there. */
  protected wake(): void {
    if (!this.brain) return;
    this.busy = true;
    if (this.reducedMotion) {
      this.settle(1);
      this.clock = 9;
      this.render();
    }
    if (!this.playing) {
      this.last = performance.now();
      this.drew = false;
      this.play();
    }
  }

  private pointer(cv: HTMLCanvasElement) {
    let from: { x: number; y: number; far: number } | null = null;
    cv.addEventListener('pointerdown', (e) => {
      from = { x: e.clientX, y: e.clientY, far: 0 };
      if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (from) {
        const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
        from = { x: e.clientX, y: e.clientY, far: from.far + Math.abs(dx) + Math.abs(dy) };
        if (from.far > 4) {
          this.stopSpin();
          this.now.turn += dx * 0.45;
          this.now.tilt = clamp(this.now.tilt + (e.pointerType === 'mouse' ? dy * 0.45 : 0), -89.9, 89.9);
          this.view = [this.now.turn, this.now.tilt];
          this.wake();
        }
      } else if (e.pointerType === 'mouse') {
        const id = this.under(e);
        if (id !== this.pointing) {
          this.pointing = id;
          cv.classList.toggle('on', !!id);
          this.tags();
        }
      }
    });
    const up = (e: PointerEvent) => {
      if (from && from.far <= 4 && e.type === 'pointerup') this.picked(this.under(e));
      from = null;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => {
      if (this.pointing) {
        this.pointing = null;
        this.tags();
      }
    });
    cv.addEventListener('keydown', (e) => {
      const way: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };
      if (way[e.key]) this.turnTo(this.view[0] + way[e.key][0], clamp(this.view[1] + way[e.key][1], -89.9, 89.9));
      else if (e.key === '+' || e.key === '=') this.scale(0.85);
      else if (e.key === '-') this.scale(1 / 0.85);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
  }
  private under(e: PointerEvent): string | null {
    const r = this.$('.c-3d').getBoundingClientRect();
    const h: Hit | null = this.brain!.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (!h) return null;
    if (h.id !== 'cortex') return h.id;
    return h.code && h.code !== WHITE ? (REGIONS[h.code - 1]?.id ?? null) : null;
  }

  private isSolid(s: Scene): boolean {
    return this.wish ?? s.solid;
  }
  /** Move everything a step towards where it should be. Returns whether something still moves. */
  private settle(k: number): boolean {
    const s = this.scene();
    const n = this.now;
    let left = 0;
    // Turn the short way round
    const d = ((((this.view[0] - n.turn + 180) % 360) + 360) % 360) - 180;
    n.turn += d * k;
    left += Math.abs(d);
    for (const [key, goal] of [['tilt', this.view[1]], ['far', 400 * this.zoom]] as const) {
      const e = goal - n[key];
      n[key] += e * k;
      left += Math.abs(e);
    }
    const solid = this.isSolid(s);
    this.brain!.meshes.forEach((m, i) => {
      const a = this.alpha(m, s, solid);
      const e = a - n.alpha[i];
      n.alpha[i] = Math.abs(e) < 0.02 ? a : n.alpha[i] + e * k;
      left += Math.abs(e) * 10;
    });
    return left > 0.3;
  }
  private alpha(m: Mesh3, s: Scene, solid: boolean): number {
    if (m.id === 'cortex') return solid ? 1 : 0.32;
    const lit = s.lit.has(m.id) && onSide(s, m);
    // In a solid brain the paint on the cortex shows the area already
    if (isCortex(m.id)) return lit && !solid && (m.side === 'left' || !LEFT_ONLY.includes(m.id)) ? ([FOCUS, OFF].includes(s.lit.get(m.id)!) ? 1 : 0.5) : 0;
    if (lit) return INSIDE[m.id]?.some((id) => s.lit.has(id)) ? 0.45 : 1;
    if (small(m.id)) return 0;
    if (solid) return 1;
    return m.id === 'cerebellum' ? 0.26 : s.lit.size ? 0.09 : 0.75;
  }

  protected tick(): void {
    if (!this.brain) return;
    // The real time that has passed: on a slow computer a move has fewer pictures, but does not last longer
    const at = performance.now();
    const dt = clamp((at - this.last) / 1000, 0, 0.5);
    this.last = at;
    if (this.drew) this.cost += (dt - this.cost) * 0.25;
    this.drew = false;
    this.clock += dt;
    if (this.spin) {
      this.now.turn -= dt * 22;
      this.view = [this.now.turn, this.view[1]];
      this.busy = true;
    }
    if (this.busy && !this.settle(this.calm ? 1 : 1 - Math.exp(-dt * 7)) && !this.spin) {
      this.settle(1);
      this.busy = false;
      this.draw();
    }
  }

  protected render(): void {
    if (!this.brain || !this.$('.c-3d').clientWidth) return;
    const s = this.scene();
    // The glass box shows what you see, also before you chose it
    this.setChecked('glass', !this.isSolid(s));
    const cv = this.$('.c-3d') as HTMLCanvasElement;
    const d = Math.min(2, devicePixelRatio || 1);
    const size = Math.round(cv.clientWidth * d) !== cv.width;
    if (this.busy || size || this.painted !== this.look(s)) this.draw();
    this.tags();
    // Nothing moves any more: rest until something changes
    if (this.playing && !this.busy && !this.spin && (this.calm || !s.arrows.length)) this.pause();
  }
  private look(s: Scene): string {
    return `${[...s.lit].join('|')}/${s.side}/${[...(s.sides ?? [])].join('|')}/${this.isSolid(s)}/${s.lobes}/${document.documentElement.dataset.theme}`;
  }

  private draw(): void {
    const brain = this.brain!;
    const s = this.scene();
    this.drew = true;
    this.painted = this.look(s);
    const solid = this.isSolid(s);
    brain.background = readPalette(this, { bg: '--bg' }).bg;
    brain.fit();
    brain.turn = this.now.turn;
    brain.tilt = this.now.tilt;
    brain.far = this.now.far;
    brain.at = [0, -18, 2];
    const areas = [...s.lit].filter(([id]) => isCortex(id));
    brain.paintCortex(`${areas.join()}|${areas.map(([id]) => sideOf(s, id)).join()}|${solid && !!s.lobes && !s.lit.size}`, (code, _a, side) => {
      if (code === WHITE || !code) return WHITE_MATTER;
      const r = REGIONS[code - 1];
      const c = s.lit.get(r.id);
      const only = sideOf(s, r.id);
      if (c && (only ? side === only : side === 'left' || !LEFT_ONLY.includes(r.id))) return c;
      return solid && s.lobes && !s.lit.size ? LOBE_COLOR[r.lobe] : PLAIN;
    });
    const looks: Look[] = brain.meshes.map((m, i) => ({
      alpha: this.now.alpha[i] ?? 1,
      color: (onSide(s, m) ? s.lit.get(m.id) : undefined) ?? (m.id === 'cortex' ? PLAIN : s.lit.size && solid ? PLAIN : atlasInfo(m.id).color),
      glow: s.lit.has(m.id) && onSide(s, m) ? ([FOCUS, OFF].includes(s.lit.get(m.id)!) ? 0.45 : 0.15) : 0,
      layer: m.id === 'cortex' ? 1 : 0,
    }));
    brain.draw(looks);
  }

  /** The middle of a part in mm. Paired parts are shown on the left, unless only the right one is lit. */
  protected middle(id: string): Vec {
    const first = sideOf(this.scene(), id) ?? 'left';
    const key = `${id}/${first}`;
    let v = this.middles.get(key);
    if (!v) {
      const m = this.brain!.meshes.filter((x) => x.id === id).sort((a, b) => Number(b.side === first) - Number(a.side === first))[0];
      v = m ? [...m.at] : [0, 0, 0];
      // The middle of a bent sheet lies beside it, so take the nearest point of the part itself
      if (m) {
        let best = Infinity;
        const at = v;
        for (let i = 0; i < m.pos.length; i += 3) {
          const d = (m.pos[i] - at[0]) ** 2 + (m.pos[i + 1] - at[1]) ** 2 + (m.pos[i + 2] - at[2]) ** 2;
          // For areas of the cortex prefer the hill over the groove
          const cost = d + (isCortex(id) ? (1 - m.open[i / 3]) * 90 : 0);
          if (cost < best && (isCortex(id) || d > 64)) [best, v] = [cost, [m.pos[i], m.pos[i + 1], m.pos[i + 2]]];
        }
        if (!isCortex(id) && best > 200) v = at;
      }
      this.middles.set(key, v);
    }
    return v;
  }

  /** Arrows, names and the cross: a flat drawing on top of the brain */
  private tags(): void {
    const cv = this.$('.c-tags') as HTMLCanvasElement;
    if (!this.brain || !cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const s = this.scene();
    const pal = readPalette(this, { bg: '--bg', text: '--text', font: '--font-body', sagittal: '--good', coronal: '--excite', horizontal: '--ion-k' });
    const brain = this.brain;
    const flat = (p: Vec): [number, number] => {
      const q = brain.where(p);
      return [q[0] * w, q[1] * h];
    };
    const keys = s.arrows.map((a) => `${a.from}>${a.to}`);
    for (const k of this.born.keys()) if (!keys.includes(k)) this.born.delete(k);
    let fresh = 0;
    for (const k of keys) if (!this.born.has(k)) this.born.set(k, this.clock + 0.12 * fresh++);
    if (s.cross) this.crossLines(ctx, s.cross, flat, pal);
    s.arrows.forEach((a, i) => this.arrow(ctx, a, this.calm ? 1 : clamp((this.clock - this.born.get(keys[i])!) / 0.7, 0, 1), i, flat, pal.bg));

    const list = s.names.map((n, i) => ({ ...n, big: i === 0, p: flat(this.middle(n.id)) }));
    if (this.pointing && !s.names.some((n) => n.id === this.pointing)) {
      ctx.font = `600 15px ${pal.font}`;
      write(ctx, atlasInfo(this.pointing).name, 12, h - 16, pal.text, pal.bg, 'left');
    }
    const size = w < 420 ? 12 : 14;
    for (const right of [true, false]) {
      const side = list.filter((l) => l.p[0] >= w / 2 === right).sort((a, b) => a.p[1] - b.p[1]);
      const gap = size + 6;
      const ys = side.map((l) => l.p[1]);
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
      for (let i = ys.length - 1, lim = h - 14; i >= 0; i--, lim -= gap) ys[i] = clamp(ys[i], 16 + i * gap, lim);
      side.forEach((l, i) => {
        ctx.font = `${l.big ? 700 : 600} ${size + (l.big ? 1 : 0)}px ${pal.font}`;
        const text = short(ctx, l.text, w * 0.36);
        const tw = ctx.measureText(text).width;
        const tx = right ? Math.min(w - tw - 8, Math.max(l.p[0] + 30, w * 0.78)) : Math.max(tw + 8, Math.min(l.p[0] - 30, w * 0.22));
        ctx.strokeStyle = withAlpha(pal.text, 0.7);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(l.p[0], l.p[1]);
        // A part under its own name: no line through the letters
        if (right ? l.p[0] > tx - 5 : l.p[0] < tx + 5) ctx.lineTo(l.p[0], ys[i] + Math.sign(l.p[1] - ys[i]) * 8);
        else ctx.lineTo(tx + (right ? -5 : 5), ys[i]);
        ctx.stroke();
        ctx.fillStyle = pal.text;
        ctx.beginPath();
        ctx.arc(l.p[0], l.p[1], 2.4, 0, 7);
        ctx.fill();
        write(ctx, text, tx, ys[i] + 5, pal.text, pal.bg, right ? 'left' : 'right');
      });
    }
  }

  private arrow(ctx: CanvasRenderingContext2D, a: Arrow, grown: number, i: number, flat: (p: Vec) => [number, number], bg: string) {
    if (grown <= 0) return;
    const [p, q] = [this.middle(a.from), this.middle(a.to)];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    // Bend away from the middle of the brain; there and back again take different ways
    const mid: Vec = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    const away: Vec = [mid[0] - 10, mid[1] + 16, mid[2] + 6];
    const l = Math.hypot(...away) || 1;
    const bow = 6 + len * (a.from < a.to ? 0.34 : 0.2);
    const c: Vec = [mid[0] + (away[0] / l) * bow, mid[1] + (away[1] / l) * bow, mid[2] + (away[2] / l) * bow];
    const at = (t: number): [number, number] => flat([0, 1, 2].map((k) => (1 - t) ** 2 * p[k] + 2 * t * (1 - t) * c[k] + t * t * q[k]) as Vec);
    const N = 26;
    const pts: [number, number][] = [];
    for (let k = 0; k <= N; k++) pts.push(at((k / N) * grown));
    ctx.save();
    ctx.globalAlpha = a.faint ? 0.22 : 1;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const wide = a.strong ? 3.6 : 2.2;
    for (const [color, width] of [[withAlpha(bg, 0.75), wide + 2.6], [a.color, wide]] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    // Head
    const [ex, ey] = pts[N];
    const [bx, by] = pts[N - 4];
    const dir = Math.atan2(ey - by, ex - bx);
    const r = a.strong ? 11 : 8.5;
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(dir) * 2, ey + Math.sin(dir) * 2);
    for (const e of [-0.45, 0.45]) ctx.lineTo(ex - Math.cos(dir + e) * r, ey - Math.sin(dir + e) * r);
    ctx.closePath();
    ctx.fill();
    // Signals on their way
    if (grown === 1 && !this.calm && !a.faint)
      for (const off of [0, 0.5]) {
        const t = (this.clock * 0.42 + off + i * 0.17) % 1;
        const [x, y] = at(t);
        ctx.globalAlpha = Math.min(1, Math.sin(t * Math.PI) * 2.2);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, a.strong ? 4 : 3, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
    ctx.restore();
  }

  private crossLines(ctx: CanvasRenderingContext2D, [x, y, z]: Vec, flat: (p: Vec) => [number, number], pal: Record<'sagittal' | 'coronal' | 'horizontal' | 'bg', string>) {
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.4;
    // Every line has the colour of the cut that you move when you go along it
    for (const [a, b, color] of [
      [[-72, y, z], [72, y, z], pal.sagittal],
      [[x, -108, z], [x, 72, z], pal.coronal],
      [[x, y, -66], [x, y, 80], pal.horizontal],
    ] as [Vec, Vec, string][]) {
      const [p, q] = [flat(a), flat(b)];
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(...p);
      ctx.lineTo(...q);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const [cx, cy] = flat([x, y, z]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = withAlpha(pal.bg, 0.4);
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** Paired parts can be damaged on one side only; parts in the middle always count */
const sideOf = (s: Scene, id: string): Side | undefined => s.sides?.get(id) ?? s.side;
const onSide = (s: Scene, m: Mesh3): boolean => {
  const only = sideOf(s, m.id);
  return !only || !['left', 'right'].includes(m.side) || m.side === only;
};

function short(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  const plain = text.replace(/ \(.*\)$/, '');
  if (ctx.measureText(plain).width <= width) return plain;
  let t = plain;
  while (t.length > 4 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
function write(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, bg: string, align: CanvasTextAlign) {
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = bg;
  ctx.lineWidth = 5;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
