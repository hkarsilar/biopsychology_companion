import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BODY_H, BODY_W, drawStressBody, HORMONE } from '../shared/stress-body';
import { Loop, SPAN, VIEWS, type Sample, type View } from './model';

/**
 * <nc-loop-with-a-brake>: the HPA axis as a running loop. Stress pushes it, and cortisol holds it back.
 *
 * Attributes: preset (start | deaf | again | days | tablet), lab-href.
 */
export const LOOP_PRESETS = ['start', 'deaf', 'again', 'days', 'tablet'];
const [CW, CH] = [560, 400];

export class LoopWithABrakeElement extends SimElement {
  private loop = new Loop('afternoon');
  private owed = 0;
  private wall = 0;
  private top = 0;
  private given = 0;
  private auto = false;

  protected build(): void {
    this.html(`
      <style>
        .cols { display: grid; grid-template-columns: minmax(0, 0.6fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .c-body { aspect-ratio: ${BODY_W} / ${BODY_H}; border-radius: 12px; } .c-chart { aspect-ratio: ${CW} / ${CH}; border: 0; background: none; border-radius: 0; } .do { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.6rem 0; } .say { min-height: 5.6em; margin: 0.5rem 0 0; } .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.4rem 1.2rem; align-items: center; margin-top: 0.6rem; } .low .toggle { margin: 0; } .top { margin-bottom: 0.7rem; } .now { font-size: 0.86em; color: var(--text-muted); margin: 0.2rem 0 0; min-height: 1.4em; } .now b { color: var(--text); font-variant-numeric: tabular-nums; }
        @container (max-width: 640px) { .cols, .low { grid-template-columns: minmax(0, 1fr); } .c-body { max-width: 300px; margin: 0 auto; } .c-chart { aspect-ratio: 1 / 1; } .right { order: -1; } .say { min-height: 7.5em; } }
      </style>
      <div class="sim" part="sim">
        ${head('A loop with a brake', 'Three hormones, and the last one stops the first two', transport({ step: '15 minutes on' }))}
        <div class="top">${seg('view', 'How long?', VIEWS)}</div>
        <div class="cols">
          <canvas class="c-body" role="img"></canvas>
          <div class="right">
            <canvas class="c-chart" role="img"></canvas>
            <p class="now"></p>
            <div class="do"><button type="button" class="stress">15 minutes of stress</button><button type="button" class="tablet">A tablet that looks like cortisol</button></div>
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        <div class="low">${slider('ears', 'How well the brain hears the cortisol', 0, 100, 5)}${toggle('again', 'Stress again and again', 'every 50 minutes')}</div>
        ${footer([['Space', 'play or pause'], ['S', 'stress'], ['T', 'tablet'], ['.', 'a bit further'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ s: () => this.stress(), t: () => this.tablet() });
    this.onRadio('view', (v) => this.begin(v as View, this.loop.ears, false));
    this.on('.stress', 'click', () => this.stress());
    this.on('.tablet', 'click', () => this.tablet());
    this.onRange('ears', (v) => {
      this.loop.ears = v / 100;
      this.sync();
    });
    this.on('.again', 'change', (e) => {
      this.loop.again = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-body') as HTMLCanvasElement, this.$('.c-chart') as HTMLCanvasElement], 'A loop with a brake', 'loop-with-a-brake.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.loop.view === 'days' ? (this.given ? 'tablet' : 'days') : this.loop.again ? 'again' : this.loop.ears < 0.6 ? 'deaf' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.begin(name === 'days' || name === 'tablet' ? 'days' : 'afternoon', name === 'deaf' ? 0.25 : 1, name === 'again');
    this.auto = name === 'tablet';
    if (this.reducedMotion) {
      if (name === 'days') this.forward(SPAN.days.wide);
      if (name === 'again') this.forward(SPAN.afternoon.wide);
    } else if (name !== 'start' && name !== 'deaf') this.play();
  }
  private begin(view: View, ears: number, again: boolean) {
    this.pause();
    this.loop = new Loop(view);
    this.loop.ears = ears;
    this.loop.settle();
    this.loop.again = again;
    this.top = 0;
    this.given = 0;
    this.auto = false;
    this.owed = 0;
    this.sync();
  }
  reset(): void {
    this.begin(this.loop.view, 1, false);
  }
  stepOnce(): void {
    this.pause();
    this.forward(SPAN[this.loop.view].jump);
  }
  private forward(m: number) {
    this.run(m);
    this.sync();
  }
  private run(m: number) {
    for (let k = 0; k < m; k++) {
      if (this.auto && this.loop.minute >= 180) {
        this.auto = false;
        this.loop.tablet();
        this.given = this.loop.minute + 1;
      }
      this.loop.go(1);
      this.top = Math.max(this.top, this.loop.last.cortisol);
    }
  }
  private stress() {
    this.loop.stress();
    this.top = 0;
    if (this.reducedMotion) this.forward(120);
    else this.play();
    this.sync();
  }
  private tablet() {
    this.loop.tablet();
    this.given = this.loop.minute + 1;
    if (this.reducedMotion) this.forward(this.loop.view === 'days' ? 720 : 120);
    else this.play();
    this.sync();
  }
  protected tick(dt: number): void {
    const l = this.loop;
    this.wall += dt;
    const old = this.words();
    this.owed += Math.min(dt, 0.1) * SPAN[l.view].speed;
    const n = Math.floor(this.owed);
    this.owed -= n;
    this.run(n);
    if (old !== this.words()) this.sync();
    else {
      this.now();
      this.render();
    }
  }
  private clockNow(): string {
    const h = this.loop.hour;
    return `${Math.floor(h)}:${String(Math.floor((h % 1) * 60 + 1e-6)).padStart(2, '0')}`;
  }
  private now() {
    const c = this.loop.last;
    this.$('.now').innerHTML = `${this.clockNow()} &nbsp; ACTH <b>${c.acth.toFixed(0)}</b> pg/ml &nbsp; cortisol <b>${c.cortisol.toFixed(0)}</b> nmol/l`;
  }
  private words(): string {
    const l = this.loop;
    const c = l.last;
    const log = l.log;
    const before = log[Math.max(0, log.length - 9)];
    const up = c.cortisol - before.cortisol;
    if (l.view === 'days') {
      const h = l.hour;
      if (this.given && l.minute - this.given < 1200)
        return h < 4 || h > 20 ? '<strong>The brain hears a lot of “cortisol”</strong> and pulls the brake as hard as it can. But this cortisol is a tablet. Wait for the morning.' : l.ears < 0.6 && c.cortisol > 0.55 ? '<strong>The morning is still there, in spite of the tablet.</strong> The brake is pressed, and it does not grip. Doctors find this in about half of the people with a severe depression.' : '<strong>The morning is missing.</strong> No ACTH, and so nearly no cortisol from the adrenal glands. A healthy loop believes the tablet. This is a test that doctors use.';
      if (this.given && l.minute - this.given < 2880) return h > 4 && h < 14 ? '<strong>The second morning is coming back,</strong> because the body is breaking down the tablet.' : 'The tablet is still in the blood, but it becomes less.';
      return h >= 22 || h < 2.5
        ? '<strong>Around midnight, there is nearly no cortisol.</strong> If a doctor finds a lot of it now, something is wrong.'
        : h < 6
          ? '<strong>Still asleep, and the loop is already running.</strong> The clock in the hypothalamus pushes it before you wake up.'
          : h < 10
            ? '<strong>The highest point of the day,</strong> and nobody is stressed. Cortisol brings sugar into the blood for the day to come.'
            : h < 18
              ? 'Over the day, the level goes down slowly. So the number alone says nothing: you also need the time.'
              : 'In the evening, the clock lets go of the hypothalamus.';
    }
    if (l.again && l.minute > 120) return '<strong>There is no time to come down.</strong> The brake works, but the next stress is always there before the level is back at rest. For some hours this is no problem. For some months it is.';
    if (this.given && l.minute - this.given < 400) return '<strong>The brain hears “enough!”</strong> CRH and ACTH fall within minutes, and the cortisol of the body follows slowly. The tablet itself does not show in this curve.';
    if (l.stressed) return '<strong>Stress.</strong> The hypothalamus sends CRH to the pituitary gland, and the pituitary gland sends ACTH into the blood. The cortisol has hardly noticed yet.';
    if (this.top > 330 && l.minute > 5 && log.some((s) => s.stress)) {
      if (l.ears < 0.6 && up < 0) return '<strong>It comes down, but not very far.</strong> The brain does not hear how much cortisol there is, so it never pulls the brake properly. Compare with the dashed line: a healthy person, the same stress.';
      if (up > 1) return '<strong>The stress is over, and the cortisol is still rising.</strong> The adrenal glands work on the ACTH that is already in the blood. But look at the top: CRH and ACTH are falling.';
      if (c.cortisol > 290) return '<strong>The brake.</strong> The brain hears its own cortisol and lets go. The loop has stopped itself: nobody had to give an order.';
      return '<strong>Back at rest.</strong> The body has broken down the cortisol, and the brake is loose again. Next stress, please.';
    }
    if (l.ears < 0.6) return '<strong>This brain is hard of hearing.</strong> At rest, there is already too much of everything, because nobody says “enough”. Now add some stress.';
    return '<strong>A quiet afternoon.</strong> A little CRH, a little ACTH, a little cortisol, all the time. The orange bars at the top are the brake. Press “15 minutes of stress”.';
  }
  private sync() {
    const l = this.loop;
    this.setRadio('view', l.view);
    this.setRange('ears', Math.round(l.ears * 100), `${Math.round(l.ears * 100)}%`);
    this.setChecked('again', l.again);
    (this.$('.again').closest('label') as HTMLElement).style.display = l.view === 'days' ? 'none' : '';
    this.text('.step', l.view === 'days' ? '2 hours on' : '15 minutes on');
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const c = l.last;
    this.$('.c-chart').setAttribute('aria-label', `Three curves over time. At ${this.clockNow()}: ACTH ${c.acth.toFixed(0)}, cortisol ${c.cortisol.toFixed(0)}. A healthy person with the same stress has ${c.plain.toFixed(0)}.`);
    this.$('.c-body').setAttribute('aria-label', `A body with its stress loop. The brake is pulled by ${Math.round(l.brake * 100)} percent.`);
    this.now();
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / BODY_W;
    const { me } = this.loop;
    c.save();
    c.scale(z, z);
    drawStressBody(
      c,
      {
        alarm: this.loop.stressed ? 1 : 0,
        crh: Math.min(1, me.crh / 4),
        acth: Math.min(1, me.acth / 4),
        cortisol: Math.min(1, (me.cortisol + 0) / 2.6),
        brake: this.loop.brake,
        broken: me.pill > 0.3 ? 'medicine' : null,
        labels: { hypothalamus: 'hypothalamus:|CRH', pituitary: 'pituitary gland:|ACTH', medulla: 'adrenal|gland:|cortisol' },
      },
      this.wall,
      Math.max(13.5, 11.5 / z),
    );
    c.restore();
    this.chart();
  }
  private chart() {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const l = this.loop;
    const pal = readPalette(this, { muted: '--text-muted', border: '--border', text: '--text', panel: '--surface-2' });
    const { wide, at } = SPAN[l.view];
    const m1 = Math.max(wide, l.minute);
    const m0 = m1 - wide;
    const L = 40;
    const X = (m: number) => L + ((m - m0) / wide) * (w - L - 6);
    c.clearRect(0, 0, w, h);
    c.font = '12px system-ui, sans-serif';
    c.lineJoin = 'round';
    const foot = 22;
    const unit = (h - foot) / 7.4;
    const fit = (k: 'crh' | 'acth' | 'cortisol', sizes: number[]) => sizes.find((q) => l.log.every((s) => s[k] <= q)) ?? sizes[sizes.length - 1];
    const crh = fit('crh', [4, 12, 24]);
    const acth = fit('acth', [60, 170, 360]);
    const many = fit('cortisol', [780, 1500]) > 780;
    const plots: { k: keyof Sample; name: string; y: number; h: number; max: number; ticks: number[]; colour: string }[] = [
      { k: 'crh', name: 'CRH, only in the brain', y: 0, h: unit * 1.7, max: crh, ticks: [], colour: HORMONE.crh },
      { k: 'acth', name: 'ACTH, pg/ml', y: unit * 1.9, h: unit * 1.9, max: acth, ticks: [0, { 60: 50, 170: 100, 360: 200 }[acth]!], colour: HORMONE.acth },
      { k: 'cortisol', name: 'cortisol, nmol/l', y: unit * 4, h: unit * 3.4, max: many ? 1500 : 780, ticks: many ? [0, 500, 1000, 1500] : [0, 250, 500, 750], colour: HORMONE.cortisol },
    ];
    const seen = l.log.filter((s) => s.m >= m0 - 2);
    for (const p of plots) {
      const base = p.y + p.h;
      const Y = (v: number) => base - (Math.min(v, p.max * 1.02) / p.max) * (p.h - 18);
      // Stress, as a band behind the curves
      c.fillStyle = withAlpha('#d1495b', 0.28);
      for (let i = 0; i < seen.length; i++) {
        if (!seen[i].stress) continue;
        let j = i;
        while (j + 1 < seen.length && seen[j + 1].stress) j++;
        c.fillRect(X(seen[i].m), p.y + 16, Math.max(2, X(seen[j].m) - X(seen[i].m)), p.h - 16);
        i = j;
      }
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      for (const t of p.ticks) {
        c.beginPath();
        c.moveTo(L, Y(t));
        c.lineTo(w - 6, Y(t));
        c.stroke();
        c.fillText(String(t), L - 6, Y(t) + 4);
      }
      if (!p.ticks.length) {
        c.beginPath();
        c.moveTo(L, base);
        c.lineTo(w - 6, base);
        c.stroke();
      }
      const draw = (k: keyof Sample) => {
        c.beginPath();
        const skip = Math.max(1, Math.floor(seen.length / 500));
        seen.forEach((s, i) => {
          if (i % skip && i !== seen.length - 1) return;
          const x = X(s.m);
          const y = Y(s[k] as number);
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        });
      };
      if (p.k === 'cortisol' && (l.ears < 1 || this.given)) {
        draw('plain');
        c.strokeStyle = pal.muted;
        c.setLineDash([5, 5]);
        c.lineWidth = 1.8;
        c.stroke();
        c.setLineDash([]);
      }
      draw(p.k);
      c.strokeStyle = p.colour;
      c.lineWidth = 2.6;
      c.stroke();
      const s = seen[seen.length - 1];
      c.fillStyle = p.colour;
      c.beginPath();
      c.arc(X(s.m), Y(s[p.k] as number), 4.5, 0, 7);
      c.fill();
      c.textAlign = 'left';
      c.font = '600 13px system-ui, sans-serif';
      c.fillStyle = pal.text;
      c.fillText(p.name, L, p.y + 12);
      c.font = '12px system-ui, sans-serif';
    }
    // Hours at the bottom
    c.textAlign = 'center';
    const every = l.view === 'days' ? (w < 420 ? 720 : 360) : 60;
    const first = Math.ceil((m0 + at * 60) / every) * every - at * 60;
    for (let m = first; m <= m1; m += every) {
      const x = X(m);
      if (x < L - 2 || x > w - 14) continue;
      c.fillStyle = pal.muted;
      const hh = (((at + m / 60) % 24) + 24) % 24;
      c.fillText(l.view === 'days' && hh === 0 ? 'midnight' : `${Math.round(hh)}:00`, x, h - 5);
      c.strokeStyle = pal.border;
      c.beginPath();
      c.moveTo(x, h - foot + 1);
      c.lineTo(x, h - foot + 5);
      c.stroke();
    }
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-loop-with-a-brake')) customElements.define('nc-loop-with-a-brake', LoopWithABrakeElement);
