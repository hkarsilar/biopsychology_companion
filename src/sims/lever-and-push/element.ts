import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect } from '../shared/canvas';
import { deal, order, report, SAVED, SCENES, story, TYPICAL, VMPFC, yes, type Answer, type Dilemma } from './model';

/**
 * <nc-lever-and-push>: twelve short dilemmas, and what moved the answers. Then two voices to mix.
 *
 * Attributes: preset (start | voices | quiet), lab-href.
 */
export const PUSH_PRESETS: Record<string, { mode: 'ask' | 'mix'; alarm: number }> = { start: { mode: 'ask', alarm: 1 }, voices: { mode: 'mix', alarm: TYPICAL }, quiet: { mode: 'mix', alarm: VMPFC } };
const [MOST, HURT] = ['#2fb58a', '#e2654d'];
const INK = '#25304a';

export class LeverAndPushElement extends SimElement {
  private mode: 'ask' | 'mix' = 'ask';
  private seed = 3;
  private cards: Dilemma[] = order(rng(3));
  private answers: Answer[] = [];
  private alarm = TYPICAL;
  private saved = 5;
  /** How far the cart has rolled into the picture, 0 to 1 */
  private roll = 1;

  protected build(): void {
    this.html(`
      <style>
        .top { margin-bottom: 0.8rem; } .c-scene { aspect-ratio: 5 / 2; height: auto; border-radius: 12px; border: 1px solid var(--border); background: #e8edf0; } .tale { margin: 0.8rem 0 0.7rem; font-size: 1.04em; min-height: 6.4em; } .tale p { margin: 0 0 0.35rem; } .pick { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: center; } .pick button { min-width: 8.5rem; justify-content: center; } .nr { margin-left: auto; font-variant-numeric: tabular-nums; } .c-bars { height: 330px; border: 0; background: none; border-radius: 0; } .key { display: flex; flex-wrap: wrap; gap: 0.2rem 1.1rem; margin: 0 0 0.5rem; font-size: 0.9em; } .key i { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; margin-right: 0.35em; vertical-align: -0.05em; } .knobs { display: grid; grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); gap: 0.4rem 1.4rem; align-items: end; } .say { margin: 0.8rem 0 0; } .say p { margin: 0 0 0.4rem; } .again { margin-top: 0.7rem; }
        [hidden] { display: none !important; }
        @container (max-width: 560px) { .c-scene { aspect-ratio: 5 / 3; } .tale { min-height: 11em; } .c-bars { height: 400px; } .knobs { grid-template-columns: minmax(0, 1fr); } .pick button { min-width: 0; flex: 1 1 8rem; } .nr { margin: 0; flex: 1 1 100%; } }
      </style>
      <div class="sim" part="sim">
        ${head('The lever and the push', 'Twelve hard choices, with one small change at a time', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="top">${seg('mode', 'What do you want to do?', [['ask', 'Answer twelve questions'], ['mix', 'Mix two voices']])}</div>
        <div class="asking"><canvas class="c-scene" role="img"></canvas><div class="tale" aria-live="polite"></div>
        <div class="pick"><button type="button" class="y">Yes, I would</button><button type="button" class="n">No, I would not</button><span class="nr"></span></div></div>
        <div class="result"><p class="key"><span><i style="background:var(--accent)"></i><span class="who"></span></span><span><i style="background:${MOST}"></i>most people</span><span><i style="background:${HURT}"></i>people with a damaged vmPFC</span></p><canvas class="c-bars" role="img"></canvas></div>
        <div class="knobs">${slider('alarm', 'How loud is the alarm of the feeling?', 0, 150, 5)}${seg('saved', 'People saved', SAVED.map((n) => [String(n), `${n} saved`]))}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Y', 'yes'], ['N', 'no'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ y: () => this.answer(true), n: () => this.answer(false) });
    this.on('.y', 'click', () => this.answer(true));
    this.on('.n', 'click', () => this.answer(false));
    this.onRadio('mode', (v) => {
      this.mode = v as 'ask' | 'mix';
      this.sync();
    });
    this.onRange('alarm', (v) => {
      this.alarm = v / 100;
      this.sync();
    });
    this.onRadio('saved', (v) => {
      this.saved = Number(v);
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$(this.showing ? '.c-bars' : '.c-scene') as HTMLCanvasElement], 'The lever and the push', 'lever-and-push.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'ask' ? 'start' : this.alarm < 0.8 ? 'quiet' : 'voices' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = PUSH_PRESETS[name] ?? PUSH_PRESETS.start;
    this.mode = p.mode;
    this.alarm = p.alarm;
    this.sync();
  }
  reset(): void {
    if (this.mode === 'mix') {
      this.alarm = TYPICAL;
      this.saved = 5;
    } else {
      this.seed += 5;
      this.cards = order(rng(this.seed * 911));
      this.answers = [];
      this.enter();
    }
    this.sync();
  }
  stepOnce(): void {}
  protected tick(dt: number): void {
    this.roll = Math.min(1, this.roll + dt * 1.6);
    if (this.roll >= 1) this.pause();
  }
  private enter() {
    this.roll = this.reducedMotion ? 1 : 0;
    if (this.roll < 1) this.play();
  }
  private get finished(): boolean {
    return this.answers.length >= this.cards.length;
  }
  private get showing(): boolean {
    return this.mode === 'mix' || this.finished;
  }
  private answer(ok: boolean) {
    if (this.showing) return;
    this.answers.push({ d: this.cards[this.answers.length], yes: ok });
    if (!this.finished) this.enter();
    this.sync();
  }

  private resultWords(): string {
    const r = report(this.answers);
    const pc = (v: number) => `${Math.round(v * 100)}%`;
    const what: Record<typeof r.kind, string> = {
      always: '<strong>You counted, every time.</strong> For you, more lives saved was reason enough, also when your own hands had to do it.',
      never: '<strong>You never did it.</strong> For you, there seems to be a line that no number moves. Many people, and whole traditions in philosophy, agree with you.',
      push: '<strong>One kind of case stopped you: the push that uses a person.</strong> This is the most common pattern. The lever and the push save the same number of people, but they do not feel the same.',
      number: '<strong>The number moved you most.</strong> You wanted enough lives on the other side before you would act.',
      means: '<strong>What stopped you is using a person.</strong> When the death was a side effect, you did it. When the person was the brake, you did not. Philosophers have argued about this difference for centuries.',
      hands: '<strong>What stopped you is your own hands.</strong> With a lever you would do it. With a push you would not.',
      mixed: '<strong>No single thing explains your answers.</strong> That is normal: each question is new, and feelings change from one to the next.',
    };
    return `<p>${what[r.kind]}</p><p>You said yes in ${pc(r.saved[0])} of the cases with two people saved, in ${pc(r.saved[1])} with five, and in ${pc(r.saved[2])} with twenty. There is no right answer here, and your answers stay on this page.</p><button type="button" class="again">Now mix two voices</button>`;
  }
  private mixWords(): string {
    const [a, p] = [SCENES[0], SCENES[3]].map((s) => Math.round(yes({ ...s, saved: this.saved }, this.alarm) * 100));
    const extra =
      this.alarm < 0.15
        ? 'The alarm is off. Only the counting voice is left, and it says the same thing in every row.'
        : this.alarm < 0.8
          ? 'The alarm is quiet. Look at the lowest row: that is where the answers change most. This is close to what people with a damaged vmPFC say.'
          : this.alarm < 1.15
            ? 'One voice counts lives. The other one is an alarm, and it rings loudly only when your own hands use a person.'
            : 'With a very loud alarm, even the trapdoor becomes hard. The rows with a side effect hardly change.';
    return `<p>${extra}</p><p>Lever with a side effect: ${a}% yes. Push as a means: ${p}% yes.</p>`;
  }
  private sync() {
    const show = this.showing;
    this.setRadio('mode', this.mode);
    this.$('.asking').hidden = show;
    this.$('.result').hidden = !show;
    this.$('.knobs').hidden = this.mode !== 'mix';
    this.text('.who', this.mode === 'mix' ? 'your mix' : 'you');
    this.setRange('alarm', Math.round(this.alarm * 100), `${Math.round(this.alarm * 100)}%`);
    this.setRadio('saved', String(this.saved));
    const say = this.$('.say');
    say.hidden = !show && this.answers.length > 0;
    const s = show ? (this.mode === 'mix' ? this.mixWords() : this.resultWords()) : '<p>These questions are about life and death, and nobody has to answer them. No answer is right or wrong. Take the first one that comes.</p>';
    if (say.innerHTML !== s) {
      say.innerHTML = s;
      say.querySelector('.again')?.addEventListener('click', () => {
        this.mode = 'mix';
        this.sync();
        this.root.querySelector<HTMLInputElement>('.alarm')?.focus();
      });
    }
    if (!show) {
      const d = this.cards[this.answers.length];
      const t = `<p>${story(d)}</p><p><strong>${deal(d)} Would you do it?</strong></p>`;
      const el = this.$('.tale');
      if (el.innerHTML !== t) el.innerHTML = t;
      this.text('.nr', `Question ${this.answers.length + 1} of ${this.cards.length}`);
      this.$('.c-scene').setAttribute('aria-label', `A simple drawing of the scene: ${story(d)}`);
    } else {
      const v = this.values();
      this.$('.c-bars').setAttribute('aria-label', `Share of yes. ${SCENES.map((q, i) => `${q.name}: ${v[i].map((x) => Math.round(x * 100)).join(', ')} percent`).join('. ')}. The order is ${this.mode === 'mix' ? 'your mix' : 'you'}, most people, people with a damaged vmPFC.`);
    }
    this.render();
  }
  private values(): number[][] {
    const mine = this.mode === 'mix' ? null : report(this.answers).scene;
    const mean = (k: number, a: number) => (this.mode === 'mix' ? yes({ ...SCENES[k], saved: this.saved }, a) : SAVED.reduce((t, n) => t + yes({ ...SCENES[k], saved: n }, a), 0) / SAVED.length);
    return SCENES.map((_, k) => [mine ? mine[k] : mean(k, this.alarm), mean(k, TYPICAL), mean(k, VMPFC)]);
  }

  protected render(): void {
    if (this.showing) this.drawBars();
    else this.drawScene();
  }
  private drawBars() {
    const cv = this.$('.c-bars') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const small = w < 520;
    const L = small ? 4 : 150;
    const row = (h - 24) / 4;
    const X = (v: number) => L + v * (w - L - 44);
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (const v of [0, 0.5, 1]) {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(X(v), 4);
      c.lineTo(X(v), h - 20);
      c.stroke();
      c.fillStyle = pal.muted;
      c.fillText(v === 1 ? '100% yes' : `${v * 100}%`, Math.max(12, X(v)), h - 5);
    }
    const vals = this.values();
    SCENES.forEach((s, k) => {
      const y = k * row + 6;
      const up = small ? 20 : 4;
      const bar = (row - up - 12) / 3;
      c.textAlign = 'left';
      c.fillStyle = pal.text;
      c.font = '600 13px system-ui, sans-serif';
      if (small) c.fillText(s.name, 4, y + 12);
      else {
        const [a, b] = s.name.split(', ');
        c.fillText(a, 4, y + row / 2 - 8);
        c.font = '12px system-ui, sans-serif';
        c.fillStyle = pal.muted;
        c.fillText(b, 4, y + row / 2 + 9);
      }
      vals[k].forEach((v, i) => {
        const by = y + up + i * bar;
        c.fillStyle = [pal.accent, MOST, HURT][i];
        roundRect(c, X(0), by + 1, Math.max(2, X(v) - X(0)), bar - 3, 3);
        c.fill();
        c.fillStyle = pal.text;
        c.font = `${i ? 400 : 700} 12px system-ui, sans-serif`;
        c.fillText(`${Math.round(v * 100)}%`, X(v) + 6, by + bar / 2 + 4);
      });
    });
  }

  private person(c: CanvasRenderingContext2D, x: number, y: number, colour: string, s = 1, pack = false) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    if (pack) {
      c.fillStyle = '#7a5a34';
      roundRect(c, 4, -33, 13, 21, 4);
      c.fill();
    }
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(-7, 0);
    c.lineTo(-8, -20);
    c.quadraticCurveTo(-8, -29, 0, -29);
    c.quadraticCurveTo(8, -29, 8, -20);
    c.lineTo(7, 0);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(0, -36, 7, 0, 7);
    c.fill();
    c.restore();
  }
  private rails(c: CanvasRenderingContext2D, path: () => void) {
    c.lineCap = 'butt';
    c.strokeStyle = '#8a7a63';
    c.lineWidth = 14;
    c.setLineDash([5, 9]);
    c.beginPath();
    path();
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#5c6677';
    c.lineWidth = 3.5;
    c.beginPath();
    path();
    c.stroke();
  }
  private tag(c: CanvasRenderingContext2D, s: string, x: number, y: number, side: CanvasTextAlign = 'center') {
    // On a phone the picture is small, so the letters grow a little
    c.font = `600 ${Math.max(13, 11.5 / c.getTransform().a * (devicePixelRatio || 1))}px system-ui, sans-serif`;
    c.textAlign = side;
    c.lineJoin = 'round';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 4;
    c.strokeText(s, x, y);
    c.fillStyle = INK;
    c.fillText(s, x, y);
  }
  private lever(c: CanvasRenderingContext2D, x: number, y: number) {
    c.fillStyle = '#48546b';
    c.fillRect(x - 9, y - 6, 18, 6);
    c.strokeStyle = '#48546b';
    c.lineWidth = 4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y - 5);
    c.lineTo(x + 9, y - 27);
    c.stroke();
    c.fillStyle = '#d43d3d';
    c.beginPath();
    c.arc(x + 9, y - 28, 5, 0, 7);
    c.fill();
    c.lineCap = 'butt';
  }
  private drawScene() {
    const cv = this.$('.c-scene') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const k = h / 310;
    const W = w / k;
    c.save();
    c.scale(k, k);
    const d = this.cards[this.answers.length];
    c.fillStyle = '#dfe9f0';
    c.fillRect(0, 0, W, 180);
    c.fillStyle = '#cfdcc7';
    c.fillRect(0, 180, W, 130);
    c.fillStyle = '#bfcfd8';
    for (const [x, r] of [[0.16, 70], [0.42, 95], [0.8, 82]]) {
      c.beginPath();
      c.ellipse(W * x, 181, r * 1.7, r * 0.6, 0, Math.PI, 0);
      c.fill();
    }
    const y = 226;
    const lever = d.how === 'lever' && d.role === 'side';
    const branch = d.role === 'side';
    const fork = W * 0.3;
    if (branch) this.rails(c, () => {
      c.moveTo(fork, y);
      c.bezierCurveTo(fork + 60, y, fork + 60, 288, fork + 130, 288);
      c.lineTo(W, 288);
    });
    this.rails(c, () => {
      c.moveTo(0, y);
      c.lineTo(W, y);
    });
    // The people on the track
    const rows = d.saved > 10 ? 2 : 1;
    const per = d.saved / rows;
    const gap = d.saved > 10 ? 15 : 26;
    const x0 = W - 22 - (per - 1) * gap;
    for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) this.person(c, x0 + i * gap - (r ? 0 : 6), y - 2 + (r ? 5 : -8), r ? '#3f6ea3' : '#5583b6', 0.92);
    this.tag(c, `${d.saved} people`, x0 + ((per - 1) * gap) / 2, y - 62);
    // The cart
    const cx = -70 + 128 * (1 - (1 - this.roll) ** 2);
    c.fillStyle = '#5d6a80';
    roundRect(c, cx - 44, y - 46, 88, 38, 6);
    c.fill();
    c.fillStyle = '#c9d6e2';
    if (d.saved === 5) for (const q of [-34, -10, 14]) c.fillRect(cx + q, y - 40, 18, 14);
    else if (d.saved === 2) {
      c.fillStyle = '#8b7a66';
      c.beginPath();
      c.ellipse(cx, y - 46, 38, 10, 0, Math.PI, 0);
      c.fill();
    } else {
      c.strokeStyle = '#3f4a5e';
      c.lineWidth = 2;
      for (const q of [-26, -8, 10, 28]) {
        c.beginPath();
        c.moveTo(cx + q, y - 44);
        c.lineTo(cx + q, y - 10);
        c.stroke();
      }
    }
    c.fillStyle = '#2c3444';
    for (const q of [-26, 26]) {
      c.beginPath();
      c.arc(cx + q, y - 7, 8, 0, 7);
      c.fill();
    }
    c.strokeStyle = '#2c3444';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(cx + 52, y - 27);
    c.lineTo(cx + 74, y - 27);
    c.moveTo(cx + 67, y - 33);
    c.lineTo(cx + 75, y - 27);
    c.lineTo(cx + 67, y - 21);
    c.stroke();
    if (lever) {
      this.lever(c, fork - 2, y - 14);
      this.person(c, fork + 26, y - 14, '#6b48d6');
      this.tag(c, 'you', fork + 26, y - 64);
      const ox = W * 0.7;
      this.person(c, ox, 286, '#d2691e', 0.95);
      this.tag(c, 'one person', ox + 52, 270);
    } else {
      const bw = Math.min(210, W * 0.38);
      const bx = W * 0.46 - bw / 2 + 14;
      const by = 112;
      c.fillStyle = '#8d97a8';
      c.fillRect(bx, by, 10, 180 - by + 18);
      c.fillRect(bx + bw - 10, by, 10, 180 - by + 18);
      c.fillStyle = '#667188';
      const trap = d.how === 'lever';
      const mid = bx + bw * 0.64;
      if (trap) {
        c.fillRect(bx - 12, by, mid - 24 - bx + 12, 9);
        c.fillRect(mid + 24, by, bx + bw + 12 - mid - 24, 9);
        c.fillStyle = '#d99a2b';
        c.fillRect(mid - 24, by, 48, 9);
      } else c.fillRect(bx - 12, by, bw + 24, 9);
      if (d.role === 'means') {
        this.person(c, mid, by, '#d2691e', 1, true);
        this.tag(c, 'one person', trap ? mid : mid - 10, by - 52, trap ? 'center' : 'left');
        if (trap) {
          this.lever(c, bx + 22, by);
          this.person(c, bx, by, '#6b48d6');
          this.tag(c, 'you', bx, by - 52);
          this.tag(c, 'trapdoor', mid, by + 26);
        } else this.pusher(c, mid - 40, by);
      } else {
        this.person(c, mid - 14, by, '#d2691e');
        this.tag(c, 'one person', mid - 24, by - 52, 'left');
        this.pusher(c, mid - 54, by);
        this.lever(c, bx + bw - 8, by);
        this.tag(c, 'empty track', W * 0.7, 270);
      }
    }
    c.restore();
  }
  /** You, with both arms stretched out to the right */
  private pusher(c: CanvasRenderingContext2D, x: number, y: number) {
    this.person(c, x, y, '#6b48d6');
    c.strokeStyle = '#6b48d6';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x + 4, y - 23);
    c.lineTo(x + 25, y - 23);
    c.stroke();
    c.lineCap = 'butt';
    this.tag(c, 'you', x + 10, y - 52, 'right');
  }
}

if (!customElements.get('nc-lever-and-push')) customElements.define('nc-lever-and-push', LeverAndPushElement);
