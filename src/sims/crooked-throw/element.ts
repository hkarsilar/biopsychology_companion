import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { phaseOf, series, SHIFT, summary, TARGETS, THROWS, type Who } from './model';

/**
 * <nc-crooked-throw>: throw paint at a target, put on glasses that shift the world, and take them off again.
 *
 * Attributes: preset, who (you | healthy | cerebellum), present, lab-href.
 */

type Thrower = 'you' | Who;
export const THROW_PRESETS: Record<string, { who?: Thrower }> = { start: {}, healthy: { who: 'healthy' }, cerebellum: { who: 'cerebellum' } };
const COLOR: Record<Thrower, string> = { you: '#8f6ae8', healthy: '#3f9f78', cerebellum: '#d9822b' };
const PAINT = ['#e0483e', '#2f7fd1', '#f0a020', '#3aa66b', '#9a4fd0'];
const FLY = 0.42;
const rad = Math.PI / 180;

export class CrookedThrowElement extends SimElement {
  private who: Thrower = 'you';
  private errors: number[] = [];
  private plan: number[] = [];
  private splats: { a: number; r: number; color: string }[] = [];
  private ball: { t: number; a: number } | null = null;
  private wait = 0;
  private aim = 0;
  private keys = false;
  private drag: { x: number; y: number; id: number; px: number; py: number } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .bar { margin-bottom: 0.8rem; } .bar > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 0.9rem; align-items: start; }
        .c-room { aspect-ratio: 0.98; touch-action: none; cursor: grab; } .c-room:focus-visible { outline: 3px solid var(--focus); } .c-chart { aspect-ratio: 1.55; }
        .say { min-height: 5.6em; margin: 0.8rem 0 0; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('The crooked throw', 'Do not think, do not aim beside it. Always throw straight at the target.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar"><span>Who throws?</span>${seg('who', 'Who throws', [['you', 'You'], ['healthy', 'A healthy volunteer'], ['cerebellum', 'A patient with a damaged cerebellum']])}</div>
        <div class="main">
          <figure><canvas class="c-room" tabindex="0" role="application" aria-label="The target. Swipe the paint ball towards it, or aim with the left and right arrow keys and press Enter."></canvas><figcaption class="cap"></figcaption></figure>
          <div>
            <figure><canvas class="c-chart" role="img" aria-label="Errors of all throws, in degrees"></canvas><figcaption>Every dot is one throw: how far it landed beside the target.</figcaption></figure>
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        ${footer([['← →', 'aim'], ['Enter', 'throw'], ['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('who', (v) => {
      this.who = v as Thrower;
      this.begin();
    });
    const cv = this.$('.c-room') as HTMLCanvasElement;
    const point = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    cv.addEventListener('pointerdown', (e) => {
      if (this.who !== 'you' || this.ball || this.errors.length >= THROWS) return;
      const p = point(e);
      cv.setPointerCapture(e.pointerId);
      this.keys = false;
      this.drag = { ...p, id: e.pointerId, px: p.x, py: p.y };
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const p = point(e);
      this.drag.px = p.x;
      this.drag.py = p.y;
      this.render();
    });
    const up = () => {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      const [dx, dy] = [d.px - d.x, d.py - d.y];
      if (dy < -14) this.launch(Math.atan2(dx, -dy) / rad);
      else this.render();
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', () => (this.drag = null));
    cv.addEventListener('keydown', (e) => {
      if (this.who !== 'you') return;
      if (e.key === 'ArrowLeft') this.aim -= 1.5;
      else if (e.key === 'ArrowRight') this.aim += 1.5;
      else if (e.key === 'Enter' || e.key === ' ') {
        if (this.errors.length < THROWS) this.launch(this.aim);
      } else return;
      this.keys = true;
      e.preventDefault();
      e.stopPropagation();
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-chart') as HTMLCanvasElement], 'The crooked throw', 'throws.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ who: this.who }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const w = this.getAttribute('who');
    if (w === 'you' || w === 'healthy' || w === 'cerebellum') {
      this.who = w;
      this.begin();
    }
  }

  applyPreset(name: string): void {
    this.who = (THROW_PRESETS[name] ?? THROW_PRESETS.start).who ?? 'you';
    this.begin();
  }
  reset(): void {
    this.begin();
  }
  stepOnce(): void {}

  private begin() {
    this.pause();
    this.errors = [];
    this.splats = [];
    this.ball = null;
    this.aim = 0;
    if (this.who !== 'you') {
      this.plan = series(this.who);
      if (this.reducedMotion) this.errors = [...this.plan];
      else {
        this.wait = 0.8;
        this.play();
      }
    }
    this.sync();
  }
  /** Throw in this direction, in degrees from straight ahead. The glasses add their shift. */
  private launch(angle: number) {
    if (this.ball) return;
    const n = this.errors.length;
    const a = Math.max(-42, Math.min(42, angle)) + (phaseOf(n) === 'glasses' ? SHIFT : 0);
    this.ball = { t: 0, a };
    if (this.reducedMotion) this.land();
    else this.play();
  }
  private land() {
    if (!this.ball) return;
    const n = this.errors.length;
    const e = this.ball.a - TARGETS[n];
    this.errors.push(e);
    this.splats = [...this.splats, { a: this.ball.a, r: ((n * 7) % 5) / 5, color: PAINT[n % PAINT.length] }].slice(-7);
    this.ball = null;
    if ([6, 22].includes(this.errors.length)) this.splats = [];
    if (this.who === 'you' || this.errors.length >= THROWS) this.pause();
    this.sync();
  }
  protected tick(dt: number): void {
    if (this.ball) {
      this.ball.t += dt / FLY;
      if (this.ball.t >= 1) this.land();
      return;
    }
    if (this.who === 'you') return this.pause();
    this.wait -= dt;
    if (this.wait > 0) return;
    const n = this.errors.length;
    if (n >= THROWS) return this.pause();
    this.wait = [5, 6, 7, 21, 22, 23].includes(n) ? 0.9 : 0.16;
    this.ball = { t: 0, a: this.plan[n] + TARGETS[n] };
  }

  private sync() {
    this.setRadio('who', this.who);
    const n = this.errors.length;
    const you = this.who === 'you';
    this.text('.cap', you ? 'Hold the paint ball, swipe towards the target and let go.' : 'The same thirty throws, played fast.');
    let s: string;
    const p = phaseOf(n);
    const deg = (x: number) => `${Math.abs(Math.round(x))}° to the ${x > 0 ? 'right' : 'left'}`;
    if (n >= THROWS) {
      const r = summary(this.errors);
      s = `<strong>First throws with glasses: ${deg(r.first)}. Last ones: ${deg(r.last)}. First throws without them: ${deg(r.after)}.</strong> `;
      if (this.who === 'healthy') s += 'The arm has learned a new rule, and it goes on using it when the glasses are already gone. That error in the other direction proves that something was learned.';
      else if (this.who === 'cerebellum') s += 'Hardly any learning, so there is also nothing to unlearn. The patient sees every miss, but the correction does not come.';
      else s += r.after < -4 ? 'You missed on the other side when the glasses came off. Nobody told your arm to do that: your cerebellum had changed the rule.' : 'You did not miss much on the other side. Did you aim beside the target on purpose? A trick in your head leaves no trace in the cerebellum. Try again without thinking.';
    } else if (n === 0) s = `<strong>${you ? 'Six throws to warm up.' : 'Warming up.'}</strong> ${you ? 'Then you get the glasses.' : ''}`;
    else if (n === 6) s = '<strong>Glasses on!</strong> They shift everything to one side. Go on throwing straight at the target.';
    else if (n === 22) s = '<strong>Glasses off!</strong> The world is normal again. Throw straight at the target.';
    else s = `Throw ${n} of ${THROWS}: ${Math.abs(this.errors[n - 1]) < 2.5 ? '<strong>hit!</strong>' : deg(this.errors[n - 1])}.${p === 'glasses' ? ' The glasses are on.' : ''}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', font: '--font-body' });
    this.room(pal);
    this.chart(pal);
  }
  private room(pal: Record<string, string>) {
    const cv = this.$('.c-room') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const n = Math.min(this.errors.length, THROWS - 1);
    const glasses = phaseOf(n) === 'glasses' && this.errors.length < THROWS;
    const floor = h * 0.42;
    ctx.fillStyle = '#e8dcc6';
    ctx.fillRect(0, 0, w, floor);
    ctx.fillStyle = '#a98a68';
    ctx.fillRect(0, floor, w, h - floor);
    ctx.strokeStyle = 'rgba(70,45,25,0.35)';
    ctx.lineWidth = 1.5;
    for (let i = -7; i <= 7; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * w * 0.075, floor);
      ctx.lineTo(w / 2 + i * w * 0.24, h);
      ctx.stroke();
    }
    ctx.fillStyle = '#c9b491';
    ctx.fillRect(0, floor - 6, w, 6);
    const hand = { x: w / 2, y: h * 0.86 };
    const wall = h * 0.2;
    const at = (a: number) => hand.x + Math.tan(a * rad) * (hand.y - wall);
    // Paint of earlier throws
    for (const s of this.splats) {
      ctx.fillStyle = withAlpha(s.color, 0.55);
      const x = at(s.a);
      for (const [dx, dy, r] of [[0, 0, 0.03], [0.026, 0.014, 0.012], [-0.028, 0.006, 0.01], [0.008, -0.03, 0.009], [-0.012, 0.034, 0.013]]) {
        ctx.beginPath();
        ctx.arc(x + dx * w, wall + (dy + s.r * 0.03) * w, r * w, 0, 7);
        ctx.fill();
      }
    }
    // Target
    const tx = at(TARGETS[n]);
    for (const [r, c] of [[0.066, '#ffffff'], [0.05, '#d8453b'], [0.034, '#ffffff'], [0.018, '#d8453b']] as const) {
      ctx.fillStyle = c;
      ctx.strokeStyle = '#5c4a3a';
      ctx.lineWidth = r === 0.066 ? 1.5 : 0;
      ctx.beginPath();
      ctx.arc(tx, wall, r * w, 0, 7);
      ctx.fill();
      if (r === 0.066) ctx.stroke();
    }
    const color = PAINT[this.errors.length % PAINT.length];
    const drop = (x: number, y: number, r: number) => {
      ctx.fillStyle = 'rgba(40,25,10,0.25)';
      ctx.beginPath();
      ctx.ellipse(x, y + r * 1.5, r, r * 0.35, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.22, 0, 7);
      ctx.fill();
    };
    // Paw
    const paw = (dx: number, dy: number) => {
      ctx.fillStyle = '#8d5b3a';
      ctx.strokeStyle = '#5f3c25';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hand.x - w * 0.07, h + 5);
      ctx.quadraticCurveTo(hand.x - w * 0.055 + dx, h * 0.95 + dy, hand.x - w * 0.055 + dx, hand.y + w * 0.045 + dy);
      ctx.quadraticCurveTo(hand.x + dx, hand.y + w * 0.085 + dy, hand.x + w * 0.055 + dx, hand.y + w * 0.045 + dy);
      ctx.quadraticCurveTo(hand.x + w * 0.055 + dx, h * 0.95 + dy, hand.x + w * 0.07, h + 5);
      ctx.fill();
      ctx.stroke();
    };
    if (this.ball) {
      const k = Math.min(1, this.ball.t);
      paw(0, -8 * Math.sin(k * Math.PI));
      const x = hand.x + Math.tan(this.ball.a * rad) * (hand.y - wall) * k;
      const y = hand.y + (wall - hand.y) * k - Math.sin(k * Math.PI) * h * 0.06;
      drop(x, y, w * (0.042 - 0.018 * k));
    } else {
      const d = this.drag;
      const dx = d ? Math.max(-26, Math.min(26, d.px - d.x)) * 0.8 : 0;
      const dy = d ? Math.max(-30, Math.min(12, d.py - d.y)) * 0.8 : 0;
      paw(dx, dy);
      if (this.errors.length < THROWS) drop(hand.x + dx, hand.y + dy, w * 0.042);
      if (this.keys && this.who === 'you') {
        ctx.strokeStyle = 'rgba(30,30,50,0.7)';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(hand.x, hand.y - w * 0.06);
        ctx.lineTo(hand.x + Math.tan(this.aim * rad) * w * 0.2, hand.y - w * 0.26);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (glasses) {
      // The frame of the glasses, and a tint
      ctx.fillStyle = 'rgba(98,130,220,0.14)';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#20283c';
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.roundRect(w * 0.025, h * 0.03, w * 0.95, h * 0.94, w * 0.16);
      ctx.fill('evenodd');
    }
    ctx.font = `600 ${Math.max(11, w / 34)}px ${pal.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = this.errors.length >= THROWS ? 'done' : glasses ? 'glasses on' : phaseOf(n) === 'after' ? 'glasses off' : 'no glasses';
    const tw = ctx.measureText(label).width + 20;
    ctx.fillStyle = glasses ? '#5b74cf' : 'rgba(30,38,58,0.78)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - tw / 2, h * 0.045, tw, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, w / 2, h * 0.045 + 12.5);
  }

  private chart(pal: Record<string, string>) {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, t, b] = [44, 10, 26, 24];
    const X = (n: number) => l + ((n + 0.5) / THROWS) * (w - l - r);
    const Y = (e: number) => t + ((27 - Math.max(-27, Math.min(27, e))) / 54) * (h - t - b);
    ctx.fillStyle = 'rgba(91,116,207,0.16)';
    ctx.fillRect(X(5.5), t, X(21.5) - X(5.5), h - t - b);
    ctx.font = `500 11.5px ${pal.font}`;
    ctx.textBaseline = 'middle';
    for (const e of [-20, -10, 0, 10, 20]) {
      ctx.strokeStyle = e === 0 ? pal.muted : pal.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(l, Y(e));
      ctx.lineTo(w - r, Y(e));
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.abs(e)}°`, l - 6, Y(e));
    }
    ctx.textAlign = 'left';
    ctx.fillText('right', 6, t - 10);
    ctx.fillText('left', 6, h - b + 11);
    ctx.textAlign = 'center';
    ctx.fillText('glasses on', X(13.5), t - 10);
    ctx.fillText('throws', X(13.5), h - 10);
    const curve = (vals: number[], color: string, dots: boolean, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = dots ? 1.5 : 3;
      ctx.beginPath();
      vals.forEach((v, i) => (i && ![6, 22].includes(i) ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (!dots) return;
      ctx.fillStyle = color;
      vals.forEach((v, i) => {
        ctx.beginPath();
        ctx.arc(X(i), Y(v), 3.8, 0, 7);
        ctx.fill();
      });
    };
    // The two others for comparison, once the own series is done
    if (this.errors.length >= THROWS) for (const k of ['healthy', 'cerebellum'] as const) if (k !== this.who) curve(series(k), COLOR[k], false, 0.45);
    curve(this.errors, COLOR[this.who], true, 0.8);
    if (this.errors.length >= THROWS) {
      ctx.font = `600 11.5px ${pal.font}`;
      ctx.textAlign = 'left';
      const names: [Thrower, string][] = [['you', 'you'], ['healthy', 'healthy'], ['cerebellum', 'cerebellum damaged']];
      let x = X(6.2);
      for (const [k, name] of names) {
        if (k === 'you' && this.who !== 'you') continue;
        ctx.fillStyle = COLOR[k];
        ctx.fillText(`● ${name}`, x, h - b - 10);
        x += ctx.measureText(`● ${name}`).width + 10;
      }
    }
  }
}

if (!customElements.get('nc-crooked-throw')) customElements.define('nc-crooked-throw', CrookedThrowElement);
