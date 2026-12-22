import { SimElement } from '../shared/sim-element';
import { footer, head, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { atLeast, chance, series, TRIALS, type Look, type Trial } from './model';

/**
 * <nc-half-a-smile>: two faces, each smiling on one half only. Which one looks happier? Twelve quick choices.
 *
 * Attributes: preset, turned (upside down), present, lab-href.
 */

export const SMILE_PRESETS: Record<string, { turned?: boolean }> = { start: {}, turned: { turned: true } };

export class HalfASmileElement extends SimElement {
  private trials: Trial[] = [];
  /** For every choice: was the smile on the left? */
  private picks: boolean[] = [];
  private turned = false;
  /** Results of upright and turned runs in this visit */
  private runs: { turned: boolean; left: number }[] = [];
  private seed = Math.floor(Math.random() * 1e6);

  protected build(): void {
    this.html(`
      <style>
        .faces { display: grid; gap: 0.6rem; max-width: 22rem; margin: 0 auto; grid-template-columns: minmax(0, 1fr); }
        .faces button { padding: 0.3rem; border-radius: 14px; width: 100%; } .faces canvas { display: block; width: 100%; aspect-ratio: 1.7; border: 0; border-radius: 10px; }
        .c-chart { aspect-ratio: 2; } .bar { margin-bottom: 0.7rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: center; }
        .say { min-height: 6em; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('Which face is happier?', 'Do not think long. Take the one that feels happier.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar">${toggle('turned', 'Faces upside down', 'Try this after a normal round')}</div>
        <div class="main">
          <div class="faces"><button type="button" class="up" aria-label="Upper face"><canvas class="c-up" aria-hidden="true"></canvas></button><button type="button" class="down" aria-label="Lower face"><canvas class="c-down" aria-hidden="true"></canvas></button></div>
          <div><figure class="result" hidden><canvas class="c-chart" role="img" aria-label="Your result among the results of pure guessing"></canvas><figcaption>Grey bars: how often each result appears when someone only guesses.</figcaption></figure><div class="caption say" aria-live="polite"></div></div>
        </div>
        ${footer([['↑ ↓', 'choose the upper or the lower face'], ['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.on('.turned', 'change', (e) => {
      this.turned = (e.target as HTMLInputElement).checked;
      this.reset();
    });
    this.on('.up', 'click', () => this.choose(true));
    this.on('.down', 'click', () => this.choose(false));
    this.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      this.choose(e.key === 'ArrowUp');
    });
    this.on('.png', 'click', () => this.savePng([this.$(this.picks.length < TRIALS ? '.c-up' : '.c-chart') as HTMLCanvasElement], 'Which face is happier?', 'half-a-smile.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ turned: this.turned ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('turned')) this.applyPreset('turned');
  }

  applyPreset(name: string): void {
    this.turned = !!(SMILE_PRESETS[name] ?? SMILE_PRESETS.start).turned;
    this.reset();
  }
  reset(): void {
    this.trials = series(++this.seed);
    this.picks = [];
    this.sync();
  }
  stepOnce(): void {}
  protected tick(): void {}

  private choose(upper: boolean) {
    const t = this.trials[this.picks.length];
    if (!t) return;
    this.picks.push(t.upperLeft === upper);
    if (this.picks.length === TRIALS) this.runs.push({ turned: this.turned, left: this.picks.filter(Boolean).length });
    this.sync();
  }
  private sync() {
    const n = this.picks.length;
    const over = n >= TRIALS;
    this.setChecked('turned', this.turned);
    this.$('.result').hidden = !over;
    for (const c of ['.up', '.down']) (this.$(c) as HTMLButtonElement).disabled = over;
    const el = this.$('.say');
    let s: string;
    if (!over) s = `<strong>${n + 1} of ${TRIALS}. Which face looks happier, the upper or the lower one?</strong> Each face smiles on one half only. ${n ? '' : 'The two are exact mirror images, so there is no wrong answer.'}`;
    else {
      const left = this.picks.filter(Boolean).length;
      const p = atLeast(left, TRIALS);
      s = `<strong>${left} of ${TRIALS} times you chose the smile on your left.</strong> `;
      s +=
        p < 0.06
          ? left > TRIALS / 2
            ? 'That is hard to explain by guessing. The left side of what you see goes to the right half of the brain, and in most people that half has more to say about faces.'
            : 'That is hard to explain by guessing, and it is the less common direction. Some people have it, more often left-handers.'
          : left > TRIALS / 2
            ? 'This is the common direction. In a classic study, right-handed people chose the smile on their left in about two out of three trials. But twelve trials are few, and guessing alone gives such a result quite often.'
            : 'No preference for the left here. With twelve trials, guessing alone gives such a result quite often. The effect is clear in groups, not in every person.';
      const [u, d] = [false, true].map((x) => this.runs.filter((r) => r.turned === x));
      if (u.length && d.length) {
        const mean = (r: typeof u) => Math.round((r.reduce((a, q) => a + q.left, 0) / r.length / TRIALS) * 100);
        s += ` <strong>So far: ${mean(u)}% to the left with normal faces, ${mean(d)}% upside down.</strong> In groups, the preference shrinks when faces are upside down, because then we no longer read them as faces.`;
      }
    }
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const t = this.trials[Math.min(this.picks.length, TRIALS - 1)];
    if (!t) return;
    for (const upper of [true, false]) {
      const cv = this.$(upper ? '.c-up' : '.c-down') as HTMLCanvasElement;
      if (!cv.offsetWidth) continue;
      const { w, h } = fitCanvas(cv);
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#dfe5ee';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h * 0.52);
      if (this.turned) ctx.rotate(Math.PI);
      // Two complete faces, one half of each. The other face is the mirror image.
      const left = t.upperLeft === upper;
      if (this.turned === left) ctx.scale(-1, 1);
      ctx.scale(h * 0.42, h * 0.42);
      for (const smile of [true, false]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(smile ? -3 : 0, -3, 3, 6);
        ctx.clip();
        face(ctx, t.look, smile);
        ctx.restore();
      }
      ctx.restore();
    }
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    if (this.picks.length < TRIALS || !cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const you = this.picks.filter(Boolean).length;
    const step = (w - 20) / (TRIALS + 1);
    const base = h - 38;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= TRIALS; k++) {
      const x = 10 + step * (k + 0.5);
      const bar = (chance(k, TRIALS) / chance(TRIALS / 2, TRIALS)) * (base - 44);
      ctx.fillStyle = k === you ? pal.accent : withAlpha(pal.muted, 0.45);
      ctx.fillRect(x - step * 0.38, base - Math.max(2, bar), step * 0.76, Math.max(2, bar));
      ctx.font = `${k === you ? 700 : 500} 12px ${pal.font}`;
      ctx.fillStyle = k === you ? pal.text : pal.muted;
      ctx.fillText(String(k), x, base + 12);
      if (k === you) ctx.fillText('you', x, base - Math.max(2, bar) - 12);
    }
    ctx.font = `500 12px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.fillText('times the smile on the left was chosen', w / 2, h - 10);
  }
}

/** One face, about 1 unit from the middle to the chin */
function face(ctx: CanvasRenderingContext2D, k: Look, smile: boolean) {
  const ink = '#2a211f';
  const line = (d: string, width: number, color = ink) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.stroke(new Path2D(d));
  };
  const blob = (x: number, y: number, rx: number, ry: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 7);
    ctx.fill();
  };
  const fill = (d: string, c: string) => {
    ctx.fillStyle = c;
    ctx.fill(new Path2D(d));
  };
  const W = k.wide * 0.72;
  if (k.style === 1 || k.style === 3) fill(`M${-W * 1.2} -.2 C${-W * 1.5} -1.35 ${W * 1.5} -1.35 ${W * 1.2} -.2 L${W * (k.style === 3 ? 1.38 : 1.2)} ${k.style === 3 ? 0.95 : 0.35} L${-W * (k.style === 3 ? 1.38 : 1.2)} ${k.style === 3 ? 0.95 : 0.35} Z`, k.hair);
  blob(0, 1.5, 1.15, 0.5, k.shirt);
  fill('M-.26 .6 L.26 .6 L.32 1.15 Q0 1.35 -.32 1.15 Z', k.skin);
  fill('M-.26 .82 Q0 1.02 .26 .82 L.27 .92 Q0 1.14 -.27 .92 Z', 'rgba(60, 25, 10, 0.18)');
  for (const s of [-1, 1]) blob(s * W * 1.02, 0.03, 0.11, 0.17, k.skin);
  fill(`M${-W} -.1 C${-W * 1.05} -1.12 ${W * 1.05} -1.12 ${W} -.1 C${W} .5 ${W * 0.62} .92 0 .95 C${-W * 0.62} .92 ${-W} .5 ${-W} -.1 Z`, k.skin);
  // Hair
  if (k.style === 0) fill(`M${-W * 1.04} -.12 C${-W * 1.25} -1.3 ${W * 1.25} -1.3 ${W * 1.04} -.12 C${W * 0.95} -.5 ${W * 0.8} -.62 0 -.6 C${-W * 0.8} -.62 ${-W * 0.95} -.5 ${-W * 1.04} -.12 Z`, k.hair);
  else if (k.style === 2) fill(`M${-W * 0.99} -.3 C${-W * 1.1} -1.18 ${W * 1.1} -1.18 ${W * 0.99} -.3 C${W * 0.8} -.75 ${W * 0.5} -.8 0 -.8 C${-W * 0.5} -.8 ${-W * 0.8} -.75 ${-W * 0.99} -.3 Z`, k.hair);
  else fill(`M${-W * 1.06} 0 C${-W * 1.3} -1.3 ${W * 1.3} -1.3 ${W * 1.06} 0 C${W * 1.02} -.35 ${W * 0.7} -.72 0 -.72 C${-W * 0.7} -.72 ${-W * 1.02} -.35 ${-W * 1.06} 0 Z`, k.hair);
  for (const s of [-1, 1]) {
    const x = s * 0.29;
    if (smile) blob(s * 0.42, 0.27, 0.15, 0.1, 'rgba(214, 80, 70, 0.22)');
    blob(x, -0.12, 0.125, smile ? 0.07 : 0.088, '#ffffff');
    blob(x, -0.12, 0.06, smile ? 0.062 : 0.068, '#4a3527');
    line(`M${x - 0.14} -.11 Q${x} ${smile ? -0.24 : -0.235} ${x + 0.14} -.11`, 0.032);
    if (smile) line(`M${x - 0.12} -.055 Q${x} -.02 ${x + 0.12} -.055`, 0.02, 'rgba(42, 33, 31, 0.6)');
    line(`M${x - 0.15} ${smile ? -0.34 : -0.32} Q${x} ${smile ? -0.42 : -0.37} ${x + 0.15} ${smile ? -0.34 : -0.32}`, 0.045, k.hair);
    if (k.glasses) {
      ctx.strokeStyle = '#333947';
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.roundRect(x - 0.2, -0.27, 0.4, 0.3, 0.1);
      ctx.stroke();
    }
    line(`M${s * 0.02} .24 Q${s * 0.09} .27 ${s * 0.1} .19`, 0.028, 'rgba(60, 25, 10, 0.6)');
    if (smile) line(`M${s * 0.17} .24 Q${s * 0.38} .33 ${s * 0.4} .46`, 0.02, 'rgba(60, 25, 10, 0.35)');
  }
  if (k.glasses) line('M-.09 -.13 Q0 -.17 .09 -.13', 0.03, '#333947');
  if (smile) {
    fill('M-.34 .41 Q0 .56 .34 .41 Q.2 .72 0 .72 Q-.2 .72 -.34 .41 Z', '#7d2a2e');
    fill('M-.3 .43 Q0 .57 .3 .43 L.25 .51 Q0 .62 -.25 .51 Z', '#ffffff');
    line('M-.36 .39 Q0 .57 .36 .39', 0.032, '#8f3b3b');
  } else {
    line('M-.24 .54 Q0 .55 .24 .54', 0.04, '#8f3b3b');
    line('M-.1 .64 Q0 .67 .1 .64', 0.02, 'rgba(60, 25, 10, 0.3)');
  }
}

if (!customElements.get('nc-half-a-smile')) customElements.define('nc-half-a-smile', HalfASmileElement);
