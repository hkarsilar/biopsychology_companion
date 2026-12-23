import { SimElement } from '../shared/sim-element';
import { footer, head, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { course, reach, tree, WEEKS, type Branch, type Day, type Load } from './model';

/**
 * <nc-trees-in-a-storm>: sixteen weeks of stress or rest, a neuron in the hippocampus and one in the amygdala.
 *
 * Attributes: preset (start | short | long | pauses), lab-href.
 */
const plan = (s: string) => [...s].map((c) => Number(c) as Load);
export const TREE_PRESETS: Record<string, string> = { start: '0222220000000000', short: '0200000000000000', long: '0111111111111111', pauses: '0110110110110110' };
const LOADS = ['quiet', 'hard', 'very hard'];
const [HIP, AMY, CORT] = ['#3f8fd6', '#e2654d', '#d99a1b'];

export class TreesInAStormElement extends SimElement {
  private plan: Load[] = plan(TREE_PRESETS.start);
  private days: Day[] = course(this.plan);
  /** Days that have passed */
  private now = 0;
  private speed = 1;
  private trees: [Branch[], Branch[]] = [tree(rng(12)), tree(rng(25))];

  protected build(): void {
    this.html(`
      <style>
        .c-trees { aspect-ratio: 2 / 1; height: auto; border-radius: 12px; border: 1px solid var(--border); background: #f1ead6; } .weeks { display: grid; grid-template-columns: repeat(16, minmax(0, 1fr)); gap: 3px; margin: 0.3rem 0 0; } .weeks button { padding: 0; min-width: 0; min-height: 2.9rem; border-radius: 6px; flex-direction: column; justify-content: flex-end; overflow: hidden; gap: 0; position: relative; font-size: 0.78em; font-weight: 600; background: var(--surface-2); } .weeks i { display: block; position: absolute; left: 0; right: 0; bottom: 0; height: var(--h); background: color-mix(in srgb, ${CORT} 62%, transparent); } .weeks b { position: relative; padding-bottom: 0.15rem; } .weeks .now { outline: 2.5px solid var(--accent); outline-offset: -1px; } .lab { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.1rem 1rem; margin: 0.9rem 0 0; font-weight: 650; } .lab small { font-weight: 500; color: var(--text-muted); } .c-chart { height: 170px; border: 0; background: none; border-radius: 0; margin-top: 0.5rem; } .say { margin: 0.6rem 0 0; min-height: 6em; } .say p { margin: 0 0 0.4rem; }
        @container (max-width: 560px) { .c-trees { aspect-ratio: 4 / 3; } .weeks { grid-template-columns: repeat(8, minmax(0, 1fr)); } .say { min-height: 11em; } }
      </style>
      <div class="sim" part="sim">
        ${head('Trees in a storm', 'The same weeks of stress, seen by two neurons', transport({ step: 'One week', reset: 'Back to the first day', speeds: [[0.5, '0.5×'], [1, '1×'], [3, '3×']] }))}
        <canvas class="c-trees" role="img"></canvas>
        <p class="lab"><span>Your plan for sixteen weeks</span><small>Press a week: quiet, hard, very hard</small></p>
        <div class="weeks">${Array.from({ length: WEEKS }, (_, i) => `<button type="button" data-w="${i}"><i></i><b>${i + 1}</b></button>`).join('')}</div>
        <canvas class="c-chart" role="img"></canvas>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['S', 'one week'], ['R', 'back to the first day']])}
      </div>`);
    this.wireTransport();
    (this.$('.speed') as HTMLSelectElement).value = '1';
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.root.querySelectorAll<HTMLButtonElement>('.weeks button').forEach((b) =>
      b.addEventListener('click', () => {
        const i = Number(b.dataset.w);
        this.plan[i] = ((this.plan[i] + 1) % 3) as Load;
        this.days = course(this.plan);
        this.sync();
      }),
    );
    this.on('.png', 'click', () => this.savePng([this.$('.c-trees') as HTMLCanvasElement, this.$('.c-chart') as HTMLCanvasElement], 'Trees in a storm', 'trees-in-a-storm.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ plan: this.plan.join('') }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const own = this.getAttribute('plan');
    if (own && /^[012]{16}$/.test(own)) {
      this.plan = plan(own);
      this.days = course(this.plan);
      this.sync();
    }
  }
  applyPreset(name: string): void {
    this.plan = plan(TREE_PRESETS[name] ?? TREE_PRESETS.start);
    this.days = course(this.plan);
    this.now = 0;
    this.sync();
  }
  reset(): void {
    this.now = 0;
    this.pause();
    this.sync();
  }
  stepOnce(): void {
    this.now = this.now >= WEEKS * 7 ? 0 : Math.min(WEEKS * 7, (Math.floor(this.now / 7) + 1) * 7);
    this.sync();
  }
  play(): void {
    if (this.now >= WEEKS * 7) this.now = 0;
    super.play();
  }
  protected tick(dt: number): void {
    const week = Math.floor(this.now / 7);
    this.now = Math.min(WEEKS * 7, this.now + dt * this.speed * 7);
    if (Math.floor(this.now / 7) !== week) this.sync();
    if (this.now >= WEEKS * 7) this.pause();
  }
  private get day(): Day {
    const i = Math.floor(this.now);
    const a = this.days[i];
    const b = this.days[Math.min(this.days.length - 1, i + 1)];
    const f = this.now - i;
    const m = (k: keyof Day) => a[k] + (b[k] - a[k]) * f;
    return { cortisol: m('cortisol'), hippocampus: m('hippocampus'), amygdala: m('amygdala') };
  }

  private words(): string {
    const d = this.day;
    const w = Math.round(this.now / 7);
    const h = Math.round((d.hippocampus - 1) * 100);
    const a = Math.round((d.amygdala - 1) * 100);
    const s = (v: number) => (v === 0 ? 'as on the first day' : `${Math.abs(v)}% ${v < 0 ? 'shorter' : 'longer'}`);
    if (w === 0) return '<p><strong>Day one.</strong> Two neurons of the same rat: one in the hippocampus, which it needs to find its way, and one in the amygdala, which it needs to be afraid. Press play.</p>';
    const calm = this.plan.slice(0, w).reverse().findIndex((x) => x > 0);
    const never = !this.plan.slice(0, w).some((x) => x > 0);
    const facts = `After ${w} ${w === 1 ? 'week' : 'weeks'}, the branches in the hippocampus are ${s(h)}, and in the amygdala ${s(a)}.`;
    const live = `<p>${facts} The rat ${h <= -20 ? 'often gets lost in a maze that it once knew' : h <= -8 ? 'makes more mistakes in a maze' : 'finds its way in a maze'}, and it ${a >= 25 ? 'freezes at every small noise' : a >= 10 ? 'is easily frightened' : 'is as brave as before'}.</p>`;
    if (never) return `${live}<p>Nothing has happened to this rat, and nothing has changed.</p>`;
    if (calm === 0) return `${live}<p>${h > -8 && a < 12 ? 'So far, there is little to see. One bad week does not change a brain.' : 'The same hormone, the same weeks, and the two trees go in opposite directions.'}</p>`;
    return `${live}<p>${h > -5 ? '<strong>The tree in the hippocampus has grown back.</strong>' : `The storm has been over for ${calm} ${calm === 1 ? 'week' : 'weeks'}, and the hippocampus is growing again.`} ${a >= 8 ? 'The one in the amygdala has kept its new branches. The storm is over, and the fear is still on duty.' : ''}</p>`;
  }
  private sync() {
    const at = Math.min(WEEKS - 1, Math.floor(this.now / 7));
    this.root.querySelectorAll<HTMLButtonElement>('.weeks button').forEach((b, i) => {
      b.style.setProperty('--h', ['8%', '48%', '96%'][this.plan[i]]);
      b.classList.toggle('now', i === at && this.now > 0);
      const s = `${i + 1}: week ${i + 1} is ${LOADS[this.plan[i]]}`;
      if (b.getAttribute('aria-label') !== s) b.setAttribute('aria-label', s);
    });
    const d = this.day;
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-trees').setAttribute('aria-label', `Two neurons after ${Math.round(this.now / 7)} weeks. Branches in the hippocampus: ${Math.round(d.hippocampus * 100)} percent of the first day. In the amygdala: ${Math.round(d.amygdala * 100)} percent.`);
    this.$('.c-chart').setAttribute('aria-label', `Curves over sixteen weeks for this plan. At the end: cortisol ${this.days[112].cortisol.toFixed(1)} times the quiet level, hippocampus ${Math.round(this.days[112].hippocampus * 100)} percent, amygdala ${Math.round(this.days[112].amygdala * 100)} percent.`);
    this.render();
  }

  protected render(): void {
    this.drawTrees();
    this.drawChart();
  }
  private drawTrees() {
    const cv = this.$('.c-trees') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#f1ead6';
    c.fillRect(0, 0, w, h);
    const d = this.day;
    const lengths = [d.hippocampus, d.amygdala];
    const names = ['Hippocampus', 'Amygdala'];
    const foot = 46;
    const k = Math.min((h - foot) / 2.12, w * 0.3);
    c.lineCap = 'round';
    const spine = Math.max(2, 4.5 * Math.min(1, k / 210));
    this.trees.forEach((t, i) => {
      const cx = w * (0.26 + 0.48 * i);
      const cy = (h - foot) * 0.64;
      const lim = reach(lengths[i]);
      const first = reach(1);
      for (const ghost of [true, false]) {
        const end = ghost ? first : lim;
        if (ghost && lim >= first) continue;
        for (const b of t) {
          if (b.d0 >= end) continue;
          const f = Math.min(1, (end - b.d0) / (b.d1 - b.d0));
          const [x0, y0] = [cx + b.x0 * k, cy - b.y0 * k];
          const [x1, y1] = [cx + (b.x0 + (b.x1 - b.x0) * f) * k, cy - (b.y0 + (b.y1 - b.y0) * f) * k];
          const extra = !ghost && lim > first + 0.005 && (b.d0 + b.d1) / 2 > first;
          c.strokeStyle = ghost ? 'rgba(120, 100, 70, 0.26)' : extra ? '#b03a22' : '#3a2a1c';
          c.lineWidth = Math.max(1, (6.2 - b.order * 1.35) * (k / 220) * (1 - 0.25 * b.d0));
          c.beginPath();
          c.moveTo(x0, y0);
          c.lineTo(x1, y1);
          c.stroke();
          if (!ghost && b.order > 0 && (k > 130 || b.order < 3)) {
            // Spines, a few on each piece
            c.lineWidth = 1.1;
            const nx = -(y1 - y0);
            const ny = x1 - x0;
            const l = Math.hypot(nx, ny) || 1;
            c.beginPath();
            for (const [q, side] of [[0.25, 1], [0.6, -1], [0.95, 1]]) {
              if (q > f) continue;
              const [sx, sy] = [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q];
              c.moveTo(sx, sy);
              c.lineTo(sx + (nx / l) * spine * side, sy + (ny / l) * spine * side);
            }
            c.stroke();
          }
        }
      }
      c.fillStyle = '#3a2a1c';
      c.beginPath();
      c.moveTo(cx - k * 0.075, cy + k * 0.06);
      c.quadraticCurveTo(cx - k * 0.05, cy - k * 0.03, cx, cy - k * 0.11);
      c.quadraticCurveTo(cx + k * 0.05, cy - k * 0.03, cx + k * 0.075, cy + k * 0.06);
      c.quadraticCurveTo(cx, cy + k * 0.1, cx - k * 0.075, cy + k * 0.06);
      c.fill();
      c.textAlign = 'center';
      if (i === 0) {
        c.fillStyle = '#e4d9ba';
        c.fillRect(0, h - foot, w, foot);
      }
      c.fillStyle = '#2b2116';
      c.font = `700 ${w < 520 ? 14 : 16}px system-ui, sans-serif`;
      c.fillText(names[i], cx, h - 26);
      c.font = '600 13px system-ui, sans-serif';
      const p = Math.round((lengths[i] - 1) * 100);
      c.fillText(p === 0 ? 'branches as on day 1' : `branches ${p > 0 ? '+' : '−'}${Math.abs(p)}%`, cx, h - 9);
    });
    c.textAlign = 'left';
    c.lineCap = 'butt';
  }
  private drawChart() {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', border: '--border', surface: '--surface' });
    c.clearRect(0, 0, w, h);
    const small = w < 520;
    const R = small ? 6 : 96;
    const [T, B] = [8, h - 20];
    const X = (d: number) => 2 + (d / (WEEKS * 7)) * (w - 2 - R);
    const Y = (v: number) => B - ((v - 0.5) / 1.15) * (B - T);
    // Cortisol is drawn on its own scale, as a soft hill in the background
    const C = (v: number) => B - ((v - 0.9) / 2.9) * (B - T);
    c.strokeStyle = pal.border;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(2, Y(1));
    c.lineTo(w - R, Y(1));
    c.stroke();
    const upto = Math.floor(this.now);
    c.fillStyle = withAlpha(CORT, 0.28);
    c.beginPath();
    c.moveTo(X(0), B);
    for (let i = 0; i <= upto; i++) c.lineTo(X(i), C(this.days[i].cortisol));
    c.lineTo(X(this.now), C(this.day.cortisol));
    c.lineTo(X(this.now), B);
    c.fill();
    for (const [key, col] of [['hippocampus', HIP], ['amygdala', AMY]] as const) {
      for (const past of [false, true]) {
        c.strokeStyle = past ? col : withAlpha(col, 0.35);
        c.lineWidth = past ? 3 : 1.5;
        c.setLineDash(past ? [] : [4, 5]);
        c.beginPath();
        for (let i = 0; i <= (past ? upto : WEEKS * 7); i++) i ? c.lineTo(X(i), Y(this.days[i][key])) : c.moveTo(X(i), Y(this.days[i][key]));
        if (past) c.lineTo(X(this.now), Y(this.day[key]));
        c.stroke();
      }
      c.setLineDash([]);
    }
    c.font = '600 12px system-ui, sans-serif';
    c.lineJoin = 'round';
    const end = this.days[WEEKS * 7];
    const mark = (s: string, x: number, y: number) => {
      c.strokeStyle = pal.surface;
      c.lineWidth = 4;
      c.strokeText(s, x, y);
      c.fillStyle = pal.text;
      c.fillText(s, x, y);
    };
    c.textAlign = small ? 'right' : 'left';
    const lx = small ? w - 8 : w - R + 6;
    const up = small ? -7 : 4;
    mark('hippocampus', lx, Y(end.hippocampus) + (small ? 16 : 4));
    mark('amygdala', lx, Y(Math.max(end.amygdala, 1.13)) + up);
    c.textAlign = 'left';
    mark('cortisol', X(6), B - 5);
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    c.textAlign = 'center';
    for (const q of [4, 8, 12, 16]) c.fillText(small ? String(q) : `week ${q}`, Math.min(w - 20, X(q * 7 - 3.5)), h - 5);
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-trees-in-a-storm')) customElements.define('nc-trees-in-a-storm', TreesInAStormElement);
