import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { PLAIN } from '../shared/brain/palette';
import { codeOf } from '../shared/brain/regions';
import { block, busy, JOBS, MAX, proofs, SITES, TRIALS, type Job, type Point, type Site } from './model';

/**
 * <nc-right-moment>: one magnetic pulse, a chosen time after a picture. At which moment, and where, does it hurt?
 *
 * Attributes: preset, site (v1 | mt | top), job (letters | motion), t (ms), film, present, lab-href.
 */

export const MOMENT_PRESETS: Record<string, { site: Site; job: Job; t: number; film?: boolean }> = {
  start: { site: 'v1', job: 'letters', t: 0 },
  control: { site: 'top', job: 'letters', t: 100 },
  motion: { site: 'mt', job: 'motion', t: 40 },
  film: { site: 'v1', job: 'motion', t: 90, film: true },
};
const GOALS = ['V1 is needed for letters, but only for a short time', 'It is not just the click of the coil', 'MT is needed for movement, not for letters'];
const STEP = 20;

export class RightMomentElement extends SimElement {
  private site: Site = 'v1';
  private job: Job = 'letters';
  private time = 0;
  private film = false;
  private points: Point[] = [];
  private luck = rng(11);
  private clock = 0;
  private pic: BrainPicture | null = null;
  private flash = 9;

  protected build(): void {
    this.html(`
      <style>
        .goals { display: flex; flex-wrap: wrap; gap: 0.3rem 0.45rem; margin: 0 0 0.9rem; padding: 0; list-style: none; font-size: 0.9em; } .goals li { border: 1px solid var(--border-strong); border-radius: 999px; padding: 0.15rem 0.75rem; } .goals .won { background: color-mix(in srgb, var(--good) 22%, transparent); border-color: var(--good); }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); gap: 0.8rem; margin: 0.9rem 0; } .c-head { aspect-ratio: 1.05; } .c-chart { aspect-ratio: 1.42; }
        .knobs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem 1.6rem; align-items: center; } .knobs h4 { margin: 0 0 0.3rem; font-size: 0.95em; } .say { min-height: 5em; margin-top: 0.9rem; }
        @container (max-width: 640px) { .main, .knobs { grid-template-columns: minmax(0, 1fr); } .c-head { aspect-ratio: 1.3; } .c-chart { aspect-ratio: 1.15; } }
      </style>
      <div class="sim" part="sim">
        ${head('The right moment', 'A picture flashes up, and some milliseconds later comes one pulse. Does she still see it?', transport({ step: '20 trials', reset: 'Start again' }))}
        <ul class="goals" aria-label="What you can prove">${GOALS.map((g) => `<li>${g}</li>`).join('')}</ul>
        <div class="knobs"><div><h4>Where is the coil?</h4>${seg('site', 'Where is the coil', (Object.keys(SITES) as Site[]).map((k) => [k, SITES[k].name]))}</div><div><h4>What is her task?</h4>${seg('job', 'Task', (Object.keys(JOBS) as Job[]).map((k) => [k, JOBS[k].name]))}</div></div>
        <div class="main">
          <figure><canvas class="c-head" role="img" aria-label="The left side of the brain with the coil"></canvas><figcaption class="cap"></figcaption></figure>
          <figure><canvas class="c-chart" role="img"></canvas><figcaption>Each dot: ${TRIALS} trials. Dashed line: pure guessing.</figcaption></figure>
        </div>
        <div class="knobs"><div>${slider('time', 'The pulse comes after', 0, MAX, 5)}</div><div>${toggle('film', 'Show how busy the areas are', 'At the moment of the pulse')}</div></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'go through all moments'], ['→', '20 trials'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('site', (v) => {
      this.site = v as Site;
      this.sync();
    });
    this.onRadio('job', (v) => {
      this.job = v as Job;
      this.sync();
    });
    this.onRange('time', (v) => {
      this.pause();
      this.time = v;
      this.sync();
    });
    this.on('.film', 'change', (e) => {
      this.film = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-head') as HTMLCanvasElement, this.$('.c-chart') as HTMLCanvasElement], 'The right moment', 'right-moment.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ site: this.site, job: this.job, t: this.time, film: this.film ? 1 : 0 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const [s, j] = [this.getAttribute('site') as Site, this.getAttribute('job') as Job];
    if (s in SITES) this.site = s;
    if (j in JOBS) this.job = j;
    this.time = Math.round(this.numAttr('t', 0, MAX, this.time));
    if (this.hasAttribute('film')) this.film = this.getAttribute('film') !== '0';
    this.sync();
    void BrainPicture.load('lateral').then(
      (p) => {
        this.pic = p;
        this.render();
      },
      () => {},
    );
  }

  applyPreset(name: string): void {
    const p = MOMENT_PRESETS[name] ?? MOMENT_PRESETS.start;
    this.pause();
    this.site = p.site;
    this.job = p.job;
    this.time = p.t;
    this.film = !!p.film;
    this.sync();
  }
  reset(): void {
    this.points = [];
    this.luck = rng(11);
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {
    this.points = [...this.points, { site: this.site, job: this.job, t: this.time, right: block(this.site, this.job, this.time, this.luck) }].slice(-400);
    this.flash = 0;
    this.sync();
  }
  override play(): void {
    if (!this.playing && !this.points.some((p) => p.site === this.site && p.job === this.job)) this.time = 0;
    super.play();
  }
  protected tick(dt: number): void {
    this.flash += dt;
    this.clock += dt;
    if (this.clock < 0.28) return;
    this.clock = 0;
    this.stepOnce();
    // Once through all moments, then stop
    if (this.time + STEP > MAX) {
      this.pause();
      this.time = 0;
    } else this.time += STEP;
    this.sync();
  }

  private sync() {
    this.setRadio('site', this.site);
    this.setRadio('job', this.job);
    this.setRange('time', this.time, `${this.time} ms`);
    this.setChecked('film', this.film);
    const won = proofs(this.points);
    this.$('.goals').querySelectorAll('li').forEach((li, i) => {
      li.classList.toggle('won', won[i]);
      const t = `${won[i] ? '✓ ' : ''}${GOALS[i]}`;
      if (li.textContent !== t) li.textContent = t;
    });
    this.text('.cap', this.film ? `Glowing: busy ${this.time} ms after the picture.` : `Coil: ${SITES[this.site].name.toLowerCase().replace('v1', 'V1').replace('mt', 'MT')}.`);
    const mine = this.points.filter((p) => p.site === this.site && p.job === this.job);
    const last = this.points[this.points.length - 1];
    let s: string;
    if (!this.points.length) s = '<strong>Press Play</strong> to go through all moments from 0 to 260 milliseconds. Or choose a moment and run 20 trials.';
    else if (won.every(Boolean)) s = '<strong>Now you have a real proof.</strong> A place, a time and a task belong together, and a pulse on another place does nothing. No picture of a bright area can tell you this.';
    else if (this.playing) s = `Pulse after ${last.t} ms: <strong>${last.right.toFixed(0)} percent right.</strong>`;
    else if (!mine.length) s = 'New question, new measurement. <strong>Press Play.</strong>';
    else {
      const low = mine.reduce((a, p) => (p.right < a.right ? p : a));
      const line = JOBS[this.job].best - 0.35 * (JOBS[this.job].best - JOBS[this.job].guess);
      if (mine.length < 6) s = `Pulse after ${last.t} ms: <strong>${last.right.toFixed(0)} percent right.</strong> Try other moments.`;
      else if (low.right > line) s = `<strong>No hole.</strong> The coil clicks and taps just as before, but she does the task as well as ever. ${this.site === 'top' ? 'That is why you need such a place: it shows that the click is not the reason.' : `${SITES[this.site].short} is not needed for this.`}`;
      else s = `<strong>A hole, about ${Math.round(low.t / 10) * 10} ms after the picture.</strong> Before that, the signal has not arrived. After that, the work here is done and the pulse comes too late.${won[1] || this.job === 'motion' ? '' : ' But is it the area, or does she blink because of the click? Test another place.'}`;
    }
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-chart').setAttribute('aria-label', `Percent right against the time of the pulse. ${mine.length} dots for this place and task.`);
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong', font: '--font-body' });
    const a = this.$('.c-head') as HTMLCanvasElement;
    if (!a?.offsetWidth) return;
    this.drawHead(a, pal);
    this.drawChart(this.$('.c-chart') as HTMLCanvasElement, pal);
  }

  private drawHead(cv: HTMLCanvasElement, pal: Record<string, string>) {
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const wide = Math.min(w * 0.88, h * 1.02);
    const [x0, y0] = [w * 0.02, h - wide / 1.2 - h * 0.01];
    // What she sees: the picture of this trial
    const box = Math.min(w, h) * 0.2;
    ctx.fillStyle = '#f7f5ee';
    ctx.strokeStyle = pal.strong;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 10, 10, box * 1.25, box, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1b1f33';
    if (this.job === 'letters') {
      ctx.font = `700 ${box * 0.62}px ${pal.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RKTHE'[this.points.length % 5], 10 + box * 0.625, 11 + box * 0.52);
    } else {
      const r = rng(5);
      for (let i = 0; i < 16; i++) {
        const [x, y] = [10 + (0.14 + r() * 0.8) * box * 1.25, 10 + (0.12 + r() * 0.76) * box];
        ctx.beginPath();
        ctx.arc(x, y, 1.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x + 1.5, y - 0.6, 7, 1.2);
      }
    }
    if (!this.pic) return;
    const [v1, va, mt] = ['v1', 'visual-association', 'mt'].map(codeOf);
    const [b1, b2] = [busy('v1', this.time), busy('mt', this.time)].map((b) => Math.round(b * 40) / 40);
    const glow = (k: number) => {
      const c = [217, 176, 164].map((v, i) => Math.round(v + ([255, 132, 20][i] - v) * Math.min(1, k)));
      return `rgb(${c.join(',')})`;
    };
    const hex = (s: string) => `#${s.match(/\d+/g)!.map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
    this.pic.paint(PLAIN, (code) => {
      if (this.film) return code === v1 ? hex(glow(b1)) : code === va ? hex(glow(b1 * 0.75)) : code === mt ? hex(glow(b2)) : null;
      return code === v1 || (code === va && this.site === 'v1') ? (this.site === 'v1' ? SITES.v1.color : null) : code === mt && this.site === 'mt' ? SITES.mt.color : null;
    }, this.film ? `film|${b1}|${b2}` : this.site);
    this.pic.draw(ctx, x0, y0, wide);
    const [u, v] = SITES[this.site].at;
    const [cx, cy] = [x0 + u * wide, y0 + (v * wide) / this.pic.aspect];
    const f = this.playing ? Math.max(0, 1 - this.flash / 0.2) : 0;
    const R = wide * 0.082;
    const tilt = this.site === 'top' ? 0 : this.site === 'v1' ? 1.35 : 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    if (this.site !== 'mt') ctx.scale(1, 0.55);
    for (const [lw, c] of [[wide * 0.045, '#2d3350'], [wide * (0.02 + 0.015 * f), f > 0 ? '#ffffff' : '#a9b2ff']] as const)
      for (const side of [-1, 1]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(side * R * 1.06, 0, R, 0, Math.PI * 2);
        ctx.stroke();
      }
    ctx.restore();
  }

  private drawChart(cv: HTMLCanvasElement, pal: Record<string, string>) {
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, t, b] = [46, 14, 34, 40];
    const X = (ms: number) => l + (ms / MAX) * (w - l - r);
    const Y = (p: number) => t + (1 - p / 100) * (h - t - b);
    ctx.font = `600 ${Math.max(11, Math.min(12.5, w / 40))}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (const p of [0, 25, 50, 75, 100]) {
      ctx.strokeStyle = pal.line;
      ctx.beginPath();
      ctx.moveTo(l, Y(p));
      ctx.lineTo(w - r, Y(p));
      ctx.stroke();
      ctx.fillStyle = pal.muted;
      ctx.textAlign = 'right';
      ctx.fillText(`${p}%`, l - 7, Y(p));
    }
    ctx.textAlign = 'center';
    for (let ms = 0; ms <= 250; ms += 50) ctx.fillText(String(ms), X(ms), h - b + 14);
    ctx.fillText('pulse, ms after the picture', (l + w - r) / 2, h - 10);
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = pal.muted;
    ctx.beginPath();
    ctx.moveTo(l, Y(JOBS[this.job].guess));
    ctx.lineTo(w - r, Y(JOBS[this.job].guess));
    ctx.stroke();
    ctx.setLineDash([]);
    // The moment that is chosen now
    ctx.strokeStyle = withAlpha(pal.text, 0.55);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(this.time), t);
    ctx.lineTo(X(this.time), h - b);
    ctx.stroke();
    const sites = (Object.keys(SITES) as Site[]).filter((s) => this.points.some((p) => p.site === s && p.job === this.job));
    // Mean of the dots at each moment, joined by a line
    for (const s of sites) {
      const by = new Map<number, number[]>();
      for (const p of this.points) if (p.site === s && p.job === this.job) by.set(p.t, [...(by.get(p.t) ?? []), p.right]);
      const pts = [...by].map(([ms, v]) => [ms, v.reduce((x, y) => x + y, 0) / v.length]).sort((x, y) => x[0] - y[0]);
      ctx.strokeStyle = SITES[s].color;
      ctx.lineWidth = s === this.site ? 3 : 1.8;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([ms, v]) => ctx.lineTo(X(ms), Y(v)));
      ctx.stroke();
      for (const p of this.points)
        if (p.site === s && p.job === this.job) {
          ctx.beginPath();
          ctx.arc(X(p.t), Y(p.right), 4.2, 0, Math.PI * 2);
          ctx.fillStyle = SITES[s].color;
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = '#1b1030';
          ctx.stroke();
        }
    }
    let x = l;
    ctx.textAlign = 'left';
    for (const s of sites.length ? sites : [this.site]) {
      ctx.fillStyle = SITES[s].color;
      ctx.beginPath();
      ctx.arc(x + 5, 16, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.text;
      const name = s === 'top' ? 'top of the head' : SITES[s].short;
      ctx.fillText(name, x + 15, 16);
      x += ctx.measureText(name).width + 34;
    }
  }
}

if (!customElements.get('nc-right-moment')) customElements.define('nc-right-moment', RightMomentElement);
