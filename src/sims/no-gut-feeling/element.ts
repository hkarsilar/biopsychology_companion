import { SimElement } from '../shared/sim-element';
import { footer, head, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { BREAK, DISHES, line, many, NORMAL, Race, RATE, type Many, type Setup } from './model';

/**
 * <nc-no-gut-feeling>: choosing a lunch, with and without the push of a feeling.
 *
 * Attributes: preset (start | numb | hasty | careful), lab-href.
 */
export const GUT_PRESETS: Record<string, Setup> = { start: NORMAL, numb: { feeling: 0, care: 0.5 }, hasty: { feeling: 0, care: 0 }, careful: { feeling: 0.7, care: 1 } };
const BINS = 12;

/** Four small dishes, drawn around the point 0, 0 and about 34 pixels wide */
const DRAW: ((c: CanvasRenderingContext2D) => void)[] = [
  (c) => {
    const tri = (y: number, colour: string, d = 0) => {
      c.fillStyle = colour;
      c.beginPath();
      c.moveTo(-16 - d, y);
      c.lineTo(16 + d, y);
      c.lineTo(16 + d, y + 6);
      c.lineTo(-16 - d, y + 6);
      c.closePath();
      c.fill();
    };
    tri(6, '#c98f4e');
    tri(1, '#6aa84f', 1.5);
    tri(-3, '#f3c13a', 1);
    c.fillStyle = '#d9a15f';
    c.beginPath();
    c.moveTo(-16, -3);
    c.quadraticCurveTo(-15, -13, 0, -13);
    c.quadraticCurveTo(15, -13, 16, -3);
    c.fill();
  },
  (c) => {
    c.strokeStyle = '#b9c4d6';
    c.lineWidth = 2;
    for (const x of [-7, 0, 7]) {
      c.beginPath();
      c.moveTo(x, -7);
      c.quadraticCurveTo(x + 4, -11, x, -15);
      c.stroke();
    }
    c.fillStyle = '#c0563f';
    c.beginPath();
    c.arc(0, -3, 17, 0, Math.PI);
    c.fill();
    c.fillStyle = '#f0b65a';
    c.beginPath();
    c.ellipse(0, -3, 17, 4, 0, 0, 7);
    c.fill();
    c.strokeStyle = '#fff1c9';
    c.lineWidth = 1.6;
    for (const y of [-4.5, -2.5]) {
      c.beginPath();
      c.moveTo(-11, y);
      c.bezierCurveTo(-5, y - 3, 3, y + 4, 11, y);
      c.stroke();
    }
  },
  (c) => {
    c.fillStyle = '#5fae57';
    for (const [x, y, r] of [[-9, -6, 6], [0, -9, 7], [9, -6, 6]]) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
    c.fillStyle = '#d8483e';
    c.beginPath();
    c.arc(4, -6, 4, 0, 7);
    c.arc(-6, -4, 3.4, 0, 7);
    c.fill();
    c.fillStyle = '#e9e2d0';
    c.beginPath();
    c.arc(0, -3, 17, 0, Math.PI);
    c.fill();
    c.strokeStyle = '#a99f86';
    c.lineWidth = 1.2;
    c.stroke();
  },
  (c) => {
    for (const [y, k] of [[8, '#c98a3c'], [3, '#d99a48'], [-2, '#e6ab58']] as const) {
      c.fillStyle = '#8b5a20';
      c.beginPath();
      c.ellipse(0, y + 1.5, 17, 5.5, 0, 0, 7);
      c.fill();
      c.fillStyle = k;
      c.beginPath();
      c.ellipse(0, y, 17, 5.2, 0, 0, 7);
      c.fill();
    }
    c.fillStyle = '#7d3f1d';
    c.beginPath();
    c.ellipse(1, -3, 10, 2.8, 0, 0, 7);
    c.fill();
    c.fillStyle = '#ffe98f';
    c.fillRect(-3, -7, 7, 5);
  },
];

export class NoGutFeelingElement extends SimElement {
  private s: Setup = { ...NORMAL };
  private seed = 40;
  private race = new Race(this.s, rng(40));
  private lots: Many = many(this.s, rng(9));
  private carry = 0;
  private speed = 3;
  private wait = 0;
  private place = DISHES.map(() => 0);

  protected build(): void {
    this.html(`
      <style>
        .c-race { height: 290px; border: 0; background: none; border-radius: 0; } .c-lots { height: 200px; border: 0; background: none; border-radius: 0; } .now { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.2rem 1.4rem; margin: 0.2rem 0 0.4rem; } .now b { font-variant-numeric: tabular-nums; } .two { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 1.2rem; align-items: start; margin-top: 0.8rem; } .two h4 { margin: 0 0 0.3rem; font-size: 0.95rem; } .key { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; margin: 0.2rem 0 0; font-size: 0.88em; } .key i { display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; margin-right: 0.35em; vertical-align: -0.05em; } .say { margin: 0.8rem 0 0; min-height: 5.6em; } .say p { margin: 0 0 0.4rem; }
        @container (max-width: 640px) { .two { grid-template-columns: minmax(0, 1fr); } .c-race { height: 330px; } .say { min-height: 9em; } }
      </style>
      <div class="sim" part="sim">
        ${head('No gut feeling', 'Four dishes, one hungry student, and a lunch break of one minute', transport({ step: 'To the end', reset: 'Next lunch', speeds: [[1, '1×'], [3, '3×'], [10, '10×']] }))}
        <div class="now"><span>Thinking about: <b class="look"></b></span><span>Time: <b class="clock"></b></span></div>
        <canvas class="c-race" role="img"></canvas>
        <div class="two"><div><h4>The same choice on 300 days</h4><canvas class="c-lots" role="img"></canvas><p class="key"><span><i style="background:var(--accent)"></i>the favourite</span><span><i style="background:#8894aa"></i>another dish</span><span><i style="background:#e2654d"></i>no lunch at all</span></p></div>
        <div>${slider('feeling', 'How loud is the feeling?', 0, 100, 5)}${slider('care', 'How sure do you want to be?', 0, 100, 5)}<div class="caption say" aria-live="polite"></div></div></div>
        ${footer([['Space', 'play or pause'], ['S', 'to the end'], ['R', 'next lunch']])}
      </div>`);
    this.wireTransport();
    (this.$('.speed') as HTMLSelectElement).value = '3';
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.onRange('feeling', (v) => this.change({ ...this.s, feeling: v / 100 }));
    this.onRange('care', (v) => this.change({ ...this.s, care: v / 100 }));
    this.on('.png', 'click', () => this.savePng([this.$('.c-race') as HTMLCanvasElement, this.$('.c-lots') as HTMLCanvasElement], 'No gut feeling', 'no-gut-feeling.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ feeling: Math.round(this.s.feeling * 100), care: Math.round(this.s.care * 100) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('feeling') || this.hasAttribute('care')) {
      this.change({ feeling: this.numAttr('feeling', 0, 100, 70) / 100, care: this.numAttr('care', 0, 100, 50) / 100 });
    }
  }
  applyPreset(name: string): void {
    this.s = { ...(GUT_PRESETS[name] ?? NORMAL) };
    this.lots = many(this.s, rng(9));
    this.next();
  }
  reset(): void {
    this.next();
  }
  stepOnce(): void {
    if (this.done) this.next();
    while (!this.done) this.race.step();
    this.place = this.targets();
    this.sync();
  }
  play(): void {
    if (this.done) this.next();
    super.play();
  }
  private get done(): boolean {
    return this.race.winner !== null || this.race.late;
  }
  private next() {
    this.seed += 7;
    this.race = new Race(this.s, rng(this.seed * 3571));
    this.carry = 0;
    this.place = DISHES.map(() => 0);
    this.sync();
  }
  private change(s: Setup) {
    this.s = s;
    clearTimeout(this.wait);
    // Three hundred lunches take a moment to work out, so wait until the slider rests
    this.wait = window.setTimeout(() => {
      this.lots = many(this.s, rng(9));
      this.sync();
    }, 90);
    this.next();
  }
  protected tick(dt: number): void {
    this.carry += dt * this.speed * RATE;
    while (this.carry >= 1 && !this.done) {
      this.carry -= 1;
      this.race.step();
    }
    const goal = this.targets();
    this.place = this.place.map((p, i) => p + (goal[i] - p) * Math.min(1, dt * 14));
    if (this.done) {
      this.place = goal;
      this.pause();
      this.sync();
      return;
    }
    this.live();
  }
  /** How far each dish is ahead of the second best */
  private targets(): number[] {
    const second = [...this.race.sums].sort((a, b) => b - a)[1];
    return this.race.sums.map((v) => v - second);
  }
  private live() {
    const { look, time, late, winner } = this.race;
    this.text('.look', winner !== null ? 'nothing any more' : late ? 'still everything' : time === 0 ? 'nothing yet' : `${DISHES[look.dish].name.toLowerCase()}, ${DISHES[look.dish].facts[look.fact]}`);
    this.text('.clock', `${time.toFixed(1)} s of ${BREAK} s`);
  }
  private words(): string {
    const m = this.lots;
    const pc = (v: number) => `${Math.round(v * 100)}%`;
    const now = this.race.winner !== null ? `<p><strong>${DISHES[this.race.winner].name}, after ${Math.round(this.race.time)} seconds.</strong> ${this.race.winner === 1 ? 'The favourite.' : 'The favourite was the noodle soup.'}</p>` : this.race.late ? '<p><strong>No lunch.</strong> The break is over, and there is still something to think about.</p>' : '';
    const days = `On 300 days: ${pc(m.favourite)} noodle soup, the favourite${m.never > 0.005 ? `, and on ${pc(m.never)} of the days no lunch at all` : ''}. A typical choice takes ${m.never > 0.5 ? 'longer than the break' : `${Math.round(m.middle)} seconds`}.`;
    const { feeling, care } = this.s;
    const why =
      feeling < 0.1
        ? care < 0.15
          ? 'Being quick saves the lunch break. But without a feeling, it is like throwing dice.'
          : 'Every dish has something for it and something against it. The facts alone go round in circles.'
        : care > 0.85
          ? 'Even with a clear feeling: if you want to be completely sure, you can sit there for a long time.'
          : feeling < 0.45
            ? 'A quiet feeling still helps. It pushes in the same direction all the time, and facts do not.'
            : 'The feeling is a small push, always in the same direction. That is enough to end the thinking.';
    return `${now}<p>${days}</p><p>${why}</p>`;
  }
  private sync() {
    this.setRange('feeling', Math.round(this.s.feeling * 100), this.s.feeling === 0 ? 'silent' : `${Math.round(this.s.feeling * 100)}%`);
    this.setRange('care', Math.round(this.s.care * 100), `${Math.round(this.s.care * 100)}%`);
    this.live();
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-race').setAttribute('aria-label', this.race.winner !== null ? `Decided: ${DISHES[this.race.winner].name} after ${Math.round(this.race.time)} seconds.` : this.race.late ? 'No decision within one minute.' : 'Four dishes on four tracks. The first one that is far enough ahead of the others wins.');
    this.$('.c-lots').setAttribute('aria-label', `Three hundred choices: favourite ${Math.round(this.lots.favourite * 100)} percent, no decision ${Math.round(this.lots.never * 100)} percent, middle time ${Math.round(this.lots.middle)} seconds.`);
    this.render();
  }

  protected render(): void {
    this.drawRace();
    this.drawLots();
  }
  private drawRace() {
    const cv = this.$('.c-race') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', strong: '--border-strong', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const small = w < 520;
    const left = small ? 6 : 150;
    const top = 26;
    const lane = (h - top - 6) / 4;
    const zero = left + (w - left) * (small ? 0.42 : 0.36);
    const unit = ((w - 26 - zero) / line({ feeling: 1, care: 1 })) * 0.98;
    const goal = zero + line(this.s) * unit;
    c.fillStyle = withAlpha(pal.accent, 0.1);
    c.fillRect(zero, top, goal - zero, h - top - 4);
    c.strokeStyle = pal.muted;
    c.setLineDash([4, 5]);
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(zero, top);
    c.lineTo(zero, h - 4);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = pal.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(goal, top);
    c.lineTo(goal, h - 4);
    c.stroke();
    c.font = '12px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.textAlign = 'right';
    c.fillText('second best', zero - 5, 14);
    c.fillStyle = pal.text;
    c.font = '600 12px system-ui, sans-serif';
    const end = 'far enough ahead';
    c.textAlign = goal + c.measureText(end).width / 2 > w - 2 ? 'right' : 'center';
    c.fillText(end, c.textAlign === 'right' ? w - 2 : Math.max(goal, zero + c.measureText(end).width / 2 + 4), 14);
    const { look, winner, time } = this.race;
    DISHES.forEach((d, i) => {
      const y0 = top + i * lane;
      const y = y0 + lane * (small ? 0.64 : 0.5);
      if (time > 0 && winner === null && look.dish === i && !this.race.late) {
        c.fillStyle = withAlpha(pal.text, 0.07);
        c.fillRect(0, y0 + 2, w, lane - 4);
      }
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(left, y + 15);
      c.lineTo(w - 4, y + 15);
      c.stroke();
      c.textAlign = 'left';
      c.fillStyle = pal.text;
      c.font = `${winner === i ? 700 : 600} 14px system-ui, sans-serif`;
      c.fillText(d.name, 6, small ? y0 + 16 : y - 2);
      if (!small) {
        c.font = '12px system-ui, sans-serif';
        c.fillStyle = pal.muted;
        c.fillText(i === 1 ? 'the favourite' : `liked ${d.liked > 0.55 ? 'a bit' : 'less'}`, 6, y + 15);
      }
      const x = Math.max(left + 18, Math.min(w - 20, zero + this.place[i] * unit));
      // The feeling: a glow behind the dish, as strong as the push
      const push = this.s.feeling * Math.max(0, d.liked - 0.6);
      if (push > 0.01) {
        const g = c.createRadialGradient(x, y, 4, x, y, 34);
        g.addColorStop(0, `rgba(255, 120, 150, ${Math.min(0.95, 0.25 + push * 2.4)})`);
        g.addColorStop(1, 'rgba(255, 120, 150, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, 34, 0, 7);
        c.fill();
        this.heart(c, x + 21, y - 13, 5 + push * 14);
      }
      c.save();
      c.translate(x, y);
      if (winner === i) c.scale(1.25, 1.25);
      DRAW[i](c);
      c.restore();
    });
    c.textAlign = 'left';
  }
  private heart(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    c.fillStyle = '#ff6f91';
    c.beginPath();
    c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.7, y - r, x, y - r * 0.35);
    c.bezierCurveTo(x + r * 0.7, y - r, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
    c.fill();
  }
  private drawLots() {
    const cv = this.$('.c-lots') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const m = this.lots;
    const step = BREAK / BINS;
    const fav = Array.from({ length: BINS }, () => 0);
    const other = [...fav];
    m.times.forEach((t, i) => {
      if (m.picks[i] === null) return;
      (m.picks[i] === 1 ? fav : other)[Math.min(BINS - 1, Math.floor(t / step))]++;
    });
    const never = Math.round(m.never * m.times.length);
    const most = Math.max(60, never, ...fav.map((v, i) => v + other[i]));
    const bottom = h - 34;
    const bar = (w - 8) / (BINS + 1.6);
    const H = (v: number) => (v / most) * (bottom - 16);
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    fav.forEach((v, i) => {
      const x = 4 + i * bar;
      c.fillStyle = '#8894aa';
      c.fillRect(x + 1.5, bottom - H(v + other[i]), bar - 3, H(other[i]));
      c.fillStyle = pal.accent;
      c.fillRect(x + 1.5, bottom - H(v), bar - 3, H(v));
    });
    const xn = 4 + (BINS + 0.6) * bar;
    c.fillStyle = '#e2654d';
    c.fillRect(xn + 1.5, bottom - H(never), bar - 3, H(never));
    if (never) {
      c.fillStyle = pal.text;
      c.fillText(String(never), xn + bar / 2, bottom - H(never) - 4);
    }
    c.strokeStyle = pal.muted;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(4, bottom + 0.5);
    c.lineTo(4 + BINS * bar, bottom + 0.5);
    c.moveTo(xn, bottom + 0.5);
    c.lineTo(xn + bar, bottom + 0.5);
    c.stroke();
    c.fillStyle = pal.muted;
    for (const t of w < 420 ? [0, 20, 40] : [0, 20, 40, 60]) c.fillText(String(t), Math.max(8, 4 + (t / step) * bar), bottom + 15);
    c.fillText('seconds until the decision', 4 + (BINS * bar) / 2, h - 4);
    c.textAlign = 'right';
    c.fillText('never', w - 1, bottom + 15);
    // Where today's lunch stands
    if (this.race.time > 0) {
      const x = 4 + Math.min(BINS, this.race.time / step) * bar;
      c.strokeStyle = pal.text;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 14);
      c.lineTo(x, bottom);
      c.stroke();
      c.textAlign = x < 30 ? 'left' : x > w - 60 ? 'right' : 'center';
      c.fillStyle = pal.text;
      c.fillText('today', x < 30 ? 2 : x, 10);
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-no-gut-feeling')) customElements.define('nc-no-gut-feeling', NoGutFeelingElement);
