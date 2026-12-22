import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { FieldImage, mix, parseColor, ramp } from '../shared/field-image';
import { footer, head, seg, transport } from '../shared/kit';
import { CORTEX, CortexModel, plasticity, type Eyes, type Stats } from './model';

/**
 * <nc-ocular-dominance>: a patch of a kitten's primary visual cortex between weeks 2 and 20.
 * Connections from the two eyes compete for space. Cover an eye at any age and watch the stripes.
 *
 * Attributes: preset (normal | early | late | squint | swap), present, lab-href.
 */

type Experiment = 'normal' | 'early' | 'late' | 'squint' | 'swap';
type Eye = keyof Eyes;

interface Plan {
  label: string;
  events: { week: number; eye: Eye; open: boolean }[];
  squint?: boolean;
  caption: string;
  result: (s: Stats) => string;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export const PLANS: Record<Experiment, Plan> = {
  normal: {
    label: 'Both eyes open',
    events: [],
    caption: 'Week 2: both eyes reach everywhere. Press Play and watch their connections sort themselves into stripes.',
    result: (s) => `Week 20. The eyes share the cortex equally: ${pct(s.left)} left, ${pct(s.right)} right. Many cells listen to both.`,
  },
  early: {
    label: 'Left eye covered, weeks 4 to 8',
    events: [
      { week: 4, eye: 'left', open: false },
      { week: 8, eye: 'left', open: true },
    ],
    caption: 'The left eye is covered from week 4 to week 8, and open again after that. Nothing is wrong with the eye itself.',
    result: (s) => `Week 20. The left eye has been open for 12 weeks again, but it still has only ${pct(s.left)} of the cortex. The territory it lost did not come back.`,
  },
  late: {
    label: 'Left eye covered, from week 14',
    events: [{ week: 14, eye: 'left', open: false }],
    caption: 'The same eye, covered for even longer, but only from week 14. The critical period is over by then.',
    result: (s) => `Week 20. Six weeks without light in the left eye, and it still holds ${pct(s.left)} of the cortex. Late experience hardly moves the borders.`,
  },
  squint: {
    label: 'Eyes that point in different directions',
    events: [],
    squint: true,
    caption: 'Both eyes are open, but they point in different directions, so they never see the same thing at the same moment.',
    result: (s) => `Week 20. Equal shares, but razor-sharp borders: only ${pct(s.both)} of the cells listen to both eyes. Such an animal sees poorly in depth.`,
  },
  swap: {
    label: 'Left covered, then right covered',
    events: [
      { week: 4, eye: 'left', open: false },
      { week: 6, eye: 'left', open: true },
      { week: 6, eye: 'right', open: false },
      { week: 8, eye: 'right', open: true },
    ],
    caption: 'The left eye is covered in weeks 4 and 5. Then the patch moves to the right eye while the critical period is still open.',
    result: (s) => `Week 20. The left eye won its territory back, and more: ${pct(s.left)}. During the critical period, a loss can still be reversed.`,
  },
};

const W = 126;
const H = 84;
const WEEKS_PER_SECOND = 1.4;

export class OcularDominanceElement extends SimElement {
  private experiment: Experiment = 'normal';
  private model!: CortexModel;
  private control!: CortexModel;
  private seed = 9;
  /** Stretches of time with an eye covered: [eye, from, to] */
  private covered: { eye: Eye; from: number; to: number | null }[] = [];
  /** Set as soon as somebody covers an eye by hand: the plan's own events then stop */
  private free = false;
  private acc = 0;
  private stats!: Stats;
  private controlStats!: Stats;
  private image = new FieldImage();
  private colours: Uint8ClampedArray | null = null;
  private colourKey = '';
  private cortex!: HTMLCanvasElement;
  private histogram!: HTMLCanvasElement;
  private timeline!: HTMLCanvasElement;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.cortex) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .od { display: grid; gap: var(--sim-gap); }
        @container (min-width: 760px) { .od { grid-template-columns: 1.55fr 1fr; align-items: start; } }
        .side { display: grid; gap: var(--sim-gap); }
        .eyes { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 0.5rem; }
        .eyes button { flex-direction: column; gap: 0.1rem; min-height: 3.4rem; border-radius: var(--radius); line-height: 1.15; white-space: normal; padding: 0.35rem 0.5rem; }
        .eyes button small { font-weight: 400; font-size: 0.8em; color: var(--text-muted); }
        .eyes .e-left { border: 2px solid var(--warn); }
        .eyes .e-right { border: 2px solid var(--accent); }
        .eyes svg { width: 6.2rem; height: auto; display: block; }
        canvas.time { background: var(--surface-2); }
      </style>
      <div class="sim" part="sim">
        ${head('Ocular dominance lab', 'Two eyes compete for the visual cortex of a growing kitten', transport({ step: 'Step a day', reset: 'Back to week 2' }))}
        <p class="caption" aria-live="off"></p>
        <div class="od">
          <figure>
            <canvas class="cortex" style="aspect-ratio: 3 / 2" role="img" aria-label="A patch of visual cortex seen from above. Colours show which eye drives each cell."></canvas>
            <figcaption><span class="legend">
              <span><i style="background: var(--warn)"></i>Driven by the left eye (L)</span>
              <span><i style="background: var(--accent)"></i>Driven by the right eye (R)</span>
              <span><i class="mixed" style="background: linear-gradient(90deg, var(--warn), var(--accent))"></i>Both</span>
            </span></figcaption>
          </figure>
          <div class="side">
            <div class="eyes" role="group" aria-label="Cover or open an eye">
              <button class="e-left" type="button" data-eye="left"><span>Left eye</span><small></small></button>
              <svg viewBox="0 0 120 112" aria-hidden="true">
                <path d="M22 44 L16 8 L48 26 Q60 22 72 26 L104 8 L98 44 Q108 66 92 88 Q78 104 60 104 Q42 104 28 88 Q12 66 22 44Z" fill="var(--surface-3)" stroke="var(--border-strong)" stroke-width="2.5" stroke-linejoin="round"/>
                <path d="M23 20 L27 38 L40 29Z M97 20 L93 38 L80 29Z" fill="var(--bad)" opacity="0.35"/>
                <g class="s-left"><ellipse cx="40" cy="56" rx="12" ry="11" fill="#fdf6dc" stroke="var(--warn)" stroke-width="4"/><ellipse cx="40" cy="56" rx="4" ry="9" fill="#111"/></g>
                <g class="s-right"><ellipse cx="80" cy="56" rx="12" ry="11" fill="#fdf6dc" stroke="var(--accent)" stroke-width="4"/><ellipse class="pupil-r" cx="80" cy="56" rx="4" ry="9" fill="#111"/></g>
                <g class="c-left" fill="var(--warn)"><path d="M8 40 L56 48" stroke="var(--warn)" stroke-width="4"/><rect x="25" y="42" width="30" height="27" rx="9"/></g>
                <g class="c-right" fill="var(--accent)"><path d="M112 40 L64 48" stroke="var(--accent)" stroke-width="4"/><rect x="65" y="42" width="30" height="27" rx="9"/></g>
                <path d="M55 76 L65 76 L60 82Z" fill="var(--bad)"/><path d="M60 82 Q54 90 48 86 M60 82 Q66 90 72 86" fill="none" stroke="var(--text-muted)" stroke-width="2.5" stroke-linecap="round"/>
              </svg>
              <button class="e-right" type="button" data-eye="right"><span>Right eye</span><small></small></button>
            </div>
            <figure>
              <canvas class="hist" style="aspect-ratio: 1.75 / 1" role="img"></canvas>
              <figcaption>How many cells listen to which eye. The dashed line is a kitten with both eyes open.</figcaption>
            </figure>
          </div>
        </div>
        <figure style="margin-top: var(--sim-gap)">
          <canvas class="time" style="height: 7.2rem" role="img"></canvas>
        </figure>
        <div class="readouts" role="group" aria-label="Readouts">
          <span><b>Age</b><span class="r-age"></span></span>
          <span><b>Left eye’s share</b><span class="r-left"></span></span>
          <span><b>Right eye’s share</b><span class="r-right"></span></span>
          <span><b>Listen to both</b><span class="r-both"></span></span>
        </div>
        <fieldset>
          <legend>Experiment</legend>
          ${seg('experiment', 'Experiment', (Object.keys(PLANS) as Experiment[]).map((k) => [k, PLANS[k].label]))}
          <p class="note tight">Or run your own: cover and open the eyes with the buttons whenever you like.</p>
        </fieldset>
        ${footer([
          ['Space', 'play or pause'],
          ['S', 'step a day'],
          ['R', 'back to week 2'],
        ])}
      </div>`);
    this.cortex = this.$('.cortex') as HTMLCanvasElement;
    this.histogram = this.$('.hist') as HTMLCanvasElement;
    this.timeline = this.$('.time') as HTMLCanvasElement;
    const name = this.getAttribute('preset') as Experiment;
    this.experiment = PLANS[name] ? name : 'normal';
    this.start();
    this.wire();
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    if (!PLANS[name as Experiment]) return;
    this.pause();
    this.experiment = name as Experiment;
    this.start();
    this.sync();
    this.render();
    this.play();
  }

  private start() {
    this.model = new CortexModel(W, H, rng(this.seed));
    this.control = new CortexModel(W, H, rng(this.seed));
    this.model.squint = PLANS[this.experiment].squint ?? false;
    this.covered = [];
    this.free = false;
    this.acc = 0;
    this.stats = this.model.stats();
    this.controlStats = this.control.stats();
  }

  // ---------- Contract ----------

  private advance() {
    if (this.model.week >= CORTEX.last) return;
    if (!this.free) for (const e of PLANS[this.experiment].events) if (this.model.week >= e.week && this.model.week < e.week + 1.01 / CORTEX.stepsPerWeek) this.setEye(e.eye, e.open);
    this.model.step();
    this.control.step();
    this.stats = this.model.stats();
    this.controlStats = this.control.stats();
  }

  protected tick(dt: number): void {
    this.acc += dt * WEEKS_PER_SECOND * CORTEX.stepsPerWeek;
    let n = 0;
    while (this.acc >= 1 && n < 3) {
      this.advance();
      this.acc -= 1;
      n++;
    }
    if (n) this.update();
    if (this.model.week >= CORTEX.last) {
      this.pause();
      this.update();
      this.announce(this.captionText(), true);
    }
  }

  play(): void {
    if (this.model && this.model.week >= CORTEX.last) {
      this.start();
      this.sync();
    }
    super.play();
  }

  stepOnce(): void {
    for (let i = 0; i < 2; i++) this.advance();
    this.update();
    this.announce(`Week ${this.model.week.toFixed(1)}. Left eye ${pct(this.stats.left)}, right eye ${pct(this.stats.right)}.`, true);
  }

  reset(): void {
    this.pause();
    this.start();
    this.sync();
  }

  private setEye(eye: Eye, open: boolean) {
    if (this.model.eyes[eye] === open) return;
    this.model.eyes = { ...this.model.eyes, [eye]: open };
    if (!open) this.covered.push({ eye, from: this.model.week, to: null });
    else {
      const last = [...this.covered].reverse().find((c) => c.eye === eye && c.to === null);
      if (last) last.to = this.model.week;
    }
    this.syncEyes();
  }

  // ---------- Controls ----------

  private wire() {
    this.wireTransport();
    this.root.querySelectorAll<HTMLButtonElement>('.eyes button').forEach((b) =>
      b.addEventListener('click', () => {
        const eye = b.dataset.eye as Eye;
        this.free = true;
        this.setEye(eye, !this.model.eyes[eye]);
        this.announce(`${eye === 'left' ? 'Left' : 'Right'} eye ${this.model.eyes[eye] ? 'open' : 'covered'}`, true);
        this.update();
        this.render();
      }),
    );
    this.onRadio('experiment', (v) => this.applyPreset(v));
    this.on('.png', 'click', () => this.savePng([this.cortex, this.histogram], `Ocular dominance, week ${Math.round(this.model.week)}`, 'ocular-dominance.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.experiment }));
  }

  private sync() {
    this.setRadio('experiment', this.experiment);
    this.syncEyes();
    this.update();
  }

  private syncEyes() {
    const show = (sel: string, on: boolean) => ((this.$(sel) as unknown as SVGElement).style.display = on ? '' : 'none');
    for (const eye of ['left', 'right'] as Eye[]) {
      const open = this.model.eyes[eye];
      const b = this.$(`.e-${eye}`);
      b.querySelector('small')!.textContent = open ? 'open' : 'covered';
      b.setAttribute('aria-pressed', String(!open));
      show(`.c-${eye}`, !open);
    }
    // With a squint, one pupil looks the other way.
    this.$('.pupil-r').setAttribute('cx', this.model.squint ? '73' : '80');
  }

  private captionText(): string {
    const plan = PLANS[this.experiment];
    const { week, eyes } = this.model;
    if (week >= CORTEX.last && !this.free) return plan.result(this.stats);
    if (week <= CORTEX.first + 0.01 && !this.free) return plan.caption;
    const p = plasticity(week);
    const shut = !eyes.left && !eyes.right ? 'Both eyes are covered. Neither has an advantage, so neither gains ground.' : !eyes.left ? 'The left eye is covered.' : !eyes.right ? 'The right eye is covered.' : 'Both eyes are open.';
    const one = eyes.left !== eyes.right;
    const effect = one ? (p > 0.35 ? ' The other eye’s connections are spreading into its territory.' : p > 0.03 ? ' Connections can still change a little.' : ' But the critical period is over, so little changes.') : week < 6 ? ' Neighbours team up, and the two eyes sort into stripes.' : '';
    return `Week ${Math.floor(week)}. ${shut}${effect}`;
  }

  private update() {
    const s = this.stats;
    this.text('.caption', this.captionText());
    this.text('.r-age', `${this.model.week.toFixed(1)} weeks`);
    this.text('.r-left', pct(s.left));
    this.text('.r-right', pct(s.right));
    this.text('.r-both', pct(s.both));
    this.histogram.setAttribute('aria-label', `Seven groups of cells, from only the left eye to only the right eye: ${s.groups.map(pct).join(', ')}.`);
    this.timeline.setAttribute('aria-label', `Timeline from week 2 to week 20, now at week ${Math.floor(this.model.week)}. The critical period runs from about week 3 to week 12.`);
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.cortex || !this.model) return;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', left: '--warn', right: '--accent', bg: '--bg', grid: '--border-strong', soft: '--accent-soft', surface: '--surface-3', good: '--good' });
    const key = pal.left + pal.right + pal.bg;
    if (key !== this.colourKey) {
      const a = parseColor(pal.left);
      const b = parseColor(pal.right);
      const mid = mix(mix(a, b, 0.5), parseColor(pal.bg), 0.35);
      this.colours = ramp((t) => (t < 0.5 ? mix(a, mid, t * 2) : mix(mid, b, t * 2 - 1)));
      this.colourKey = key;
    }
    const font = getComputedStyle(this).getPropertyValue('--font-body');
    this.drawCortex(pal, font);
    this.drawHistogram(pal, font);
    this.drawTimeline(pal, font);
  }

  private drawCortex(pal: Record<string, string>, font: string) {
    const { w, h } = fitCanvas(this.cortex);
    const ctx = this.cortex.getContext('2d')!;
    ctx.drawImage(this.image.paint(this.model.u, W, H, this.colours!, 5, -1, 1, true), 0, 0, w, h);
    // Letters on a few clear stripes, so colour is not the only cue.
    ctx.font = `700 ${Math.max(11, w * 0.022)}px ${font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let gy = 1; gy < 6; gy++)
      for (let gx = 1; gx < 9; gx++) {
        const x = Math.round((gx / 9) * W);
        const y = Math.round((gy / 6) * H);
        const v = this.model.u[y * W + x];
        if (Math.abs(v) < 0.6) continue;
        const [r, g, b] = parseColor(v < 0 ? pal.left : pal.right);
        ctx.fillStyle = 0.3 * r + 0.59 * g + 0.11 * b > 140 ? 'rgba(16, 14, 30, 0.8)' : 'rgba(255, 255, 255, 0.92)';
        ctx.fillText(v < 0 ? 'L' : 'R', ((x + 0.5) / W) * w, ((y + 0.5) / H) * h);
      }
    // Scale bar: one pair of stripes is about a millimetre wide.
    const mm = (12 / W) * w;
    ctx.fillStyle = withAlpha(pal.bg, 0.85);
    roundRect(ctx, 10, h - 34, mm + 58, 24, 6);
    ctx.fill();
    ctx.fillStyle = pal.text;
    ctx.fillRect(18, h - 23, mm, 3);
    ctx.font = `500 12px ${font}`;
    ctx.textAlign = 'left';
    ctx.fillText('1 mm', 18 + mm + 8, h - 21);
    ctx.textBaseline = 'alphabetic';
  }

  private drawHistogram(pal: Record<string, string>, font: string) {
    const { w, h } = fitCanvas(this.histogram);
    const ctx = this.histogram.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const base = h - 24;
    const top = 14;
    const bw = (w - 24) / 7;
    const max = 0.55;
    const y = (v: number) => base - (Math.min(v, max) / max) * (base - top);
    this.stats.groups.forEach((g, i) => {
      const c = Math.round((i / 6) * 255) * 3;
      const col = this.colours!;
      ctx.fillStyle = `rgb(${col[c]}, ${col[c + 1]}, ${col[c + 2]})`;
      const yy = y(g);
      roundRect(ctx, 12 + i * bw + 3, yy, bw - 6, Math.max(1, base - yy), 4);
      ctx.fill();
    });
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    this.controlStats.groups.forEach((g, i) => {
      ctx.moveTo(12 + i * bw + 1, y(g));
      ctx.lineTo(12 + (i + 1) * bw - 1, y(g));
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = pal.grid;
    ctx.beginPath();
    ctx.moveTo(8, base + 0.5);
    ctx.lineTo(w - 8, base + 0.5);
    ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = `500 12px ${font}`;
    ctx.textAlign = 'left';
    ctx.fillText('only left', 12, h - 7);
    ctx.textAlign = 'center';
    ctx.fillText('both', w / 2, h - 7);
    ctx.textAlign = 'right';
    ctx.fillText('only right', w - 12, h - 7);
  }

  private drawTimeline(pal: Record<string, string>, font: string) {
    const { w, h } = fitCanvas(this.timeline);
    const ctx = this.timeline.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const x0 = 74;
    const x1 = w - 14;
    const X = (week: number) => x0 + ((week - CORTEX.first) / (CORTEX.last - CORTEX.first)) * (x1 - x0);
    const curveTop = 8;
    const curveBase = 44;
    // How changeable the connections are
    ctx.beginPath();
    ctx.moveTo(x0, curveBase);
    for (let t = CORTEX.first; t <= CORTEX.last + 0.01; t += 0.1) ctx.lineTo(X(t), curveBase - plasticity(t) * (curveBase - curveTop));
    ctx.lineTo(x1, curveBase);
    ctx.closePath();
    ctx.fillStyle = withAlpha(pal.good, 0.3);
    ctx.fill();
    ctx.font = `500 12px ${font}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.text;
    ctx.fillText('critical period', X(6.2), curveBase - 10);
    ctx.textAlign = 'right';
    ctx.fillText('Left eye', x0 - 8, 62);
    ctx.fillText('Right eye', x0 - 8, 80);
    // Open and covered stretches; the future of the plan is drawn faintly
    const plan = this.free ? [] : this.planned();
    const now = this.model.week;
    (['left', 'right'] as Eye[]).forEach((eye, i) => {
      const y = 52 + i * 18;
      const bar = (a: number, b: number, colour: string, alpha: number) => {
        if (b <= a) return;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour;
        ctx.fillRect(X(a), y, X(b) - X(a), 12);
        ctx.globalAlpha = 1;
      };
      bar(CORTEX.first, CORTEX.last, pal[eye], 0.28);
      bar(CORTEX.first, now, pal[eye], 1);
      const hole = (a: number, b: number) => {
        ctx.fillStyle = pal.surface;
        ctx.fillRect(X(a), y, X(b) - X(a), 12);
        ctx.strokeStyle = pal[eye];
        ctx.lineWidth = 1.5;
        ctx.strokeRect(X(a), y + 0.75, X(b) - X(a), 10.5);
        if (X(b) - X(a) > 52) {
          ctx.fillStyle = pal.text;
          ctx.font = `500 10.5px ${font}`;
          ctx.textAlign = 'center';
          ctx.fillText('covered', (X(a) + X(b)) / 2, y + 9.7);
        }
      };
      for (const c of plan) if (c.eye === eye && c.to > now) hole(Math.max(now, c.from), c.to);
      for (const c of this.covered) if (c.eye === eye) hole(c.from, c.to ?? now);
    });
    ctx.fillStyle = pal.muted;
    ctx.font = `500 11px ${font}`;
    ctx.textAlign = 'center';
    for (let t = 2; t <= 20; t += w < 500 ? 6 : 2) ctx.fillText(String(t), X(t), h - 8);
    ctx.textAlign = 'right';
    ctx.fillText('Week', x0 - 8, h - 8);
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(now), 4);
    ctx.lineTo(X(now), 86);
    ctx.stroke();
  }

  private planned(): { eye: Eye; from: number; to: number }[] {
    const out: { eye: Eye; from: number; to: number }[] = [];
    for (const e of PLANS[this.experiment].events) {
      if (!e.open) out.push({ eye: e.eye, from: e.week, to: CORTEX.last });
      else {
        const c = out.find((o) => o.eye === e.eye && o.to === CORTEX.last);
        if (c) c.to = e.week;
      }
    }
    return out;
  }
}

if (!customElements.get('nc-ocular-dominance')) customElements.define('nc-ocular-dominance', OcularDominanceElement);
