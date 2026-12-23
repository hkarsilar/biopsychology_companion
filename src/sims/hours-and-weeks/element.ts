import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { click } from '../shared/audio';
import { soundOn } from '../shared/settings';
import { course, DAYS, diary, HOURS, PLANS, takes, type Hour, type Plan } from './model';

/**
 * <nc-hours-and-weeks>: one serotonin cell and one tablet a day, seen through the first day and through ten weeks.
 *
 * Attributes: preset (start | day | two | sudden | sometimes | brake), lab-href.
 */
type View = 'weeks' | 'day';
export const WEEKS_PRESETS: Record<string, { plan: Plan; view: View; free?: boolean }> = {
  start: { plan: 'daily', view: 'weeks' },
  day: { plan: 'daily', view: 'day' },
  two: { plan: 'two', view: 'weeks' },
  sudden: { plan: 'sudden', view: 'weeks' },
  sometimes: { plan: 'sometimes', view: 'weeks' },
  brake: { plan: 'daily', view: 'weeks', free: true },
};
const [WIDTH, HEIGHT] = [720, 262];
const [TW, TH] = [380, 480];
const [TABLET, FIRE, SERO, SIDE, MOOD] = ['#e08a2e', '#3d8fd1', '#9a78f0', '#dc5a6a', '#2fa58a'];
const START = 28;

export class HoursAndWeeksElement extends SimElement {
  private plan: Plan = 'daily';
  private view: View = 'weeks';
  private free = false;
  private at = 0;
  private hours: Hour[] = [];
  private bare: Hour[] = course('none');
  private days: number[] = [];
  /** The reader's own guess of the mood after 2, 4, 6, 8 and 10 weeks */
  private guess = [START, START, START, START, START];
  private grip = 0;
  private held = false;
  private beat = 0;

  protected build(): void {
    this.html(`
      <style>
        .c-cell { aspect-ratio: ${WIDTH} / ${HEIGHT}; } .c-plot { height: 400px; border: 0; background: none; border-radius: 0; margin-top: 0.5rem; touch-action: pan-y; cursor: crosshair; } .pick { display: flex; flex-wrap: wrap; gap: 0.5rem 1.6rem; margin-bottom: 0.7rem; } .pick span.l { display: block; font-size: 0.85em; color: var(--text-muted); } .legend { margin: 0.45rem 0 0; } .legend i.cap { background: ${TABLET}; border-radius: 3px; } .legend i.ser { background: ${SERO}; border-radius: 50%; } .legend i.brk { background: ${SIDE}; } .say { margin: 0.7rem 0 0; min-height: 6.2em; } .say p { margin: 0 0 0.45rem; } .low { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.2rem 1.4rem; align-items: end; }
        @container (max-width: 520px) { .c-cell { aspect-ratio: ${TW} / ${TH}; } .c-plot { height: 440px; } .say { min-height: 11em; } .low { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Hours and weeks', 'One serotonin cell, one tablet of an SSRI every morning at eight', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="step" type="button">Step</button><button class="reset" type="button" aria-label="Back to the first tablet" title="Back to the first tablet">↺</button></div>')}
        <div class="pick"><div><span class="l">Look at</span>${seg('view', 'Look at', [['day', 'the first day'], ['weeks', 'ten weeks']])}</div><div><span class="l">The tablet</span>${seg('plan', 'The tablet', PLANS)}</div></div>
        <canvas class="c-cell" role="img"></canvas>
        <div class="legend"><span><i class="ser"></i>serotonin</span><span><i class="cap"></i>transporter with a tablet molecule in it</span><span><i class="brk"></i>autoreceptor: the brake of the cell</span></div>
        <canvas class="c-plot" tabindex="0" role="application"></canvas>
        <div class="low">${slider('time', 'Time', 0, DAYS, 1)}${toggle('free', 'Block the brake, too', 'a second medicine that sits on the autoreceptors')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['.', 'one step'], ['← →', 'choose a white dot'], ['↑ ↓', 'move it'], ['R', 'back to the start']])}
      </div>`);
    this.wireTransport();
    this.onRadio('view', (v) => {
      this.view = v as View;
      this.at = 0;
      this.pause();
      this.sync();
    });
    this.onRadio('plan', (v) => {
      this.plan = v as Plan;
      this.fresh();
    });
    this.on('.free', 'change', (e) => {
      this.free = (e.target as HTMLInputElement).checked;
      this.fresh();
    });
    this.onRange('time', (v) => {
      this.pause();
      this.at = this.view === 'day' ? v : v * 24;
      this.sync();
    });
    const cv = this.$('.c-plot') as HTMLCanvasElement;
    const place = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      const g = this.lanes(r.width, r.height);
      return { x: e.clientX - r.left, y: e.clientY - r.top, g };
    };
    const drag = (e: PointerEvent) => {
      const { y, g } = place(e);
      const m = g.rows[4];
      this.guess[this.grip] = Math.round(clamp(((m.bottom - y) / (m.bottom - m.top)) * 100, 5, 95));
      this.sync();
    };
    cv.addEventListener('pointerdown', (e) => {
      const { x, y, g } = place(e);
      if (this.view === 'day' || y < g.rows[4].top - 12) return;
      const near = [0, 1, 2, 3, 4].map((i) => Math.abs(g.X((i + 1) * 14 * 24) - x));
      this.grip = near.indexOf(Math.min(...near));
      this.held = true;
      cv.setPointerCapture(e.pointerId);
      drag(e);
    });
    cv.addEventListener('pointermove', (e) => this.held && drag(e));
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (this.held = false));
    cv.addEventListener('keydown', (e) => {
      const [dx, dy] = [e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0, e.key === 'ArrowUp' ? 5 : e.key === 'ArrowDown' ? -5 : 0];
      if ((!dx && !dy) || this.view === 'day') return;
      e.preventDefault();
      this.grip = clamp(this.grip + dx, 0, 4);
      this.guess[this.grip] = clamp(this.guess[this.grip] + dy, 5, 95);
      this.sync();
      this.announce(`Your guess for week ${(this.grip + 1) * 2}: ${this.guess[this.grip]} of 100`);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-cell') as HTMLCanvasElement, cv], 'Hours and weeks', 'hours-and-weeks.png'));
    this.on('.link', 'click', () => {
      const same = Object.keys(WEEKS_PRESETS).find((k) => WEEKS_PRESETS[k].plan === this.plan && WEEKS_PRESETS[k].view === this.view && !!WEEKS_PRESETS[k].free === this.free);
      void this.copyLinkWith({ preset: same ?? 'start' });
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = WEEKS_PRESETS[name] ?? WEEKS_PRESETS.start;
    this.plan = p.plan;
    this.view = p.view;
    this.free = !!p.free;
    this.setRadio('view', p.view);
    this.setRadio('plan', p.plan);
    this.setChecked('free', this.free);
    this.fresh();
  }
  private fresh() {
    this.at = 0;
    this.hours = course(this.plan, this.free);
    this.days = diary(this.hours, rng(77));
    this.pause();
    this.sync();
  }
  reset(): void {
    this.pause();
    this.at = 0;
    this.sync();
  }
  private get last(): number {
    return this.view === 'day' ? 24 : HOURS;
  }
  private get unit(): number {
    return this.view === 'day' ? 1 : 24 * 7;
  }
  private get now(): Hour {
    return this.hours[Math.round(this.at)];
  }
  stepOnce(): void {
    this.pause();
    this.at = this.at >= this.last ? 0 : Math.min(this.last, (Math.floor(this.at / this.unit + 0.001) + 1) * this.unit);
    this.beat += 0.3;
    this.sync();
  }
  protected onPlayState(): void {
    if (this.playing && this.at >= this.last) this.at = 0;
    if (this.playing && this.reducedMotion) {
      this.at = this.last;
      this.playing = false;
    }
    super.onPlayState();
    this.sync();
  }
  protected tick(dt: number): void {
    const old = Math.floor(this.at / (this.view === 'day' ? 1 : 24));
    const spike = Math.floor(this.beat);
    this.beat += dt * 1.6 * this.now.firing;
    if (Math.floor(this.beat) !== spike && soundOn()) click(420, 0.08);
    this.at = Math.min(this.last, this.at + dt * (this.view === 'day' ? 2 : 76));
    if (this.at >= this.last) {
      this.pause();
      this.sync();
    } else if (Math.floor(this.at / (this.view === 'day' ? 1 : 24)) !== old) this.sync();
    else this.render();
  }

  private words(): string {
    const { plan, view, now, free } = this;
    const d = Math.floor(this.at / 24);
    const end = this.at >= this.last;
    const x = (v: number) => v.toFixed(1);
    if (view === 'day') {
      if (plan === 'none') return '<p><strong>A day without a tablet.</strong> The cell body sends one or two signals per second, as regular as a clock. The transporters clean up. Choose “every day” to add a tablet.</p>';
      if (this.at < 1) return '<p><strong>It is eight in the morning,</strong> and the first tablet has just been swallowed. Press “Play” and watch the transporters, and then the cell body.</p>';
      const c = (8 + Math.floor(this.at)) % 24;
      const when = `At ${c === 0 ? 'midnight' : `${c}:00`}, ${Math.round(now.blocked * 100)}% of the transporters are blocked.`;
      if (!end) return `<p><strong>${when}</strong> ${free ? 'The brake cannot act, because the second medicine sits on it. So the cell goes on firing, and there is much more serotonin at the ending.' : this.at < 4 ? 'Serotonin stays around the cell body for longer.' : `Around the cell body, there is ${x(now.body)} times as much serotonin as before. The autoreceptors notice it, and the cell fires at only ${Math.round(now.firing * 100)}%.`}</p>`;
      return `<p><strong>The next morning.</strong> ${Math.round(now.blocked * 100)}% of the transporters are blocked, and it took only a few hours. At the ending in the cortex, there is ${x(now.ending)} times as much serotonin${free ? '' : ', less than one would expect, because the cell has put on its own brake'}.</p><p>And the mood? Look at the lowest line. Then choose “ten weeks”.</p>`;
    }
    if (this.at < 24) return `<p><strong>First your guess.</strong> Pull the five white dots in the lowest graph: how will the mood change over ten weeks${plan === 'daily' ? ' if somebody takes the tablet every day' : ''}? Then press “Play”.</p>`;
    if (!end) {
      const head = `<strong>Day ${d + 1}.</strong> `;
      if (plan === 'none') return `<p>${head}No tablet, but regular visits to somebody who listens. The mood gets a little better by itself in many people.</p>`;
      if (plan === 'two' && d >= 14) return `<p>${head}${d < 22 ? 'The person has stopped: “All that I noticed was nausea and bad sleep.” Was that a fair test?' : 'The transporters are free again, and the brake comes back.'}</p>`;
      if (plan === 'sudden' && d >= 42) return `<p>${head}${d < 60 ? 'The tablet is gone within days, but the body had got used to it. Dizziness, bad sleep, irritation: a sudden stop feels like an illness of its own.' : 'The body has found its old balance again.'}</p>`;
      if (plan === 'sometimes') return `<p>${head}${takes(plan, d) ? 'A tablet today.' : 'No tablet today.'} The number of blocked transporters goes up and down, and nothing gets the time to adapt.</p>`;
      if (free) return `<p>${head}The brake is blocked from the first day, so the endings get much more serotonin at once. The mood needs its time all the same.</p>`;
      if (d < 7) return `<p>${head}Nausea, restlessness, bad sleep: the unwanted effects come first. The mood is where it was.</p>`;
      if (d < 21) return `<p>${head}The cell pulls its autoreceptors in. It fires faster again, and serotonin at the ending goes up a second time. The body gets used to the tablet.</p>`;
      if (d < 42) return `<p>${head}Now the mood moves. There are still bad days, but there are fewer of them.</p>`;
      return `<p>${head}The transporters have been blocked since the first day. Only now, most of the effect has arrived.</p>`;
    }
    const gain = this.hours[HOURS].mood - this.bare[HOURS].mood;
    const g = this.guess;
    const drawn = g.some((v) => v !== START);
    const off = g.reduce((a, v, i) => a + Math.abs(v - this.hours[(i + 1) * 14 * 24].mood), 0) / 5;
    const top = Math.max(...g) - START;
    const mine = !drawn ? '' : off < 8 ? ' Your guess was close.' : top > 10 && (g[0] - START) / top > 0.6 ? ' In your guess, most of it happened in the first two weeks. That is what many people expect, and it is why many are disappointed.' : top < 8 ? ' You expected hardly any change.' : ' Compare it with your white dots.';
    const res: Record<Plan, string> = {
      daily: free ? 'With a blocked brake, serotonin was high from the first day, and the mood came only a little sooner. So the brake is a part of the delay, but not all of it.' : `The transporters were blocked within hours, the brake gave way within two or three weeks, and the mood followed later still. In the end, it is ${gain.toFixed(0)} points higher than without a tablet (thin line).`,
      sometimes: `The effect is smaller: ${gain.toFixed(0)} points more than without a tablet. An SSRI does not work like a painkiller that you take on a bad day.`,
      two: 'This person had all of the unwanted effects and hardly any of the benefit. About one in three people stops in the first month, often for this reason.',
      sudden: 'When the tablet stops at once, the body protests a second time. This is why the dose is lowered slowly, over weeks or months, and together with a doctor.',
      none: 'Without a tablet, the mood has improved as well. Time helps, and so does somebody who listens. Remember this line when you judge a medicine.',
    };
    return `<p><strong>Ten weeks later.</strong> ${res[plan]}${mine}</p>`;
  }
  private sync() {
    const day = this.view === 'day';
    const r = this.$('.time') as HTMLInputElement;
    r.max = String(day ? 24 : DAYS);
    const v = day ? Math.floor(this.at) : Math.floor(this.at / 24);
    this.setRange('time', v, day ? `${(8 + v) % 24}:00` : `day ${Math.min(DAYS, v + 1)}`);
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const n = this.now;
    this.$('.c-cell').setAttribute('aria-label', `A serotonin cell. ${Math.round(n.blocked * 100)}% of its transporters are blocked. It fires at ${Math.round(n.firing * 100)}% of its normal rate. Serotonin around the cell body: ${n.body.toFixed(1)} times normal; at its ending in the cortex: ${n.ending.toFixed(1)} times normal. ${Math.round(n.brake * 100)}% of the autoreceptors are at work.`);
    this.$('.c-plot').setAttribute('aria-label', `Five curves over ${day ? 'the first day' : 'ten weeks'}: blocked transporters ${Math.round(n.blocked * 100)}%, signals of the cell ${Math.round(n.firing * 100)}%, serotonin at the ending ${n.ending.toFixed(1)} times normal, unwanted effects ${Math.round(n.side * 100)} of 100, mood ${Math.round(n.mood)} of 100.${day ? '' : ` Your guess for the mood: ${this.guess.map((q, i) => `week ${(i + 1) * 2}: ${q}`).join(', ')}. Use the arrow keys to change it.`}`);
    this.render();
  }

  protected render(): void {
    if (!this.hours.length) return;
    this.scene();
    this.plot();
  }
  private scene() {
    const cv = this.$('.c-cell') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const tall = w < 520;
    const k = tall ? w / TW : w / WIDTH;
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', bg: '--bg', body: '--surface-2', line: '--border-strong' });
    c.clearRect(0, 0, w, h);
    c.save();
    c.scale(k, k);
    const n = this.now;
    const [sx, sy, R] = tall ? [120, 128, 54] : [142, 138, 56];
    const [ex, ey] = tall ? [250, 318] : [566, 96];
    const [EW, EH] = [164, 74];
    // The axon
    const [ax, ay, bx, by] = tall ? [sx + 28, sy + R - 6, ex, ey - EH / 2 + 4] : [sx + R - 4, sy - 6, ex - EW / 2 + 6, ey - 4];
    const [c1x, c1y, c2x, c2y] = tall ? [sx + 40, sy + 110, ex, ey - 110] : [sx + 170, sy - 60, ex - 190, ey + 60];
    const axon = () => {
      c.beginPath();
      c.moveTo(ax, ay);
      c.bezierCurveTo(c1x, c1y, c2x, c2y, bx, by);
    };
    c.strokeStyle = pal.line;
    c.lineWidth = 15;
    axon();
    c.stroke();
    c.strokeStyle = pal.body;
    c.lineWidth = 11;
    axon();
    c.stroke();
    // Dendrites of the cell body
    c.lineCap = 'round';
    for (const [a, l] of [[-2.5, 40], [2.6, 44], [3.35, 38], [-1.9, 30]]) {
      for (const [col, lw] of [[pal.line, 13], [pal.body, 9]] as const) {
        c.strokeStyle = col;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(sx + Math.cos(a) * (R - 8), sy + Math.sin(a) * (R - 8));
        c.lineTo(sx + Math.cos(a) * (R + l), sy + Math.sin(a) * (R + l * 0.8));
        c.stroke();
      }
    }
    c.lineCap = 'butt';
    c.fillStyle = pal.body;
    c.strokeStyle = pal.line;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(sx, sy, R, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = withAlpha(FIRE, 0.28);
    c.beginPath();
    c.arc(sx - 6, sy + 6, 19, 0, 7);
    c.fill();
    // Signals on their way: the gaps grow when the cell fires less
    const gap = 0.42 / Math.max(0.3, n.firing);
    for (let i = 0, p = (this.beat * 0.42) % gap; p < 1; i++, p += gap) {
      const q = 1 - p;
      const X = q ** 3 * ax + 3 * q * q * p * c1x + 3 * q * p * p * c2x + p ** 3 * bx;
      const Y = q ** 3 * ay + 3 * q * q * p * c1y + 3 * q * p * p * c2y + p ** 3 * by;
      c.fillStyle = withAlpha(FIRE, 0.3);
      c.beginPath();
      c.arc(X, Y, 10, 0, 7);
      c.fill();
      c.fillStyle = FIRE;
      c.beginPath();
      c.arc(X, Y, 5, 0, 7);
      c.fill();
    }
    // The ending and the next cell
    roundRect(c, ex - EW / 2, ey - EH / 2, EW, EH, 26);
    c.fillStyle = pal.body;
    c.fill();
    c.strokeStyle = pal.line;
    c.lineWidth = 2;
    c.stroke();
    const ny = ey + EH / 2 + 52;
    roundRect(c, ex - EW / 2 - 12, ny, EW + 24, 60, 20);
    c.fillStyle = pal.body;
    c.fill();
    c.stroke();
    const rnd = rng(12);
    const dot = (x: number, y: number, r = 3.6) => {
      c.fillStyle = SERO;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    };
    // Vesicles
    for (let i = 0; i < 7; i++) {
      const [x, y] = [ex - 54 + (i % 4) * 34 + (i > 3 ? 17 : 0), ey - 16 + (i > 3 ? 26 : 0)];
      c.strokeStyle = withAlpha(SERO, 0.8);
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(x, y, 9, 0, 7);
      c.stroke();
      for (const [dx, dy] of [[-3, -2], [3, -2], [0, 3.4]]) dot(x + dx, y + dy, 1.9);
    }
    const wob = (i: number) => (this.reducedMotion ? 0 : Math.sin(this.beat * 2.1 + i * 1.7) * 2.4);
    for (let i = 0; i < 24; i++) {
      const [u, v] = [rnd(), rnd()];
      if (i < Math.round(8 * n.ending)) dot(ex - EW / 2 + 12 + u * (EW - 24) + wob(i), ey + EH / 2 + 15 + v * 22 + wob(i + 5));
    }
    for (let i = 0; i < 26; i++) {
      const [u, v] = [rnd(), rnd()];
      if (i >= Math.round(7 * n.body)) continue;
      const a = -0.5 + ((i * 0.382) % 1) * 6.28 + u * 0.3;
      dot(sx + Math.cos(a) * (R + 15 + v * 13) + wob(i), sy + Math.sin(a) * (R + 13 + v * 11) + wob(i + 3));
    }
    // Receptors of the next cell
    for (let i = 0; i < 6; i++) {
      c.fillStyle = MOOD;
      roundRect(c, ex - 74 + i * 27, ny - 6, 13, 13, 4);
      c.fill();
    }
    /** A transporter is a gate; a tablet molecule closes it */
    const gate = (x: number, y: number, a: number, shut: boolean) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = pal.bg;
      c.strokeStyle = pal.text;
      c.lineWidth = 1.7;
      roundRect(c, -8, -9, 16, 18, 4);
      c.fill();
      c.stroke();
      c.beginPath();
      c.moveTo(0, -5);
      c.lineTo(0, 9);
      c.stroke();
      if (shut) {
        c.fillStyle = TABLET;
        roundRect(c, -10, -14, 20, 9, 4.5);
        c.fill();
        c.strokeStyle = pal.bg;
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.restore();
    };
    const shut = Math.round(n.blocked * 10);
    // The body and the ending have five gates each
    [2.05, 1.62, 1.2, 0.75, 0.32].forEach((a, i) => gate(sx + Math.cos(a) * R, sy + Math.sin(a) * R, a + Math.PI / 2, i * 2 < shut));
    [-64, -32, 0, 32, 64].forEach((x, i) => gate(ex + x, ey + EH / 2, Math.PI, i * 2 + 1 < shut));
    /** The brake: outside it feels serotonin, pulled in it feels nothing */
    const active = Math.round(n.brake * 5);
    [-2.2, -1.75, -1.32, -0.9, -0.48].forEach((a, i) => {
      const out = [2, 1, 3, 0, 4].indexOf(i) < active;
      const r = out ? R : R - 24;
      c.save();
      c.translate(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      c.rotate(a + Math.PI / 2);
      const on = out && n.body > 1.12 && !(this.free && this.plan !== 'none');
      c.strokeStyle = out ? SIDE : withAlpha(SIDE, 0.45);
      c.lineWidth = on ? 4.6 : 3;
      c.beginPath();
      c.moveTo(0, 9);
      c.lineTo(0, -2);
      c.moveTo(-6, -10);
      c.lineTo(0, -2);
      c.lineTo(6, -10);
      c.stroke();
      if (out && this.free && this.plan !== 'none') {
        c.fillStyle = pal.text;
        roundRect(c, -8, -15, 16, 6, 3);
        c.fill();
      } else if (on) dot(0, -10, 3.6);
      c.restore();
    });
    // Words
    c.fillStyle = pal.text;
    c.font = `600 ${tall ? 14.5 : 14}px system-ui, sans-serif`;
    c.textAlign = 'center';
    c.fillText('Cell body, in the brainstem', tall ? 124 : sx, 20);
    c.fillText('Ending, in the cortex', ex, tall ? ny + 36 : 20);
    c.font = '14px system-ui, sans-serif';
    c.fillStyle = pal.text;
    const amount = (v: number) => (Math.abs(v - 1) < 0.05 ? 'serotonin: as before' : `serotonin: ${v.toFixed(1)} times`);
    if (tall) {
      c.textAlign = 'left';
      c.fillText(amount(n.body), 222, 108);
      c.fillText(`firing: ${Math.round(n.firing * 100)}%`, 222, 128);
      c.textAlign = 'right';
      c.fillText('serotonin:', ex - EW / 2 - 20, ey + EH / 2 + 20);
      c.fillText(Math.abs(n.ending - 1) < 0.05 ? 'as before' : `${n.ending.toFixed(1)} times`, ex - EW / 2 - 20, ey + EH / 2 + 38);
    } else {
      c.fillText(amount(n.body), sx, HEIGHT - 14);
      c.fillText(amount(n.ending), ex, ny + 36);
      c.fillText(`firing: ${Math.round(n.firing * 100)}%`, (sx + ex) / 2, sy + 34);
    }
    c.textAlign = 'left';
    c.restore();
  }
  private lanes(w: number, h: number) {
    const small = w < 520;
    const L = small ? 8 : 146;
    const [top, foot, gap] = [4, 24, small ? 24 : 12];
    const share = [1, 1, 1, 1, 2.6];
    const room = h - top - foot - gap * 4 - (small ? 18 : 0);
    let y = top + (small ? 18 : 0);
    const rows = share.map((s) => {
      const hh = (room * s) / 6.6;
      const o = { top: y, bottom: y + hh };
      y += hh + gap;
      return o;
    });
    const last = this.view === 'day' ? 24 : HOURS;
    return { small, L, rows, X: (t: number) => L + (t / last) * (w - L - 10) };
  }
  private plot() {
    const cv = this.$('.c-plot') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', soft: '--surface-2', surface: '--surface' });
    c.clearRect(0, 0, w, h);
    const { small, L, rows, X } = this.lanes(w, h);
    const last = this.last;
    const LINES: [string, keyof Hour, string, number, number, string][] = [
      ['transporters blocked', 'blocked', TABLET, 0, 1, `${Math.round(this.now.blocked * 100)}%`],
      ['signals of the cell', 'firing', FIRE, 0, 1.15, `${Math.round(this.now.firing * 100)}%`],
      ['serotonin, ending', 'ending', SERO, 0, 4.4, `${this.now.ending.toFixed(1)} times`],
      ['unwanted effects', 'side', SIDE, 0, 1, ''],
      ['mood', 'mood', MOOD, 0, 100, `${Math.round(this.now.mood)} of 100`],
    ];
    c.lineJoin = 'round';
    LINES.forEach(([name, key, col, lo, hi, val], i) => {
      const { top, bottom } = rows[i];
      const Y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
      c.fillStyle = withAlpha(pal.soft, 0.75);
      roundRect(c, L, top, w - L - 6, bottom - top, 6);
      c.fill();
      if (key === 'firing' || key === 'ending') {
        c.strokeStyle = pal.muted;
        c.lineWidth = 1;
        c.setLineDash([2, 5]);
        c.beginPath();
        c.moveTo(L, Y(1));
        c.lineTo(w - 6, Y(1));
        c.stroke();
        c.setLineDash([]);
      }
      const step = this.view === 'day' ? 1 : 12;
      const draw = (src: Hour[], colour: string, lw: number) => {
        c.strokeStyle = colour;
        c.lineWidth = lw;
        c.beginPath();
        for (let t = 0; t <= this.at; t += step) t ? c.lineTo(X(t), Y(src[t][key])) : c.moveTo(X(t), Y(src[t][key]));
        c.lineTo(X(this.at), Y(src[Math.round(this.at)][key]));
        c.stroke();
      };
      if (key === 'mood') {
        if (this.view === 'weeks') {
          c.fillStyle = withAlpha(col, 0.55);
          this.days.forEach((v, d) => {
            if (d * 24 + 12 > this.at) return;
            c.beginPath();
            c.arc(X(d * 24 + 12), Y(v), small ? 2 : 2.8, 0, 7);
            c.fill();
          });
        }
        if (this.plan !== 'none' && this.view === 'weeks') draw(this.bare, withAlpha(pal.text, 0.7), 1.3);
      }
      draw(this.hours, col, 3);
      if (key === 'mood' && this.view === 'weeks') {
        c.strokeStyle = withAlpha(pal.text, 0.75);
        c.lineWidth = 2;
        c.setLineDash([6, 6]);
        c.beginPath();
        c.moveTo(X(0), Y(START));
        this.guess.forEach((v, j) => c.lineTo(X((j + 1) * 336) - (j === 4 ? 6 : 0), Y(v)));
        c.stroke();
        c.setLineDash([]);
        const focus = this.root.activeElement === cv;
        this.guess.forEach((v, j) => {
          c.fillStyle = '#ffffff';
          c.strokeStyle = '#1d2433';
          c.lineWidth = j === this.grip && (focus || this.held) ? 4 : 2;
          c.beginPath();
          c.arc(X((j + 1) * 336) - (j === 4 ? 6 : 0), Y(v), j === this.grip && (focus || this.held) ? 9 : 7, 0, 7);
          c.fill();
          c.stroke();
        });
      }
      c.fillStyle = pal.text;
      c.font = '600 12.5px system-ui, sans-serif';
      if (small) {
        c.textAlign = 'left';
        c.fillText(name, L, top - 6);
        c.textAlign = 'right';
        c.font = '12.5px system-ui, sans-serif';
        c.fillText(val, w - 8, top - 6);
      } else {
        const mid = (top + bottom) / 2;
        c.textAlign = 'right';
        c.fillText(name, L - 9, val ? mid - 2 : mid + 4);
        c.font = '12.5px system-ui, sans-serif';
        c.fillStyle = pal.muted;
        c.fillText(val, L - 9, mid + 14);
      }
    });
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    if (this.view === 'day') for (const t of [0, 4, 8, 12, 16, 20, 24]) c.fillText(`${(8 + t) % 24}:00`, clamp(X(t), L + 14, w - 20), h - 6);
    else for (const q of [0, 2, 4, 6, 8, 10]) c.fillText(q ? (small ? String(q) : `week ${q}`) : small ? 'week 0' : 'start', clamp(X(q * 168), L + 18, w - 26), h - 6);
    if (this.at > 0 && this.at < last) {
      c.strokeStyle = withAlpha(pal.text, 0.5);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(X(this.at), rows[0].top);
      c.lineTo(X(this.at), rows[4].bottom);
      c.stroke();
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-hours-and-weeks')) customElements.define('nc-hours-and-weeks', HoursAndWeeksElement);
