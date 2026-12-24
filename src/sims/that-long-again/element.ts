import { PracticeElement } from '../../practice/base';
import { byTarget, make, read, REPEATS, TARGETS, type Answer, type Trial } from './model';

/**
 * <nc-that-long-again>: watch a flash, then mark out the same duration with two presses.
 *
 * Five durations between half a second and three seconds, three times each, in a shuffled order
 * and with no feedback. At the end you see your own produced-against-shown plot, the line through
 * it, and where that line crosses the truth.
 */

const MIN_MADE = 80;
const MAX_MADE = 12000;

export class ThatLongAgainElement extends PracticeElement {
  private trials: Trial[] = [];
  private answers: Answer[] = [];
  private at = 0;
  private started = 0;
  private timer = 0;
  private frame = 0;

  protected extraCss(): string {
    return /* css */ `
      :host { margin: 1.5rem 0; }
      .stage { position: relative; display: grid; place-items: center; min-height: 15rem; background: #000; border-radius: var(--radius); overflow: hidden; }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: #fff; }
      .circle { position: absolute; width: 7rem; height: 7rem; border-radius: 50%; background: #efefef; }
      .top { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
      .bar { height: 4px; background: var(--surface-3); border-radius: 2px; margin: 0.5rem 0 0.8rem; }
      .bar i { display: block; height: 100%; background: var(--accent); border-radius: 2px; }
      .how { display: flex; justify-content: center; margin-top: 1rem; min-height: 2.9rem; }
      .how button { min-width: 12rem; }
      .phase { text-align: center; min-height: 1.4em; }
      .chart { width: 100%; height: auto; }
      .chart .grid { stroke: var(--border); stroke-width: 1; }
      .chart text { fill: var(--text-muted); font-size: 11px; font-family: var(--font-mono); }
      .chart .truth { stroke: var(--border-strong); stroke-dasharray: 5 4; fill: none; }
      .chart .line { stroke: var(--accent); stroke-width: 2.5; fill: none; }
      .chart .one { fill: var(--text-muted); }
      .chart .mean { fill: var(--accent); stroke: var(--surface); stroke-width: 1.5; }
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
          <h2>Make it that long again</h2>
          <p>
            A circle flashes. Then you mark out the same length of time yourself: press once to start, once to stop.
            Five durations between half a second and three seconds come ${REPEATS} times each, shuffled, and you are told
            nothing in between. It takes about two minutes.
          </p>
          <p class="small muted">
            Sit where you are not counting seconds out loud or tapping a foot, because both of those replace the thing we are
            trying to see. Your answers stay in this page.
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
          </div>
          <div class="how" hidden><button type="button" class="primary mark">Press to start</button></div>
          <p class="phase small muted"></p>
        </div>
      </section>
      <section class="end" hidden aria-labelledby="again-h">
        <div class="table">
          <h2 id="again-h" tabindex="-1">What you made, against what you saw</h2>
          <div class="sum"></div>
          <div class="go"><button type="button" class="primary again">Run it again</button><button type="button" class="home-again">Back to the start</button></div>
        </div>
      </section>`);
    this.listen('.begin', 'click', () => this.start());
    this.listen('.again', 'click', () => this.start());
    this.listen('.home-again', 'click', () => this.turnTo('home'));
    this.listen('.stop', 'click', () => this.halt());
    this.listen('.mark', 'click', () => this.mark());
  }

  disconnectedCallback(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
  }

  // ---------- Running ----------

  private start(): void {
    this.trials = make(Date.now() & 0xffff);
    this.answers = [];
    this.at = 0;
    this.started = 0;
    this.turnTo('sit');
    this.$('.how').hidden = true;
    void this.step();
  }

  private halt(): void {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.started = 0;
    if (this.answers.length >= 3) this.finish();
    else this.turnTo('home');
  }

  private async step(): Promise<void> {
    if (!this.isConnected || this.$('.sit').hidden) return;
    const t = this.trials[this.at];
    if (!t) return this.finish();
    this.$('.where').textContent = `Flash ${this.at + 1} of ${this.trials.length}`;
    this.$('.phase').textContent = 'Watch.';
    this.$('.how').hidden = true;
    this.bar();
    await this.pause(t.wait);
    if (this.$('.sit').hidden) return;
    await this.flash(t.ms);
    if (this.$('.sit').hidden) return;
    this.$('.phase').textContent = 'Now make it that long.';
    this.$('.how').hidden = false;
    this.$('.mark').textContent = 'Press to start';
    this.$<HTMLButtonElement>('.mark').focus();
    this.say('Now make it that long. Press once to start and once to stop.');
  }

  /** The two presses that mark out the duration. */
  private mark(): void {
    if (this.$('.how').hidden) return;
    const now = performance.now();
    if (this.started === 0) {
      this.started = now;
      this.$('.mark').textContent = 'Press to stop';
      this.$('.phase').textContent = 'Press again when it has been that long.';
      return;
    }
    const made = now - this.started;
    if (made < MIN_MADE) return; // a double click, not an answer
    this.started = 0;
    this.$('.how').hidden = true;
    const t = this.trials[this.at]!;
    if (made <= MAX_MADE) this.answers.push({ ms: t.ms, made });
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
  private flash(ms: number): Promise<void> {
    const circle = this.$('.circle');
    return new Promise((done) => {
      const start = performance.now();
      circle.hidden = false;
      const tick = (now: number): void => {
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
    this.$('.how').hidden = true;
    const v = read(this.answers);
    const per = byTarget(this.answers);
    this.$('.sum').innerHTML = /* html */ `
      <p>${v.text}</p>
      ${this.chart()}
      <p class="small muted">
        The dashed line is the truth: what you made equals what you saw. The solid line is the line through your own
        ${this.answers.length} answers. Each small dot is one trial and each large dot is the mean of a duration.
      </p>
      <p class="small muted">
        Two minutes on your own screen cannot settle anything, and the two presses carry your reaction time as well as your
        timing. What the run does show is the shape of the data that every reproduction experiment starts from.
      </p>
      <details>
        <summary>Your numbers</summary>
        <table>
          <caption class="visually-hidden">What you made at each duration</caption>
          <thead><tr><th scope="col">Shown</th><th scope="col">Your three</th><th scope="col">Mean</th><th scope="col">Spread</th></tr></thead>
          <tbody>
            ${per
              .map(
                (p) => `<tr><th scope="row">${(p.ms / 1000).toFixed(2)} s</th><td>${p.made.map((m) => (m / 1000).toFixed(2)).join(', ')}</td><td>${(p.mean / 1000).toFixed(2)} s</td><td>${Math.round(p.cv * 100)} % of it</td></tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </details>`;
    this.turnTo('end');
    this.$('#again-h').focus();
    this.say(v.text);
  }

  private chart(): string {
    const w = 520;
    const h = 320;
    const pad = { l: 48, r: 14, t: 14, b: 38 };
    const per = byTarget(this.answers);
    const top = Math.max(4000, ...this.answers.map((a) => a.made)) * 1.05;
    const hi = Math.max(top, TARGETS.at(-1)! * 1.15);
    const x = (ms: number) => pad.l + (ms / hi) * (w - pad.l - pad.r);
    const y = (ms: number) => h - pad.b - (ms / hi) * (h - pad.t - pad.b);
    const ticks = [0, 1000, 2000, 3000, 4000].filter((t) => t <= hi);
    const line = read(this.answers).line;
    const fitted = line
      ? `<path class="line" d="M ${x(0)} ${y(Math.max(0, line.intercept))} L ${x(hi)} ${y(Math.max(0, line.intercept + line.slope * hi))}" />`
      : '';
    return /* html */ `
      <svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${this.answers.length} answers plotted against the duration shown, with the line through them and the line of perfect copying">
        ${ticks
          .map(
            (t) => `<line class="grid" x1="${x(t)}" y1="${pad.t}" x2="${x(t)}" y2="${h - pad.b}" />
                    <line class="grid" x1="${pad.l}" y1="${y(t)}" x2="${w - pad.r}" y2="${y(t)}" />
                    <text x="${x(t)}" y="${h - pad.b + 15}" text-anchor="middle">${t / 1000}</text>
                    <text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${t / 1000}</text>`,
          )
          .join('')}
        <path class="truth" d="M ${x(0)} ${y(0)} L ${x(hi)} ${y(hi)}" />
        ${fitted}
        ${this.answers.map((a) => `<circle class="one" cx="${x(a.ms)}" cy="${y(a.made)}" r="3" />`).join('')}
        ${per.map((p) => `<circle class="mean" cx="${x(p.ms)}" cy="${y(p.mean)}" r="6" />`).join('')}
        <text x="${(pad.l + w - pad.r) / 2}" y="${h - 6}" text-anchor="middle">duration shown (seconds)</text>
        <text x="14" y="${(pad.t + h - pad.b) / 2}" text-anchor="middle" transform="rotate(-90 14 ${(pad.t + h - pad.b) / 2})">what you made (seconds)</text>
      </svg>`;
  }
}

if (!customElements.get('nc-that-long-again')) customElements.define('nc-that-long-again', ThatLongAgainElement);
