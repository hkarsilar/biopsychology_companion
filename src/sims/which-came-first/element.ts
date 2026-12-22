import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { possible, run, slope, STUDIES, WORLDS, type Result, type Study, type World } from './model';

/**
 * <nc-which-came-first>: three worlds, five studies, and one question about cause and effect.
 *
 * Attributes: preset (start | second | third), lab-href.
 */
const ORDER: World[][] = [
  ['scar', 'third', 'risk'],
  ['risk', 'scar', 'third'],
  ['third', 'risk', 'scar'],
];
export const CAME_PRESETS: Record<string, number> = { start: 0, second: 1, third: 2 };
const [WELL, ILL] = ['#2fa58a', '#d9722b'];

export class WhichCameFirstElement extends SimElement {
  private set = 0;
  private world = 0;
  private done: Study[] = [];
  private show: Study | null = null;
  private results = new Map<Study, Result>();
  private guess: World | null = null;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.35fr); gap: 1.1rem; align-items: start; } h4 { margin: 0 0 0.4rem; font-size: 1rem; } .studies { display: grid; gap: 0.4rem; } .studies button, .answers button { white-space: normal; text-align: left; justify-content: flex-start; flex-direction: column; align-items: flex-start; gap: 0.1rem; border-radius: 12px; padding: 0.45rem 0.75rem; line-height: 1.3; } .studies small { font-weight: 500; color: var(--text-muted); } .studies .now { border-color: var(--accent); background: var(--accent-soft); } .c-plot { height: 340px; border: 0; background: none; border-radius: 0; } .find { min-height: 3.4em; margin: 0.4rem 0 0; } .answers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; margin: 0.3rem 0 0; } .answers .right { border-color: #2fb58a; box-shadow: 0 0 0 1px #2fb58a; } .answers .wrong { border-color: #e2654d; box-shadow: 0 0 0 1px #e2654d; } .answers button:disabled { opacity: 1; } .q { margin: 1rem 0 0.4rem; } .say { margin: 0.8rem 0 0; min-height: 5em; } .say p { margin: 0 0 0.4rem; } .cost { font-weight: 500; color: var(--text-muted); font-size: 0.9em; }
        @container (max-width: 700px) { .two { grid-template-columns: minmax(0, 1fr); } .answers { grid-template-columns: minmax(0, 1fr); } .say { min-height: 9em; } .c-plot { height: 300px; } }
      </style>
      <div class="sim" part="sim">
        ${head('Which came first?', 'The hippocampus of people with depression is a little smaller. Why?', '<div class="transport"><button class="next" type="button">Another world</button><button class="reset" type="button" aria-label="Start again in this world" title="Start again in this world">↺</button></div>')}
        <div class="two"><div><h4>Do a study <span class="cost"></span></h4><div class="studies">${STUDIES.map((s) => `<button type="button" data-s="${s.id}"><span>${s.name}</span><small>${s.about}</small></button>`).join('')}</div></div>
        <div><canvas class="c-plot" role="img"></canvas><p class="find" aria-live="polite"></p></div></div>
        <h4 class="q">In which world are you?</h4>
        <div class="answers">${WORLDS.map((w) => `<button type="button" data-w="${w.id}">${w.name}</button>`).join('')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['1 to 5', 'do a study'], ['R', 'start again']])}
      </div>`);
    const keys: Record<string, () => void> = {};
    STUDIES.forEach((s, i) => (keys[String(i + 1)] = () => this.study(s.id)));
    this.wireTransport(keys);
    this.root.querySelectorAll<HTMLButtonElement>('.studies button').forEach((b) => b.addEventListener('click', () => this.study(b.dataset.s as Study)));
    this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b) =>
      b.addEventListener('click', () => {
        this.guess = b.dataset.w as World;
        this.sync();
      }),
    );
    this.on('.next', 'click', () => {
      this.world = (this.world + 1) % 3;
      this.fresh();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-plot') as HTMLCanvasElement], STUDIES.find((s) => s.id === this.show)?.name ?? 'Which came first?', 'which-came-first.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(CAME_PRESETS)[this.set] }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.set = CAME_PRESETS[name] ?? 0;
    this.world = 0;
    this.fresh();
  }
  reset(): void {
    this.fresh();
  }
  stepOnce(): void {}
  protected tick(): void {
    this.pause();
  }
  private get here(): World {
    return ORDER[this.set][this.world];
  }
  private fresh() {
    this.done = [];
    this.show = null;
    this.results.clear();
    this.guess = null;
    this.sync();
  }
  private study(s: Study) {
    if (!this.results.has(s)) {
      this.results.set(s, run(this.here, s, rng((WORLDS.findIndex((w) => w.id === this.here) * 5 + STUDIES.findIndex((q) => q.id === s) + 3) * 1931)));
      if (this.guess === null) this.done.push(s);
    }
    this.show = s;
    this.sync();
  }
  private finding(): string {
    const q = this.show ? this.results.get(this.show) : null;
    if (!q) return 'Choose a study on the left. Think first: what would you expect in each of the three worlds?';
    const pc = (v: number) => `${Math.abs(v).toFixed(0)}%`;
    if (q.study === 'years') {
      const s = slope(q.dots);
      return Math.abs(s) > 0.8 ? `People who were ill for longer have a smaller hippocampus: about ${Math.abs(s).toFixed(1)}% per year.` : 'It makes no difference whether somebody was ill for one year or for eight.';
    }
    const m = q.means as number[];
    if (q.study === 'once') return `The hippocampus of the ill people is about ${pc(m[0] - m[1])} smaller. But that is all you know.`;
    if (q.study === 'follow') return m[0] - m[1] < 2 ? `At 16, there was no difference. At 24, those who became ill have about ${pc(m[2] - m[3])} less.` : `Those who will become ill already have about ${pc(m[0] - m[1])} less at 16, when all of them are healthy. It does not change later.`;
    if (q.study === 'twins') return m[0] - m[1] > 2 ? `Same genes, same home, and still the ill twin has about ${pc(m[0] - m[1])} less.` : 'The ill twin and the healthy twin have the same volume.';
    const d = (m[0] - m[1] + m[2] - m[3]) / 2;
    return d > 2.4 ? `Also between people with the same kind of childhood, the ill ones have about ${pc(d)} less.` : `Between people with the same kind of childhood, there is no difference any more. But a hard childhood goes together with about ${pc((m[0] + m[1] - m[2] - m[3]) / 2)} less.`;
  }
  private words(): string {
    const open = possible(this.here, this.done);
    const w = WORLDS.find((x) => x.id === this.here)!;
    if (this.guess) {
      const ok = this.guess === this.here;
      const sure = open.length === 1;
      const n = this.done.length;
      return `<p><strong>${ok ? 'Yes' : 'No'}: ${w.name.toLowerCase()}.</strong> ${w.about}</p><p>${ok ? (sure ? `Your ${n === 1 ? 'one study was' : `${n} studies were`} enough to know it.${n > 2 ? ' Two would do.' : ''}` : 'It was a lucky guess, because your studies left more than one answer open. Which study was missing?') : sure ? 'Your studies had already ruled out your answer. Look at them once more.' : 'Your studies left more than one answer open. Which study would have helped?'} Now try another world.</p>`;
    }
    if (!this.done.length) return '<p>You have landed in one of three worlds. Each study costs years and a lot of money, so do as few as you can. When you are sure, choose an answer below the picture.</p>';
    if (this.done.length === 1 && this.done[0] === 'once') return '<p>This is the study that most newspapers write about, and it fits all three worlds.</p>';
    return `<p>${open.length === 1 ? 'Only one answer is left. Do you see which one, and why?' : `Your ${this.done.length === 1 ? 'study' : 'studies'} still ${this.done.length === 1 ? 'fits' : 'fit'} ${open.length === 2 ? 'two' : 'all three'} worlds.`}</p>`;
  }
  private sync() {
    this.root.querySelectorAll<HTMLButtonElement>('.studies button').forEach((b) => {
      const s = b.dataset.s as Study;
      b.classList.toggle('now', s === this.show);
      b.setAttribute('aria-pressed', String(s === this.show));
      const name = b.querySelector('span')!;
      const t = `${STUDIES.find((q) => q.id === s)!.name}${this.results.has(s) ? ' ✓' : ''}`;
      if (name.textContent !== t) name.textContent = t;
    });
    this.root.querySelectorAll<HTMLButtonElement>('.answers button').forEach((b) => {
      const w = b.dataset.w as World;
      b.disabled = this.guess !== null;
      b.classList.toggle('right', this.guess !== null && w === this.here);
      b.classList.toggle('wrong', this.guess === w && w !== this.here);
    });
    this.text('.cost', this.done.length ? `(${this.done.length} so far)` : '');
    this.text('.find', this.finding());
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-plot').setAttribute('aria-label', this.show ? `Result of the study “${STUDIES.find((q) => q.id === this.show)!.name}”, each dot is one person. ${this.finding()}` : 'No study has been done yet.');
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-plot') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', surface: '--surface', soft: '--surface-2' });
    c.clearRect(0, 0, w, h);
    const q = this.show ? this.results.get(this.show) : null;
    const [L, T, B] = [40, 26, h - 44];
    const Y = (v: number) => B - ((v - 78) / 38) * (B - T);
    c.font = '600 12px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('Volume of the hippocampus, 100 = average', 4, 12);
    c.font = '12px system-ui, sans-serif';
    for (const v of [80, 90, 100, 110]) {
      c.strokeStyle = pal.border;
      c.lineWidth = v === 100 ? 1.6 : 0.8;
      c.beginPath();
      c.moveTo(L, Y(v));
      c.lineTo(w - 4, Y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(String(v), L - 6, Y(v) + 4);
    }
    c.textAlign = 'center';
    if (!q) {
      c.fillStyle = pal.muted;
      c.fillText('no data yet', (L + w) / 2, Y(95));
      c.textAlign = 'left';
      return;
    }
    const dot = (x: number, y: number, col: string) => {
      c.fillStyle = withAlpha(col, 0.72);
      c.beginPath();
      c.arc(x, Math.max(T - 4, Math.min(B, y)), 3.4, 0, 7);
      c.fill();
    };
    if (q.study === 'years') {
      const X = (v: number) => L + 8 + (v / 8.4) * (w - L - 16);
      q.dots.forEach((d) => dot(X(d.x), Y(d.y), ILL));
      const s = slope(q.dots);
      const mx = q.dots.reduce((a, d) => a + d.x, 0) / q.dots.length;
      const my = q.dots.reduce((a, d) => a + d.y, 0) / q.dots.length;
      c.strokeStyle = pal.text;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(X(0.4), Y(my + s * (0.4 - mx)));
      c.lineTo(X(8), Y(my + s * (8 - mx)));
      c.stroke();
      c.fillStyle = pal.muted;
      for (const v of [2, 4, 6, 8]) c.fillText(String(v), X(v), B + 16);
      c.fillText('years of illness in the whole life', (L + w) / 2, B + 33);
      c.textAlign = 'left';
      return;
    }
    const n = q.labels.length;
    const slotW = (w - L - 4) / n;
    const X = (i: number) => L + slotW * (i + 0.5);
    const spread = rng(8);
    const at = q.dots.map((d) => ({ x: X(d.x) + (spread() - 0.5) * slotW * (q.pairs ? 0.16 : 0.5), y: Y(d.y), g: d.x }));
    if (q.pairs) {
      c.strokeStyle = withAlpha(pal.text, 0.22);
      c.lineWidth = 1;
      for (const [a, b] of q.pairs) {
        c.beginPath();
        c.moveTo(at[a].x, at[a].y);
        c.lineTo(at[b].x, at[b].y);
        c.stroke();
      }
    }
    for (const p of at) dot(p.x, p.y, p.g % 2 ? ILL : WELL);
    q.means.forEach((v, i) => {
      c.strokeStyle = pal.surface;
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(X(i) - slotW * 0.32, Y(v!));
      c.lineTo(X(i) + slotW * 0.32, Y(v!));
      c.stroke();
      c.strokeStyle = pal.text;
      c.lineWidth = 3;
      c.stroke();
    });
    if (n === 4) {
      c.strokeStyle = pal.muted;
      c.setLineDash([3, 5]);
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(L + slotW * 2, T - 6);
      c.lineTo(L + slotW * 2, B + 34);
      c.stroke();
      c.setLineDash([]);
    }
    const parts = q.labels.map((s) => s.split(': '));
    parts.forEach((p, i) => {
      const [top, low] = n === 4 ? (q.study === 'follow' ? [p[0], p[1]] : [p[1], p[0]]) : [p[0], ''];
      c.fillStyle = pal.text;
      c.font = '600 12px system-ui, sans-serif';
      c.fillText(n === 4 && slotW < 92 ? (i % 2 ? 'ill' : 'healthy') : top, X(i), B + 17);
      if (low && i % 2 === 0) {
        c.fillStyle = pal.muted;
        c.font = '12px system-ui, sans-serif';
        c.fillText(low, (X(i) + X(i + 1)) / 2, B + 34);
      }
    });
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-which-came-first')) customElements.define('nc-which-came-first', WhichCameFirstElement);
