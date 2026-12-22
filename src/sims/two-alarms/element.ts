import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BODY_H, BODY_W, drawStressBody, HORMONE } from '../shared/stress-body';
import { LANES, level, LOG_MAX, PEAK, say, seconds, TICKS, verdict, WHAT_IF, type Lane, type WhatIf } from './model';

/**
 * <nc-two-alarms>: when does what happen after a fright? First guess, then watch the body on a logarithmic clock.
 *
 * Attributes: preset (start | watch | nerve | pituitary | blocker), lab-href.
 */
export const ALARM_PRESETS = ['start', 'watch', 'nerve', 'pituitary', 'blocker'];
const COLOUR: Record<Lane, string> = { heart: '#e0253c', adrenaline: HORMONE.adrenaline, acth: HORMONE.acth, cortisol: HORMONE.cortisol, genes: '#3f8f70' };
const ROW = 78;
const PAD = 12;
/** Seconds on the wall for one step of ten in time */
const DECADE = 4.2;

export class TwoAlarmsElement extends SimElement {
  private shown = false;
  private what: WhatIf = 'normal';
  private log = 0;
  private wall = 0;
  private placed = new Set<Lane>();
  private guess: Record<Lane, number> = { heart: 2.3, adrenaline: 2.3, acth: 2.3, cortisol: 2.3, genes: 2.3 };

  protected build(): void {
    this.html(`
      <style>
        .cols { display: grid; grid-template-columns: minmax(0, 0.62fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .c-body { aspect-ratio: ${BODY_W} / ${BODY_H}; border-radius: 12px; } .lanes { position: relative; } .c-lanes { height: ${LANES.length * ROW + 26}px; border: 0; background: none; border-radius: 0; } .over { position: absolute; inset: 0; } .lane { position: absolute; left: 0; right: 0; height: ${ROW}px; } .lane label { display: flex; justify-content: space-between; gap: 0.6rem; font-size: 0.86em; line-height: 1.3; padding-top: 3px; } .lane label span:first-child { font-weight: 600; } .lane output { color: var(--text-muted); white-space: nowrap; }
        input[type='range'].g, input[type='range'].when { -webkit-appearance: none; appearance: none; width: 100%; height: 24px; background: none; margin: 0; } .g { position: absolute; left: 0; bottom: 0; } .g::-webkit-slider-runnable-track, .when::-webkit-slider-runnable-track { height: 24px; background: none; border: 0; } .g::-moz-range-track, .when::-moz-range-track { height: 24px; background: none; border: 0; } .g::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin: 0; border-radius: 50%; border: 4px solid var(--surface); background: var(--c); box-shadow: 0 0 0 1.5px var(--c); cursor: grab; } .g::-moz-range-thumb { box-sizing: border-box; width: 24px; height: 24px; border-radius: 50%; border: 4px solid var(--surface); background: var(--c); box-shadow: 0 0 0 1.5px var(--c); cursor: grab; } .g:disabled { opacity: 1; cursor: default; } .g:disabled::-webkit-slider-thumb { background: var(--surface); cursor: default; } .g:disabled::-moz-range-thumb { background: var(--surface); cursor: default; }
        .when::-webkit-slider-runnable-track { height: 6px; border-radius: 3px; background: var(--border-strong); } .when::-moz-range-track { height: 6px; border-radius: 3px; background: var(--border-strong); } .when::-webkit-slider-thumb { -webkit-appearance: none; width: 24px; height: 24px; margin-top: -9px; border-radius: 50%; border: 0; background: var(--accent); cursor: grab; } .when::-moz-range-thumb { box-sizing: border-box; width: 24px; height: 24px; border-radius: 50%; border: 0; background: var(--accent); cursor: grab; } .time { margin-top: 0.3rem; } .time label { display: flex; justify-content: space-between; font-size: 0.88em; color: var(--text-muted); } .time output { font-weight: 700; color: var(--text); font-size: 1.15em; }
        .say { min-height: 6.2em; margin: 0.8rem 0 0; } .say p { margin: 0 0 0.45rem; } .if { margin-top: 0.8rem; } .if > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        @container (max-width: 640px) { .cols { grid-template-columns: minmax(0, 1fr); } .c-body { max-width: 300px; margin: 0 auto; } .right { order: -1; } }
      </style>
      <div class="sim" part="sim">
        ${head('Two alarms, one clock', 'A dog barks right behind you. What happens when?', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="show" type="button">Show the answer</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="cols">
          <canvas class="c-body" role="img"></canvas>
          <div class="right">
            <div class="lanes"><canvas class="c-lanes" aria-hidden="true"></canvas><div class="over">${LANES.map(
              ([l, n], i) =>
                `<div class="lane" style="top:${i * ROW}px;--c:${COLOUR[l]}"><label for="g-${l}"><span>${n}</span><output class="t-${l}"></output></label><input id="g-${l}" class="g g-${l}" type="range" min="0" max="${LOG_MAX}" step="0.01" /></div>`,
            ).join('')}</div></div>
            <div class="time" hidden><label for="when"><span>Time since the bark</span><output class="o-when"></output></label><input id="when" class="when" type="range" min="0" max="${LOG_MAX}" step="0.01" /></div>
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        <div class="if" hidden><span>What if…</span>${seg('if', 'What if', WHAT_IF)}</div>
        ${footer([['Space', 'play or pause'], ['A', 'show the answer'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ a: () => this.show() });
    for (const [l] of LANES)
      this.on(`.g-${l}`, 'input', (e) => {
        this.guess[l] = Number((e.target as HTMLInputElement).value);
        this.placed.add(l);
        this.sync();
      });
    this.on('.show', 'click', () => this.show());
    this.on('.when', 'input', (e) => {
      const v = Number((e.target as HTMLInputElement).value);
      this.pause();
      this.log = v;
      this.sync();
    });
    this.onRadio('if', (v) => {
      this.what = v as WhatIf;
      this.log = 0;
      this.sync();
      if (!this.reducedMotion) this.play();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-body') as HTMLCanvasElement, this.$('.c-lanes') as HTMLCanvasElement], 'Two alarms, one clock', 'two-alarms.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.what !== 'normal' ? this.what : this.shown ? 'watch' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.pause();
    this.what = name === 'nerve' || name === 'pituitary' || name === 'blocker' ? name : 'normal';
    this.shown = name !== 'start';
    this.log = 0;
    if (!this.shown) {
      this.placed.clear();
      for (const [l] of LANES) this.guess[l] = 2.3;
    }
    this.sync();
    if (this.shown && !this.reducedMotion) this.play();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {
    this.log = Math.min(LOG_MAX, this.log + 0.25);
    this.sync();
  }
  private show() {
    if (this.shown) return;
    this.shown = true;
    this.log = 0;
    this.sync();
    if (!this.reducedMotion) this.play();
  }
  protected onPlayState(): void {
    if (this.playing && !this.shown) {
      this.shown = true;
      this.log = 0;
    }
    if (this.playing && this.log >= LOG_MAX) this.log = 0;
    super.onPlayState();
    this.sync();
  }
  protected tick(dt: number): void {
    this.wall += dt;
    const old = this.stage();
    this.log = Math.min(LOG_MAX, this.log + dt / DECADE);
    if (this.log >= LOG_MAX) this.pause();
    else if (old !== this.stage()) this.sync();
    else {
      this.setRange('when', this.log, say(seconds(this.log)));
      this.render();
    }
  }
  /** Which part of the story we are in, 0 to 5 */
  private stage(): number {
    const t = seconds(this.log);
    return [2, 12, 240, 960, 5400].filter((q) => t >= q).length;
  }
  private words(): string {
    if (!this.shown) return '<p><strong>Your guess first.</strong> Pull each dot to the time at which this is <em>strongest</em>. The first step of the axis is one second long, and the last one is most of a day.</p><p>Then press “Show the answer”.</p>';
    const w = this.what;
    const s = this.stage();
    const say2 = {
      normal: [
        'The bark has reached the brain. Nothing in the body has changed yet.',
        '<strong>The nerves are first.</strong> They need no blood at all: a message runs down the spinal cord, and one or two beats later, the heart is faster.',
        '<strong>Now the first hormone.</strong> The same nerves end in the middle of the adrenal glands. These pour adrenaline into the blood, and the whole body hears it.',
        '<strong>The second alarm is on its way.</strong> The hypothalamus has called the pituitary gland, and the pituitary gland sends ACTH down with the blood. Your heart is nearly calm again.',
        '<strong>Now the cortisol arrives.</strong> The bark was half an hour ago, and the dog is asleep. Cortisol brings sugar into the blood, for a fight that is already over.',
        '<strong>And the long echo.</strong> Cortisol has gone into the cells and has changed which genes they read. Memory, immune system and stomach still feel the bark after hours.',
      ],
      nerve: ['The bark has reached the brain.', 'The nerve to the heart is still there, so the heart is faster.', '<strong>No adrenaline.</strong> The adrenal glands never get the message through the nerves. The heart calms down a bit earlier.', 'But the second alarm does not need these nerves. ACTH travels in the blood.', '<strong>The cortisol comes as always.</strong> One gland, two alarms: the outside listens to the blood, the inside listens to a nerve.', 'And the long echo is there too.'],
      pituitary: ['The bark has reached the brain.', 'The heart is faster, as always.', 'And there is adrenaline, as always.', '<strong>But here is a gap.</strong> The hypothalamus calls, and the pituitary gland does not pass the message on.', '<strong>No ACTH, so no cortisol.</strong> The outside of the adrenal glands is healthy, but nobody asks it for anything.', 'No long echo either. This person can jump like you, but gets into trouble with a long illness or an operation.'],
      blocker: ['The bark has reached the brain.', '<strong>The heart hardly moves.</strong> The nerve sends its message, but the receptors on the heart are closed. This is a beta blocker.', 'The adrenaline is there, as much as always. It only finds closed doors.', 'The second alarm does not notice the tablet.', 'So the cortisol comes too.', 'Some musicians take such tablets against shaking hands. The fear itself stays.'],
    }[w][s];
    const good = LANES.filter(([l]) => this.placed.has(l) && verdict(seconds(this.guess[l]), PEAK[l]).good).length;
    const own = w === 'normal' && this.log >= LOG_MAX && this.placed.size ? `<p><strong>Your guesses:</strong> ${good} of 5 very close.</p>` : '';
    return `<p>${say2}</p>${own}`;
  }
  private sync() {
    const t = seconds(this.log);
    (this.$('.time') as HTMLElement).hidden = (this.$('.if') as HTMLElement).hidden = !this.shown;
    (this.$('.show') as HTMLElement).style.display = this.shown ? 'none' : '';
    this.setRadio('if', this.what);
    this.setRange('when', this.log, say(t));
    this.$('.when').setAttribute('aria-valuetext', say(t));
    for (const [l] of LANES) {
      const g = this.$(`.g-${l}`) as HTMLInputElement;
      if (Number(g.value) !== this.guess[l]) g.value = String(this.guess[l]);
      g.disabled = this.shown;
      g.setAttribute('aria-valuetext', say(seconds(this.guess[l])));
      const touched = this.placed.has(l);
      g.style.visibility = this.shown && !touched ? 'hidden' : '';
      const gone = level(l, PEAK[l], this.what) < 0.2;
      this.text(`.t-${l}`, !this.shown ? (touched ? say(seconds(this.guess[l])) : 'when?') : gone ? 'missing' : `${say(PEAK[l])}${touched ? `, you were ${verdict(seconds(this.guess[l]), PEAK[l]).text}` : ''}`);
    }
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const v = (l: Lane) => (this.shown ? level(l, t, this.what) : 0);
    this.$('.c-body').setAttribute('aria-label', this.shown ? `A body ${say(t)} after the bark. ${LANES.map(([l, n]) => `${n}: ${Math.round(v(l) * 100)} percent`).join('. ')}.` : 'A body at rest: the brain with hypothalamus and pituitary gland, the spinal cord, the heart, and the adrenal glands on top of the kidneys.');
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / BODY_W;
    const t = seconds(this.log);
    const v = (l: Lane) => (this.shown && this.log > 0 ? level(l, t, this.what) : 0);
    const alarm = this.shown && this.log > 0 ? Math.exp(-t / 400) : 0;
    c.save();
    c.scale(z, z);
    drawStressBody(
      c,
      {
        alarm,
        nerve: alarm * Math.exp(-t / 90),
        adrenaline: v('adrenaline'),
        crh: this.shown && this.log > 0 ? level('acth', t * 1.6) : 0,
        acth: v('acth'),
        cortisol: v('cortisol'),
        genes: v('genes'),
        heart: 65 + 50 * v('heart'),
        broken: this.what === 'pituitary' ? 'pituitary' : null,
        labels: { hypothalamus: 'hypothalamus', pituitary: 'pituitary|gland', cord: 'nerves', heart: 'heart', medulla: 'adrenal|gland', cell: 'a cell' },
      },
      this.wall,
      Math.max(13.5, 11.5 / z),
    );
    if (this.what === 'nerve') {
      c.strokeStyle = '#d1002c';
      c.lineWidth = 4;
      for (const x of [176, 224])
        for (const d of [-6, 6]) {
          c.beginPath();
          c.moveTo(x - d, 256);
          c.lineTo(x + d, 270);
          c.stroke();
        }
    }
    if (this.what === 'blocker') {
      c.strokeStyle = '#d1002c';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(226, 200, 27, 0, 7);
      c.stroke();
    }
    c.restore();
    this.lanes();
  }
  private lanes() {
    const cv = this.$('.c-lanes') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', border: '--border', text: '--text', accent: '--accent' });
    const X = (log: number) => PAD + (log / LOG_MAX) * (w - 2 * PAD);
    c.clearRect(0, 0, w, h);
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    const bottom = LANES.length * ROW;
    for (const [s, name] of TICKS) {
      const x = X(Math.log10(s));
      c.strokeStyle = withAlpha(pal.muted, 0.28);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x, 22);
      c.lineTo(x, bottom);
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = s === 1 ? 'left' : 'center';
      c.fillText(name, s === 1 ? 2 : x, bottom + 17);
    }
    LANES.forEach(([l], i) => {
      const y = i * ROW + ROW - 12;
      const col = COLOUR[l];
      c.strokeStyle = pal.border;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(PAD, y);
      c.lineTo(w - PAD, y);
      c.stroke();
      if (!this.shown) return;
      const path = (to: number) => {
        c.beginPath();
        c.moveTo(X(0), y);
        for (let q = 0; q <= to + 1e-6; q += 0.02) c.lineTo(X(q), y - 40 * level(l, seconds(q), this.what));
      };
      path(LOG_MAX);
      c.strokeStyle = withAlpha(col, 0.45);
      c.lineWidth = 1.5;
      c.stroke();
      path(this.log);
      c.lineTo(X(this.log), y);
      c.closePath();
      c.fillStyle = withAlpha(col, 0.5);
      c.fill();
    });
    if (this.shown) {
      c.strokeStyle = pal.accent;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(X(this.log), 22);
      c.lineTo(X(this.log), bottom);
      c.stroke();
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-two-alarms')) customElements.define('nc-two-alarms', TwoAlarmsElement);
