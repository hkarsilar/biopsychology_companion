import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { FAIL, needs, pattern, score, scores, type Mind, type Setup } from './model';

/**
 * <nc-two-patients>: try to make a double dissociation with one shared system, and then with two.
 *
 * Attributes: preset, present, lab-href.
 */

export const PATIENT_PRESETS: Record<string, Setup> = {
  start: { mind: 'one', damage: [[0, 0], [0, 0]], gap: 0 },
  single: { mind: 'one', damage: [[0.5, 0.5], [0, 0]], gap: 0.8 },
  challenge: { mind: 'one', damage: [[0.45, 0.45], [0.6, 0.6]], gap: 0.5 },
  double: { mind: 'two', damage: [[0.75, 0], [0, 0.75]], gap: 0 },
};
const COLOR = ['#e0823d', '#8f6ae8'];

export class TwoPatientsElement extends SimElement {
  private s: Setup = structuredClone(PATIENT_PRESETS.start);
  private won = { single: false, double: false };

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 1rem; align-items: start; }
        .c-plot { aspect-ratio: 1.12; } .who { border-left: 4px solid; padding-left: 0.7rem; margin: 0.9rem 0; } .who strong { display: block; margin-bottom: 0.3rem; }
        ul.goals { list-style: none; margin: 0.8rem 0 0; padding: 0; display: grid; gap: 0.25rem; } .say { min-height: 6em; margin-top: 0.7rem; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('One system or two?', 'Two tests, two patients. Which scores can one damaged system produce?', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="main">
          <div>
            ${seg('mind', 'How many systems', [['one', 'One system for both tests'], ['two', 'A system for each test']])}
            ${[0, 1].map((i) => `<div class="who" style="border-color:${COLOR[i]}"><strong>Patient ${i + 1}</strong>${slider(`a${i}`, 'Damage', 0, 100, 5)}<div class="b${i}">${slider(`b${i}`, 'Damage to system B', 0, 100, 5)}</div></div>`).join('')}
            ${slider('gap', 'Which test is harder?', -100, 100, 10)}
            <ul class="goals"><li class="g1"></li><li class="g2"></li></ul>
          </div>
          <figure><canvas class="c-plot" role="img" aria-label="Scores of both patients in test A and test B"></canvas><figcaption class="cap"></figcaption></figure>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('mind', (v) => {
      this.s.mind = v as Mind;
      this.sync();
    });
    for (const i of [0, 1] as const) {
      this.onRange(`a${i}`, (v) => {
        this.s.damage[i][0] = v / 100;
        this.sync();
      });
      this.onRange(`b${i}`, (v) => {
        this.s.damage[i][1] = v / 100;
        this.sync();
      });
    }
    this.onRange('gap', (v) => {
      this.s.gap = v / 100;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-plot') as HTMLCanvasElement], 'One system or two?', 'dissociation.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({}));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  applyPreset(name: string): void {
    this.s = structuredClone(PATIENT_PRESETS[name] ?? PATIENT_PRESETS.start);
    this.sync();
  }
  reset(): void {
    this.won = { single: false, double: false };
    this.applyPreset('start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private sync() {
    const s = this.s;
    const one = s.mind === 'one';
    this.setRadio('mind', s.mind);
    for (const i of [0, 1] as const) {
      const pct = (k: 0 | 1) => `${Math.round(s.damage[i][k] * 100)}%`;
      this.setRange(`a${i}`, s.damage[i][0] * 100, pct(0));
      this.setRange(`b${i}`, s.damage[i][1] * 100, pct(1));
      this.$(`div.b${i}`).hidden = one;
      this.$(`input.a${i}`).closest('.slider')!.querySelector('label')!.textContent = one ? 'Damage to the shared system' : 'Damage to system A';
    }
    this.setRange('gap', s.gap * 100, Math.abs(s.gap) < 0.05 ? 'equally hard' : `test ${s.gap > 0 ? 'B' : 'A'}`);
    const p = pattern(s);
    if (one && p === 'single') this.won.single = true;
    if (!one && p === 'double') this.won.double = true;
    this.text('.g1', `${this.won.single ? '✓' : '○'} Make one patient fail in one test only, with one system.`);
    this.text('.g2', `${this.won.double ? '✓' : '○'} Make a double dissociation.${one ? ' Try it with one system first.' : ''}`);
    this.text('.cap', one ? 'The line shows every pair of scores that one system can give with these two tests.' : 'With two systems, every point of the square can be reached.');
    const say: Record<string, string> = {
      double: '<strong>A double dissociation.</strong> One patient fails only in test A, the other only in test B. No single system can do this, whatever the difficulty of the tests. So the two tests must need at least partly different systems.',
      single: one
        ? '<strong>A dissociation, but only a single one.</strong> One patient fails in one test and passes the other, and yet there is just one system here. The harder test simply breaks first.'
        : '<strong>A single dissociation.</strong> There are two systems here, but you could not prove it with these scores. A harder test would explain them as well.',
      both: '<strong>At least one patient fails in both tests.</strong> That tells you little: perhaps one system is damaged, perhaps two that lie side by side.',
      none: one ? '<strong>One system does both tests.</strong> Damage it, make one test harder, and try to get two patients with opposite problems.' : '<strong>Two systems.</strong> Damage a different one in each patient.',
    };
    const el = this.$('.say');
    if (el.innerHTML !== say[p]) el.innerHTML = say[p];
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const cv = this.$('.c-plot') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, t, b] = [46, 22, 20, 44];
    const X = (v: number) => l + (v / 100) * (w - l - r);
    const Y = (v: number) => h - b - (v / 100) * (h - t - b);
    // The two corners of a dissociation
    ctx.fillStyle = withAlpha(pal.accent, 0.12);
    ctx.fillRect(X(0), Y(100), X(FAIL) - X(0), Y(FAIL + 15) - Y(100));
    ctx.fillRect(X(FAIL + 15), Y(FAIL), X(100) - X(FAIL + 15), Y(0) - Y(FAIL));
    ctx.font = `500 12px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('only A fails', X(FAIL / 2), Y(94));
    ctx.fillText('only B fails', X(87), Y(6));
    ctx.fillText('both fail', X(FAIL / 2), Y(FAIL / 2 - 14));
    ctx.fillText('both fine', X(88), Y(82));
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(X(0), Y(100), X(100) - X(0), Y(0) - Y(100));
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(X(FAIL), Y(0));
    ctx.lineTo(X(FAIL), Y(100));
    ctx.moveTo(X(0), Y(FAIL));
    ctx.lineTo(X(100), Y(FAIL));
    ctx.stroke();
    ctx.setLineDash([]);
    for (const v of [0, 50, 100]) {
      ctx.textAlign = 'center';
      ctx.fillText(String(v), X(v), h - b + 13);
      ctx.textAlign = 'right';
      ctx.fillText(String(v), l - 6, Y(v));
    }
    ctx.textAlign = 'center';
    ctx.fillText('Points in test A', (l + w - r) / 2, h - 12);
    ctx.save();
    ctx.translate(12, (t + h - b) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText('Points in test B', 0, 0);
    ctx.restore();
    if (this.s.mind === 'one') {
      const n = needs(this.s.gap);
      ctx.strokeStyle = withAlpha(pal.muted, 0.9);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const left = 1 - i / 100;
        const [x, y] = [X(score(left, n[0])), Y(score(left, n[1]))];
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    const at = ([0, 1] as const).map((i) => scores(this.s, i));
    const near = Math.hypot(X(at[0][0]) - X(at[1][0]), Y(at[0][1]) - Y(at[1][1])) < 24;
    at.forEach(([a, c], i) => {
      const x = X(a) + (near ? (i ? 7 : -7) : 0);
      ctx.fillStyle = COLOR[i];
      ctx.strokeStyle = '#1b2233';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, Y(c), 13, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1b2233';
      ctx.font = `700 14px ${pal.font}`;
      ctx.fillText(String(i + 1), x, Y(c) + 0.5);
    });
  }
}

if (!customElements.get('nc-two-patients')) customElements.define('nc-two-patients', TwoPatientsElement);
