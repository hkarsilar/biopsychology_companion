import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, smoothstep, withAlpha } from '../shared/canvas';
import { clamp, footer, head, transport } from '../shared/kit';
import { LEVELS, RIPPLES } from './data';
import { SCENES, type Pal } from './scenes';

/**
 * <nc-level-zoom>: one moment, seen at eight levels from society to molecule, with a continuous
 * zoom between them, and "ripples": a change at one level followed through all the others.
 *
 * Attributes: preset, level (0–7 or an id such as "neuron"), ripple, present, lab-href.
 */

interface ZoomPreset {
  level: number;
  /** Start here and travel to `level` */
  from?: number;
  ripple?: string;
}

export const ZOOM_PRESETS: Record<string, ZoomPreset> = {
  start: { level: 2 },
  dive: { from: 0, level: 7 },
  rise: { from: 7, level: 0 },
  coffee: { level: 7, ripple: 'coffee' },
  piano: { level: 2, ripple: 'piano' },
  school: { level: 0, ripple: 'school' },
};

export class LevelZoomElement extends SimElement {
  /** Position between the levels: 0 is society, 7 is molecule */
  private z = 2;
  private target = 2;
  private t = 0;
  private ripple: string | null = null;
  private canvas!: HTMLCanvasElement;
  private tween = 0;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .zoom { display: grid; gap: var(--sim-gap); }
        @container (min-width: 760px) { .zoom { grid-template-columns: 1.7fr 1fr; align-items: start; } }
        .rungs { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
        .rungs button { width: 100%; display: grid; grid-template-columns: 1fr auto; text-align: left; gap: 0 0.6rem; justify-content: stretch; border-radius: var(--radius); padding: 0.35rem 0.75rem; min-height: 2.4rem; white-space: normal; }
        .rungs .size { font: 400 0.8em var(--font-mono); color: var(--text-muted); align-self: center; }
        .rungs .fx { grid-column: 1 / -1; font-weight: 400; font-size: 0.86em; line-height: 1.35; opacity: 0; max-height: 0; transition: opacity 0.4s, max-height 0.4s; overflow: hidden; }
        .rungs .fx.on { opacity: 1; max-height: 6em; }
        .rungs button.source { border-color: var(--warn); box-shadow: 0 0 0 1px var(--warn); }
        .rungs button[aria-pressed='true'] .size { color: var(--text); }
        @media (prefers-reduced-motion: reduce) { .rungs .fx { transition: none; } }
        .card { border-radius: var(--radius); background: var(--surface-2); padding: 0.75rem 0.95rem; margin-top: var(--sim-gap); }
        .card h4 { font: 700 1.15em var(--font-display); margin: 0 0 0.25rem; }
        .card p { margin: 0 0 0.4rem; }
        .card p:last-child { margin: 0; color: var(--text-muted); font-size: 0.93em; }
        .card b { font-weight: 700; }
        .zoomers { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-top: 0.6rem; }
        .zoomers input { flex: 1 1 10rem; }
        .ripples { display: flex; flex-wrap: wrap; gap: 0.45rem; }
        .ripples button { white-space: normal; text-align: left; }
      </style>
      <div class="sim" part="sim">
        ${head('Zoom through the levels', 'One moment, a friend waves, told eight times', transport({ reset: 'Back to the individual' }))}
        <div class="zoom">
          <div>
            <figure><canvas class="view" style="aspect-ratio: 16 / 10" role="img"></canvas></figure>
            <div class="zoomers">
              <button class="out" type="button">− Zoom out</button>
              <input class="z" type="range" min="0" max="7" step="0.01" aria-label="Zoom, from society to molecule" />
              <button class="in" type="button">Zoom in +</button>
            </div>
            <div class="card" aria-live="off">
              <h4 class="name"></h4>
              <p class="story"></p>
              <p class="fresh"></p>
              <p class="asks"></p>
            </div>
          </div>
          <div>
            <ol class="rungs">
              ${LEVELS.map((l, i) => `<li><button type="button" data-i="${i}" aria-pressed="false"><span>${l.name}</span><span class="size">${l.size}</span><span class="fx"></span></button></li>`).join('')}
            </ol>
          </div>
        </div>
        <fieldset style="margin-top: var(--sim-gap)">
          <legend>Change something at one level and follow it through the others</legend>
          <div class="ripples">
            ${RIPPLES.map((r) => `<button type="button" data-ripple="${r.id}" aria-pressed="false">${r.title}</button>`).join('')}
            <button type="button" class="no-ripple" hidden>Clear</button>
          </div>
        </fieldset>
        ${footer([
          ['+', 'zoom in'],
          ['−', 'zoom out'],
          ['Space', 'pause the movement'],
        ])}
      </div>`);
    this.canvas = this.$('.view') as HTMLCanvasElement;
    const raw = this.getAttribute('level');
    const byName = LEVELS.findIndex((l) => l.id === raw);
    const p = ZOOM_PRESETS[this.getAttribute('preset') ?? ''] ?? ZOOM_PRESETS.start;
    this.z = this.target = byName >= 0 ? byName : this.numAttr('level', 0, 7, p.level);
    const rip = this.getAttribute('ripple') ?? p.ripple;
    this.wire();
    if (rip && RIPPLES.some((r) => r.id === rip)) this.startRipple(rip, false);
    this.sync();
    if (!this.reducedMotion) this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = ZOOM_PRESETS[name];
    if (!p) return;
    this.clearRipple();
    if (p.from !== undefined) this.z = p.from;
    if (p.ripple) this.startRipple(p.ripple);
    else this.go(p.level, p.from !== undefined ? 1.1 : 2.2);
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
  }

  stepOnce(): void {
    this.t += 0.1;
  }

  reset(): void {
    this.clearRipple();
    this.go(2);
  }

  // ---------- Zooming ----------

  /** Travel to a level at `speed` levels per second. */
  private go(level: number, speed = 2.2) {
    this.target = clamp(level, 0, LEVELS.length - 1);
    cancelAnimationFrame(this.tween);
    if (this.reducedMotion) {
      this.z = this.target;
      this.sync(true);
      this.render();
      return;
    }
    let last = performance.now();
    const move = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const d = this.target - this.z;
      const v = Math.min(speed, Math.max(0.35, Math.abs(d) * 3.2));
      this.z = Math.abs(d) <= v * dt ? this.target : this.z + Math.sign(d) * v * dt;
      this.sync();
      this.render();
      if (this.z !== this.target) this.tween = requestAnimationFrame(move);
      else this.sync(true);
    };
    this.tween = requestAnimationFrame(move);
  }

  private get level(): number {
    return Math.round(this.z);
  }

  // ---------- Ripples ----------

  private rippleTimer: ReturnType<typeof setTimeout>[] = [];

  private startRipple(id: string, travel = true) {
    this.clearRipple();
    const r = RIPPLES.find((x) => x.id === id);
    if (!r) return;
    this.ripple = id;
    const rungs = [...this.root.querySelectorAll<HTMLButtonElement>('.rungs button')];
    rungs[r.start].classList.add('source');
    rungs.forEach((b, i) => {
      const fx = b.querySelector('.fx')!;
      fx.textContent = r.effects[i];
      const show = () => fx.classList.add('on');
      if (this.reducedMotion || !travel) show();
      else this.rippleTimer.push(setTimeout(show, Math.abs(i - r.start) * 650));
    });
    if (travel) this.go(r.start);
    this.announce(`${r.title}. It starts at the level of the ${LEVELS[r.start].name.toLowerCase()}: ${r.effects[r.start]}`, true);
    this.sync();
  }

  private clearRipple() {
    this.rippleTimer.forEach(clearTimeout);
    this.rippleTimer = [];
    this.ripple = null;
    this.root.querySelectorAll('.rungs button').forEach((b) => {
      b.classList.remove('source');
      b.querySelector('.fx')!.classList.remove('on');
      b.querySelector('.fx')!.textContent = '';
    });
    this.syncRipples();
  }

  private syncRipples() {
    this.root.querySelectorAll<HTMLButtonElement>('[data-ripple]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ripple === this.ripple)));
    this.$('.no-ripple').hidden = this.ripple === null;
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport({
      '+': () => this.go(this.level + 1),
      '=': () => this.go(this.level + 1),
      '-': () => this.go(this.level - 1),
    });
    this.on('.in', 'click', () => this.go(this.level + 1));
    this.on('.out', 'click', () => this.go(this.level - 1));
    this.onRange('z', (v) => {
      cancelAnimationFrame(this.tween);
      this.z = this.target = v;
      this.sync();
      this.render();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.rungs button').forEach((b) => b.addEventListener('click', () => this.go(Number(b.dataset.i))));
    this.root.querySelectorAll<HTMLButtonElement>('[data-ripple]').forEach((b) => b.addEventListener('click', () => this.startRipple(b.dataset.ripple!)));
    this.on('.no-ripple', 'click', () => this.clearRipple());
    this.canvas.addEventListener('click', (e) => {
      const r = this.canvas.getBoundingClientRect();
      const portal = SCENES[this.level].portal;
      if (!portal) return;
      const u = r.width / 2;
      const d = Math.hypot(e.clientX - r.left - u - portal.x * u, e.clientY - r.top - r.height / 2 - portal.y * u);
      if (d < Math.max(24, portal.r * u * 1.3)) this.go(this.level + 1);
    });
    this.on('.png', 'click', () => this.savePng([this.canvas], LEVELS[this.level].name, `level-${LEVELS[this.level].id}.png`));
    this.on('.link', 'click', () => void this.copyLinkWith({ level: LEVELS[this.level].id, ripple: this.ripple }));
  }

  private shown = -1;
  private sync(arrived = false) {
    const l = this.level;
    (this.$('.z') as HTMLInputElement).value = String(this.z);
    if (l !== this.shown) {
      this.shown = l;
      const L = LEVELS[l];
      this.text('.name', L.name);
      this.text('.story', L.story);
      this.$('.fresh').innerHTML = `<b>New at this level:</b> ${L.fresh}.`;
      this.text('.asks', L.asks);
      this.canvas.setAttribute('aria-label', `${L.name}, about ${L.size} across. ${L.story}`);
      (this.$('.z') as HTMLInputElement).setAttribute('aria-valuetext', L.name);
      (this.$('.in') as HTMLButtonElement).disabled = l === LEVELS.length - 1;
      (this.$('.out') as HTMLButtonElement).disabled = l === 0;
      this.root.querySelectorAll<HTMLButtonElement>('.rungs button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.i) === l)));
    }
    if (arrived) this.announce(`${LEVELS[l].name}. ${LEVELS[l].story}`, true);
    this.syncRipples();
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.canvas) return;
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    const p = readPalette(this, { bg: '--bg', surface: '--surface-3', line: '--border-strong', text: '--text', muted: '--text-muted', accent: '--accent', warn: '--warn', excite: '--excite', membrane: '--membrane', edge: '--membrane-edge', na: '--ion-na', good: '--good' }) as Pal;
    ctx.clearRect(0, 0, w, h);
    const i = Math.min(Math.floor(this.z), LEVELS.length - 1);
    const f = this.z - i;
    const u = w / 2;
    const outer = SCENES[i];
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(u, u);
    const q = outer.portal;
    if (q && f > 0) {
      // Zoom about the one point that stays put on the way in.
      const S = (1 / q.r) ** f;
      const fx = q.x / (1 - q.r);
      const fy = q.y / (1 - q.r);
      ctx.translate(fx, fy);
      ctx.scale(S, S);
      ctx.translate(-fx, -fy);
    }
    ctx.globalAlpha = 1 - smoothstep(0.55, 0.95, f);
    if (ctx.globalAlpha > 0) outer.draw(ctx, this.t, p);
    ctx.globalAlpha = 1;
    if (q) {
      if (f > 0.02) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r * (0.9 + 1.2 * smoothstep(0.55, 1, f)), 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = smoothstep(0.08, 0.5, f);
        ctx.fillStyle = p.bg;
        ctx.fillRect(q.x - 2 * q.r, q.y - 2 * q.r, 4 * q.r, 4 * q.r);
        ctx.translate(q.x, q.y);
        ctx.scale(q.r, q.r);
        SCENES[i + 1].draw(ctx, this.t, p);
        ctx.restore();
      }
      // The ring that says "the next level is in here"
      const ring = 1 - smoothstep(0.5, 0.9, f);
      if (ring > 0) {
        ctx.globalAlpha = ring;
        ctx.strokeStyle = p.warn;
        ctx.lineWidth = 0.009 * q.r ** (f * 0.9);
        ctx.setLineDash([0.03 * q.r ** (f * 0.9), 0.02 * q.r ** (f * 0.9)]);
        ctx.beginPath();
        ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
    // Name tag, on its own background so that the drawing never runs through the words
    const L = LEVELS[this.level];
    const css = getComputedStyle(this);
    const big = Math.max(14, w * 0.026);
    const small = Math.max(12, w * 0.018);
    const nameFont = `700 ${big}px ${css.getPropertyValue('--font-display')}`;
    const sizeFont = `400 ${small}px ${css.getPropertyValue('--font-mono')}`;
    ctx.font = nameFont;
    const nameW = ctx.measureText(L.name).width;
    ctx.font = sizeFont;
    const tagW = nameW + ctx.measureText(L.size).width + 32;
    ctx.fillStyle = withAlpha(p.bg, 0.85);
    ctx.beginPath();
    ctx.roundRect(8, 8, tagW, big + 14, 8);
    ctx.fill();
    ctx.textBaseline = 'middle';
    const y = 8 + (big + 14) / 2 + 1;
    ctx.fillStyle = p.muted;
    ctx.fillText(L.size, 18 + nameW + 12, y);
    ctx.font = nameFont;
    ctx.fillStyle = p.text;
    ctx.fillText(L.name, 18, y);
    ctx.textBaseline = 'alphabetic';
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    cancelAnimationFrame(this.tween);
    this.rippleTimer.forEach(clearTimeout);
  }
}

if (!customElements.get('nc-level-zoom')) customElements.define('nc-level-zoom', LevelZoomElement);
