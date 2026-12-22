import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, smoothstep, withAlpha } from '../shared/canvas';
import { goesIn, match, reach, slots, TRIALS, typical, wrap, type Job, type Throw, type Who } from './model';

/**
 * <nc-post-a-letter>: say how a slot is tilted, and put a card through it. For you, for D.F., and for somebody with optic ataxia.
 *
 * Attributes: preset (start | post | df | df-post | ataxia | all), who, job, lab-href.
 */
interface Preset {
  who: Who;
  job: Job;
  all?: boolean;
}
export const POST_PRESETS: Record<string, Preset> = {
  start: { who: 'you', job: 'match' },
  post: { who: 'you', job: 'post' },
  df: { who: 'df', job: 'match' },
  'df-post': { who: 'df', job: 'post' },
  ataxia: { who: 'oa', job: 'post' },
  all: { who: 'oa', job: 'match', all: true },
};
const PEOPLE: [Who, string][] = [['you', 'You'], ['df', 'D.F.'], ['oa', 'With optic ataxia']];
const JOBS: [Job, string][] = [['match', 'Show the angle'], ['post', 'Post the card']];
/** The stage */
const W = 760;
const H = 400;
const HOME = { x: 170, y: 215 };
const SLOT = { x: 560, y: 195 };
const LEN = 118;

export class PostALetterElement extends SimElement {
  private who: Who = 'you';
  private job: Job = 'match';
  private seed = 5;
  private list: number[] = slots(5);
  private done: Record<string, number[]> = {};
  private card = { x: HOME.x, y: HOME.y, a: 0 };
  private drag: 'move' | 'turn' | null = null;
  private plan: Throw = { turn: 0, dx: 0, dy: 0 };
  /** 0 to 1 while the hand goes by itself; null: it waits */
  private going: number | null = null;
  private ending: { t: number; ok: boolean } | null = null;
  private r = rng(77);
  private last = '';

  protected build(): void {
    this.html(`
      <style>
        .opts { display: flex; flex-wrap: wrap; gap: 0.3rem 1.6rem; } .c-stage { aspect-ratio: ${W} / ${H}; margin-top: 0.8rem; touch-action: pan-y; cursor: grab; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.7rem; align-items: center; } .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 1rem; margin-top: 0.9rem; align-items: start; } .say { min-height: 9.4em; margin: 0; } .c-res { aspect-ratio: 1.75; } .count { font-family: var(--font-mono); font-size: 0.88em; color: var(--text-muted); }
        @container (max-width: 700px) { .low { grid-template-columns: minmax(0, 1fr); } .say { min-height: 7em; } }
      </style>
      <div class="sim" part="sim">
        ${head('Post the letter', 'Two questions about the same slot.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="opts">${seg('who', 'Whose brain?', PEOPLE)}${seg('job', 'What to do', JOBS)}</div>
        <canvas class="c-stage" tabindex="0" role="application"></canvas>
        <div class="bar"><button type="button" class="ccw" aria-label="Turn the card left">↺ Turn</button><button type="button" class="cw" aria-label="Turn the card right">Turn ↻</button><button type="button" class="ok primary"></button><button type="button" class="rest">Do the rest for me</button><span class="count"></span></div>
        <div class="low"><div class="caption say" aria-live="polite"></div>
          <figure><canvas class="c-res" role="img"></canvas><figcaption>Each line is one card. The pictures are turned so that a perfect answer is always upright.</figcaption></figure></div>
        ${footer([['←→', 'turn the card'], ['Enter', 'answer, or post'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('who', (v) => ((this.who = v as Who), this.fresh()));
    this.onRadio('job', (v) => ((this.job = v as Job), this.fresh()));
    this.on('.ccw', 'click', () => this.turn(-3));
    this.on('.cw', 'click', () => this.turn(3));
    this.on('.ok', 'click', () => this.act());
    this.on('.rest', 'click', () => this.auto());
    this.on('.png', 'click', () => this.savePng([this.$('.c-res') as HTMLCanvasElement], 'Show it, or post it', 'post-the-letter.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ who: this.who, job: this.job }));
    const cv = this.$('.c-stage') as HTMLCanvasElement;
    const at = (e: PointerEvent): [number, number] => {
      const b = cv.getBoundingClientRect();
      return [((e.clientX - b.left) / b.width) * W, ((e.clientY - b.top) / b.height) * H];
    };
    let grab: [number, number] = [0, 0];
    cv.addEventListener('pointerdown', (e) => {
      if (this.full || this.going !== null || this.ending) return;
      const [x, y] = at(e);
      if (Math.hypot(x - this.card.x, y - this.card.y) > 110) return;
      cv.setPointerCapture(e.pointerId);
      grab = [x - this.card.x, y - this.card.y];
      this.drag = this.job === 'match' ? 'turn' : 'move';
      if (this.drag === 'turn') this.pointAt(x, y);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      const [x, y] = at(e);
      if (this.drag === 'turn') return this.pointAt(x, y);
      this.move(x - grab[0], y - grab[1]);
    });
    for (const n of ['pointerup', 'pointercancel'])
      cv.addEventListener(n, () => {
        if (this.drag === 'move' && !this.ending) this.home();
        this.drag = null;
      });
    cv.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') this.turn(-3);
      else if (e.key === 'ArrowRight') this.turn(3);
      else if (e.key === 'Enter') this.act();
      else return;
      e.preventDefault();
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const [w, j] = [this.getAttribute('who'), this.getAttribute('job')];
    if (PEOPLE.some(([k]) => k === w)) this.who = w as Who;
    if (JOBS.some(([k]) => k === j)) this.job = j as Job;
    this.fresh();
  }
  applyPreset(name: string): void {
    const p = POST_PRESETS[name] ?? POST_PRESETS.start;
    if (p.all) for (const [w] of PEOPLE) for (const [j] of JOBS) while (this.of(w, j).length < TRIALS) this.of(w, j).push(this.sample(w, j));
    this.who = p.who;
    this.job = p.job;
    this.fresh();
  }
  reset(): void {
    this.done = {};
    this.seed += 1;
    this.list = slots(this.seed);
    this.fresh();
  }
  stepOnce(): void {}

  private of(w: Who = this.who, j: Job = this.job): number[] {
    return (this.done[`${w}-${j}`] ??= []);
  }
  private get full(): boolean {
    return this.of().length >= TRIALS;
  }
  private get tilted(): number {
    return this.list[Math.min(this.of().length, TRIALS - 1)];
  }
  private sample(w: Who, j: Job): number {
    if (j === 'match') return match(w, this.r);
    const t = reach(w, this.r);
    return t.turn;
  }
  private fresh() {
    this.pause();
    this.going = null;
    this.ending = null;
    this.drag = null;
    this.last = '';
    this.next();
  }
  private next() {
    this.plan = reach(this.who, this.r);
    this.home();
    this.sync();
  }
  private home() {
    // Never start at the right answer
    this.card = { x: HOME.x, y: HOME.y, a: this.job === 'match' ? wrap(this.tilted + 40 + this.r() * 100) : 90 };
    this.render();
  }
  private pointAt(x: number, y: number) {
    this.card.a = wrap((Math.atan2(x - this.card.x, this.card.y - y) * 180) / Math.PI);
    this.render();
  }
  private turn(d: number) {
    if (this.job !== 'match' || this.full) return;
    this.card.a = wrap(this.card.a + d);
    this.render();
  }
  /** The hand turns the card on the way, without being asked */
  private move(x: number, y: number) {
    const all = Math.hypot(SLOT.x - HOME.x, SLOT.y - HOME.y);
    const p = clamp(1 - Math.hypot(SLOT.x - x, SLOT.y - y) / all, 0, 1);
    const q = smoothstep(0.1, 0.8, p);
    const goal = this.tilted + this.plan.turn;
    this.card.a = wrap(90 + wrap(goal - 90) * q);
    this.card.x = clamp(x + this.plan.dx * LEN * q, 40, W - 40);
    this.card.y = clamp(y + this.plan.dy * LEN * q, 40, H - 40);
    if (p > 0.965) this.land();
    else this.render();
  }
  private land() {
    const ok = goesIn(this.plan);
    this.drag = null;
    this.going = null;
    this.ending = { t: 0, ok };
    this.of().push(this.plan.turn);
    this.last = ok ? 'in' : 'out';
    this.sync();
    this.play();
  }
  private act() {
    if (this.full || this.ending || this.going !== null) return;
    if (this.job === 'match') {
      this.of().push(wrap(this.card.a - this.tilted));
      this.last = 'said';
      this.next();
    } else {
      if (this.reducedMotion) {
        this.move(SLOT.x, SLOT.y);
        return;
      }
      this.going = 0;
      this.play();
    }
  }
  private auto() {
    while (!this.full) this.of().push(this.sample(this.who, this.job));
    this.last = 'auto';
    this.next();
  }
  protected tick(dt: number): void {
    if (this.going !== null) {
      this.going = Math.min(1, this.going + dt / 0.9);
      const q = smoothstep(0, 1, this.going);
      this.move(HOME.x + (SLOT.x - HOME.x) * q, HOME.y + (SLOT.y - HOME.y) * q - Math.sin(q * Math.PI) * 40);
    } else if (this.ending) {
      this.ending.t += dt / 0.75;
      if (this.ending.t >= 1) {
        this.ending = null;
        this.pause();
        this.next();
      }
    } else this.pause();
  }

  private sync() {
    const { who, job } = this;
    this.setRadio('who', who);
    this.setRadio('job', job);
    const n = this.of().length;
    for (const c of ['.ccw', '.cw']) this.$(c).hidden = job === 'post';
    this.text('.ok', job === 'match' ? 'This is the angle' : 'Reach out');
    (this.$('.ok') as HTMLButtonElement).disabled = this.full;
    (this.$('.rest') as HTMLButtonElement).disabled = this.full;
    this.text('.count', `${n} of ${TRIALS}`);
    const err = typical(this.of());
    const say = (w: Who, j: Job) => this.of(w, j).length >= TRIALS;
    let s: string;
    if (this.full && PEOPLE.every(([w]) => JOBS.every(([j]) => say(w, j)))) s = '<strong>Now compare the two rows.</strong> D.F. cannot show the angle, but she can use it. With optic ataxia, it is the other way round. Two abilities that break apart in <em>both</em> directions cannot be one ability. This is a double dissociation.';
    else if (this.full && job === 'match') s = who === 'df' ? `<strong>Wrong by ${Math.round(err)} degrees on average.</strong> That is what you get by guessing. Now let the same person post the card.` : `<strong>Wrong by only ${Math.round(err)} degrees on average.</strong> ${who === 'you' ? 'Now post the card.' : 'This person sees the slot as well as you do. Now post the card.'}`;
    else if (this.full) s = who === 'oa' ? '<strong>The hand goes to the wrong place and at the wrong angle.</strong> The person can see that it is wrong, and is as surprised as you are. Did they see the slot? Let them show the angle.' : `<strong>${who === 'df' ? 'It goes in, nearly every time.' : 'No problem at all.'}</strong> Did you turn the card? No. The hand did it on the way. ${who === 'df' ? 'And its owner could not tell you the angle of the slot.' : 'You have never thought about this before.'}`;
    else if (job === 'match') s = who === 'df' ? '<strong>You are D.F. now.</strong> You can see that there is something dark, and which colour the wheel has. But no shape comes out of it. Turn the card to the angle of the slot. Just try.' : `<strong>Turn the card until it has the angle of the slot.</strong> Do not move it there. ${who === 'you' ? 'It is as easy as it looks.' : 'The part for seeing shapes is healthy in this person.'}`;
    else s = who === 'df' ? '<strong>Still D.F.</strong> You do not know the angle of the slot. Drag the card to it all the same, or press the button. Watch the hand on the way.' : who === 'oa' ? '<strong>You see the slot clearly.</strong> Now drag the card to it, or press the button.' : '<strong>Drag the card to the slot</strong>, or press the button. Do not think about the angle.';
    if (this.last === 'in') s = `<strong>In.</strong> ${s}`;
    if (this.last === 'out') s = `<strong>It does not go in.</strong> ${s}`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const cv = this.$('.c-stage');
    cv.setAttribute('aria-label', `A card and a wheel with a slot${who === 'df' ? ', which looks like a dark smudge' : ''}. ${job === 'match' ? 'Arrow keys turn the card, Enter gives the answer.' : 'Enter lets the hand reach out.'}`);
    this.$('.c-res').setAttribute('aria-label', PEOPLE.map(([w, name]) => JOBS.map(([j, what]) => (this.of(w, j).length ? `${name}, ${what.toLowerCase()}: ${this.of(w, j).length} answers, wrong by ${Math.round(typical(this.of(w, j)))} degrees on average.` : '')).join(' ')).join(' ').trim() || 'No results yet');
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-stage') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.save();
    c.scale(w / W, w / W);
    // Table and wall
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#26304a');
    g.addColorStop(1, '#1a2136');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#5a4636';
    c.fillRect(0, H - 62, W, 62);
    c.fillStyle = '#6b5442';
    c.fillRect(0, H - 62, W, 8);
    // Stand and wheel
    c.fillStyle = '#8b93a7';
    c.fillRect(SLOT.x - 9, SLOT.y + 100, 18, 105);
    roundRect(c, SLOT.x - 60, H - 72, 120, 14, 6);
    c.fill();
    c.beginPath();
    c.arc(SLOT.x, SLOT.y, 122, 0, 7);
    c.fillStyle = '#e4c04f';
    c.fill();
    c.strokeStyle = '#9b7f25';
    c.lineWidth = 5;
    c.stroke();
    const blurred = this.who === 'df';
    if (blurred) {
      // Something dark. More is not there.
      const b = c.createRadialGradient(SLOT.x, SLOT.y, 6, SLOT.x, SLOT.y, 88);
      b.addColorStop(0, 'rgba(50, 38, 10, 0.72)');
      b.addColorStop(0.55, 'rgba(50, 38, 10, 0.4)');
      b.addColorStop(1, 'rgba(50, 38, 10, 0)');
      c.fillStyle = b;
      c.beginPath();
      c.arc(SLOT.x, SLOT.y, 88, 0, 7);
      c.fill();
    } else {
      c.save();
      c.translate(SLOT.x, SLOT.y);
      c.rotate((this.tilted * Math.PI) / 180);
      c.fillStyle = '#17130a';
      roundRect(c, -11, -LEN / 2 - 6, 22, LEN + 12, 6);
      c.fill();
      c.restore();
    }
    // Hand and card
    let { x, y } = this.card;
    let shrink = 1;
    let fade = 1;
    if (this.ending) {
      if (this.ending.ok) {
        shrink = 1 - smoothstep(0, 0.6, this.ending.t);
        [x, y] = [SLOT.x, SLOT.y];
      } else {
        const t = Math.max(0, this.ending.t);
        x -= Math.sin(Math.min(1, t * 3) * Math.PI) * 14 + t * 30;
        y += t * t * 120;
        fade = 1 - smoothstep(0.6, 1, t);
      }
    }
    c.globalAlpha = fade;
    if (this.job === 'match') {
      c.strokeStyle = 'rgba(255,255,255,0.28)';
      c.setLineDash([5, 6]);
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(HOME.x, HOME.y, 82, 0, 7);
      c.stroke();
      c.setLineDash([]);
    }
    c.save();
    c.translate(x, y);
    this.drawHand(c, this.card.a);
    c.rotate((this.card.a * Math.PI) / 180);
    c.scale(Math.max(0.05, shrink), 1);
    c.fillStyle = '#f7f4ec';
    c.strokeStyle = '#59606f';
    c.lineWidth = 1.5;
    // The card is seen nearly from its edge
    roundRect(c, -8, -LEN / 2, 16, LEN, 3);
    if (shrink > 0.06) c.fill(), c.stroke();
    c.fillStyle = '#d3485a';
    if (shrink > 0.3) c.fillRect(-5, -LEN / 2 + 6, 10, 14);
    c.restore();
    // Finger and thumb in front of the card
    if (shrink > 0.3) {
      c.save();
      c.translate(x, y);
      c.rotate((this.card.a * Math.PI) / 180);
      c.fillStyle = '#d8a27c';
      c.strokeStyle = '#8f6245';
      c.lineWidth = 1.4;
      for (const m of [-1, 1]) {
        c.beginPath();
        c.ellipse(m * 13, 8, 8, 14, m * 0.15, 0, 7);
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    c.globalAlpha = 1;
    c.font = '600 17px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = '#e8ecf6';
    if (this.full) c.fillText('All eight cards are done', HOME.x + 5, 60);
    c.restore();
    this.drawResults();
  }
  private drawHand(c: CanvasRenderingContext2D, a: number) {
    // The arm comes from below on the left
    const r = (a * Math.PI) / 180;
    c.strokeStyle = '#3f6fa8';
    c.lineCap = 'round';
    c.lineWidth = 46;
    c.beginPath();
    c.moveTo(-170, 230);
    c.lineTo(-58, 78);
    c.stroke();
    c.strokeStyle = '#d8a27c';
    c.lineWidth = 34;
    c.beginPath();
    c.moveTo(-52, 70);
    c.quadraticCurveTo(-34, 44, -10 * Math.cos(r), 22);
    c.stroke();
    c.lineCap = 'butt';
  }
  private drawResults() {
    const cv = this.$('.c-res') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', accent: '--accent', bad: '--excite', line: '--border-strong' });
    c.clearRect(0, 0, w, h);
    c.font = '600 12.5px system-ui, sans-serif';
    c.textBaseline = 'middle';
    const col = (w - 14) / 3;
    const r = Math.min(col * 0.34, (h - 56) / 4.5);
    c.textAlign = 'center';
    PEOPLE.forEach(([who, name], i) => {
      const x = 7 + col * (i + 0.5) + 10;
      c.fillStyle = pal.text;
      c.fillText(who === 'oa' ? 'Optic ataxia' : name, x, 14);
      JOBS.forEach(([job], j) => {
        const y = 32 + r + j * (2 * r + 14);
        const now = who === this.who && job === this.job;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fillStyle = withAlpha(pal.text, 0.05);
        c.fill();
        c.strokeStyle = now ? pal.accent : pal.line;
        c.lineWidth = now ? 2.5 : 1;
        c.stroke();
        const e = this.of(who, job);
        c.strokeStyle = typical(e) > 15 ? pal.bad : pal.accent;
        c.lineWidth = 2;
        for (const v of e) {
          const q = (v * Math.PI) / 180;
          c.beginPath();
          c.moveTo(x - Math.sin(q) * r, y + Math.cos(q) * r);
          c.lineTo(x + Math.sin(q) * r, y - Math.cos(q) * r);
          c.stroke();
        }
      });
    });
    c.fillStyle = pal.muted;
    c.font = '600 11.5px system-ui, sans-serif';
    JOBS.forEach(([, what], j) => {
      c.save();
      c.translate(10, 32 + r + j * (2 * r + 14));
      c.rotate(-Math.PI / 2);
      c.fillText(what.split(' ')[0] === 'Show' ? 'show' : 'post', 0, 0);
      c.restore();
    });
  }
}

if (!customElements.get('nc-post-a-letter')) customElements.define('nc-post-a-letter', PostALetterElement);
