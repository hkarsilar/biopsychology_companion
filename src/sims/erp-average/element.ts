import { SimElement } from '../shared/sim-element';
import { footer, head, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { N, PEAKS, Session, T0, T1, time, truth, type Tone } from './model';

/**
 * <nc-erp-average>: tones, one messy EEG after the other, and the mean that slowly becomes clear.
 *
 * Attributes: preset, n (tones), ignore, up (negative up), present, lab-href.
 */

export const ERP_PRESETS: Record<string, { n?: number; ignore?: boolean }> = { start: {}, one: { n: 1 }, hundred: { n: 100 }, many: { n: 1000 }, ignore: { n: 1000, ignore: true } };
const COLOR: Record<Tone, string> = { common: '#4b96dd', rare: '#e5804a' };

export class ErpAverageElement extends SimElement {
  private s = new Session(true, 1);
  private attend = true;
  private up = false;
  private seed = 1;
  private todo = 0;
  private batch = 1;

  protected build(): void {
    this.html(`
      <style>
        .c-now { aspect-ratio: 3.6; } .c-mean { aspect-ratio: 2.1; } .c-now, .c-mean { width: 100%; } figure + figure { margin-top: 0.8rem; }
        .go { flex-wrap: wrap; margin-top: 0.8rem; } .opt { display: flex; flex-wrap: wrap; gap: 0.6rem 1.6rem; margin-top: 0.8rem; }
        .say { min-height: 4.6em; margin-top: 0.8rem; }
        @container (max-width: 640px) { .c-now { aspect-ratio: 2.2; } .c-mean { aspect-ratio: 1.35; } }
      </style>
      <div class="sim" part="sim">
        ${head('A whisper in the noise', 'Beep, beep, beep, beep, boop. One tone in five is rare. The person counts the rare ones.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <figure><canvas class="c-now" role="img" aria-label="The EEG around the last tone"></canvas><figcaption>One electrode on top of the head, one tone.</figcaption></figure>
        <figure><canvas class="c-mean" role="img" aria-label="The mean of all trials, for common and for rare tones"></canvas><figcaption class="cap"></figcaption></figure>
        <div class="row go"><button type="button" class="n1 primary">One tone</button><button type="button" class="n20">20 tones</button><button type="button" class="n200">200 tones</button></div>
        <div class="opt">${toggle('ignore', 'Read a book and ignore the tones')}${toggle('up', 'Draw negative upwards', 'As many older papers do')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['T', 'one tone'], ['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    for (const n of [1, 20, 200]) this.on(`.n${n}`, 'click', () => this.more(n));
    this.on('.ignore', 'change', (e) => {
      this.attend = !(e.target as HTMLInputElement).checked;
      const n = this.s.trials.common + this.s.trials.rare;
      this.begin(n);
    });
    this.on('.up', 'change', (e) => {
      this.up = (e.target as HTMLInputElement).checked;
      this.render();
    });
    this.addEventListener('keydown', (e) => {
      if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) this.more(1);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-now') as HTMLCanvasElement, this.$('.c-mean') as HTMLCanvasElement], 'A whisper in the noise', 'erp.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ n: this.total(), ignore: this.attend ? null : 1, up: this.up ? 1 : null }));
    this.up = this.hasAttribute('up');
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('n') || this.hasAttribute('ignore')) {
      this.attend = !this.hasAttribute('ignore');
      this.begin(this.numAttr('n', 0, 5000, 200));
    }
  }

  applyPreset(name: string): void {
    const p = ERP_PRESETS[name] ?? ERP_PRESETS.start;
    this.attend = !p.ignore;
    this.begin(p.n ?? 0);
  }
  reset(): void {
    this.begin(0);
  }
  stepOnce(): void {
    this.more(1);
  }
  private total() {
    return this.s.trials.common + this.s.trials.rare;
  }
  private begin(n: number) {
    this.pause();
    this.todo = 0;
    this.s = new Session(this.attend, ++this.seed * 31);
    if (n) this.more(n);
    this.sync();
  }
  private more(n: number) {
    if (this.reducedMotion || n === 1) {
      for (let i = 0; i < n; i++) this.s.trial();
      this.sync();
      return;
    }
    this.todo += n;
    this.batch = Math.max(1, Math.ceil(this.todo / 90));
    this.play();
  }
  protected tick(): void {
    for (let i = 0; i < this.batch && this.todo > 0; i++, this.todo--) this.s.trial();
    if (this.todo <= 0) this.pause();
    this.sync();
  }

  private sync() {
    const n = this.total();
    const { common, rare } = this.s.trials;
    this.setChecked('ignore', !this.attend);
    this.setChecked('up', this.up);
    this.text('.cap', n ? `Mean of ${common} common and ${rare} rare tones.` : 'Here the mean will appear.');
    let s: string;
    if (!n) s = '<strong>Play one tone.</strong> Somewhere in the EEG after it is the answer of the brain. Can you see it?';
    else if (this.todo > 0) s = `${n} tones…`;
    else if (n < 5) s = '<strong>Can you see an answer to the tone?</strong> Nobody can. The ongoing EEG is several times larger than the answer.';
    else if (rare < 12) s = `<strong>${n} tones.</strong> The common ones begin to show a pattern. The rare ones are still too few. Noise falls only with the square root of the number: four times as many tones for half the noise.`;
    else if (this.attend)
      s = `<strong>There it is.</strong> The first waves, up to about 200 ms, look the same for both tones: the ear and the auditory cortex. Then the curves part. Around 300 to 400 ms, only the rare tones have a large positive wave, the P3. The brain has noticed: this one counts.`;
    else s = `<strong>The first waves are still there, but the P3 is gone.</strong> The ears hear every tone, also when you read. The P3 comes only when the rare tone matters to you.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const last = this.s.last;
    this.plot('.c-now', 45, pal, (line) => {
      if (last) line(last.x, COLOR[last.tone], 1.8);
    });
    this.plot('.c-mean', 12, pal, (line, X, Y, ctx) => {
      const n = this.s.trials;
      for (const tone of ['common', 'rare'] as const) {
        const m = this.s.mean(tone);
        if (m) line(m, COLOR[tone], 2.6);
      }
      ctx.font = `600 12px ${pal.font}`;
      if (n.rare >= 40) {
        for (const p of PEAKS) {
          if (p.attend && !this.attend) continue;
          const y = truth(p.at, p.only ?? 'common', this.attend);
          ctx.fillStyle = p.only ? COLOR.rare : pal.text;
          ctx.fillText(p.name, X(p.at), Y(y + (y > 0 ? 1.6 : -1.6)));
        }
      }
    });
    const cv = this.$('.c-mean') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const ctx = cv.getContext('2d')!;
    ctx.textAlign = 'right';
    ctx.font = `700 13px ${pal.font}`;
    (['rare', 'common'] as const).forEach((tone, i) => {
      ctx.fillStyle = COLOR[tone];
      ctx.fillText(tone === 'rare' ? 'rare: boop' : 'common: beep', cv.offsetWidth - 10, 16 + i * 17);
    });
  }
  private plot(sel: string, top: number, pal: Record<string, string>, draw: (line: (x: ArrayLike<number>, c: string, w: number) => void, X: (t: number) => number, Y: (v: number) => number, ctx: CanvasRenderingContext2D) => void) {
    const cv = this.$(sel) as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, b] = [42, 10, 22];
    const X = (t: number) => l + ((t - T0) / (T1 - T0)) * (w - l - r);
    const mid = (h - b) / 2;
    const Y = (v: number) => mid + (this.up ? 1 : -1) * (Math.max(-top, Math.min(top, v)) / top) * (mid - 6);
    ctx.fillStyle = withAlpha(pal.accent, 0.12);
    ctx.fillRect(X(0), 0, X(60) - X(0), h - b);
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let t = 0; t <= T1; t += 100) {
      ctx.moveTo(X(t), 0);
      ctx.lineTo(X(t), h - b);
    }
    ctx.stroke();
    ctx.strokeStyle = pal.muted;
    ctx.beginPath();
    ctx.moveTo(l, Y(0));
    ctx.lineTo(w - r, Y(0));
    ctx.stroke();
    ctx.font = `500 11px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const step = w < 480 ? 200 : 100;
    for (let t = 0; t <= T1; t += step) ctx.fillText(t + step > T1 ? `${t} ms` : String(t), Math.min(w - 20, X(t)), h - 10);
    ctx.fillText('tone', X(30), 10);
    ctx.textAlign = 'right';
    const mark = top > 20 ? 30 : 8;
    for (const v of [mark, 0, -mark]) ctx.fillText(v > 0 ? `+${v} µV` : String(v).replace('-', '−'), l - 5, Y(v));
    ctx.textAlign = 'center';
    draw((x, c, lw) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < N; i++) ctx.lineTo(X(time(i)), Y(x[i]));
      ctx.stroke();
    }, X, Y, ctx);
  }
}

if (!customElements.get('nc-erp-average')) customElements.define('nc-erp-average', ErpAverageElement);
