import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { ASKS, END, hit, share, town, type Ask, type Life } from './model';

/**
 * <nc-hundred-lives>: a hundred adults of a town, and all depressive episodes of their lives.
 *
 * Attributes: preset (start | year | sofar | whole | sexes), lab-href.
 */
export const LIVES_PRESETS: Record<string, { ask: Ask; split: boolean }> = { start: { ask: 'today', split: false }, year: { ask: 'year', split: false }, sofar: { ask: 'sofar', split: false }, whole: { ask: 'whole', split: false }, sexes: { ask: 'sofar', split: true } };
const [WOMEN, MEN] = ['#b072e8', '#1fa79a'];
const [PAST, FUTURE] = [82, 68];

export class HundredLivesElement extends SimElement {
  /** The question that is asked in the town */
  private question: Ask = 'today';
  private split = false;
  private seed = 31;
  private people: Life[] = [];
  private pick = -1;

  protected build(): void {
    this.html(`
      <style>
        .top { display: flex; flex-wrap: wrap; gap: 0.5rem 1.2rem; align-items: center; margin-bottom: 0.7rem; } .c-town { height: 440px; border: 0; background: none; border-radius: 0; cursor: crosshair; } .out { display: flex; flex-wrap: wrap; gap: 0.2rem 1.4rem; align-items: baseline; margin: 0.2rem 0 0.5rem; min-height: 2.6em; } .out b { font-size: 1.7em; font-variant-numeric: tabular-nums; } .out i { font-style: normal; font-weight: 650; } .out i::before { content: ''; display: inline-block; width: 0.8em; height: 0.8em; border-radius: 3px; background: var(--c); margin-right: 0.35em; vertical-align: -0.05em; } .life { margin: 0.4rem 0 0; min-height: 3em; } .say { margin: 0.7rem 0 0; min-height: 5em; } .say p { margin: 0 0 0.4rem; }
        @container (max-width: 560px) { .say { min-height: 9em; } .life { min-height: 4.4em; } }
      </style>
      <div class="sim" part="sim">
        ${head('A hundred lives', 'One line is one person. A thick piece is a depressive episode', '<div class="transport"><button class="other" type="button">Another town</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="top">${seg('ask', 'Who had a depressive episode?', ASKS.map((a) => [a.id, a.name]))}${toggle('split', 'Women and men', 'in two colours')}</div>
        <p class="out" aria-live="polite"><span><b class="n"></b> of 100 <span class="what"></span></span><span class="two"></span></p>
        <canvas class="c-town" tabindex="0" role="application"></canvas>
        <p class="life" aria-live="polite"></p>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['↑ ↓', 'on the picture: read one life'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('ask', (v) => {
      this.question = v as Ask;
      this.sync();
    });
    this.on('.split', 'change', (e) => {
      this.split = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.other', 'click', () => {
      this.seed += 1;
      this.settle();
    });
    const cv = this.$('.c-town') as HTMLCanvasElement;
    const point = (e: Event) => {
      const r = cv.getBoundingClientRect();
      const i = Math.floor((((e as PointerEvent).clientY - r.top - 20) / (r.height - 42)) * this.people.length);
      this.read(Math.max(0, Math.min(this.people.length - 1, i)));
    };
    cv.addEventListener('pointermove', point);
    cv.addEventListener('pointerdown', point);
    cv.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      this.read(Math.max(0, Math.min(this.people.length - 1, this.pick < 0 ? 0 : this.pick + d)));
    });
    this.on('.png', 'click', () => this.savePng([cv], 'A hundred lives', 'hundred-lives.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.split ? 'sexes' : this.question === 'today' ? 'start' : this.question }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = LIVES_PRESETS[name] ?? LIVES_PRESETS.start;
    this.question = p.ask;
    this.split = p.split;
    if (this.people.length) this.sync();
    else this.settle();
  }
  reset(): void {
    this.seed = 31;
    this.people = [];
    this.applyPreset('start');
  }
  stepOnce(): void {}
  protected tick(): void {
    this.pause();
  }
  private settle() {
    this.people = town(rng(this.seed * 7919));
    this.pick = -1;
    this.sync();
  }
  private read(i: number) {
    if (i === this.pick) return;
    this.pick = i;
    this.tell();
    this.render();
  }
  private tell() {
    const l = this.people[this.pick];
    if (!l) {
      this.text('.life', 'Move over the lines, or use the arrow keys, to read one life.');
      return;
    }
    const age = Math.floor(-l.birth);
    const known = l.episodes.filter(([a]) => a <= 0 || this.question === 'whole');
    const long = (y: number) => (y >= 1.5 ? `${Math.round(y)} years` : `${Math.max(1, Math.round(y * 12))} ${Math.round(y * 12) <= 1 ? 'month' : 'months'}`);
    const who = `${l.woman ? 'A woman' : 'A man'}, ${age} years old.`;
    if (!known.length) {
      this.text('.life', `${who} No depressive episode${this.question === 'whole' ? ', not in the whole life' : ' so far'}.`);
      return;
    }
    const most = Math.max(...known.map(([a, b]) => (this.question === 'whole' ? b : Math.min(0, b)) - a));
    this.text('.life', `${who} The first episode at the age of ${Math.floor(known[0][0] - l.birth)}, ${known.length === 1 ? 'and no other one' : `${known.length} episodes`}${this.question === 'whole' ? ' in the whole life' : ' so far'}. ${known.length === 1 ? 'It lasted' : 'The longest one lasted'} ${long(most)}.`);
  }
  private words(): string {
    const n = (a: Ask) => Math.round(share(this.people, a) * 100);
    const say: Record<Ask, string> = {
      today: `<p><strong>Today, only a few people are ill.</strong> If you ask only them, depression looks rare. Now ask the same hundred people about the last 12 months.</p>`,
      year: `<p><strong>A few more.</strong> Large surveys in Europe find 5 to 7 of 100 adults for a year. In one town of a hundred, chance plays a large part. Press “Another town” a few times.</p>`,
      sofar: `<p><strong>${n('sofar')} of 100, in the same town and with the same illness.</strong> Surveys find about 14 to 20 of 100. So “one in twenty” and “one in six” are both true. They answer two different questions.</p>`,
      whole: `<p><strong>And some still have it in front of them.</strong> The lower lines belong to young people. No survey can count these episodes, because they have not happened yet.</p>`,
    };
    return `${say[this.question]}${this.split ? '<p>In nearly every country, about twice as many women as men have a depressive episode. The reasons are still debated.</p>' : ''}`;
  }
  private sync() {
    this.setRadio('ask', this.question);
    this.setChecked('split', this.split);
    const q = ASKS.find((a) => a.id === this.question)!;
    const yes = this.people.filter((l) => hit(l, this.question));
    this.text('.n', String(yes.length));
    this.text('.what', q.say);
    const two = this.$('.two');
    const w = yes.filter((l) => l.woman).length;
    const s = this.split ? `<i style="--c:${WOMEN}">${w} women</i> &nbsp; <i style="--c:${MEN}">${yes.length - w} men</i>` : '';
    if (two.innerHTML !== s) two.innerHTML = s;
    const el = this.$('.say');
    const t = this.words();
    if (el.innerHTML !== t) el.innerHTML = t;
    this.tell();
    this.$('.c-town').setAttribute('aria-label', `A hundred lines, one for each adult of the town, the oldest at the top. ${yes.length} of them ${q.say}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-town') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', accent: '--accent', surface: '--surface' });
    c.clearRect(0, 0, w, h);
    const whole = this.question === 'whole';
    const [T, B] = [20, h - 22];
    const X = (y: number) => 4 + ((y + PAST) / (PAST + FUTURE)) * (w - 8);
    const row = (B - T) / this.people.length;
    const q = ASKS.find((a) => a.id === this.question)!;
    // The time that the question is about
    c.fillStyle = withAlpha(pal.accent, 0.13);
    const x0 = Math.max(4, X(q.from));
    const x1 = Math.min(w - 4, X(q.to));
    if (x1 - x0 > 1) c.fillRect(x0, T, x1 - x0, B - T);
    if (this.pick >= 0) {
      c.fillStyle = withAlpha(pal.text, 0.16);
      c.fillRect(4, T + this.pick * row - 2, w - 8, row + 4);
    }
    this.people.forEach((l, i) => {
      const y = T + (i + 0.5) * row;
      const on = hit(l, this.question);
      const col = this.split ? (l.woman ? WOMEN : MEN) : '#e08a1e';
      c.strokeStyle = on ? withAlpha(this.split ? col : pal.text, 0.75) : withAlpha(pal.text, 0.2);
      c.lineWidth = on ? 1.4 : 0.9;
      c.beginPath();
      c.moveTo(X(l.birth), y);
      c.lineTo(X(whole ? l.birth + END : 0), y);
      c.stroke();
      c.fillStyle = on ? col : withAlpha(col, 0.55);
      for (const [a, b] of l.episodes) {
        if (a > 0 && !whole) continue;
        const e = whole ? b : Math.min(0, b);
        c.fillRect(X(a), y - Math.min(2.6, row * 0.7), Math.max(1.6, X(e) - X(a)), Math.min(5.2, row * 1.4));
      }
    });
    c.strokeStyle = pal.accent;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(X(0), T - 4);
    c.lineTo(X(0), B);
    c.stroke();
    c.font = '600 12px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = pal.text;
    c.fillText('today', X(0), 11);
    c.font = '12px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.textAlign = 'right';
    c.fillText('the oldest', w - 4, T + 10);
    c.textAlign = 'left';
    c.fillText('the youngest', 8, B - 5);
    if (!whole) {
      c.textAlign = 'center';
      c.fillText(w < 520 ? 'the future' : 'the future: nobody knows yet', X(FUTURE / 2), (T + B) / 2);
    }
    c.textAlign = 'center';
    for (const y of [-60, -40, -20, 20, 40, 60]) if (whole || y < 0) c.fillText(w < 520 ? `${y < 0 ? '−' : '+'}${Math.abs(y)}` : y < 0 ? `${-y} years ago` : `in ${y} years`, Math.min(w - 40, X(y)), h - 6);
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-hundred-lives')) customElements.define('nc-hundred-lives', HundredLivesElement);
