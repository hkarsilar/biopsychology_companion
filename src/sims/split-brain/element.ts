import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { PLAIN } from '../shared/brain/palette';
import { answer, CARDS, choices, compound, eyesMove, knows, reason, ROUNDS, truth, WORDS, type Answer, type Card, type Half, type Show, type Way, type Word } from './model';
import { drawCard } from './icons';

/**
 * <nc-split-brain>: flash two words beside a dot, and ask the voice and both hands what was there.
 *
 * Attributes: preset, left, right, cut, ms, present, lab-href.
 */

export const SPLIT_PRESETS: Record<string, Partial<Show> & { way?: Way; why?: boolean; quiz?: boolean }> = {
  start: { cut: false },
  healthy: { cut: false, way: 'voice' },
  voice: { way: 'voice' },
  hand: { way: 'left-hand' },
  silent: { left: 'tooth', right: null, way: 'voice' },
  why: { left: 'butter', right: 'star', way: 'left-hand', why: true },
  long: { left: 'sun', right: 'flower', ms: 800, way: 'voice' },
  quiz: { quiz: true },
};
const WAYS: [Way, string][] = [['voice', 'What did you see?'], ['left-hand', 'Point with your left hand'], ['right-hand', 'Point with your right hand']];
const COLOR: Record<Half, string> = { left: '#4fa8e8', right: '#f2a03d' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Seconds: the words are there, then the news travels, then an answer travels */
const TRAVEL = 1.5;
const ACT = 1.3;
type P = [number, number];

export class SplitBrainElement extends SimElement {
  private show: Show = { left: 'star', right: 'fish', cut: false, ms: 100 };
  private phase: 'idle' | 'flash' | 'travel' | 'known' | 'act' | 'done' = 'idle';
  private t = 0;
  private reply: Answer | null = null;
  private why = '';
  /** Answers of this trial, in order */
  private log: Answer[] = [];
  private next: { way: Way; why: boolean } | null = null;
  private quiz = false;
  private round = 0;
  private right = 0;
  private guess: Card | 'none' | null = null;
  private pic: BrainPicture | null = null;
  private brain: HTMLCanvasElement | null = null;

  protected build(): void {
    const opts = `<option value="">nothing</option>${WORDS.map((w) => `<option value="${w}">${w}</option>`).join('')}`;
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
        .c-table { aspect-ratio: 0.95; }
        .side { display: grid; gap: 0.8rem; grid-template-columns: minmax(0, 1fr); }
        .words { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; } .words label { font-size: 0.85em; color: var(--text-muted); } .words select { display: block; width: 100%; margin-top: 0.2rem; }
        .ask-row { display: grid; gap: 0.45rem; } .ask-row button { text-align: left; }
        .say { min-height: 7em; margin: 0; } .row { flex-wrap: wrap; margin-top: 0.6rem; }
        .say .row button { margin: 0; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } .say { min-height: 8em; } }
      </style>
      <div class="sim" part="sim">
        ${head('Two halves at one table', 'Two words flash up. Then ask the voice, the left hand and the right hand.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="main">
          <figure><canvas class="c-table" role="img" aria-label="A person at a table from above: a screen with a dot, twelve picture cards, two hands, and the two halves of the brain"></canvas><figcaption>The person from above, looking at the dot. Orange: from the left side to the right half. Blue: from the right side to the left half.</figcaption></figure>
          <div class="side">
            <div class="free side">
              ${seg('cut', 'Corpus callosum', [['no', 'Healthy brain'], ['yes', 'Corpus callosum cut']])}
              <div class="words"><label>Left of the dot<select class="w-left">${opts}</select></label><label>Right of the dot<select class="w-right">${opts}</select></label></div>
              ${slider('ms', 'The words stay for', 50, 1000, 50)}
              <div class="row" style="margin:0"><button type="button" class="flash primary">Flash the words</button></div>
              <div class="ask-row">${WAYS.map(([w, l]) => `<button type="button" data-way="${w}">${l}</button>`).join('')}<button type="button" class="why" hidden>Why did your left hand take that?</button></div>
            </div>
            <div class="caption say" aria-live="polite"></div>
            ${toggle('quiz', 'Predict eight answers', 'You see the words and the patient. What comes out?')}
          </div>
        </div>
        ${footer([['F', 'flash'], ['1 2 3', 'ask voice, left hand, right hand']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('cut', (v) => this.set({ cut: v === 'yes' }));
    for (const side of ['left', 'right'] as const) this.on(`.w-${side}`, 'change', (e) => this.set({ [side]: ((e.target as HTMLSelectElement).value || null) as Word | null }));
    this.onRange('ms', (v) => this.set({ ms: v }));
    this.on('.flash', 'click', () => this.flash());
    this.shadowRoot!.querySelectorAll<HTMLButtonElement>('[data-way]').forEach((b) => b.addEventListener('click', () => this.question(b.dataset.way as Way)));
    this.on('.why', 'click', () => this.explain());
    this.on('.quiz', 'change', (e) => ((e.target as HTMLInputElement).checked ? this.applyPreset('quiz') : this.applyPreset('start')));
    this.addEventListener('keydown', (e) => {
      const el = e.composedPath()[0] as HTMLElement;
      if (this.quiz || ['SELECT', 'INPUT'].includes(el.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'f' || e.key === 'F') this.flash();
      else if (['1', '2', '3'].includes(e.key)) this.question(WAYS[Number(e.key) - 1][0]);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-table') as HTMLCanvasElement], 'Two halves at one table', 'split-brain.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ left: this.show.left ?? 'none', right: this.show.right ?? 'none', cut: this.show.cut ? 1 : null, ms: this.show.ms }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const word = (n: string, old: Word | null) => {
      const v = this.getAttribute(n);
      return v === 'none' ? null : WORDS.includes(v as Word) ? (v as Word) : old;
    };
    if (['left', 'right', 'cut', 'ms'].some((n) => this.hasAttribute(n)))
      this.set({ left: word('left', this.show.left), right: word('right', this.show.right), cut: this.hasAttribute('cut'), ms: this.numAttr('ms', 50, 1000, 100) });
    void BrainPicture.load('top').then(
      (p) => {
        this.pic = p;
        this.brain = null;
        this.render();
      },
      () => undefined,
    );
  }

  applyPreset(name: string): void {
    const p = SPLIT_PRESETS[name] ?? SPLIT_PRESETS.start;
    this.quiz = !!p.quiz;
    this.round = 0;
    this.right = 0;
    this.next = null;
    if (this.quiz) return this.load();
    this.set({ left: 'star', right: 'fish', cut: true, ms: 100, ...p });
    if (p.way) {
      this.next = { way: p.way, why: !!p.why };
      this.flash();
    }
  }
  reset(): void {
    this.applyPreset(this.quiz ? 'quiz' : 'start');
  }
  stepOnce(): void {}

  private set(o: Partial<Show>) {
    const { left, right, cut, ms } = { ...this.show, ...o };
    this.show = { left, right, cut, ms };
    this.pause();
    this.next = null;
    this.phase = 'idle';
    this.reply = null;
    this.why = '';
    this.log = [];
    this.sync();
  }
  private load() {
    const r = ROUNDS[this.round];
    this.guess = null;
    this.set(r);
    this.phase = 'flash';
    this.go();
  }
  /** Run the present phase; without motion everything happens at once. */
  private go() {
    this.t = 0;
    if (this.reducedMotion) {
      while (this.phase !== 'known' && this.phase !== 'done') this.advance(false);
      if (this.next) {
        const n = this.next;
        this.next = null;
        this.question(n.way);
        if (n.why) this.explain();
      }
    } else this.play();
    this.sync();
  }
  private flash() {
    const n = this.next;
    this.set({});
    this.next = n;
    this.phase = 'flash';
    this.go();
  }
  private question(way: Way) {
    if (this.phase === 'idle') {
      this.next = { way, why: false };
      return this.flash();
    }
    if (this.phase === 'flash' || this.phase === 'travel') {
      this.next = { way, why: false };
      return;
    }
    this.why = '';
    this.reply = answer(this.show, way);
    this.log = [...this.log.filter((a) => a.way !== way), this.reply];
    this.phase = 'act';
    this.go();
  }
  private explain() {
    this.why = reason(this.show);
    this.reply = this.log.find((a) => a.way === 'left-hand') ?? null;
    this.sync();
  }
  private advance(run = true) {
    this.t = 0;
    if (this.phase === 'flash') this.phase = 'travel';
    else if (this.phase === 'travel') {
      this.phase = 'known';
      if (run) {
        this.pause();
        const n = this.next;
        this.next = null;
        if (n) {
          this.question(n.way);
          if (n.why) this.next = n;
          return;
        }
      }
    } else if (this.phase === 'act') {
      this.phase = 'done';
      if (run) {
        this.pause();
        if (this.next?.why) this.explain();
        this.next = null;
      }
    }
    if (run) this.sync();
  }
  protected tick(dt: number): void {
    this.t += dt;
    const until = this.phase === 'flash' ? 0.7 + this.show.ms / 1000 : this.phase === 'travel' ? TRAVEL : ACT;
    if (this.t >= until) this.advance();
  }

  private sync() {
    const s = this.show;
    this.$('.free').hidden = this.quiz;
    this.setChecked('quiz', this.quiz);
    this.setRadio('cut', s.cut ? 'yes' : 'no');
    (this.$('.w-left') as HTMLSelectElement).value = s.left ?? '';
    (this.$('.w-right') as HTMLSelectElement).value = s.right ?? '';
    this.setRange('ms', s.ms, `${s.ms} ms`);
    this.$('.why').hidden = !(this.log.some((a) => a.way === 'left-hand') && this.log.length > 0 && !!this.log.find((a) => a.way === 'left-hand')!.card);
    const el = this.$('.say');
    const html = this.quiz ? this.quizText() : this.story();
    if (el.innerHTML !== html) {
      el.innerHTML = html;
      el.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) =>
        b.addEventListener('click', () => {
          const r = ROUNDS[this.round];
          this.guess = b.dataset.c as Card | 'none';
          if (this.guess === truth(r)) this.right++;
          this.question(r.way);
        }),
      );
      el.querySelector('.next')?.addEventListener('click', () => {
        this.round = (this.round + 1) % ROUNDS.length;
        if (!this.round) this.right = 0;
        this.load();
      });
    }
    this.render();
  }

  /** What happened, in one or two sentences */
  private meaning(a: Answer): string {
    const s = this.show;
    const both = !s.cut || eyesMove(s);
    const other = a.half === 'left' ? s.left : s.right;
    const own = a.half === 'left' ? s.right : s.left;
    const late = s.cut && eyesMove(s) ? ' The words stayed so long that the eyes moved. So both halves have read both words, and you do not notice the cut.' : '';
    if (!s.left && !s.right) return 'There was no word to see.';
    if (a.way === 'voice') {
      if (a.guess) return `Speech sits in the left half, and that half has seen nothing. The word ${s.left} is in the right half, which cannot say it.`;
      if (both) return `The left half speaks, and it has received everything.${late}`;
      return other ? `Speech sits in the left half, and that half has read only “${own}”. No word about “${other}”.` : `Speech sits in the left half, and that half has read the word.`;
    }
    const hand = a.way === 'left-hand' ? 'left' : 'right';
    if (a.guess) return `The ${hand} hand obeys the ${a.half} half, and that half has seen nothing. It takes any card.`;
    if (both) return `Both halves know both words, so it does not matter which hand points.${late}`;
    return `The ${hand} hand obeys the ${a.half} half, and that half has read “${own}”.${other ? ` It knows nothing of “${other}”${compound(s.left, s.right) ? `, so it does not take the ${compound(s.left, s.right)}` : ''}.` : ''}`;
  }
  private story(): string {
    const { phase, reply: a } = this;
    if (phase === 'idle') return `<strong>${this.show.cut ? 'Two halves without a bridge.' : 'A healthy brain.'}</strong> Choose two words and flash them. The person looks at the dot all the time.`;
    if (phase === 'flash') return '<strong>Look at the dot.</strong>';
    if (phase === 'travel') return 'Everything on the left goes to the right half, everything on the right to the left half.';
    if (phase === 'known') return '<strong>Now ask.</strong> Who can tell you what was on the screen?';
    if (!a) return '';
    if (phase === 'act') return a.way === 'voice' ? 'The left half looks for a word…' : `The ${a.half} half moves the ${a.way === 'left-hand' ? 'left' : 'right'} hand…`;
    if (this.why) {
      const v = answer(this.show, 'voice');
      const made = a.card !== v.card && !a.guess && !v.guess && this.show.cut && !eyesMove(this.show);
      return `<strong>“${this.why}”</strong> ${made ? `The voice belongs to the left half. It has read “${v.card}” and now sees a hand on “${a.card}”. It does not know why. But it does not say so: it makes up a reason, and believes it.` : 'Nothing had to be made up here.'}`;
    }
    const lead = a.way === 'voice' ? `“${a.say}”` : a.guess ? 'A blind guess.' : `The ${a.way === 'left-hand' ? 'left' : 'right'} hand takes the ${a.card}.`;
    return `<strong>${lead}</strong> ${this.meaning(a)}`;
  }
  private quizText(): string {
    const r = ROUNDS[this.round];
    const q = { voice: 'What does the voice say?', 'left-hand': 'Which card does the left hand take?', 'right-hand': 'Which card does the right hand take?' }[r.way];
    const who = `${r.cut ? 'The bridge is cut.' : 'A healthy brain.'} The words stayed for ${r.ms} ms.`;
    if (this.guess === null)
      return `<strong>${this.round + 1} of ${ROUNDS.length}. ${q}</strong> ${who}<div class="row">${choices(r).map((c) => `<button type="button" data-c="${c}">${c === 'none' ? (r.way === 'voice' ? 'Nothing' : 'Any card') : cap(c)}</button>`).join('')}</div>`;
    if (this.phase !== 'done') return `<strong>You say: ${this.guess === 'none' ? (r.way === 'voice' ? 'nothing' : 'any card') : this.guess}.</strong> Let us see…`;
    return `<strong>${this.guess === truth(r) ? 'Right.' : 'Not this time.'}</strong> ${this.meaning(this.reply!)} <strong>${this.right} of ${this.round + 1} right.</strong><div class="row"><button type="button" class="next primary">${this.round + 1 < ROUNDS.length ? 'Next' : 'Start again'}</button></div>`;
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const cv = this.$('.c-table') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const { show: s, phase, t } = this;
    const dark = document.documentElement.dataset.theme !== 'light';
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    // The table
    ctx.fillStyle = dark ? '#2b3040' : '#e4dccb';
    ctx.beginPath();
    ctx.roundRect(w * 0.03, h * 0.235, w * 0.94, h * 0.33, w * 0.02);
    ctx.fill();
    // The screen
    const [sx, sy, sw, sh] = [w * 0.17, h * 0.025, w * 0.66, h * 0.17];
    ctx.fillStyle = '#10141f';
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, w * 0.015);
    ctx.fill();
    ctx.strokeStyle = dark ? '#59617c' : '#3b4358';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, sy + sh / 2, w * 0.007, 0, 7);
    ctx.fill();
    const on = phase === 'flash' && t > 0.6 && t < 0.6 + s.ms / 1000;
    const after = !(phase === 'idle' || (phase === 'flash' && t <= 0.6));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${w * 0.05}px ${pal.font}`;
    for (const side of ['left', 'right'] as const) {
      const word = s[side];
      const x = cx + (side === 'left' ? -1 : 1) * sw * 0.25;
      ctx.fillStyle = on ? '#ffffff' : withAlpha(side === 'left' ? COLOR.right : COLOR.left, 0.6);
      if (word && after) ctx.fillText(word.toUpperCase(), x, sy + sh / 2);
    }
    if (after && !on) {
      ctx.font = `500 ${Math.max(10, w * 0.02)}px ${pal.font}`;
      ctx.fillStyle = '#a9b1c9';
      ctx.fillText('gone', cx, sy + sh - w * 0.022);
    }
    // Cards
    const cw = w * 0.135;
    const gap = (w * 0.88 - 6 * cw) / 5;
    const spot = (i: number): P => [w * 0.06 + cw / 2 + (i % 6) * (cw + gap), h * 0.317 + Math.floor(i / 6) * h * 0.163];
    CARDS.forEach((c, i) => {
      const [x, y] = spot(i);
      ctx.fillStyle = '#fbf6ea';
      ctx.beginPath();
      ctx.roundRect(x - cw / 2, y - cw / 2, cw, cw, cw * 0.12);
      ctx.fill();
      drawCard(ctx, c, x, y, cw * 0.38);
    });

    // The person
    const by = h * 0.6;
    const bh = h * 0.385;
    const bw = bh * (this.pic?.aspect ?? 0.83);
    const skin = '#d9a184';
    ctx.fillStyle = dark ? '#4a5272' : '#7d88ad';
    ctx.beginPath();
    ctx.ellipse(cx, h * 0.985, w * 0.37, h * 0.12, 0, 0, 7);
    ctx.fill();
    const rest: Record<Half, P> = { left: [w * 0.13, h * 0.7], right: [w * 0.87, h * 0.7] };
    const reach = (way: Way) => {
      const a = this.log.find((q) => q.way === way);
      if (!a?.card) return 0;
      if (this.reply !== a || phase !== 'act') return phase === 'act' && this.reply?.way !== 'voice' ? 0 : 1;
      return clamp((t - ACT * 0.45) / (ACT * 0.5), 0, 1);
    };
    const mouth: P = [cx - bw * 0.02, by + bh * 0.02];
    for (const half of ['left', 'right'] as const) {
      const way: Way = half === 'left' ? 'left-hand' : 'right-hand';
      const a = this.log.find((q) => q.way === way);
      const k = reach(way);
      const e = k * k * (3 - 2 * k);
      const from = rest[half];
      const to = a?.card ? spot(CARDS.indexOf(a.card)) : from;
      const hx = from[0] + (to[0] - from[0]) * e;
      const hy = from[1] + (to[1] + cw * 0.42 - from[1]) * e;
      const sgn = half === 'left' ? -1 : 1;
      const [x0, y0] = [cx + sgn * w * 0.31, h * 0.955];
      const [mx, my] = [cx + sgn * w * (0.43 - 0.03 * e), h * 0.8];
      ctx.lineCap = 'round';
      ctx.strokeStyle = dark ? '#4a5272' : '#7d88ad';
      ctx.lineWidth = w * 0.06;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mx, my, hx, hy + w * 0.03);
      ctx.stroke();
      // The hand, with one finger out
      ctx.strokeStyle = skin;
      ctx.lineWidth = w * 0.016;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - sgn * w * 0.004, hy - w * 0.045);
      ctx.stroke();
      ctx.fillStyle = skin;
      ctx.beginPath();
      ctx.arc(hx, hy, w * 0.031, 0, 7);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = COLOR[half === 'left' ? 'right' : 'left'];
      ctx.stroke();
      if (a?.card && k >= 1) {
        const [x, y] = to;
        ctx.setLineDash(a.guess ? [5, 5] : []);
        ctx.beginPath();
        ctx.roundRect(x - cw / 2 - 2, y - cw / 2 - 2, cw + 4, cw + 4, cw * 0.13);
        ctx.stroke();
        ctx.setLineDash([]);
        if (a.guess) {
          ctx.fillStyle = '#1b2233';
          ctx.font = `700 ${cw * 0.3}px ${pal.font}`;
          ctx.fillText('?', x + cw * 0.36, y - cw * 0.33);
        }
      }
    }
    // The head and the brain, with each half in its own colour
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.ellipse(cx, by + bh / 2, bw * 0.57, bh * 0.545, 0, 0, 7);
    ctx.fill();
    const eyes: P[] = [[cx - bw * 0.24, by - bh * 0.005], [cx + bw * 0.24, by - bh * 0.005]];
    for (const [x, y] of eyes) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.022, w * 0.015, 0, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#2a2f3d';
      ctx.beginPath();
      ctx.arc(x, y - w * 0.007, w * 0.008, 0, 7);
      ctx.fill();
    }
    const open = s.cut ? w * 0.009 : 0;
    if (this.pic) {
      const im = this.halves();
      for (const half of ['left', 'right'] as const) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(half === 'left' ? cx - bw : cx, by - 5, bw, bh + 10);
        ctx.clip();
        ctx.drawImage(im, cx - bw / 2 + (half === 'left' ? -open : open), by, bw, bh);
        ctx.restore();
      }
    }
    // The bridge, as if you could see through the brain
    const span = bw * 0.2;
    for (let i = 0; i < 9; i++) {
      const y = by + bh * (0.33 + i * 0.045);
      ctx.strokeStyle = withAlpha('#ffffff', 0.85);
      ctx.lineWidth = 1.6;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + sgn * (s.cut ? w * 0.012 : 0), y);
        ctx.lineTo(cx + sgn * span, y);
        ctx.stroke();
      }
    }
    if (s.cut) {
      ctx.strokeStyle = '#ff5a4d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, by + bh * 0.3);
      ctx.lineTo(cx, by + bh * 0.72);
      ctx.stroke();
    }

    // News on its way
    const nest: Record<Half, P> = { left: [cx - bw * 0.27, by + bh * 0.5], right: [cx + bw * 0.27, by + bh * 0.5] };
    const pole: Record<Half, P> = { left: [cx - bw * 0.13, by + bh * 0.92], right: [cx + bw * 0.13, by + bh * 0.92] };
    const run = (pts: P[], color: string, k: number, n = 7) => {
      if (k <= 0) return;
      const len = [0];
      for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const total = len[len.length - 1];
      ctx.strokeStyle = withAlpha(color, 0.45);
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.stroke();
      for (let j = 0; j < n; j++) {
        const d = (k * 1.35 - j * 0.05) * total;
        if (d < 0 || d > total) continue;
        let i = 1;
        while (i < len.length - 1 && len[i] < d) i++;
        const f = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
        ctx.fillStyle = color;
        ctx.strokeStyle = '#1b2233';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, w * 0.0075, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
    };
    if (phase === 'travel') {
      const k = t / TRAVEL;
      const fan = (word: Word | null, fromX: number, half: Half) => {
        if (!word) return;
        for (const e of eyes) run([[fromX, sy + sh * 0.75], e, pole[half], nest[half]], COLOR[half], clamp(k / 0.72, 0, 1));
        const other: Half = half === 'left' ? 'right' : 'left';
        const x = s.cut ? cx + (half === 'left' ? -1 : 1) * w * 0.012 : nest[other][0];
        run([nest[half], [x, nest[half][1]]], COLOR[half], clamp((k - 0.68) / 0.32, 0, 1), 5);
      };
      if (eyesMove(s)) {
        for (const half of ['left', 'right'] as const) {
          fan(s.left, cx - sw * 0.25, half);
          fan(s.right, cx + sw * 0.25, half);
        }
      } else {
        fan(s.left, cx - sw * 0.25, 'right');
        fan(s.right, cx + sw * 0.25, 'left');
      }
    }
    if (phase === 'act' && this.reply) {
      const a = this.reply;
      const target: P = a.way === 'voice' ? mouth : a.way === 'left-hand' ? rest.left : rest.right;
      const mid: P[] = a.way === 'voice' ? [[cx - bw * 0.3, by + bh * 0.28]] : [[cx, by + bh * 0.99], [cx + (a.way === 'left-hand' ? -1 : 1) * w * 0.31, h * 0.95]];
      run([nest[a.half], ...mid, target], COLOR[a.half], clamp(t / (ACT * 0.6), 0, 1));
    }
    // What each half knows
    const idle = phase === 'idle' || phase === 'flash' || (phase === 'travel' && t < TRAVEL * 0.55);
    const size = Math.max(10, w * 0.0225);
    for (const half of ['left', 'right'] as const) {
      const [x, y] = nest[half];
      const k = knows(s, half);
      const joined = compound(k.left, k.right);
      const early = phase === 'travel' && t < TRAVEL * 0.95 && !eyesMove(s);
      const list: Card[] = idle ? [] : early ? ([half === 'left' ? s.right : s.left].filter(Boolean) as Card[]) : joined ? [joined] : ([...new Set([k.left, k.right])].filter(Boolean) as Card[]);
      const r = w * 0.047;
      const wide = list.length === 2 ? r * 0.75 : 0;
      ctx.fillStyle = '#fbf6ea';
      ctx.strokeStyle = COLOR[half];
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x - r - wide, y - r, (r + wide) * 2, r * 2, r);
      ctx.fill();
      ctx.stroke();
      if (!list.length) {
        ctx.fillStyle = '#8a8f9f';
        ctx.font = `700 ${r}px ${pal.font}`;
        ctx.fillText(idle ? '…' : '–', x, y);
      } else list.forEach((c, i) => drawCard(ctx, c, x + (list.length === 2 ? (i ? 1 : -1) * r * 0.82 : 0), y, r * 0.68));
      ctx.font = `600 ${size}px ${pal.font}`;
      const label = half === 'left' ? 'left half' : 'right half';
      const tw = ctx.measureText(label).width + size;
      ctx.fillStyle = COLOR[half];
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, y + r + size * 0.45, tw, size * 1.6, size * 0.6);
      ctx.fill();
      ctx.fillStyle = '#1b2233';
      ctx.fillText(label, x, y + r + size * 1.28);
    }
    ctx.font = `600 ${size}px ${pal.font}`;
    const sp: P = [cx - bw * 0.3, by + bh * 0.24];
    const tw = ctx.measureText('speech').width + size;
    ctx.fillStyle = withAlpha('#1b2233', 0.8);
    ctx.beginPath();
    ctx.roundRect(sp[0] - tw / 2, sp[1] - size * 0.8, tw, size * 1.6, size * 0.6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('speech', sp[0], sp[1] + 0.5);

    // The voice
    const speech = this.why || (this.reply?.way === 'voice' && phase === 'done' ? this.reply.say : '');
    if (speech) this.bubble(ctx, speech, [mouth[0], by - bh * 0.06], w, h, pal.font);
  }

  private bubble(ctx: CanvasRenderingContext2D, text: string, tip: P, w: number, h: number, font: string) {
    const size = clamp(w * 0.034, 13, 19);
    ctx.font = `600 ${size}px ${font}`;
    const max = w * 0.5;
    const lines: string[] = [''];
    for (const word of text.split(' ')) {
      const last = lines[lines.length - 1];
      if (last && ctx.measureText(`${last} ${word}`).width > max) lines.push(word);
      else lines[lines.length - 1] = last ? `${last} ${word}` : word;
    }
    const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + size * 1.6;
    const bh = lines.length * size * 1.3 + size * 0.9;
    // Beside the head, over the edge of the table, so that the cards stay visible
    const x = w / 2 - bw / 2;
    const y = h * 0.565 - bh;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1b2233';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, size * 0.8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 2 - size * 0.6, y + bh - 1.5);
    ctx.lineTo(tip[0], y + bh + size * 0.9);
    ctx.lineTo(w / 2 + size * 0.6, y + bh - 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b2233';
    ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, w / 2, y + size * 1.15 + i * size * 1.3));
  }

  /** The brain from above, the left half bluish and the right half orange */
  private halves(): HTMLCanvasElement {
    if (this.brain) return this.brain;
    const p = this.pic!;
    p.paint(PLAIN, () => null, 'plain');
    const c = document.createElement('canvas');
    [c.width, c.height] = [p.image.width, p.image.height];
    const x = c.getContext('2d')!;
    x.drawImage(p.image, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.globalAlpha = 0.3;
    x.fillStyle = COLOR.left;
    x.fillRect(0, 0, c.width / 2, c.height);
    x.fillStyle = COLOR.right;
    x.fillRect(c.width / 2, 0, c.width / 2, c.height);
    return (this.brain = c);
  }
}

if (!customElements.get('nc-split-brain')) customElements.define('nc-split-brain', SplitBrainElement);
