import { SimElement } from '../shared/sim-element';
import { clamp, footer, head } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { drawNet, shade } from '../spiral/draw';
import { ARROWS, INDEX, MOOD, type Part, PARTS } from '../spiral/model';
import { AT, PEOPLE, type Person, type Plan, Town, TREATMENTS, YEAR } from './model';

/**
 * <nc-treatment-bench>: a hundred people with a depression, eight treatments, one year.
 *
 * Attributes: preset (start | tablets | stop | therapy | both | second | ketamine | ect), lab-href.
 */
export const BENCH_PRESETS: Record<string, Plan> = {
  start: [],
  tablets: [[0, 'tablets', true]],
  stop: [[0, 'tablets', true], [12, 'tablets', false]],
  therapy: [[0, 'thoughts', true], [16, 'thoughts', false]],
  both: [[0, 'tablets', true], [0, 'thoughts', true]],
  second: [[0, 'tablets', true], [8, 'thoughts', true]],
  ketamine: [[0, 'ketamine', true], [1, 'ketamine', false]],
  ect: [[0, 'ect', true], [4, 'ect', false]],
};
const COLUMNS = 10;
const AGAIN = '#e0a030';
const list = (v: string[]) => (v.length < 2 ? v.join('') : `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`);
/** Treatment names inside a sentence: only abbreviations keep their capitals */
const small = (k: number) => TREATMENTS[k].name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

export class TreatmentBenchElement extends SimElement {
  private name = 'start';
  private plan: Plan = [];
  private seed = 11;
  private town = new Town(rng(11));
  /** The same hundred people, with the same events, but without any treatment */
  private twin = new Town(rng(11));
  private earlier: number[] = [];
  /** When each treatment was on: [treatment, from day, to day] */
  private bars: [number, number, number][] = [];
  /** Day of the last stop, and which treatment it was */
  private stopped = -1;
  private last = 0;
  private person = 0;
  private look = 0;
  private rest = 0;
  private beat = 0;

  protected build(): void {
    this.html(`
      <style>
        .tr { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.45rem; } .tr button { white-space: normal; border-radius: 12px; justify-content: flex-start; text-align: left; line-height: 1.2; font-size: 0.92em; min-height: 2.9rem; } .tr i { flex: none; width: 0.85rem; height: 0.85rem; border-radius: 4px; } .hint { margin: 0.4rem 0 0.8rem; font-size: 0.88em; color: var(--text-muted); }
        .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; } .two canvas { aspect-ratio: 460 / 440; } .c-town { cursor: pointer; } .who { margin: 0.45rem 0 0; font-size: 0.92em; min-height: 2.9em; } .c-year { height: 210px; margin-top: 0.7rem; border: 0; background: none; border-radius: 0; }
        .card { border: 1px solid var(--border); border-radius: 12px; padding: 0.7rem 0.9rem; margin-top: 0.8rem; } .card h4 { margin: 0 0 0.35rem; font-size: 1em; } .card dl { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0.2rem 0.8rem; } .card dt { color: var(--text-muted); font-size: 0.92em; } .card dd { margin: 0; } .say { margin: 0.8rem 0 0; min-height: 4.6em; } .say p { margin: 0 0 0.45rem; }
        @container (max-width: 700px) { .tr { grid-template-columns: repeat(2, minmax(0, 1fr)); } .two { grid-template-columns: minmax(0, 1fr); } .c-town { aspect-ratio: 340 / 300 !important; } .say { min-height: 8em; } .card dl { grid-template-columns: minmax(0, 1fr); gap: 0; } .card dd { margin-bottom: 0.4rem; } } @container (max-width: 520px) { .c-net { aspect-ratio: 340 / 380 !important; } .tr button { padding: 0.3rem 0.6rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('The treatment bench', 'A hundred people with a depression. Eight treatments, and each one gets into the loop at another place', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="step" type="button">One week</button><button class="new" type="button">Other people</button><button class="reset" type="button" aria-label="Start again with the same people" title="Start again with the same people">↺</button></div>')}
        <div class="tr" role="group" aria-label="Treatments">${TREATMENTS.map((t, k) => `<button type="button" data-k="${k}" aria-pressed="false"><i style="background:${t.colour}"></i>${t.name}</button>`).join('')}</div>
        <p class="hint">Switched on, a treatment goes to everybody who is ill. They go on with it until you switch it off.</p>
        <div class="two"><div><canvas class="c-town" tabindex="0" role="application"></canvas><p class="who"></p></div><div><canvas class="c-net" role="img"></canvas><p class="who net-n"></p></div></div>
        <canvas class="c-year" role="img"></canvas>
        <div class="caption say" aria-live="polite"></div>
        <div class="card"><h4></h4><dl><dt>Where it gets in</dt><dd class="d1"></dd><dt>How fast</dt><dd class="d2"></dd><dt>Afterwards</dt><dd class="d3"></dd></dl></div>
        ${footer([['Space', 'play or pause'], ['.', 'one week'], ['1 to 8', 'a treatment on or off'], ['arrow keys', 'choose a person'], ['R', 'start again']])}
      </div>`);
    this.wireTransport(Object.fromEntries(TREATMENTS.map((_, k) => [String(k + 1), () => this.turn(k)])));
    this.root.querySelectorAll<HTMLButtonElement>('.tr button').forEach((b) => b.addEventListener('click', () => this.turn(Number(b.dataset.k))));
    this.on('.new', 'click', () => {
      this.seed++;
      this.earlier = [];
      this.fresh();
    });
    const cv = this.$('.c-town') as HTMLCanvasElement;
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const g = this.places(r.width, r.height);
      const [i, j] = [(e.clientX - r.left - g.x) / g.w, (e.clientY - r.top - g.y) / g.h].map(Math.floor);
      if (i >= 0 && i < COLUMNS && j >= 0 && j < PEOPLE / COLUMNS) this.person = j * COLUMNS + i;
      this.sync();
    });
    cv.addEventListener('keydown', (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS }[e.key];
      if (!d) return;
      e.preventDefault();
      this.person = (this.person + d + PEOPLE) % PEOPLE;
      this.sync();
      this.announce(this.about());
    });
    this.on('.png', 'click', () => this.savePng(['.c-town', '.c-net', '.c-year'].map((s) => this.$(s) as HTMLCanvasElement), 'The treatment bench', 'treatment-bench.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.name }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.name = BENCH_PRESETS[name] ? name : 'start';
    this.plan = BENCH_PRESETS[this.name];
    this.look = this.plan.length ? AT[this.plan[0][1]] : 0;
    this.seed = 11;
    this.person = 44;
    this.earlier = [];
    this.fresh();
  }
  private fresh() {
    this.town = new Town(rng(this.seed));
    this.twin = new Town(rng(this.seed));
    this.bars = [];
    this.stopped = -1;
    this.rest = 0;
    this.follow();
    this.pause();
    this.sync();
  }
  reset(): void {
    if (this.town.day >= 56) this.earlier = this.town.well;
    this.fresh();
  }
  /** A prepared run switches the treatments by itself */
  private follow() {
    if (this.town.day % 7) return;
    for (const [week, id, on] of this.plan) if (week * 7 === this.town.day) this.put(AT[id], on);
  }
  private put(k: number, on: boolean) {
    const { town } = this;
    if (town.on[k] === on) return;
    town.set(k, on);
    if (on) this.bars.push([k, town.day, YEAR]);
    else {
      const b = this.bars.findLast((q) => q[0] === k)!;
      b[2] = town.day;
      if (b[2] === b[1]) this.bars.splice(this.bars.indexOf(b), 1);
      else [this.stopped, this.last] = [town.day, k];
    }
  }
  private turn(k: number) {
    this.look = k;
    // From now on, the reader decides about this treatment
    this.plan = this.plan.filter(([week, id]) => id !== TREATMENTS[k].id || week * 7 < this.town.day);
    this.put(k, !this.town.on[k]);
    this.sync();
    this.announce(`${TREATMENTS[k].name} ${this.town.on[k] ? 'on' : 'off'}`);
  }
  /** One day, for both hundreds */
  private live() {
    if (this.town.day >= YEAR) return;
    this.town.next();
    this.twin.next();
    this.follow();
  }
  stepOnce(): void {
    this.pause();
    for (let i = 0; i < 7; i++) this.live();
    this.sync();
  }
  protected onPlayState(): void {
    if (this.playing && this.town.day >= YEAR) {
      this.playing = false;
      this.reset();
      this.playing = true;
    }
    if (this.playing && this.reducedMotion) {
      // Without animation: eight weeks at once
      this.playing = false;
      for (let i = 0; i < 56; i++) this.live();
    }
    super.onPlayState();
    this.sync();
  }
  protected tick(dt: number): void {
    this.beat += dt;
    this.rest += dt * 14;
    const week = Math.floor(this.town.day / 7);
    for (; this.rest >= 1; this.rest--) this.live();
    if (this.town.day >= YEAR) this.pause();
    else if (Math.floor(this.town.day / 7) !== week) this.sync();
    else this.render();
  }

  private week = () => Math.floor(this.town.day / 7);
  /** The chosen person, in words */
  private about(): string {
    const p = this.town.people[this.person];
    const state = p.ill ? (p.again ? 'was well, and is ill again' : 'is ill') : 'is well';
    const said = TREATMENTS.flatMap((_, k) => {
      if (!p.gets[k] || p.has[k] < 0.6) return [];
      const f = p.fits[k];
      return [`${small(k)} ${/s$/.test(small(k)) ? 'do' : 'does'} ${f < 0.35 ? 'very little' : f < 0.9 ? 'something' : 'a lot'}`];
    });
    return `Person ${this.person + 1} ${state}.${said.length ? ` For this person, ${list(said)}.` : p.gets.some(Boolean) ? ' It is too early to say if the treatment does something.' : ''}`;
  }
  private words(): string {
    const { town, twin, bars } = this;
    const [n, none] = [town.well[town.day], twin.well[twin.day]];
    const [week, on] = [this.week(), TREATMENTS.map((_, k) => k).filter((k) => town.on[k])];
    if (!town.day) return on.length ? `<p><strong>A hundred people, all of them ill for some weeks already.</strong> They begin with ${list(on.map(small))} today.${this.plan.some((q) => q[0] > 0) ? ` Later, something changes: ${this.later()}.` : ''} Press Play. The dotted line will show the same people without any treatment.</p>` : '<p><strong>A hundred people, all of them ill for some weeks already.</strong> Press Play and watch what happens without a treatment. Or choose a treatment first.</p>';
    const top = `<p><strong>Week ${week}. ${n} of 100 people ${n === 1 ? 'is' : 'are'} well${bars.length ? `. Without a treatment, it would be ${none}` : ''}.</strong> `;
    const again = town.people.filter((p) => p.ill && p.again).length;
    if (!bars.length) return `${top}Nobody gets a treatment. Some people get well anyway, because life goes on: problems are solved, other people help. ${week < 26 ? 'But for most of them it takes many months.' : 'But more than half a year is a long time, and many are still ill.'}</p>`;
    if (!on.length) {
      const since = Math.floor((town.day - this.stopped) / 7);
      if (since < 3) return `${top}The treatment has stopped. Now watch the people who are well.</p>`;
      const was = town.well[this.stopped];
      const learned = TREATMENTS[this.last].keep > 0.3;
      return `${top}When the treatment stopped ${since} weeks ago, it was ${was}. ${learned ? `${n >= was ? 'It did not go down, because' : 'It fell only a little, because'} what people have learned is still there.` : `${n > was + 9 ? `The line has still gone up, because the loop goes on letting go for a while. But ${again} ${again === 1 ? 'person was' : 'people were'} well and ${again === 1 ? 'is' : 'are'} ill again.` : `Since then, ${n > was + 4 ? 'the line has gone up only slowly' : n > was - 4 ? 'the line has not gone up any more' : 'the line has fallen'}: ${again} people were well and are ill again. Their loop had not been at rest for long enough.`}`}</p>`;
    }
    const newest = Math.max(...on.map((k) => bars.findLast((b) => b[0] === k)![1]));
    const age = (town.day - newest) / 7;
    if (age < 4) return `${top}${on.length > 1 && newest ? 'People who are still ill now get a second treatment as well. It takes some weeks before one can see it.' : on.some((k) => TREATMENTS[k].up < 10) ? 'This treatment is fast. Look at the discs.' : 'The treatment has begun, but the parts of the loop change slowly. In these weeks, many people think that it does not help, and stop.'}</p>`;
    const ill = 100 - n;
    const alone = on.length === 1;
    if (age < 14) return `${top}${alone ? `But ${ill} ${ill === 1 ? 'person is' : 'people are'} still ill. Choose some of them: for many of them, this treatment does very little. Nobody could have known this beforehand. What would you do now?` : 'Two treatments get into the loop at different places. For somebody who gets nothing from the one, the other may work.'}</p>`;
    return `${top}${ill > 25 ? `${ill} people are still ill or ill again. For them it is time to try something else. ${alone ? 'Switch on a second treatment: only people who are ill now will get it.' : ''}` : 'Most people are well. What happens if you stop now?'}</p>`;
  }
  private later(): string {
    return this.plan.filter((q) => q[0] > 0).map(([w, id, on]) => (on ? `in week ${w}, everybody who is still ill gets ${small(AT[id])} as well` : `after ${w} week${w > 1 ? 's' : ''}, ${/s$/.test(small(AT[id])) ? 'they stop' : 'it stops'}`)).join(', and ');
  }
  private sync() {
    const { town } = this;
    this.root.querySelectorAll<HTMLButtonElement>('.tr button').forEach((b, k) => b.setAttribute('aria-pressed', String(town.on[k])));
    const t = TREATMENTS[this.look];
    this.text('.card h4', t.name);
    this.text('.d1', t.where);
    this.text('.d2', t.time);
    this.text('.d3', t.end);
    const about = this.about();
    this.text('.who', about);
    const p = town.people[this.person];
    const busy = TREATMENTS.flatMap((q, k) => (p.has[k] * p.fits[k] > 0.05 ? [q.name] : []));
    this.text('.net-n', busy.length ? 'The loop of this person. The colours show where the help gets in: the arrows become thinner.' : 'The loop of this person, as in lesson 9.4. Nothing is helping here at the moment.');
    const s = this.words();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const n = town.well[town.day];
    this.$('.c-town').setAttribute('aria-label', `A hundred people, ${n} of them well. Chosen: ${about} The arrow keys choose somebody else.`);
    this.$('.c-net').setAttribute('aria-label', `The loop of person ${this.person + 1}: ${PARTS.map((q, i) => `${q.name} ${Math.round(p.x[i] * 100)}%`).join(', ')}.`);
    this.$('.c-year').setAttribute('aria-label', `How many are well, week by week. Week ${this.week()}: ${n} of 100, and ${this.twin.well[this.twin.day]} without a treatment.${this.bars.map(([k, a, b]) => ` ${TREATMENTS[k].name} from week ${Math.round(a / 7)}${b < YEAR ? ` to week ${Math.round(b / 7)}` : ''}.`).join('')}`);
    this.render();
  }

  protected render(): void {
    this.crowd();
    this.net();
    this.year();
  }
  private places(w: number, h: number) {
    const [x, y] = [10, 8];
    return { x, y, w: (w - 2 * x) / COLUMNS, h: (h - 2 * y) / (PEOPLE / COLUMNS) };
  }
  private crowd() {
    const cv = this.$('.c-town') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { accent: '--accent', bg: '--bg' });
    c.clearRect(0, 0, w, h);
    const g = this.places(w, h);
    const u = Math.min(g.w, g.h * 0.92) / 40;
    this.town.people.forEach((p, i) => {
      const [X, Y] = [g.x + (i % COLUMNS) * g.w + g.w / 2, g.y + Math.floor(i / COLUMNS) * g.h + g.h / 2];
      const m = clamp((p.x[MOOD] - 0.12) / 0.75, 0, 1);
      if (i === this.person) {
        c.strokeStyle = pal.accent;
        c.fillStyle = withAlpha(pal.accent, 0.18);
        c.lineWidth = 2.5;
        roundRect(c, X - g.w / 2 + 1, Y - g.h / 2 + 1, g.w - 2, g.h - 2, 7);
        c.fill();
        c.stroke();
      }
      this.figure(c, X, Y - 1.5 * u, u, m, shade(p.x[MOOD]));
      if (p.ill && p.again) {
        c.strokeStyle = AGAIN;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(X - 12 * u, Y - 14 * u);
        c.lineTo(X - 12 * u, Y - 6 * u);
        c.moveTo(X - 15 * u, Y - 9 * u);
        c.lineTo(X - 12 * u, Y - 5 * u);
        c.lineTo(X - 9 * u, Y - 9 * u);
        c.stroke();
      }
      const got = TREATMENTS.flatMap((t, k) => (p.gets[k] ? [t.colour] : []));
      got.forEach((colour, q) => {
        c.fillStyle = colour;
        c.fillRect(X + (q - got.length / 2) * 7 * u + 0.8 * u, Y + 16.5 * u, 5.4 * u, 3 * u);
      });
    });
  }
  /** Somebody from the side: upright when well, with a lowered head and round shoulders when low */
  private figure(c: CanvasRenderingContext2D, x: number, y: number, u: number, low: number, colour: string) {
    const [fx, fy] = [x - 1 * u, y + 15 * u];
    const [nx, ny] = [fx + low * 6 * u, fy - (19 - 3 * low) * u];
    c.strokeStyle = c.fillStyle = colour;
    c.lineCap = 'round';
    c.lineWidth = 9 * u;
    c.beginPath();
    c.moveTo(fx, fy - 3 * u);
    c.quadraticCurveTo(fx - low * 5 * u, fy - 12 * u, nx, ny + 2 * u);
    c.stroke();
    const t = low * 0.95;
    c.beginPath();
    c.arc(nx + Math.sin(t) * 9.5 * u, ny - Math.cos(t) * 9.5 * u, 5.8 * u, 0, 7);
    c.fill();
  }
  private net() {
    const cv = this.$('.c-net') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const p: Person = this.town.people[this.person];
    const { gain } = this.town.help(p);
    const arrows: string[][] = ARROWS.map(() => []);
    const parts: string[][] = PARTS.map(() => []);
    TREATMENTS.forEach((t, k) => {
      const v = p.has[k] * p.fits[k];
      if (v < 0.05) return;
      const colour = withAlpha(t.colour, 0.25 + 0.5 * clamp(v, 0, 1));
      for (const a of Object.keys(t.arrows)) arrows[+a].push(colour);
      for (const q of Object.keys(t.ease) as Part[]) if (t.ease[q]! >= 0.05) parts[INDEX[q]].push(colour);
    });
    drawNet(cv, this, { x: p.x, gain, beat: this.reducedMotion ? 0 : this.beat, aid: { arrows, parts } });
  }
  private year() {
    const cv = this.$('.c-year') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', body: '--surface-2', line: '--border', bg: '--bg' });
    c.clearRect(0, 0, w, h);
    const { town, twin, bars } = this;
    const rows = Math.max(1, new Set(bars.map((b) => b[0])).size);
    const [L, R, T, B] = [30, w - 6, 22, h - 22 - 11 * Math.min(4, rows)];
    const X = (d: number) => L + (d / YEAR) * (R - L);
    const Y = (n: number) => B - (n / 100) * (B - T);
    c.font = '12px system-ui, sans-serif';
    for (const n of [0, 50, 100]) {
      c.strokeStyle = pal.line;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(L, Y(n));
      c.lineTo(R, Y(n));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(String(n), L - 5, Y(n) + 4);
    }
    c.textAlign = 'center';
    for (let q = 0; q <= 52; q += w < 430 ? 26 : 13) c.fillText(q ? `week ${q}` : 'start', clamp(X(q * 7), L + 14, R - 24), h - 4);
    c.textAlign = 'left';
    c.font = '600 12.5px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('How many of the hundred are well', L, 13);
    const line = (v: number[], colour: string, wide: number, dash: number[]) => {
      c.strokeStyle = colour;
      c.lineWidth = wide;
      c.setLineDash(dash);
      c.beginPath();
      v.forEach((n, d) => (d ? c.lineTo(X(d), Y(n)) : c.moveTo(X(d), Y(n))));
      c.stroke();
      c.setLineDash([]);
    };
    c.lineJoin = 'round';
    if (this.earlier.length) line(this.earlier, withAlpha(pal.muted, 0.55), 1.5, []);
    const day = town.day;
    c.fillStyle = shade(0.1, 0.2);
    c.beginPath();
    c.moveTo(X(0), Y(0));
    town.well.forEach((n, d) => c.lineTo(X(d), Y(n)));
    c.lineTo(X(day), Y(0));
    c.fill();
    if (bars.length) line(twin.well, pal.text, 1.8, [2, 5]);
    line(town.well, shade(0.05), 3.4, []);
    c.font = '12px system-ui, sans-serif';
    const tag = (text: string, x: number, y: number, right = false) => {
      c.textAlign = right ? 'right' : 'left';
      c.lineWidth = 4;
      c.strokeStyle = pal.bg;
      c.strokeText(text, x, y);
      c.fillText(text, x, y);
    };
    if (this.earlier.length) {
      c.fillStyle = pal.muted;
      const at = this.earlier.length - 1;
      tag('your last try', X(at) - 4, Y(this.earlier[at]) + (this.earlier[at] > town.well[day] ? -8 : 15), true);
    }
    if (bars.length && day > 60) {
      c.fillStyle = pal.text;
      const room = X(day) + 118 < w;
      tag('without treatment', X(day) + (room ? 6 : -6), room ? Math.min(B - 5, Y(twin.well[day]) + 4) : Math.min(B - 5, Y(twin.well[day]) + 17), !room);
    }
    const order = [...new Set(bars.map((b) => b[0]))].slice(0, 4);
    for (const [k, a, b] of bars) {
      const q = order.indexOf(k);
      if (q < 0) continue;
      const y = B + 5 + q * 11;
      c.fillStyle = withAlpha(TREATMENTS[k].colour, 0.3);
      c.fillRect(X(a), y, X(b) - X(a), 7);
      c.fillStyle = TREATMENTS[k].colour;
      c.fillRect(X(a), y, X(Math.min(b, day)) - X(a), 7);
    }
    if (day) {
      c.strokeStyle = pal.text;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(X(day), T);
      c.lineTo(X(day), B + 2);
      c.stroke();
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-treatment-bench')) customElements.define('nc-treatment-bench', TreatmentBenchElement);
