import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas } from '../shared/canvas';
import { arm, elbow, gap, known, lights, move, TARGETS, wait, type Arm, type Point, type Sense } from './model';

/**
 * <nc-arm-in-the-dark>: steer an arm to five lights, with and without light, with and without the sense of position.
 *
 * Attributes: preset (start | dark | numb | nothing), lab-href.
 */
export const ARM_PRESETS: Record<string, Sense> = {
  start: { light: true, feel: true },
  dark: { light: false, feel: true },
  numb: { light: true, feel: false },
  nothing: { light: false, feel: false },
};
const W = 760;
const H = 500;
const CM = 7.6;
const px = (p: Point): [number, number] => [W / 2 + p.x * CM, H - 6 - p.y * CM];
/** Centimetres for each pixel on the pad */
const PAD = 0.13;
/** Seconds that the light stays on after a touch */
const LOOK = 1.5;

export class ArmInTheDarkElement extends SimElement {
  private sense: Sense = { light: true, feel: true };
  private seed = 1 + Math.floor(Math.random() * 1000);
  private a: Arm = arm(1);
  private goals: Point[] = [];
  private n = 0;
  private errors: number[] = [];
  private look = 0;
  private started = false;
  private board = new Map<string, number>();
  private grab: { x: number; y: number } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .c-table { aspect-ratio: ${W} / ${H}; border-radius: 12px; } .pad { height: 9.5rem; border: 2px dashed var(--border); border-radius: 14px; display: grid; place-items: center; text-align: center; color: var(--text-muted); font-size: 0.92em; touch-action: none; user-select: none; cursor: grab; background: var(--bg); padding: 0.5rem; } .pad:active { cursor: none; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin: 0.6rem 0; align-items: center; } .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .say { min-height: 8em; margin: 0; } table { width: 100%; border-collapse: collapse; font-size: 0.92em; margin-top: 0.7rem; } th, td { text-align: left; padding: 0.35rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 500; } td { font-variant-numeric: tabular-nums; font-weight: 700; }
        @container (max-width: 640px) { .low { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('An arm in the dark', 'Bring the hand to the light, and touch.', '<div class="transport"><button class="reset" type="button" aria-label="Five new lights" title="Five new lights">↺</button></div>')}
        <div class="bar">${seg('light', 'The room', [['on', 'Light on'], ['off', 'Light off']])}${seg('feel', 'The arm', [['yes', 'You feel where it is'], ['no', 'You do not']])}</div>
        <canvas class="c-table" role="img"></canvas>
        <div class="low"><div><div class="bar"><button type="button" class="primary touch">Touch!</button><button type="button" class="again">Five new lights</button></div>
          <div class="pad" tabindex="0" role="application" aria-label="Touch pad. Drag, or use the arrow keys, to move the hand. Enter touches.">Drag here to move the hand,<br>as on the touch pad of a laptop.<br>Or use the arrow keys, and Enter to touch.</div></div>
          <div><div class="caption say" aria-live="polite"></div><table><caption class="visually-hidden">Average distance from the light</caption><tbody></tbody></table></div></div>
        ${footer([['← → ↑ ↓', 'move the hand, on the pad'], ['Enter', 'touch'], ['R', 'five new lights']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('light', (v) => this.enter({ ...this.sense, light: v === 'on' }));
    this.onRadio('feel', (v) => this.enter({ ...this.sense, feel: v === 'yes' }));
    this.on('.touch', 'click', () => this.touch());
    this.on('.again', 'click', () => this.reset());
    const pad = this.$('.pad');
    pad.addEventListener('pointerdown', (e) => {
      const p = e as PointerEvent;
      pad.setPointerCapture(p.pointerId);
      this.grab = { x: p.clientX, y: p.clientY };
    });
    pad.addEventListener('pointermove', (e) => {
      const p = e as PointerEvent;
      if (!this.grab) return;
      this.steer((p.clientX - this.grab.x) * PAD, -(p.clientY - this.grab.y) * PAD);
      this.grab = { x: p.clientX, y: p.clientY };
    });
    for (const ev of ['pointerup', 'pointercancel']) pad.addEventListener(ev, () => (this.grab = null));
    pad.addEventListener('keydown', (e) => {
      const k = (e as KeyboardEvent).key;
      const d = { ArrowLeft: [-1.3, 0], ArrowRight: [1.3, 0], ArrowUp: [0, 1.3], ArrowDown: [0, -1.3] }[k];
      if (!d && k !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      if (d) this.steer(d[0], d[1]);
      else this.touch();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-table') as HTMLCanvasElement], 'An arm in the dark', 'arm-in-the-dark.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.key }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  private get key(): string {
    return Object.entries(ARM_PRESETS).find(([, p]) => p.light === this.sense.light && p.feel === this.sense.feel)![0];
  }
  applyPreset(name: string): void {
    this.enter({ ...(ARM_PRESETS[name] ?? ARM_PRESETS.start) });
  }
  reset(): void {
    this.enter(this.sense);
  }
  stepOnce(): void {}
  private enter(sense: Sense) {
    this.sense = sense;
    this.seed++;
    this.a = arm(this.seed);
    this.goals = lights(this.seed);
    this.n = 0;
    this.errors = [];
    this.look = 0;
    this.started = false;
    this.pause();
    this.sync();
  }
  private get over(): boolean {
    return this.n >= TARGETS;
  }
  private steer(dx: number, dy: number) {
    if (this.over || this.look > 0) return;
    this.started = true;
    this.a = move(this.a, dx, dy, this.sense);
    if (!this.playing) this.play();
  }
  private touch() {
    if (this.over || this.look > 0 || !this.started) return;
    this.errors.push(gap(this.a.hand, this.goals[this.n]));
    this.look = LOOK;
    this.sync();
    this.play();
  }
  protected tick(dt: number): void {
    if (this.look > 0) {
      this.look -= dt;
      if (this.look > 0) return;
      this.look = 0;
      this.n++;
      if (this.over) {
        this.board.set(this.key, this.errors.reduce((s, v) => s + v, 0) / this.errors.length);
        this.pause();
      }
      this.sync();
    } else if (this.started) this.a = wait(this.a, dt, this.sense);
  }

  private sync() {
    const { light, feel } = this.sense;
    this.setRadio('light', light ? 'on' : 'off');
    this.setRadio('feel', feel ? 'yes' : 'no');
    this.$('.touch').toggleAttribute('disabled', this.over);
    let s: string;
    if (this.over) {
      const m = this.board.get(this.key)!;
      s = `<strong>On average, you were ${m.toFixed(1)} cm away.</strong> ${
        light && feel
          ? 'Now switch off the light.'
          : feel
            ? 'In the dark, you were nearly as good. So who told you where your hand was?'
            : light
              ? 'It works, but only as long as you look at the arm all the time. Do you want to live like this?'
              : 'You have sent all the right orders, and yet the arm was somewhere else. This is what happens to Ian Waterman when somebody switches off the light.'
      }`;
    } else if (this.look > 0) s = `<strong>${this.errors[this.errors.length - 1].toFixed(1)} cm away.</strong> ${light ? '' : 'The light is on for a moment, so that you can see it.'}`;
    else if (this.n > 0) s = `<strong>Light ${this.n + 1} of ${TARGETS}.</strong> ${light || feel ? '' : 'The hand is where you have just seen it. At least now.'}`;
    else
      s = light
        ? feel
          ? '<strong>Bring your hand to the yellow light, and press “Touch!”.</strong> Five times. This one is easy.'
          : '<strong>You see your arm, but you do not feel it.</strong> It does not quite do what you say, and when you do not pay attention, it goes for a walk.'
        : feel
          ? '<strong>The room is dark.</strong> You see the light, but not your arm. But you feel where it is: the pale shadow.'
          : '<strong>The room is dark, and you do not feel your arm.</strong> You see the light. You know where your hand was at the start, and which orders you have given. That is all.';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const rows: [string, string][] = [['start', 'Light, and you feel it'], ['dark', 'Dark, and you feel it'], ['numb', 'Light, no feeling'], ['nothing', 'Dark, no feeling']];
    this.$('tbody').innerHTML = rows.map(([k, n]) => `<tr><th scope="row">${n}</th><td>${this.board.has(k) ? `${this.board.get(k)!.toFixed(1)} cm` : '·'}</td></tr>`).join('');
    this.$('.c-table').setAttribute('aria-label', `A table from above with a light on it. ${light || this.look > 0 ? 'The arm is visible.' : feel ? 'The room is dark. A pale shadow shows where you feel the arm.' : 'The room is dark, and there is no sign of the arm.'}`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-table') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.save();
    c.scale(w / W, w / W);
    const bright = this.sense.light || this.look > 0 || this.over;
    if (bright) {
      c.fillStyle = '#b98f63';
      c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(80, 45, 15, 0.13)';
      for (let i = 0; i < 9; i++) c.fillRect(0, 26 + i * 56, W, 2.5);
    } else {
      c.fillStyle = '#07090e';
      c.fillRect(0, 0, W, H);
    }
    const goal = this.goals[Math.min(this.n, TARGETS - 1)];
    const [gx, gy] = px(goal);
    if (!this.over) {
      const g = c.createRadialGradient(gx, gy, 0, gx, gy, 46);
      g.addColorStop(0, 'rgba(255, 236, 130, 1)');
      g.addColorStop(0.25, 'rgba(255, 214, 70, 0.95)');
      g.addColorStop(0.32, `rgba(255, 214, 70, ${bright ? 0.35 : 0.3})`);
      g.addColorStop(1, 'rgba(255, 214, 70, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(gx, gy, 46, 0, 7);
      c.fill();
    }
    const limb = (hand: Point, ghost: boolean) => {
      const e = px(elbow(hand));
      const h = px(hand);
      const s = px({ x: 0, y: 0 });
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (ghost) {
        c.save();
        c.globalAlpha = 0.5;
        c.strokeStyle = '#7f9cc9';
        c.shadowColor = '#9cc0ff';
        c.shadowBlur = 22;
        c.lineWidth = 20;
        c.beginPath();
        c.moveTo(...s);
        c.lineTo(...e);
        c.lineTo(...h);
        c.stroke();
        c.beginPath();
        c.arc(h[0], h[1], 21, 0, 7);
        c.fillStyle = '#a9c4f0';
        c.fill();
        c.restore();
        return;
      }
      c.strokeStyle = 'rgba(50, 25, 5, 0.25)';
      c.lineWidth = 52;
      c.beginPath();
      c.moveTo(s[0] + 7, s[1] + 9);
      c.lineTo(e[0] + 7, e[1] + 9);
      c.lineTo(h[0] + 7, h[1] + 9);
      c.stroke();
      c.strokeStyle = '#3f6fa8';
      c.lineWidth = 58;
      c.beginPath();
      c.moveTo(...s);
      c.lineTo(...e);
      c.lineTo(e[0] + (h[0] - e[0]) * 0.55, e[1] + (h[1] - e[1]) * 0.55);
      c.stroke();
      c.strokeStyle = '#d8a27c';
      c.lineWidth = 34;
      c.beginPath();
      c.moveTo(e[0] + (h[0] - e[0]) * 0.6, e[1] + (h[1] - e[1]) * 0.6);
      c.lineTo(e[0] + (h[0] - e[0]) * 0.86, e[1] + (h[1] - e[1]) * 0.86);
      c.stroke();
      // Hand with a pointing finger; its tip is the place that counts
      c.save();
      c.translate(...h);
      c.rotate(Math.atan2(h[1] - e[1], h[0] - e[0]) + Math.PI / 2);
      c.fillStyle = '#d8a27c';
      c.strokeStyle = '#8f6245';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(3, 50, 24, 28, 0, 0, 7);
      c.fill();
      for (const [x, y, x2, y2, t] of [[-14, 46, -30, 22, 13], [8, 34, 12, 20, 14], [18, 40, 24, 28, 13], [0, 40, 0, 6, 13]]) {
        c.strokeStyle = '#8f6245';
        c.lineWidth = t + 3;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x2, y2);
        c.stroke();
        c.strokeStyle = '#d8a27c';
        c.lineWidth = t;
        c.beginPath();
        c.moveTo(x, y + 4);
        c.lineTo(x2, y2);
        c.stroke();
      }
      c.fillStyle = '#f0cbb0';
      c.beginPath();
      c.ellipse(0, 5, 4, 5.5, 0, 0, 7);
      c.fill();
      c.restore();
    };
    if (bright) limb(this.a.hand, false);
    else {
      const k = known(this.a, this.sense);
      if (k) limb(k.at, true);
    }
    if (this.look > 0) {
      const h = px(this.a.hand);
      c.strokeStyle = '#b3241c';
      c.lineWidth = 4;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(gx, gy);
      c.lineTo(...h);
      c.stroke();
      c.setLineDash([]);
    }
    // Your own head and shoulders
    c.fillStyle = bright ? '#345d8f' : '#10151f';
    c.beginPath();
    c.ellipse(W / 2 - 95, H + 14, 150, 40, 0, 0, 7);
    c.fill();
    c.restore();
  }
}

if (!customElements.get('nc-arm-in-the-dark')) customElements.define('nc-arm-in-the-dark', ArmInTheDarkElement);
