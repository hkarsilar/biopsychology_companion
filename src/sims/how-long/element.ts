import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { CASES, HIGH, KINDS, look, LOW, WEEKS, type Kind } from './model';

/**
 * <nc-how-long>: seven people ask for help. How much of their life do you need to see?
 *
 * Attributes: preset (start | short | year | all), lab-href.
 */
const SPANS: [string, string, number][] = [
  ['week', 'This week', 1],
  ['two', 'The last two weeks', 2],
  ['year', 'The last year', 52],
  ['all', 'All six years', WEEKS],
];
export const LONG_PRESETS: Record<string, { who: number; span: string }> = { start: { who: 0, span: 'week' }, short: { who: 1, span: 'two' }, year: { who: 1, span: 'year' }, all: { who: 1, span: 'all' } };
const [DOWN, UP] = ['#3f86d1', '#e08a1e'];

export class HowLongElement extends SimElement {
  private who = 0;
  private span = 'week';
  /** What was said about each person, and how much had been seen by then */
  private said: ({ kind: Kind; span: string } | null)[] = CASES.map(() => null);

  protected build(): void {
    this.html(`
      <style>
        .top { display: flex; flex-wrap: wrap; gap: 0.5rem 1.4rem; margin-bottom: 0.7rem; } .people { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.7rem; } .people button { padding: 0.3rem 0.75rem; } .people .now { background: var(--accent-soft); border-color: var(--accent); } .people i { font-style: normal; } .c-line { height: 260px; border: 0; background: none; border-radius: 0; } .kinds { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.3rem 0 0; } .kinds button { white-space: normal; text-align: left; } .kinds .right { border-color: #2fb58a; box-shadow: 0 0 0 1px #2fb58a; } .kinds .wrong { border-color: #e2654d; box-shadow: 0 0 0 1px #e2654d; } .kinds button:disabled { opacity: 1; } .q { margin: 0.8rem 0 0.4rem; font-weight: 650; } .say { margin: 0.8rem 0 0; min-height: 6em; } .say p { margin: 0 0 0.4rem; }
        @container (max-width: 560px) { .c-line { height: 300px; } .say { min-height: 11em; } }
      </style>
      <div class="sim" part="sim">
        ${head('How long do you look?', 'Seven people come to a doctor and say: I do not feel well', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="people" role="group" aria-label="Who?">${CASES.map((c, i) => `<button type="button" data-i="${i}">${c.name}<i></i></button>`).join('')}</div>
        <div class="top">${seg('span', 'How far back do you ask?', SPANS.map(([k, n]) => [k, n]))}</div>
        <canvas class="c-line" role="img"></canvas>
        <p class="q"></p>
        <div class="kinds" role="group" aria-label="What is it?">${KINDS.map((k) => `<button type="button" data-k="${k.id}">${k.name}</button>`).join('')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['1 to 7', 'choose a person'], ['R', 'start again']])}
      </div>`);
    const keys: Record<string, () => void> = {};
    CASES.forEach((_, i) => (keys[String(i + 1)] = () => this.visit(i)));
    this.wireTransport(keys);
    this.root.querySelectorAll<HTMLButtonElement>('.people button').forEach((b) => b.addEventListener('click', () => this.visit(Number(b.dataset.i))));
    this.root.querySelectorAll<HTMLButtonElement>('.kinds button').forEach((b) =>
      b.addEventListener('click', () => {
        if (this.said[this.who]) return;
        this.said[this.who] = { kind: b.dataset.k as Kind, span: this.span };
        this.span = 'all';
        this.sync();
      }),
    );
    this.onRadio('span', (v) => {
      this.span = v;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-line') as HTMLCanvasElement], `${CASES[this.who].name}: mood over six years`, 'how-long.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.span === 'all' ? 'all' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = LONG_PRESETS[name] ?? LONG_PRESETS.start;
    this.who = p.who;
    this.span = p.span;
    this.said[p.who] = null;
    this.sync();
  }
  reset(): void {
    this.said = CASES.map(() => null);
    this.applyPreset('start');
  }
  stepOnce(): void {}
  protected tick(): void {
    this.pause();
  }
  private visit(i: number) {
    this.who = i;
    this.span = this.said[i] ? 'all' : 'week';
    this.sync();
  }
  /** The part of the line that can be seen: from, to */
  private get range(): [number, number] {
    if (this.span === 'all') return [0, WEEKS];
    const n = SPANS.find(([k]) => k === this.span)![2];
    const v = CASES[this.who].visit;
    return [v - n, v];
  }

  private words(): string {
    const p = CASES[this.who];
    const said = this.said[this.who];
    const right = KINDS.find((k) => k.id === p.kind)!;
    if (said) {
      const good = said.kind === p.kind;
      const done = this.said.filter(Boolean).length;
      const hits = CASES.filter((c, i) => this.said[i]?.kind === c.kind).length;
      const early = said.span !== 'all' ? ` You decided after ${said.span === 'week' ? 'one week' : said.span === 'two' ? 'two weeks' : 'one year'} of ${p.name}'s life.` : '';
      const why = !good && p.kind.startsWith('bipolar') && ['one', 'many'].includes(said.kind) ? ` This mistake is made all the time. People ask for help when they are low, and hardly anybody mentions a good time as a problem. For ${p.name}, it matters: the treatment is a different one.` : '';
      return `<p><strong>${good ? 'Yes' : 'Not this time'}: ${right.name.toLowerCase().replace('bipolar i d', 'bipolar I d').replace('bipolar ii', 'bipolar II')}.</strong> ${right.about}${early}${why}</p>${done === CASES.length ? `<p>You have seen all seven, and ${hits} of your answers were right.</p>` : ''}`;
    }
    const [a, b] = this.range;
    const s = look(p.mood, a, b);
    const seen: Record<string, string> = {
      week: `You see one week. ${s.low ? 'It is a very bad one.' : 'It is not a good one.'} Everybody has such a week.`,
      two: `${s.low === 2 ? 'Two very bad weeks in a row. This is the shortest time that counts as a depressive episode.' : 'Two weeks, and not both of them are very bad.'}`,
      year: `In this year, ${s.low === 0 ? 'no week was' : s.low === 1 ? 'one week was' : `${s.low} weeks were`} in the lowest band. ${s.high ? '' : 'You do not see a high.'}`,
      all: `Now you see everything: ${s.low} very low weeks and ${s.high} very high ones.`,
    };
    return `<p>${seen[this.span]}</p><p>Go back as far as you like, and then decide. How early can you be sure?</p>`;
  }
  private sync() {
    this.setRadio('span', this.span);
    const said = this.said[this.who];
    const p = CASES[this.who];
    this.root.querySelectorAll<HTMLButtonElement>('.people button').forEach((b, i) => {
      b.classList.toggle('now', i === this.who);
      b.setAttribute('aria-pressed', String(i === this.who));
      const m = this.said[i] ? (this.said[i]!.kind === CASES[i].kind ? ' ✓' : ' ✗') : '';
      const e = b.querySelector('i')!;
      if (e.textContent !== m) e.textContent = m;
    });
    this.root.querySelectorAll<HTMLButtonElement>('.kinds button').forEach((b) => {
      b.disabled = said !== null;
      b.classList.toggle('right', said !== null && b.dataset.k === p.kind);
      b.classList.toggle('wrong', said !== null && said.kind === b.dataset.k && said.kind !== p.kind);
    });
    this.text('.q', `What is the best description of ${p.name}?`);
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const [a, b] = this.range;
    const v = look(p.mood, a, b);
    this.$('.c-line').setAttribute('aria-label', `Mood of ${p.name}, ${v.weeks} ${v.weeks === 1 ? 'week' : 'weeks'} visible: ${v.low} very low, ${v.high} very high, the longest low time ${v.run} ${v.run === 1 ? 'week' : 'weeks'}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-line') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', surface: '--surface', soft: '--surface-2', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const small = w < 520;
    const L = small ? 4 : 118;
    const T = 24;
    const B = h - 22;
    const X = (i: number) => L + ((i + 0.5) / WEEKS) * (w - L - 4);
    const Y = (v: number) => T + ((4 - v) / 8) * (B - T);
    // Three bands: very high, ordinary, very low
    c.fillStyle = withAlpha(UP, 0.14);
    c.fillRect(L, Y(4), w - L - 4, Y(HIGH) - Y(4));
    c.fillStyle = withAlpha(DOWN, 0.16);
    c.fillRect(L, Y(LOW), w - L - 4, Y(-4) - Y(LOW));
    c.strokeStyle = pal.border;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(L, Y(0));
    c.lineTo(w - 4, Y(0));
    c.stroke();
    const [a, b] = this.range;
    const p = CASES[this.who];
    const { mood, visit } = p;
    c.save();
    c.beginPath();
    c.rect(X(a - 0.5), 0, b - a <= 2 ? 0 : X(b - 0.5) - X(a - 0.5), h);
    c.clip();
    for (const [col, lim] of [[DOWN, LOW], [UP, HIGH]] as const) {
      c.fillStyle = withAlpha(col, 0.75);
      c.beginPath();
      c.moveTo(X(0), Y(lim));
      mood.forEach((v, i) => c.lineTo(X(i), Y(lim < 0 ? Math.min(v, lim) : Math.max(v, lim))));
      c.lineTo(X(WEEKS - 1), Y(lim));
      c.fill();
    }
    c.strokeStyle = pal.text;
    c.lineWidth = 1.8;
    c.lineJoin = 'round';
    c.beginPath();
    mood.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
    c.stroke();
    c.restore();
    // What nobody has asked about yet
    c.fillStyle = pal.soft;
    const hide = (x0: number, x1: number) => {
      if (x1 - x0 < 2) return;
      c.fillRect(x0, T, x1 - x0, B - T);
      c.save();
      c.beginPath();
      c.rect(x0, T, x1 - x0, B - T);
      c.clip();
      c.strokeStyle = withAlpha(pal.text, 0.09);
      c.lineWidth = 5;
      c.beginPath();
      for (let x = x0 - (B - T); x < x1; x += 16) {
        c.moveTo(x, B);
        c.lineTo(x + B - T, T);
      }
      c.stroke();
      c.restore();
    };
    const few = b - a <= 2;
    const left = few ? X(b - 0.5) - (b - a) * 13 - 6 : X(a - 0.5);
    hide(L, left);
    hide(X(b - 0.5), w - 4);
    if (few) {
      c.strokeStyle = pal.accent;
      c.lineWidth = 1.5;
      c.strokeRect(left, T, X(b - 0.5) - left, B - T);

      // One or two weeks are thinner than the line itself, so each of them gets a large dot
      for (let i = a; i < b; i++) {
        c.fillStyle = mood[i] <= LOW ? DOWN : mood[i] >= HIGH ? UP : pal.muted;
        c.strokeStyle = pal.text;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(X(b - 0.5) - (b - 1 - i) * 13 - 9.5, Y(mood[i]), 5, 0, 7);
        c.fill();
        c.stroke();
      }
    }
    // The day of the visit
    const xv = X(visit - 0.5);
    c.strokeStyle = pal.accent;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(xv, 17);
    c.lineTo(xv, B);
    c.stroke();
    c.font = '600 12px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.textAlign = 'center';
    c.fillText('the visit', xv, 12);
    c.font = '12px system-ui, sans-serif';
    c.lineJoin = 'round';
    const label = (s: string, y: number, strong: boolean) => {
      c.font = `${strong ? 600 : 400} 12px system-ui, sans-serif`;
      c.fillStyle = strong ? pal.text : pal.muted;
      if (small) {
        c.textAlign = 'left';
        c.strokeStyle = pal.surface;
        c.lineWidth = 4;
        c.strokeText(s, L + 4, y);
        c.fillText(s, L + 4, y);
      } else {
        c.textAlign = 'right';
        c.fillText(s, L - 8, y);
      }
    };
    label('very high', Y(3) + 4, true);
    label('ordinary', Y(0) + 4, false);
    label('very low', Y(-3) + 4, true);
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (let y = 0; y < 6; y++) c.fillText(small ? String(y + 1) : `year ${y + 1}`, X(y * 52 + 26), h - 5);
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-how-long')) customElements.define('nc-how-long', HowLongElement);
