import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { EVENTS, line, pooled, REAL, study, type Study } from './model';

/**
 * <nc-journal-and-drawer>: repeat a famous study about a gene, and see which results are printed.
 *
 * Attributes: preset (start | large | looks | all | second), lab-href.
 */
interface Start {
  worlds: boolean[];
  n: number;
  looks: number;
  all?: boolean;
}
export const JOURNAL_PRESETS: Record<string, Start> = {
  start: { worlds: [false, true, false], n: 300, looks: 3 },
  looks: { worlds: [false, true, false], n: 300, looks: 10 },
  all: { worlds: [false, true, false], n: 300, looks: 1, all: true },
  large: { worlds: [false, true, false], n: 40000, looks: 1 },
  second: { worlds: [true, false, false], n: 300, looks: 3 },
};
const SIZES: [string, string][] = [['100', '100'], ['300', '300'], ['1000', '1,000'], ['5000', '5,000'], ['40000', '40,000']];
const [WITH, WITHOUT, PRINT] = ['#d9722b', '#3d8fd1', '#2fa58a'];
const signed = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(Math.abs(v) < 9.95 ? 1 : 0)}`;

export class JournalAndDrawerElement extends SimElement {
  private start: Start = JOURNAL_PRESETS.start;
  private world = 0;
  private size = 300;
  private looks = 5;
  private every = false;
  private list: Study[] = [];
  private chosen = 0;
  private queue = 0;
  private wait = 0;
  private guess: boolean | null = null;
  private random = rng(1);

  protected build(): void {
    this.html(`
      <style>
        .set { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0.3rem 1.4rem; margin-bottom: 0.8rem; align-items: start; } .set .l { display: block; font-size: 0.85em; color: var(--text-muted); } .two { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.25fr); gap: 0.9rem; } .two canvas { height: 330px; } .c-all { cursor: pointer; } .legend { margin-top: 0.5rem; } .legend i { border-radius: 50%; } .legend i.in { background: ${PRINT}; } .legend i.out { border: 2px solid var(--text-muted); } .means { display: flex; flex-wrap: wrap; gap: 0.3rem 1.8rem; margin: 0.8rem 0 0; } .means b { font-variant-numeric: tabular-nums; } .q { margin: 0.9rem 0 0; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; } .q span { font-weight: 600; } .q .right { border-color: #2fb58a; box-shadow: 0 0 0 1px #2fb58a; } .q .wrong { border-color: #e2654d; box-shadow: 0 0 0 1px #e2654d; } .q button:disabled { opacity: 1; } .say { margin: 0.8rem 0 0; min-height: 6.6em; } .say p { margin: 0 0 0.45rem; }
        @container (max-width: 700px) { .set, .two { grid-template-columns: minmax(0, 1fr); } .c-one { height: 250px !important; } .say { min-height: 10em; } }
      </style>
      <div class="sim" part="sim">
        ${head('The journal and the drawer', 'A famous study says: with this gene variant, hard events lead to depression more often. Repeat it', '<div class="transport"><button class="step primary" type="button">One study</button><button class="many" type="button">Twenty studies</button><button class="next" type="button">Another gene</button><button class="reset" type="button" aria-label="Start again with this gene" title="Start again with this gene">↺</button></div>')}
        <div class="set"><div><span class="l">People in your next study</span>${seg('size', 'People in your next study', SIZES)}</div><div>${slider('looks', 'In how many ways do you look at the data?', 1, 10, 1)}</div></div>
        <div class="two"><canvas class="c-one" role="img"></canvas><canvas class="c-all" tabindex="0" role="application"></canvas></div>
        <div class="legend"><span><i class="in"></i>printed in the journal</span><span><i class="out"></i>left in the drawer</span></div>
        <div class="means"><span class="m1"></span><span class="m2"></span></div>
        ${toggle('every', 'The journal prints every study', 'also the ones without a clear result')}
        <div class="q"><span>Does this variant really matter?</span><button type="button" data-g="1">Yes</button><button type="button" data-g="0">No</button></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['.', 'one study'], ['T', 'twenty studies'], ['← →', 'look at another study'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ t: () => this.run(20) });
    this.onRadio('size', (v) => {
      this.size = Number(v);
      this.sync();
    });
    this.onRange('looks', (v) => {
      this.looks = v;
      this.sync();
    });
    this.on('.every', 'change', (e) => {
      this.every = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.many', 'click', () => this.run(20));
    this.on('.next', 'click', () => {
      this.world = (this.world + 1) % 3;
      this.fresh();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.q button').forEach((b) =>
      b.addEventListener('click', () => {
        this.guess = b.dataset.g === '1';
        this.sync();
      }),
    );
    const cv = this.$('.c-all') as HTMLCanvasElement;
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const g = this.frame(r.width, r.height);
      let [best, near] = [-1, 20];
      this.list.forEach((s, i) => {
        const d = Math.hypot(g.X(s.diff) - (e.clientX - r.left), g.Y(s.n, i) - (e.clientY - r.top));
        if (d < near) [best, near] = [i, d];
      });
      if (best >= 0) {
        this.chosen = best;
        this.sync();
      }
    });
    cv.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      this.chosen = clamp(this.chosen + d, 0, this.list.length - 1);
      this.sync();
      this.announce(this.about(this.chosen));
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-one') as HTMLCanvasElement, cv], 'The journal and the drawer', 'journal-and-drawer.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(JOURNAL_PRESETS).find((k) => JOURNAL_PRESETS[k] === this.start) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.start = JOURNAL_PRESETS[name] ?? JOURNAL_PRESETS.start;
    this.world = 0;
    this.size = this.start.n;
    this.looks = this.start.looks;
    this.every = !!this.start.all;
    this.setRadio('size', String(this.size));
    this.setChecked('every', this.every);
    this.fresh();
  }
  private get real(): boolean {
    return this.start.worlds[this.world];
  }
  private fresh() {
    this.random = rng(911 + this.world * 77 + (this.start.worlds[0] ? 5 : 0));
    // The famous first study: 850 people and a clear result, which is why it is famous
    let first = study(850, this.real, 3, this.random);
    for (let i = 0; i < 400 && (!first.clear || first.diff < 14); i++) first = study(850, this.real, 3, this.random);
    this.list = [first];
    this.chosen = 0;
    this.queue = 0;
    this.guess = null;
    this.pause();
    this.sync();
  }
  reset(): void {
    this.fresh();
  }
  private add() {
    if (this.list.length >= 240) return;
    this.list.push(study(this.size, this.real, this.looks, this.random));
    this.chosen = this.list.length - 1;
  }
  stepOnce(): void {
    this.queue = 0;
    this.pause();
    this.add();
    this.sync();
  }
  private run(k: number) {
    if (this.reducedMotion) {
      for (let i = 0; i < k; i++) this.add();
      this.sync();
      return;
    }
    this.queue = k;
    this.wait = 0;
    this.play();
  }
  protected onPlayState(): void {
    if (this.playing && !this.queue) {
      this.playing = false;
      this.run(20);
      return;
    }
    super.onPlayState();
  }
  protected tick(dt: number): void {
    this.wait += dt;
    if (this.wait < 0.13) return;
    this.wait = 0;
    this.add();
    if (--this.queue <= 0) {
      this.queue = 0;
      this.pause();
    }
    this.sync();
  }

  private printed = (s: Study) => this.every || s.clear;
  private about(i: number): string {
    const s = this.list[i];
    return `${i ? `Study ${i}` : 'The famous study'}, ${s.n.toLocaleString('en')} people: ${signed(s.diff)} points, ${s.clear ? 'a clear result' : 'no clear result'}.`;
  }
  private words(): string {
    const own = this.list.slice(1);
    const inside = own.filter(this.printed);
    const big = own.filter((s) => s.n >= 5000);
    if (this.guess !== null) {
      const ok = this.guess === this.real;
      const truth = this.real ? `With this variant, the risk after four hard events really is ${REAL} points higher. That is less than most printed studies claim.` : 'The variant makes no difference at all. Every printed result was chance.';
      const how = big.some((s) => s.n >= 40000) ? 'Your large study was the one that could tell.' : big.length ? 'With 5,000 people, one can begin to tell.' : 'But your studies were too small to tell. Do one with 40,000 people, and look where it falls.';
      return `<p><strong>${ok ? 'Yes, you are right.' : 'No.'}</strong> ${truth} (dashed line)</p><p>${how} Now try another gene.</p>`;
    }
    if (!own.length) return '<p><strong>One famous study.</strong> The more hard events, the more people are depressed: both lines go up. And the orange line, for people with the variant, goes up faster. The newspapers write about “the depression gene”. Would you find the same? Do your own studies.</p>';
    const first = `<p><strong>${own.length === 1 ? 'Your first study.' : `${own.length} studies, and ${inside.length} of them ${inside.length === 1 ? 'is' : 'are'} in the journal.`}</strong> `;
    const s = this.list[this.list.length - 1];
    if (own.length === 1) return `${first}${s.clear ? 'A clear result! It is printed at once.' : `The difference is ${signed(s.diff)} points, and with ${s.n.toLocaleString('en')} people this can easily be chance. ${this.every ? 'It is printed all the same.' : 'The journal is not interested, and the study goes into the drawer.'}`} Do some more.</p>`;
    if (this.every) return `${first}Now the reader sees everything: small studies are scattered widely around the truth, and large ones lie close to it. It looks like a funnel.</p>`;
    const j = pooled(this.list.filter(this.printed));
    const a = pooled(own);
    const gap = j !== null && a !== null && j - a > 6;
    return `${first}${gap ? `Somebody who reads only the journal sees a difference of ${signed(j)} points. Somebody who can also look into the drawer sees ${signed(a)}.` : 'Large studies lie close together, whether they are printed or not.'}${big.length ? ' Look where the large studies are.' : ''}</p><p>In all of the studies, both lines go up. <em>That</em> finding comes back every time.</p>`;
  }
  private sync() {
    this.setRange('looks', this.looks, this.looks === 1 ? 'one way' : `${this.looks} ways`);
    const j = pooled(this.list.filter(this.printed));
    const a = pooled(this.list.slice(1));
    const put = (cls: string, label: string, v: number | null) => {
      const s = `${label}: <b>${v === null ? '…' : `${signed(v)} points`}</b>`;
      const el = this.$(cls);
      if (el.innerHTML !== s) el.innerHTML = s;
    };
    put('.m1', 'Average in the journal', j);
    put('.m2', 'Average of all your studies', a);
    this.root.querySelectorAll<HTMLButtonElement>('.q button').forEach((b) => {
      const g = b.dataset.g === '1';
      b.disabled = this.guess !== null;
      b.classList.toggle('right', this.guess !== null && g === this.real);
      b.classList.toggle('wrong', this.guess === g && g !== this.real);
    });
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-one').setAttribute('aria-label', `${this.about(this.chosen)} Two lines show the share of depressed people after 0 to 4 hard events, with and without the variant. Both go up.`);
    this.$('.c-all').setAttribute('aria-label', `${this.list.length} studies, ${this.list.filter(this.printed).length} of them printed. Each dot is a study: to the right, the variant looks harmful; higher up, more people took part. Left and right arrow keys choose a study. Now: ${this.about(this.chosen)}`);
    this.render();
  }

  private frame(w: number, h: number) {
    const [L, R, T, B] = [14, w - 14, 48, h - 44];
    return { L, R, T, B, X: (d: number) => clamp((L + R) / 2 + (d / 46) * ((R - L) / 2), L + 5, R - 5), Y: (n: number, i: number) => B - 16 - (Math.log(n / 100) / Math.log(400)) * (B - T - 32) + ((i * 7) % 19) - 9 };
  }
  protected render(): void {
    this.one();
    this.all();
  }
  private one() {
    const cv = this.$('.c-one') as HTMLCanvasElement;
    if (!cv.offsetWidth || !this.list.length) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border' });
    c.clearRect(0, 0, w, h);
    const s = this.list[this.chosen];
    const [L, R, T, B] = [42, w - 16, 64, h - 42];
    const X = (e: number) => L + 14 + (e / 4) * (R - L - 28);
    const Y = (v: number) => B - (clamp(v, 0, 0.6) / 0.6) * (B - T);
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText(`${this.chosen ? `Study ${this.chosen}` : 'The famous study'}: ${s.n.toLocaleString('en')} people`, 12, 20);
    c.font = '12.5px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.fillText('How many are depressed?', 12, 38);
    for (const v of [0, 0.2, 0.4, 0.6]) {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(L, Y(v));
      c.lineTo(R, Y(v));
      c.stroke();
      c.textAlign = 'right';
      c.fillText(`${v * 100}%`, L - 6, Y(v) + 4);
    }
    c.textAlign = 'center';
    EVENTS.forEach((e) => c.fillText(String(e), X(e), B + 16));
    c.fillText('hard events in the last years', (L + R) / 2, B + 33);
    [WITHOUT, WITH].forEach((col, g) => {
      c.fillStyle = withAlpha(col, 0.55);
      s.rates[g].forEach((v, e) => {
        c.beginPath();
        c.arc(X(e) + (g ? 3 : -3), Y(v), 4.5, 0, 7);
        c.fill();
      });
      const [a, b] = line(s.rates[g]);
      c.strokeStyle = col;
      c.lineWidth = 3.5;
      c.beginPath();
      c.moveTo(X(0), Y(a));
      c.lineTo(X(4), Y(b));
      c.stroke();
    });
    c.textAlign = 'left';
    c.font = '600 12.5px system-ui, sans-serif';
    [[WITH, 'with the variant'], [WITHOUT, 'without it']].forEach(([col, t], i) => {
      c.fillStyle = col;
      c.fillRect(L + 16, T + 4 + i * 19, 16, 4);
      c.fillStyle = pal.text;
      c.fillText(t, L + 38, T + 11 + i * 19);
    });
  }
  private all() {
    const cv = this.$('.c-all') as HTMLCanvasElement;
    if (!cv.offsetWidth || !this.list.length) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', soft: '--surface-2', bg: '--bg', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const g = this.frame(w, h);
    c.fillStyle = withAlpha(pal.soft, 0.7);
    roundRect(c, g.L, g.T, g.R - g.L, g.B - g.T, 8);
    c.fill();
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('All studies: how much worse is it with the variant?', 12, 20, w - 24);
    c.fillStyle = pal.muted;
    c.font = '12.5px system-ui, sans-serif';
    c.fillText('higher = more people', 12, 38);
    c.textAlign = 'center';
    for (const v of [-40, -20, 0, 20, 40]) {
      c.strokeStyle = v ? pal.border : pal.muted;
      c.lineWidth = v ? 1 : 1.6;
      c.beginPath();
      c.moveTo(g.X(v), g.T);
      c.lineTo(g.X(v), g.B);
      c.stroke();
      c.fillText(v ? `${v > 0 ? '+' : '−'}${Math.abs(v)}` : '0', g.X(v), g.B + 16);
    }
    c.fillText('difference in points, after four hard events', w / 2, g.B + 34);
    if (this.guess !== null) {
      c.strokeStyle = pal.text;
      c.lineWidth = 2.5;
      c.setLineDash([7, 6]);
      c.beginPath();
      c.moveTo(g.X(this.real ? REAL : 0), g.T);
      c.lineTo(g.X(this.real ? REAL : 0), g.B);
      c.stroke();
      c.setLineDash([]);
    }
    for (const inside of [false, true]) {
      this.list.forEach((s, i) => {
        if (this.printed(s) !== inside) return;
        c.beginPath();
        c.arc(g.X(s.diff), g.Y(s.n, i), inside ? 6 : 5, 0, 7);
        if (inside) {
          c.fillStyle = PRINT;
          c.fill();
          c.strokeStyle = pal.bg;
          c.lineWidth = 1.2;
        } else {
          c.strokeStyle = pal.muted;
          c.lineWidth = 1.8;
        }
        c.stroke();
      });
    }
    const s = this.list[this.chosen];
    c.strokeStyle = pal.accent;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(g.X(s.diff), g.Y(s.n, this.chosen), 11, 0, 7);
    c.stroke();
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-journal-and-drawer')) customElements.define('nc-journal-and-drawer', JournalAndDrawerElement);
