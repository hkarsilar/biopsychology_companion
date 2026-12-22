import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, smoothstep, withAlpha } from '../shared/canvas';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { NET_PALETTE, fontsOf, type NetPal } from '../shared/net-draw';
import { CUT, PLANS, SEG, answer, clock, firstTold, lastTold, lengthName, movers, steer, wiring, worst, type Answer, type Plan, type Setup, type Side, type Touch } from './model';

/**
 * <nc-wire-an-animal>: one body, four nervous systems. Touch the animal anywhere, let it grow, cut it
 * in two, or give it food, and see what each kind of wiring can and cannot do.
 *
 * Attributes: preset, plan (none | net | cord | brain), size (mm), myelin, cut, present, lab-href.
 */

interface Preset {
  plan: Plan;
  /** Millimetres */
  size: number;
  myelin?: boolean;
  cut?: boolean;
  tool?: Tool;
  touch?: Touch;
}
type Tool = 'touch' | 'food';

export const WIRE_PRESETS: Record<string, Preset> = {
  start: { plan: 'net', size: 20 },
  tiny: { plan: 'none', size: 0.2, touch: { seg: 12, side: 0 } },
  grown: { plan: 'none', size: 100, touch: { seg: 12, side: 0 } },
  net: { plan: 'net', size: 20, touch: { seg: 12, side: 0 } },
  ganglia: { plan: 'cord', size: 20, touch: { seg: 7, side: 0 } },
  brain: { plan: 'brain', size: 20, touch: { seg: 10, side: 0 } },
  cut: { plan: 'brain', size: 20, cut: true, touch: { seg: 11, side: 0 } },
  food: { plan: 'brain', size: 20, tool: 'food' },
  giant: { plan: 'brain', size: 5000, touch: { seg: 13, side: 0 } },
};

const PLAN_IDS = Object.keys(PLANS) as Plan[];
/** Seconds of show time from the touch until the last muscle hears of it. */
const SHOW = 1.7;
const HOLD = 1.1;

interface Pose {
  x: number;
  y: number;
  heading: number;
}

export class WireAnAnimalElement extends SimElement {
  private set: Setup = { plan: 'net', length: 0.02, myelin: false, cut: false };
  private tool: Tool = 'touch';
  private touch: Touch | null = null;
  private reply: Answer | null = null;
  private t = 0;
  private pose: Pose = { x: 0, y: 0, heading: 0 };
  private wave = 0;
  private swim = 0;
  private turn = 0;
  private food: { x: number; y: number } | null = null;
  private eaten = 0;
  private seen = new Set<Plan>();
  private canvas!: HTMLCanvasElement;
  /** Skin patches on screen, for clicks: [side][segment] */
  private skin: [number, number][][] = [[], []];
  private world = { cx: 0, cy: 0, s: 1 };

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.canvas) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .pond { aspect-ratio: 16 / 8.4; cursor: pointer; }
        @container (max-width: 560px) { .pond { aspect-ratio: 1 / 1; } }
        .plans { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 0.5rem; margin-bottom: var(--sim-gap); }
        .plans label { display: block; border: 2px solid var(--border-strong); border-radius: var(--radius); padding: 0.5rem 0.75rem; cursor: pointer; background: var(--surface-2); }
        .plans input { position: absolute; opacity: 0; pointer-events: none; }
        .plans label:has(input:checked) { border-color: var(--accent); background: var(--accent-soft); }
        .plans label:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
        .plans b { display: block; font-family: var(--font-display); }
        .plans small { color: var(--text-muted); }
        .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.6rem 0; }
        .bar .seg { margin: 0; }
        .say { min-height: 3.2em; margin: 0.4rem 0 var(--sim-gap); }
        .say strong { font-family: var(--font-display); }
        table { width: 100%; border-collapse: collapse; font-size: 0.92em; }
        .scroll { overflow-x: auto; margin: var(--sim-gap) 0; }
        th, td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--border); }
        th { font-weight: 600; }
        thead th { color: var(--text-muted); font-size: 0.9em; }
        tbody tr[data-on] { background: var(--accent-soft); }
        td.num { font-family: var(--font-mono); white-space: nowrap; }
        td .late { color: var(--bad); font-weight: 700; }
        td .ok { color: var(--good); font-weight: 700; }
      </style>
      <div class="sim" part="sim">
        ${head('Wire an animal', 'One body, four ways to connect skin and muscle', `<div class="transport"><button class="reset" type="button" aria-label="Start again with this animal" title="Start again">↺</button></div>`)}
        <div class="plans" role="radiogroup" aria-label="Nervous system">${PLAN_IDS.map((p) => `<label><input type="radio" name="plan" value="${p}" /><b>${PLANS[p].name}</b><small>${PLANS[p].like}</small></label>`).join('')}</div>
        <figure><canvas class="pond" role="img"></canvas></figure>
        <div class="bar">
          ${seg('tool', 'What a click does', [['touch', 'Click to touch'], ['food', 'Click to drop food']])}
          <select class="place" aria-label="Where to touch">
            <option value="0,0">head, left</option><option value="0,1">head, right</option>
            <option value="6,0">middle, left</option><option value="6,1">middle, right</option>
            <option value="12,0" selected>tail, left</option><option value="12,1">tail, right</option>
          </select>
          <button class="poke primary" type="button">Touch here</button>
        </div>
        <p class="say" aria-live="polite"></p>
        <div class="controls">
          <div>${slider('size', 'Length of the body', -1, 4, 0.05)}</div>
          <div>${toggle('myelin', 'Insulate the long wires', 'Myelin, for cords and brain')}${toggle('cut', 'Cut the animal in two', 'It is only a drawing')}</div>
        </div>
        <div class="scroll" tabindex="0" role="region" aria-label="Comparison of the four nervous systems"><table>
          <thead><tr><th scope="col">Wiring</th><th scope="col">Slowest answer</th><th scope="col">Who moves?</th><th scope="col">Wire needed</th></tr></thead>
          <tbody>${PLAN_IDS.map((p) => `<tr data-row="${p}"><th scope="row">${PLANS[p].name}</th><td class="num time"></td><td class="who"></td><td class="num wire"></td></tr>`).join('')}</tbody>
        </table></div>
        ${footer([['T', 'touch again'], ['C', 'cut or repair']])}
      </div>`);
    this.canvas = this.$('.pond') as HTMLCanvasElement;
    const base = WIRE_PRESETS[this.getAttribute('preset') ?? ''] ?? WIRE_PRESETS.start;
    const plan = this.getAttribute('plan') as Plan;
    this.load({
      ...base,
      plan: PLAN_IDS.includes(plan) ? plan : base.plan,
      size: this.numAttr('size', 0.1, 10000, base.size),
      myelin: this.hasAttribute('myelin') || base.myelin,
      cut: this.hasAttribute('cut') || base.cut,
      touch: undefined,
    });
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = WIRE_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    if (p.touch) this.poke(p.touch);
    else if (p.tool === 'food') this.feed(0.8, -0.4);
    this.render();
  }

  private load(p: Preset) {
    this.set = { plan: p.plan, length: p.size / 1000, myelin: p.myelin ?? false, cut: p.cut ?? false };
    this.tool = p.tool ?? 'touch';
    this.rest();
  }

  private rest() {
    this.touch = null;
    this.reply = null;
    this.t = 0;
    this.pose = { x: 0, y: 0, heading: 0 };
    this.swim = 0;
    this.turn = 0;
    this.food = null;
    this.eaten = 0;
  }

  private wire() {
    this.wireTransport({ t: () => this.poke(this.touch ?? { seg: 12, side: 0 }), c: () => this.change({ cut: !this.set.cut }) });
    this.onRadio('plan', (v) => this.change({ plan: v as Plan }));
    this.onRadio('tool', (v) => {
      this.tool = v as Tool;
      this.sync();
    });
    this.on('.poke', 'click', () => {
      const [s, side] = (this.$('.place') as HTMLSelectElement).value.split(',').map(Number);
      if (this.tool === 'food') this.feed(0.75, side ? 0.4 : -0.4);
      else this.poke({ seg: s, side: side as Side });
    });
    this.onRange('size', (v) => {
      this.set.length = 10 ** v / 1000;
      this.touch = null;
      this.reply = null;
      this.sync();
      this.render();
    });
    this.on('.myelin', 'change', (e) => this.change({ myelin: (e.target as HTMLInputElement).checked }));
    this.on('.cut', 'change', (e) => this.change({ cut: (e.target as HTMLInputElement).checked }));
    this.canvas.addEventListener('pointerdown', (e) => {
      const r = this.canvas.getBoundingClientRect();
      const [mx, my] = [e.clientX - r.left, e.clientY - r.top];
      if (this.tool === 'food') {
        this.feed((mx - this.world.cx) / this.world.s, (my - this.world.cy) / this.world.s);
        return;
      }
      let best = Infinity;
      let hit: Touch = { seg: 0, side: 0 };
      for (const side of [0, 1] as const)
        this.skin[side].forEach(([x, y], i) => {
          const d = Math.hypot(x - mx, y - my);
          if (d < best) {
            best = d;
            hit = { seg: i, side };
          }
        });
      if (best < 60) this.poke(hit);
    });
    this.on('.png', 'click', () => this.savePng([this.canvas], PLANS[this.set.plan].name, 'wire-an-animal.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ plan: this.set.plan, size: Number((this.set.length * 1000).toPrecision(3)), myelin: this.set.myelin, cut: this.set.cut }));
  }

  private change(o: Partial<Setup>) {
    this.set = { ...this.set, ...o };
    this.rest();
    this.pause();
    this.sync();
    this.render();
  }

  private poke(t: Touch) {
    this.touch = t;
    this.reply = answer(this.set, t);
    this.t = 0;
    this.food = null;
    this.swim = 0;
    this.seen.add(this.set.plan);
    this.sync();
    this.announce(this.$('.say').textContent ?? '', true);
    if (this.reducedMotion) {
      this.t = SHOW + 0.4;
      this.render();
    } else this.play();
  }

  private feed(x: number, y: number) {
    this.food = { x: clamp(x, -0.92, 0.92), y: clamp(y, -0.42, 0.42) };
    this.eaten = 0;
    this.touch = null;
    this.reply = null;
    this.t = 0;
    this.sync();
    if (this.set.plan !== 'brain') {
      this.render();
      return;
    }
    if (this.reducedMotion) for (let i = 0; i < 700 && this.food; i++) this.tick(0.02);
    else this.play();
    this.render();
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.t += dt;
    if (this.food && this.set.plan === 'brain') this.hunt(dt);
    else if (this.reply) {
      // Swimming away starts when the commands of the brain have arrived.
      if (this.reply.escapes && this.t > SHOW * 0.75 && this.t < SHOW + 2.2) {
        const push = smoothstep(SHOW * 0.75, SHOW + 0.3, this.t) * (1 - smoothstep(SHOW + 1.5, SHOW + 2.2, this.t));
        this.swim = push;
        const away = this.touch!.side === 0 ? 1 : -1;
        const front = this.touch!.seg < 3;
        this.move(dt, push * (front ? 0.2 : 0.42), away * push * (front ? 1.5 : 0.42));
      } else this.swim *= 0.9;
      if (this.t > SHOW + HOLD + 1.4) {
        this.pause();
        this.swim = 0;
      }
    } else if (this.eaten > 0) {
      this.eaten -= dt;
      this.swim *= 0.94;
      if (this.eaten <= 0) this.pause();
    } else this.pause();
    this.wave += dt * 7;
  }

  private hunt(dt: number) {
    const f = this.food!;
    const h = this.pose.heading;
    const nose = [this.pose.x + Math.cos(h) * 0.5, this.pose.y + Math.sin(h) * 0.5];
    const smell = (side: number) => {
      const p = [nose[0] - Math.sin(h) * 0.05 * side, nose[1] + Math.cos(h) * 0.05 * side];
      return 1 / (0.02 + (p[0] - f.x) ** 2 + (p[1] - f.y) ** 2);
    };
    // On the screen y points down, so the animal's right lies at +90 degrees.
    const turn = steer(smell(-1), smell(1));
    this.swim = Math.min(1, this.swim + dt * 2);
    this.move(dt, 0.34 * this.swim, turn * 2.2);
    if (Math.hypot(nose[0] - f.x, nose[1] - f.y) < 0.06) {
      this.food = null;
      this.eaten = 1.2;
      this.sync('It found the food. Both sides of the head smell the water, the brain compares them and turns towards the stronger side.');
    } else if (this.t > 14) {
      this.pause();
    }
  }

  private move(dt: number, v: number, w: number) {
    const p = this.pose;
    // Turn back before the edge of the pond.
    const edge = Math.max(Math.abs(p.x + Math.cos(p.heading) * 0.52) / 0.95, Math.abs(p.y + Math.sin(p.heading) * 0.52) / 0.5);
    if (edge > 1 && !this.food) {
      const home = Math.atan2(-p.y, -p.x);
      let d = home - p.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      w = Math.sign(d) * 1.6;
    }
    this.turn += (w - this.turn) * Math.min(1, dt * 6);
    p.heading += this.turn * dt;
    p.x = clamp(p.x + Math.cos(p.heading) * v * dt, -0.8, 0.8);
    p.y = clamp(p.y + Math.sin(p.heading) * v * dt, -0.4, 0.4);
  }

  stepOnce(): void {}
  reset(): void {
    this.rest();
    this.pause();
    this.sync();
  }

  private sync(say = '') {
    this.setRadio('plan', this.set.plan);
    this.setRadio('tool', this.tool);
    this.text('.poke', this.tool === 'food' ? 'Drop food in front' : 'Touch here');
    (this.$('.place') as HTMLElement).hidden = this.tool === 'food';
    this.setRange('size', clamp(Math.log10(this.set.length * 1000), -1, 4), lengthName(this.set.length));
    this.setChecked('myelin', this.set.myelin);
    this.setChecked('cut', this.set.cut);
    (this.$('.myelin') as HTMLInputElement).disabled = this.set.plan === 'none' || this.set.plan === 'net';
    for (const p of PLAN_IDS) {
      const row = this.$(`[data-row="${p}"]`);
      row.toggleAttribute('data-on', p === this.set.plan);
      const seen = this.seen.has(p);
      const t = worst({ ...this.set, plan: p });
      row.querySelector('.time')!.innerHTML = seen ? `<span class="${t > 1 ? 'late' : 'ok'}">${clock(t)}</span>` : 'touch it first';
      row.querySelector('.who')!.textContent = !seen ? '' : { none: 'cells nearby, a little', net: 'everybody, always', cord: 'the touched place', brain: 'the touched place, then all together' }[p];
      row.querySelector('.wire')!.textContent = seen ? `${wiring(p) ? wiring(p).toFixed(1).replace('.0', '') + ' body lengths' : 'none'}` : '';
    }
    this.$('.say').innerHTML = say || this.sentence();
    this.canvas.setAttribute('aria-label', `A worm-like animal with ${PLANS[this.set.plan].name.toLowerCase()}, ${lengthName(this.set.length)} long${this.set.cut ? ', cut in two' : ''}. ${this.$('.say').textContent}`);
  }

  private sentence(): string {
    const p = this.set.plan;
    if (this.food) return p === 'brain' ? 'Food! The animal smells it with both sides of its head …' : '<strong>Nothing happens.</strong> The animal has no place where smells from both sides could be compared. It has to wait until the food drifts against it.';
    if (!this.reply || !this.touch) return `<strong>${PLANS[p].name}.</strong> ${PLANS[p].text} Touch the animal somewhere.`;
    const a = this.reply;
    const [first, last, n] = [firstTold(a), lastTold(a), movers(a)];
    const slow = last > 1 ? ' Much too late to get away from a hungry fish.' : '';
    if (p === 'none') return `The signal creeps from cell to cell. The last cells hear of it after <strong>${clock(last)}</strong>, and by then it has become weak.${slow}`;
    if (p === 'net') return `<strong>${n === 2 * SEG ? 'The whole body shrinks' : 'This whole half shrinks'}</strong>, wherever you touch it. The far end needs ${clock(last)}.${this.set.cut ? ' The other half works on its own, and would do the same.' : slow}`;
    const local = `Only the touched place bends away, after <strong>${clock(first)}</strong>. Its own ganglion decides this`;
    if (p === 'cord') return `${local}, and the rest of the body does not take part.`;
    return a.escapes
      ? `${local}. The brain knows after <strong>${clock(a.brain)}</strong>, and tells all muscles to swim away.${last > 1 ? ' In a body of this size, that takes long.' : ''}`
      : `${local}. The brain cannot be reached any more, so this half does not swim away.`;
  }

  // ---------- Drawing ----------

  /** How far the show has run, translated into the time of the model. */
  private modelTime(): number {
    const total = this.reply ? lastTold(this.reply) : 1;
    return (this.t / SHOW) * total;
  }

  private squeeze(side: Side, i: number): number {
    if (!this.reply) return 0;
    const last = lastTold(this.reply);
    const at = this.reply.arrive[side][i];
    if (!Number.isFinite(at)) return 0;
    const since = this.t - (at / last) * SHOW;
    // With a brain, the local reflex answers first; its time is short, so show it at least a moment.
    return this.reply.pull[side][i] * smoothstep(0, 0.28, since) * (1 - smoothstep(HOLD, HOLD + 0.9, since));
  }

  protected render(): void {
    if (!this.canvas) return;
    const p = readPalette(this, NET_PALETTE) as NetPal;
    const f = fontsOf(this);
    const { w, h } = fitCanvas(this.canvas);
    const ctx = this.canvas.getContext('2d')!;
    const water = ctx.createRadialGradient(w / 2, h * 0.4, 10, w / 2, h / 2, w * 0.7);
    water.addColorStop(0, withAlpha(p.inhibit, 0.2));
    water.addColorStop(1, withAlpha(p.inhibit, 0.05));
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = water;
    ctx.fillRect(0, 0, w, h);
    const s = Math.min(w / 2.1, h / 1.05);
    this.world = { cx: w / 2, cy: h / 2, s };
    if (this.food) {
      const [fx, fy] = [w / 2 + this.food.x * s, h / 2 + this.food.y * s];
      for (let k = 1; k <= 4; k++) {
        ctx.strokeStyle = withAlpha(p.good, 0.4 / k);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(fx, fy, k * s * 0.07, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = p.good;
      for (const [a, b] of [[-5, 2], [4, 4], [0, -5]]) {
        ctx.beginPath();
        ctx.arc(fx + a, fy + b, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const spine = this.spine(s);
    this.skin = [[], []];
    if (this.set.cut) {
      this.body(ctx, spine, 0, CUT, p, s);
      this.body(ctx, spine, CUT, SEG, p, s);
    } else this.body(ctx, spine, 0, SEG, p, s);
    this.wires(ctx, spine, p, s);
    ctx.font = `500 13px ${f.body}`;
    ctx.fillStyle = p.muted;
    ctx.textAlign = 'left';
    ctx.fillText(`Body length: ${lengthName(this.set.length)}`, 14, h - 14);
    if (this.reply) {
      const last = lastTold(this.reply);
      const factor = SHOW / last;
      const speed = factor >= 1.5 ? `slowed down ${big(factor)} times` : factor < 0.67 ? `speeded up ${big(1 / factor)} times` : 'real speed';
      ctx.textAlign = 'right';
      ctx.font = `700 ${w < 520 ? 17 : 22}px ${f.mono}`;
      ctx.fillStyle = p.text;
      ctx.fillText(clock(Math.min(last, this.modelTime())), w - 14, 30);
      ctx.font = `400 13px ${f.body}`;
      ctx.fillStyle = p.muted;
      ctx.fillText(`after the touch, ${speed}`, w - 14, 50);
    }
    ctx.textAlign = 'left';
  }

  /** The middle line of the body: a point and a direction for every segment, head first. */
  private spine(s: number): { x: number; y: number; a: number; fat: number }[] {
    const step = 1.02 / SEG;
    const out: { x: number; y: number; a: number; fat: number }[] = [];
    let a = this.pose.heading + Math.PI;
    // Bends: a local pull on the left side of the animal makes the body hollow on that side.
    const bend = (i: number) => (this.squeeze(0, i) - this.squeeze(1, i)) * 0.5 + Math.sin(this.wave - i * 0.75) * 0.17 * this.swim * (0.35 + i / SEG) - this.turn * 0.03 * this.swim;
    const total = Array.from({ length: SEG }, (_, i) => bend(i)).reduce((x, y) => x + y, 0);
    a -= this.swim > 0.05 ? 0 : total / 2;
    let x = 0;
    let y = 0;
    for (let i = 0; i < SEG; i++) {
      const c = (this.squeeze(0, i) + this.squeeze(1, i)) / 2;
      const l = step * (1 - 0.45 * c);
      a += bend(i) / 2;
      x += Math.cos(a) * l * 0.5;
      y += Math.sin(a) * l * 0.5;
      out.push({ x, y, a, fat: 1 + 0.3 * c });
      x += Math.cos(a) * l * 0.5;
      y += Math.sin(a) * l * 0.5;
      a += bend(i) / 2;
      if (this.set.cut && i === CUT - 1) {
        x += Math.cos(a) * step * 0.8;
        y += Math.sin(a) * step * 0.8;
      }
    }
    // Keep the middle of the body at the pose.
    const mid = { x: (out[0].x + out[SEG - 1].x) / 2, y: (out[0].y + out[SEG - 1].y) / 2 };
    return out.map((q) => ({ x: this.world.cx + (q.x - mid.x + this.pose.x) * s, y: this.world.cy + (q.y - mid.y + this.pose.y) * s, a: q.a, fat: q.fat }));
  }

  /** Half the width of the body at segment i (may be a fraction), in units of the view. */
  private half(i: number): number {
    const u = clamp((i + 0.5) / SEG, 0, 1);
    return 0.096 * Math.min(1, 0.62 + 2.3 * u) * (1 - 0.72 * Math.max(0, u - 0.55) ** 1.4 * 2.1);
  }

  private body(ctx: CanvasRenderingContext2D, sp: { x: number; y: number; a: number; fat: number }[], from: number, to: number, p: NetPal, s: number) {
    const side = (k: 1 | -1) =>
      sp.slice(from, to).map((q, j) => {
        const r = this.half(from + j) * q.fat * s;
        // The body runs from head to tail along a; the animal looks the other way, so its left is at +90 degrees on the screen.
        return [q.x - Math.sin(q.a) * r * k, q.y + Math.cos(q.a) * r * k] as [number, number];
      });
    const [L, R] = [side(1), side(-1)];
    this.skin[0].push(...L);
    this.skin[1].push(...R);
    const h = sp[from];
    const t = sp[to - 1];
    const cap = this.half(from) * s * (from === 0 ? 0.95 : 0.5);
    const tail = this.half(to - 1) * s * (to === SEG ? 1.5 : 0.5);
    const nose: [number, number] = [h.x - Math.cos(h.a) * cap * 1.25, h.y - Math.sin(h.a) * cap * 1.25];
    const end: [number, number] = [t.x + Math.cos(t.a) * tail * 1.2, t.y + Math.sin(t.a) * tail * 1.2];
    const ring = [nose, ...L, end, ...R.reverse()];
    ctx.beginPath();
    ring.forEach((q, i) => {
      const n = ring[(i + 1) % ring.length];
      const m = [(q[0] + n[0]) / 2, (q[1] + n[1]) / 2];
      if (i === 0) {
        const l = ring[ring.length - 1];
        ctx.moveTo((q[0] + l[0]) / 2, (q[1] + l[1]) / 2);
      }
      ctx.quadraticCurveTo(q[0], q[1], m[0], m[1]);
    });
    ctx.closePath();
    ctx.fillStyle = withAlpha(p.membrane, 0.34);
    ctx.fill();
    ctx.lineWidth = Math.max(2, s * 0.007);
    ctx.strokeStyle = p.membrane;
    ctx.stroke();
    if (from === 0)
      for (const k of [1, -1]) {
        const e = this.half(0) * s * 0.55;
        const [ex, ey] = [h.x - Math.cos(h.a) * cap * 0.55 - Math.sin(h.a) * e * k, h.y - Math.sin(h.a) * cap * 0.55 + Math.cos(h.a) * e * k];
        ctx.fillStyle = p.text;
        ctx.beginPath();
        ctx.arc(ex, ey, Math.max(2.4, s * 0.0085), 0, Math.PI * 2);
        ctx.fill();
      }
  }

  private wires(ctx: CanvasRenderingContext2D, sp: { x: number; y: number; a: number; fat: number }[], p: NetPal, s: number) {
    const plan = this.set.plan;
    const at = (i: number, off: number): [number, number] => {
      const q = sp[i];
      const r = this.half(i) * q.fat * s * off;
      return [q.x - Math.sin(q.a) * r, q.y + Math.cos(q.a) * r];
    };
    const sgn = (side: Side) => (side === 0 ? 1 : -1);
    const T = this.reply ? this.modelTime() : -1;
    const told = (side: Side, i: number) => (this.reply ? T >= this.reply.arrive[side][i] : false);
    const linked = (i: number) => !(this.set.cut && i === CUT - 1);
    const quiet = withAlpha(p.text, 0.45);
    const line = (a: [number, number], b: [number, number], on: boolean, w = 1.2) => {
      ctx.strokeStyle = on ? p.excite : quiet;
      ctx.lineWidth = on ? w * 2 : w;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
    };
    const dot = (q: [number, number], r: number, on: boolean, fill = p.accent) => {
      if (on) {
        const g = ctx.createRadialGradient(q[0], q[1], r * 0.5, q[0], q[1], r * 3);
        g.addColorStop(0, withAlpha(p.excite, 0.7));
        g.addColorStop(1, withAlpha(p.excite, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(q[0], q[1], r * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = on ? p.excite : fill;
      ctx.beginPath();
      ctx.arc(q[0], q[1], r, 0, Math.PI * 2);
      ctx.fill();
    };
    const R = Math.max(2.4, s * 0.0085);
    // Is this place still active? The glow fades some time after the signal has passed.
    const fresh = (side: Side, i: number) => {
      if (!told(side, i)) return false;
      const last = lastTold(this.reply!);
      return this.t - (this.reply!.arrive[side][i] / last) * SHOW < HOLD;
    };
    if (plan === 'none') {
      for (const side of [0, 1] as const) for (let i = 0; i < SEG; i++) if (fresh(side, i)) dot(at(i, 0.92 * sgn(side)), R * (0.7 + 1.6 * this.reply!.pull[side][i]), true);
    } else if (plan === 'net') {
      for (let i = 0; i < SEG; i++) {
        line(at(i, 0.62), at(i, -0.62), fresh(0, i) && fresh(1, i));
        if (i + 1 < SEG && linked(i))
          for (const side of [0, 1] as const) {
            line(at(i, 0.62 * sgn(side)), at(i + 1, 0.62 * sgn(side)), fresh(side, i) && fresh(side, i + 1));
            line(at(i, 0.62 * sgn(side)), at(i + 1, -0.62 * sgn(side)), fresh(side, i) && fresh(side === 0 ? 1 : 0, i + 1));
          }
      }
      for (const side of [0, 1] as const) for (let i = 0; i < SEG; i++) dot(at(i, 0.62 * sgn(side)), R, fresh(side, i));
    } else {
      const up = this.reply?.escapes ? T : -1;
      const toHead = this.reply?.brain ?? Infinity;
      const seg = this.touch?.seg ?? 0;
      const headDone = up >= toHead && this.t < SHOW + HOLD;
      for (const side of [0, 1] as const)
        for (let i = 0; i + 1 < SEG; i++) {
          if (!linked(i)) continue;
          // Upwards: a pulse from the touched segment to the head. Downwards: commands to everybody.
          const rising = this.reply?.escapes && side === this.touch!.side && i < seg && up > 0 && up <= toHead && up >= toHead * (1 - (i + 1) / Math.max(1, seg));
          const falling = this.reply?.escapes && told(side, i + 1) && this.t < SHOW + HOLD && up > toHead;
          line(at(i, 0.3 * sgn(side)), at(i + 1, 0.3 * sgn(side)), !!rising || !!falling, plan === 'brain' ? 1.8 : 1.3);
        }
      for (let i = 0; i < SEG; i++) {
        line(at(i, 0.3), at(i, -0.3), false);
        for (const side of [0, 1] as const) {
          const local = this.touch !== null && side === this.touch.side && Math.abs(i - seg) <= 2 && fresh(side, i);
          line(at(i, 0.3 * sgn(side)), at(i, 0.95 * sgn(side)), local);
          dot(at(i, 0.3 * sgn(side)), R * 1.15, local || (headDone && fresh(side, i)));
        }
      }
      if (plan === 'brain') {
        const q = sp[0];
        for (const k of [1, -1]) dot([q.x + Math.cos(q.a) * this.half(0) * s * 0.3 - Math.sin(q.a) * R * 2 * k, q.y + Math.sin(q.a) * this.half(0) * s * 0.3 + Math.cos(q.a) * R * 2 * k], R * 2.7, headDone || (!!this.food && this.swim > 0.1));
      }
    }
    if (this.touch && this.t < SHOW + 0.6) {
      const [x, y] = at(this.touch.seg, 1.05 * sgn(this.touch.side));
      ctx.strokeStyle = p.warn;
      ctx.lineWidth = 3;
      const r = 9 + 5 * Math.sin(Math.min(1, this.t * 3) * Math.PI);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function big(x: number): string {
  if (x < 10) return String(Number(x.toFixed(1)));
  const e = 10 ** Math.floor(Math.log10(x) - 0.3);
  return Math.round(Math.round(x / e) * e).toLocaleString('en-GB');
}

if (!customElements.get('nc-wire-an-animal')) customElements.define('nc-wire-an-animal', WireAnAnimalElement);
