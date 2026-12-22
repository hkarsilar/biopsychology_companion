import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { Flock, defaultFlock, type FlockParams } from './model';

/**
 * <nc-flocking>: birds that follow three local habits. Look at the birds or at the flock as a
 * whole, chase them with a hawk, and switch habits off one at a time.
 *
 * Attributes: preset, sight, separate, align, cohere, view (birds | one | flock), present, lab-href.
 */

type View = 'birds' | 'one' | 'flock';

interface FlockPreset extends Partial<FlockParams> {
  view?: View;
  hawk?: boolean;
  caption: string;
}

export const FLOCK_PRESETS: Record<string, FlockPreset> = {
  flock: { caption: 'All three habits on. Birds that started in random directions soon fly as one.' },
  strangers: { separate: 0, align: 0, cohere: 0, caption: 'No habits at all. Two hundred birds, but no flock: just birds that happen to share a sky.' },
  'no-align': { align: 0, caption: 'The birds stay together but do not copy each other’s direction. The result is a swarm, like midges over a ditch.' },
  'no-cohere': { cohere: 0, separate: 1.6, caption: 'The birds copy each other’s direction but do not seek company. They fly the same way, spread thinly.' },
  one: { view: 'one', caption: 'One bird and everything it can see. It has no idea how big the flock is, or what shape it has.' },
  whole: { view: 'flock', caption: 'The same birds, described one level up. A flock has a size, a shape and a direction of its own.' },
  hawk: { hawk: true, caption: 'A hawk. The birds nearest to it turn away, their neighbours copy them, and the whole flock splits and closes again.' },
  'short-sighted': { sight: 3.5, caption: 'Birds that see only a few steps ahead. Small groups form, but no single flock.' },
};

const N = 220;
const W = 100;
const H = 60;

export class FlockingElement extends SimElement {
  private params: FlockParams = { ...defaultFlock };
  private flock!: Flock;
  private view: View = 'birds';
  private hawk = false;
  private hawkByHand = false;
  private t = 0;
  private seed = 3;
  private basic = '';
  private chosen = 17;
  private trail: [number, number][] = [];
  private canvas!: HTMLCanvasElement;
  private lastRead = 0;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        canvas { cursor: crosshair; touch-action: pan-y; }
        canvas.chase { touch-action: none; }
      </style>
      <div class="sim" part="sim">
        ${head('Flocking lab', 'Two hundred birds, three habits, no leader', transport({ reset: 'Scatter the birds' }))}
        <p class="caption" aria-live="off"></p>
        <figure>
          <canvas class="sky" style="aspect-ratio: 100 / 60" role="img" aria-label="Birds flying over a sky that wraps around at the edges"></canvas>
        </figure>
        <div class="readouts" role="group" aria-label="Readouts">
          <span><b>Flying the same way</b><span class="r-order"></span></span>
          <span><b>Largest group</b><span class="r-group"></span></span>
          <span><b>One bird sees</b><span class="r-seen"></span></span>
        </div>
        <div class="controls">
          <fieldset>
            <legend>Habits of every bird</legend>
            ${slider('separate', 'Do not bump into neighbours', 0, 2, 0.1)}
            ${slider('align', 'Fly in the same direction as neighbours', 0, 2, 0.1)}
            ${slider('cohere', 'Stay close to neighbours', 0, 2, 0.1)}
            ${slider('sight', 'How far a bird can see', 2, 20, 0.5)}
          </fieldset>
          <fieldset>
            <legend>Look at…</legend>
            ${seg('view', 'Look at', [
              ['birds', 'All the birds'],
              ['one', 'One bird and its neighbours'],
              ['flock', 'The flock as a whole'],
            ])}
            <div class="row"><button class="hawk" type="button" aria-pressed="false">Release a hawk</button></div>
            <p class="note tight">Move the pointer over the sky to steer the hawk yourself.</p>
          </fieldset>
        </div>
        ${footer([
          ['Space', 'play or pause'],
          ['H', 'hawk'],
          ['R', 'scatter'],
        ])}
      </div>`);
    this.canvas = this.$('.sky') as HTMLCanvasElement;
    const name = this.getAttribute('preset') ?? '';
    this.load(FLOCK_PRESETS[name] ?? FLOCK_PRESETS.flock);
    const custom = ['sight', 'separate', 'align', 'cohere'].some((a) => this.getAttribute(a) !== null);
    if (custom) {
      this.params.sight = this.numAttr('sight', 2, 20, this.params.sight);
      for (const k of ['separate', 'align', 'cohere'] as const) this.params[k] = this.numAttr(k, 0, 2, this.params[k]);
      this.basic = '';
    }
    const v = this.getAttribute('view') as View;
    if (['birds', 'one', 'flock'].includes(v)) this.view = v;
    this.fresh();
    this.wire();
    this.sync();
    if (!this.reducedMotion) this.play();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = FLOCK_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    this.play();
  }

  private load(p: FlockPreset) {
    const { caption, view, hawk, ...params } = p;
    Object.assign(this.params, defaultFlock, params);
    this.view = view ?? 'birds';
    this.hawk = hawk ?? false;
    this.hawkByHand = false;
    this.basic = caption;
    this.trail = [];
  }

  private fresh() {
    const r = rng(this.seed * 7919);
    for (let i = 0; i < 20; i++) r();
    this.flock = new Flock(N, W, H, this.params, r);
    this.trail = [];
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    const d = Math.min(dt, 0.04);
    this.t += d;
    if (this.hawk && !this.hawkByHand) {
      // Left alone, the hawk circles through the middle of the sky.
      this.flock.hawk = { x: W / 2 + 34 * Math.cos(this.t * 0.55), y: H / 2 + 20 * Math.sin(this.t * 0.83) };
    } else if (!this.hawk) this.flock.hawk = null;
    this.flock.step(d);
    this.trail.push([this.flock.x[this.chosen], this.flock.y[this.chosen]]);
    if (this.trail.length > 90) this.trail.shift();
    if (this.t - this.lastRead > 0.3) this.updateReadouts();
  }

  stepOnce(): void {
    this.tick(0.04);
  }

  reset(): void {
    this.seed++;
    this.fresh();
    this.updateReadouts();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport({ h: () => this.toggleHawk() });
    for (const k of ['separate', 'align', 'cohere', 'sight'] as const)
      this.onRange(k, (v) => {
        this.params[k] = v;
        this.basic = '';
        this.sync();
      });
    this.onRadio('view', (v) => {
      this.view = v as View;
      this.basic = FLOCK_PRESETS[v === 'one' ? 'one' : v === 'flock' ? 'whole' : 'flock'].caption;
      if (v === 'birds') this.basic = '';
      this.sync();
      this.render();
    });
    this.on('.hawk', 'click', () => this.toggleHawk());
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.hawk) return;
      this.hawkByHand = true;
      this.flock.hawk = this.at(e);
    });
    this.canvas.addEventListener('pointerleave', () => (this.hawkByHand = false));
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.hawk) return;
      const p = this.at(e);
      let best = Infinity;
      for (let i = 0; i < N; i++) {
        const d = Math.hypot(this.flock.x[i] - p.x, this.flock.y[i] - p.y);
        if (d < best) {
          best = d;
          this.chosen = i;
        }
      }
      this.trail = [];
      if (this.view !== 'one') {
        this.view = 'one';
        this.basic = FLOCK_PRESETS.one.caption;
      }
      this.sync();
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([this.canvas], 'Flocking lab', 'flock.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ ...this.params, view: this.view }));
  }

  private at(e: PointerEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  private toggleHawk() {
    this.hawk = !this.hawk;
    this.hawkByHand = false;
    this.basic = this.hawk ? FLOCK_PRESETS.hawk.caption : '';
    this.sync();
    this.announce(this.hawk ? 'Hawk released' : 'Hawk gone', true);
  }

  private sync() {
    const word = (v: number) => (v === 0 ? 'off' : `${v.toFixed(1)}×`);
    this.setRange('separate', this.params.separate, word(this.params.separate));
    this.setRange('align', this.params.align, word(this.params.align));
    this.setRange('cohere', this.params.cohere, word(this.params.cohere));
    this.setRange('sight', this.params.sight, `${this.params.sight.toFixed(1)} steps`);
    this.setRadio('view', this.view);
    const b = this.$('.hawk');
    b.setAttribute('aria-pressed', String(this.hawk));
    b.textContent = this.hawk ? 'Call the hawk back' : 'Release a hawk';
    this.canvas.classList.toggle('chase', this.hawk);
    this.updateReadouts();
  }

  private updateReadouts() {
    this.lastRead = this.t;
    const order = this.flock.order();
    const { sizes } = this.flock.groups();
    const big = Math.max(...sizes);
    this.text('.r-order', `${Math.round(order * 100)}%`);
    this.text('.r-group', `${big} birds`);
    this.text('.r-seen', `${this.flock.neighbours(this.chosen).length} others`);
    const { separate, align, cohere } = this.params;
    const auto =
      separate + align + cohere === 0
        ? 'All habits are off. Each bird goes its own way.'
        : order > 0.8
          ? 'Nearly all birds fly the same way, although each one follows only the birds it can see.'
          : big > N * 0.6
            ? 'Most birds are in one group, but they do not agree on a direction.'
            : 'Several groups, each with its own direction. Watch what happens when two of them meet.';
    this.text('.caption', this.basic || auto);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.canvas || !this.flock) return;
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', accent: '--accent', warn: '--warn', bad: '--bad', good: '--good', bg: '--bg' });
    ctx.clearRect(0, 0, w, h);
    const s = w / W;
    const f = this.flock;
    const near = this.view === 'one' ? new Set(f.neighbours(this.chosen)) : null;
    if (this.view === 'flock') this.drawFlocks(ctx, s, pal);
    if (near) {
      const x = f.x[this.chosen] * s;
      const y = f.y[this.chosen] * s;
      ctx.fillStyle = withAlpha(pal.warn, 0.1);
      ctx.strokeStyle = withAlpha(pal.warn, 0.7);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, this.params.sight * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = withAlpha(pal.warn, 0.55);
      ctx.beginPath();
      this.trail.forEach(([tx, ty], i) => {
        const prev = this.trail[i - 1];
        if (!prev || Math.abs(prev[0] - tx) > W / 2 || Math.abs(prev[1] - ty) > H / 2) ctx.moveTo(tx * s, ty * s);
        else ctx.lineTo(tx * s, ty * s);
      });
      ctx.stroke();
    }
    const size = Math.max(3.4, 0.85 * s);
    for (let i = 0; i < f.n; i++) {
      const a = Math.atan2(f.vy[i], f.vx[i]);
      const me = near && i === this.chosen;
      ctx.fillStyle = me ? pal.warn : near ? withAlpha(pal.text, near.has(i) ? 0.95 : 0.22) : this.view === 'flock' ? withAlpha(pal.text, 0.18) : pal.text;
      this.bird(ctx, f.x[i] * s, f.y[i] * s, a, me ? size * 1.6 : size, Math.sin(this.t * 14 + i));
    }
    if (f.hawk && this.hawk) {
      ctx.fillStyle = pal.bad;
      this.bird(ctx, f.hawk.x * s, f.hawk.y * s, this.hawkByHand ? -Math.PI / 2 : this.t * 0.9 + 1.6, size * 3.4, Math.sin(this.t * 6));
      ctx.font = `700 12px ${getComputedStyle(this).getPropertyValue('--font-body')}`;
      ctx.textAlign = 'center';
      ctx.fillText('hawk', f.hawk.x * s, f.hawk.y * s - size * 4);
    }
  }

  /** A small bird seen from above, with beating wings. */
  private bird(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, r: number, beat: number) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const at = (px: number, py: number): [number, number] => [x + (px * c - py * s) * r, y + (px * s + py * c) * r];
    const span = 1.15 + 0.3 * beat;
    ctx.beginPath();
    ctx.moveTo(...at(1.25, 0));
    ctx.lineTo(...at(0.1, 0.24));
    ctx.lineTo(...at(-0.55, span));
    ctx.lineTo(...at(-0.3, 0.2));
    ctx.lineTo(...at(-1, 0));
    ctx.lineTo(...at(-0.3, -0.2));
    ctx.lineTo(...at(-0.55, -span));
    ctx.lineTo(...at(0.1, -0.24));
    ctx.closePath();
    ctx.fill();
  }

  /** One level up: each group as one thing, with a size, a shape and a direction. */
  private drawFlocks(ctx: CanvasRenderingContext2D, s: number, pal: Record<string, string>) {
    const f = this.flock;
    const { sizes, of } = f.groups();
    const font = getComputedStyle(this).getPropertyValue('--font-body');
    sizes.forEach((size, g) => {
      if (size < 8) return;
      const members: number[] = [];
      for (let i = 0; i < f.n; i++) if (of[i] === g) members.push(i);
      // The body of the flock: overlapping discs, filled as one shape
      ctx.fillStyle = withAlpha(pal.accent, 0.28);
      ctx.beginPath();
      for (const i of members) {
        ctx.moveTo(f.x[i] * s + 3.4 * s, f.y[i] * s);
        ctx.arc(f.x[i] * s, f.y[i] * s, 3.4 * s, 0, Math.PI * 2);
      }
      ctx.fill();
      const o = members[0];
      let mx = 0;
      let my = 0;
      let vx = 0;
      let vy = 0;
      const wrap = (d: number, L: number) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d);
      for (const i of members) {
        mx += wrap(f.x[i] - f.x[o], W);
        my += wrap(f.y[i] - f.y[o], H);
        vx += f.vx[i];
        vy += f.vy[i];
      }
      const cx = ((f.x[o] + mx / size + W) % W) * s;
      const cy = ((f.y[o] + my / size + H) % H) * s;
      const v = Math.hypot(vx, vy) || 1;
      const len = (5 + size * 0.05) * s * Math.min(1, v / size / 11);
      const ex = cx + (vx / v) * len;
      const ey = cy + (vy / v) * len;
      ctx.strokeStyle = pal.warn;
      ctx.fillStyle = pal.warn;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      const a = Math.atan2(vy, vx);
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(a) * 12, ey + Math.sin(a) * 12);
      ctx.lineTo(ex + Math.cos(a + 2.4) * 10, ey + Math.sin(a + 2.4) * 10);
      ctx.lineTo(ex + Math.cos(a - 2.4) * 10, ey + Math.sin(a - 2.4) * 10);
      ctx.fill();
      ctx.font = `700 13px ${font}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = pal.text;
      ctx.fillText(`${size} birds`, cx, cy + (vy > 0 ? -12 : 22));
    });
  }
}

if (!customElements.get('nc-flocking')) customElements.define('nc-flocking', FlockingElement);
