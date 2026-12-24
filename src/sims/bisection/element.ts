import { PracticeElement } from '../../practice/base';
import { curve, LEVELS, LONG, make, PROBES, read, SHORT, type Answer, type Level, type Trial } from './model';

/**
 * <nc-bisection>: run a small temporal bisection task on yourself.
 *
 * Learn a short and a long duration, then judge 28 durations in between as short or long.
 * Half of them are shown as a dim circle and half as a bright one. At the end you see your
 * own two curves and the duration that you called long half of the time.
 */

const GREY = { dim: '#6a6a6a', bright: '#f4f4f4' } as const;
const NAME: Record<Level, string> = { dim: 'dim', bright: 'bright' };
const TRAIN: { ms: number; what: string }[] = [
  { ms: SHORT, what: 'short' },
  { ms: LONG, what: 'long' },
  { ms: SHORT, what: 'short' },
  { ms: LONG, what: 'long' },
];

export class BisectionElement extends PracticeElement {
  private trials: Trial[] = [];
  private answers: Answer[] = [];
  private at = 0;
  private waiting = false;
  private timer = 0;
  private frame = 0;

  protected extraCss(): string {
    return /* css */ `
      :host { margin: 1.5rem 0; }
      .stage { position: relative; display: grid; place-items: center; min-height: 16rem; background: #000; border-radius: var(--radius); overflow: hidden; }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: #fff; }
      .circle { position: absolute; width: 7rem; height: 7rem; border-radius: 50%; }
      .label { position: absolute; bottom: 0.6rem; left: 0; right: 0; text-align: center; color: #9a9a9a; font-size: 0.9em; }
      .how { display: flex; justify-content: center; gap: 0.8rem; margin-top: 1rem; min-height: 2.9rem; }
      .how button { min-width: 8rem; }
      .phase { text-align: center; min-height: 1.4em; }
      .chart { width: 100%; height: auto; }
      .chart .grid { stroke: var(--border); stroke-width: 1; }
      .chart text { fill: var(--text-muted); font-size: 11px; font-family: var(--font-mono); }
      .chart .half { stroke: var(--border-strong); stroke-dasharray: 4 4; }
      .chart .mark { stroke-width: 2.5; fill: none; }
      .chart circle { stroke: none; }
      .keys-legend { display: flex; justify-content: center; gap: 1.2rem; flex-wrap: wrap; margin: 0.6rem 0 0; font-size: 0.9em; }
      .keys-legend span { display: inline-flex; align-items: center; gap: 0.4rem; }
      .swatch { width: 0.85rem; height: 0.85rem; border-radius: 50%; border: 1px solid var(--border-strong); }
      table { border-collapse: collapse; width: 100%; font-size: 0.9em; margin-top: 0.6rem; }
      th, td { border-bottom: 1px solid var(--border); padding: 0.25rem 0.4rem; text-align: right; }
      th:first-child, td:first-child { text-align: left; }
      details { margin-top: 0.8rem; }
      summary { cursor: pointer; }
    `;
  }

  protected refresh(): void {
    // Nothing on the start page depends on stored progress
  }

  protected build(): void {
    this.add(/* html */ `
      <div class="home">
        <section class="panel">
          <h2>Judge a duration, twice as often as you think you need to</h2>
          <p>
            You will see a grey circle flash in the middle of a black square. Some flashes are long, some are short, and your
            job is to say which. First you meet the two durations that count as short and as long, then ${PROBES.length * 2 * 2} flashes follow.
            It takes about three minutes.
          </p>
          <p class="small muted">
            Half of the circles are dim and half are bright. Why that matters is the point of the whole thing, and it is kinder to
            yourself not to think about it while you answer. Answer with the two buttons, or with the F and J keys.
          </p>
          <div class="go"><button type="button" class="primary begin">Start</button></div>
        </section>
      </div>
      <section class="sit" hidden aria-label="The task">
        <div class="table">
          <div class="top"><span class="where small muted"></span><button type="button" class="stop">Stop here</button></div>
          <div class="bar" aria-hidden="true"><i style="width:0"></i></div>
          <div class="stage">
            <span class="dot"></span>
            <span class="circle" hidden></span>
            <span class="label"></span>
          </div>
          <div class="how" hidden>
            <button type="button" class="say-short">Short <span class="muted">(F)</span></button>
            <button type="button" class="say-long">Long <span class="muted">(J)</span></button>
          </div>
          <p class="phase small muted"></p>
        </div>
      </section>
      <section class="end" hidden aria-labelledby="end-h">
        <div class="table">
          <h2 id="end-h" tabindex="-1">Your own two curves</h2>
          <div class="sum"></div>
          <div class="go"><button type="button" class="primary again">Run it again</button><button type="button" class="home-again">Back to the start</button></div>
        </div>
      </section>`);
    this.listen('.begin', 'click', () => this.start());
    this.listen('.again', 'click', () => this.start());
    this.listen('.home-again', 'click', () => this.turnTo('home'));
    this.listen('.stop', 'click', () => this.stop());
    this.listen('.say-short', 'click', () => this.answer(false));
    this.listen('.say-long', 'click', () => this.answer(true));
    this.$('.sit').addEventListener('keydown', (e) => this.key(e as KeyboardEvent));
    this.addEventListener('keydown', (e) => this.key(e));
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
  }

  private key(e: KeyboardEvent): void {
    if (!this.waiting) return;
    const k = e.key.toLowerCase();
    if (k !== 'f' && k !== 'j') return;
    e.preventDefault();
    this.answer(k === 'j');
  }

  // ---------- Running ----------

  private start(): void {
    this.trials = make(Date.now() & 0xffff);
    this.answers = [];
    this.at = 0;
    this.turnTo('sit');
    this.$('.how').hidden = true;
    void this.train(0);
  }

  private stop(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.waiting = false;
    if (this.answers.length >= 4) this.finish();
    else this.turnTo('home');
  }

  private async train(i: number): Promise<void> {
    if (!this.isConnected || this.$('.sit').hidden) return;
    if (i >= TRAIN.length) {
      this.$('.label').textContent = '';
      this.$('.phase').textContent = 'Now judge each flash yourself.';
      this.say('The practice is over. Now judge each flash yourself.');
      await this.pause(1200);
      void this.step();
      return;
    }
    const t = TRAIN[i]!;
    this.$('.where').textContent = `Getting used to it, ${i + 1} of ${TRAIN.length}`;
    this.$('.phase').textContent = `This one is ${t.what}.`;
    this.$('.label').textContent = `${t.what} (${t.ms} ms)`;
    await this.pause(900);
    await this.flash(t.ms, 'dim');
    await this.pause(700);
    void this.train(i + 1);
  }

  private async step(): Promise<void> {
    if (!this.isConnected || this.$('.sit').hidden) return;
    const t = this.trials[this.at];
    if (!t) return this.finish();
    this.$('.where').textContent = `Flash ${this.at + 1} of ${this.trials.length}`;
    this.$('.phase').textContent = '';
    this.bar();
    await this.pause(t.wait);
    if (this.$('.sit').hidden) return;
    await this.flash(t.ms, t.level);
    this.waiting = true;
    this.$('.how').hidden = false;
    this.$<HTMLButtonElement>('.say-short').focus();
    this.say('Short or long?');
  }

  private answer(long: boolean): void {
    if (!this.waiting) return;
    this.waiting = false;
    this.$('.how').hidden = true;
    const t = this.trials[this.at]!;
    this.answers.push({ ms: t.ms, level: t.level, long });
    this.at++;
    void this.step();
  }

  private bar(): void {
    this.$<HTMLElement>('.bar i').style.width = `${Math.round((this.at / this.trials.length) * 100)}%`;
  }

  private pause(ms: number): Promise<void> {
    return new Promise((done) => {
      clearTimeout(this.timer);
      this.timer = window.setTimeout(done, ms);
    });
  }

  /** Show the circle for as close to `ms` as the screen allows, and hide it again. */
  private flash(ms: number, level: Level): Promise<void> {
    const circle = this.$('.circle');
    circle.style.background = GREY[level];
    return new Promise((done) => {
      const start = performance.now();
      circle.hidden = false;
      const tick = (now: number): void => {
        // Hide on the first frame that is at least half a frame short of the target
        if (now - start >= ms - 8) {
          circle.hidden = true;
          done();
          return;
        }
        this.frame = requestAnimationFrame(tick);
      };
      this.frame = requestAnimationFrame(tick);
    });
  }

  // ---------- The result ----------

  private finish(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.waiting = false;
    this.$('.how').hidden = true;
    const v = read(this.answers);
    const lines = LEVELS.map((level) => ({ level, points: curve(this.answers, level) }));
    this.$('.sum').innerHTML = /* html */ `
      <p>${v.text}</p>
      ${this.chart(lines)}
      <p class="keys-legend">
        ${LEVELS.map((l) => `<span><i class="swatch" style="background:${GREY[l]}"></i>${NAME[l]} circle${v[l] !== null ? `, half long at ${v[l]} ms` : ''}</span>`).join('')}
      </p>
      <p class="small muted">
        The published study used thirty people, about four hundred trials each, a calibrated screen and an eye tracker, and it still
        needed a mixed model to see the effect. One run of ${this.answers.length} flashes on your own screen is a demonstration of the
        method, not a measurement. What it does show is what the data look like before anybody has drawn a conclusion from them.
      </p>
      <details>
        <summary>The numbers behind the curves</summary>
        <table>
          <caption class="visually-hidden">How often each duration was called long</caption>
          <thead><tr><th scope="col">Duration</th>${LEVELS.map((l) => `<th scope="col">${NAME[l]}</th>`).join('')}</tr></thead>
          <tbody>
            ${PROBES.map((ms) => `<tr><th scope="row">${ms} ms</th>${lines.map(({ points }) => {
              const p = points.find((x) => x.ms === ms)!;
              return `<td>${p.of ? `${p.said} of ${p.of}` : 'not shown'}</td>`;
            }).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </details>`;
    this.turnTo('end');
    this.$('#end-h').focus();
    this.say(v.text);
  }

  private chart(lines: { level: Level; points: { ms: number; said: number; of: number }[] }[]): string {
    const w = 520;
    const h = 260;
    const pad = { l: 46, r: 12, t: 14, b: 34 };
    const lo = Math.log(PROBES[0]!);
    const hi = Math.log(PROBES.at(-1)!);
    const x = (ms: number): number => pad.l + ((Math.log(ms) - lo) / (hi - lo)) * (w - pad.l - pad.r);
    const y = (p: number): number => pad.t + (1 - p) * (h - pad.t - pad.b);
    const path = (points: { ms: number; said: number; of: number }[]): string =>
      points.filter((p) => p.of > 0).map((p, i) => `${i ? 'L' : 'M'}${x(p.ms).toFixed(1)} ${y(p.said / p.of).toFixed(1)}`).join(' ');
    return /* html */ `
      <svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="How often each duration was called long, for the dim and the bright circle. The numbers are in the table below.">
        <line class="grid" x1="${pad.l}" y1="${y(1)}" x2="${pad.l}" y2="${y(0)}" />
        <line class="grid" x1="${pad.l}" y1="${y(0)}" x2="${w - pad.r}" y2="${y(0)}" />
        <line class="half" x1="${pad.l}" y1="${y(0.5)}" x2="${w - pad.r}" y2="${y(0.5)}" />
        <text x="${pad.l - 8}" y="${y(1) + 4}" text-anchor="end">100%</text>
        <text x="${pad.l - 8}" y="${y(0.5) + 4}" text-anchor="end">50%</text>
        <text x="${pad.l - 8}" y="${y(0) + 4}" text-anchor="end">0%</text>
        ${PROBES.map((ms) => `<text x="${x(ms).toFixed(1)}" y="${h - 14}" text-anchor="middle">${ms}</text>`).join('')}
        <text x="${(pad.l + w - pad.r) / 2}" y="${h - 1}" text-anchor="middle">how long the circle was shown, in milliseconds</text>
        ${lines.map(({ level, points }) => `<path class="mark" stroke="${GREY[level]}" d="${path(points)}" />`).join('')}
        ${lines.map(({ level, points }) => points.filter((p) => p.of > 0).map((p) => `<circle cx="${x(p.ms).toFixed(1)}" cy="${y(p.said / p.of).toFixed(1)}" r="4" fill="${GREY[level]}" />`).join('')).join('')}
      </svg>`;
  }
}

if (!customElements.get('nc-bisection')) customElements.define('nc-bisection', BisectionElement);
