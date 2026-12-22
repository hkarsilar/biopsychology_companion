import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, toggle } from '../shared/kit';
import { fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { allowed, duration, EVENTS, fits, KIND, METHODS, size, type Event as Happening, type Filter } from './model';

/**
 * <nc-method-map>: time from left to right, size from bottom to top. Put your question on the map and see which methods reach it.
 *
 * Attributes: preset, event (id), t (seconds), s (mm), healthy, cause, present, lab-href.
 */

export const MAP_PRESETS: Record<string, { event?: string; t?: number; s?: number; healthy?: boolean; cause?: boolean }> = {
  start: { event: 'face' },
  hole: { t: 0.05, s: 1, healthy: true },
  grow: { event: 'grow' },
  cause: { event: 'face', healthy: true, cause: true },
};
/** The edges of the map, as powers of ten */
const X0 = -3.6;
const X1 = 9.6;
const Y0 = -2.2;
const Y1 = 2.5;
/** Where each name stands */
const LABEL: Record<string, [number, number]> = { cell: [-3.15, -0.66], eeg: [-2.55, 2.17], meg: [-2.55, 0.985], fmri: [0.42, 0.42], pet: [1.92, 0.82], mri: [4.95, 0.13], ct: [0.42, -0.08], tms: [-2.55, 1.19], lesion: [5.1, 0.74] };
const TICK_X: [number, string][] = [[-3, '1 ms'], [0, '1 s'], [1.778, '1 min'], [3.556, '1 h'], [4.936, '1 day'], [7.5, '1 year']];
const TICK_Y: [number, string][] = [[-2, 'cell'], [-1, '0.1 mm'], [0, '1 mm'], [1, '1 cm'], [2, '10 cm']];

export class MethodMapElement extends SimElement {
  private lt = Math.log10(0.17);
  private ls = Math.log10(12);
  private happening: Happening | null = EVENTS[2];
  private filter: Filter = { healthy: false, cause: false };
  private box = { l: 0, t: 0, w: 1, h: 1 };

  protected build(): void {
    this.html(`
      <style>
        .events { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-bottom: 0.8rem; } .events button { min-height: 2.2rem; padding: 0.2rem 0.75rem; font-size: 0.92em; }
        .main { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 1rem; } .c-map { aspect-ratio: 1.26; cursor: crosshair; } .c-map:focus-visible { outline: 3px solid var(--focus); }
        .list { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; } .list li { border-left: 4px solid var(--c); padding: 0.15rem 0 0.15rem 0.6rem; font-size: 0.92em; } .list b { display: block; } .list .off { color: var(--text-muted); border-left-color: var(--border); } .list .off span { display: none; } .list .off b { font-weight: 500; text-decoration: line-through; }
        .opts { display: flex; flex-wrap: wrap; gap: 0.2rem 1.4rem; margin-top: 0.7rem; } .say { min-height: 5em; margin-top: 0.8rem; } h4 { margin: 0 0 0.4rem; font-size: 1em; }
        @container (max-width: 640px) { .main { grid-template-columns: minmax(0, 1fr); } .c-map { aspect-ratio: 0.98; } }
      </style>
      <div class="sim" part="sim">
        ${head('The map of methods', 'How long does it take, and how large is it? Put your question on the map.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="events" role="group" aria-label="Things that happen in a brain">${EVENTS.map((e) => `<button type="button" class="e-${e.id}">${e.name}</button>`).join('')}</div>
        <div class="main">
          <figure><canvas class="c-map" tabindex="0" role="application" aria-label="Map of methods. Move the point with the arrow keys."></canvas><figcaption><span class="legend">${Object.values(KIND).map((k) => `<span><i style="background:${k.color}"></i>${k.name}</span>`).join('')}</span></figcaption></figure>
          <div><h4 class="count"></h4><ul class="list"></ul></div>
        </div>
        <div class="opts">${toggle('healthy', 'Healthy volunteers only', 'No open skull, no radiation')}${toggle('cause', 'Is it needed?', 'Only methods that show a cause')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['← → ↑ ↓', 'move the point'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    for (const e of EVENTS)
      this.on(`.e-${e.id}`, 'click', () => {
        this.go(e);
        this.sync();
      });
    for (const k of ['healthy', 'cause'] as const)
      this.on(`.${k}`, 'change', (e) => {
        this.filter[k] = (e.target as HTMLInputElement).checked;
        this.sync();
      });
    const cv = this.$('.c-map') as HTMLCanvasElement;
    const to = (e: MouseEvent) => {
      const r = cv.getBoundingClientRect();
      const b = this.box;
      this.move(X0 + ((e.clientX - r.left - b.l) / b.w) * (X1 - X0), Y1 - ((e.clientY - r.top - b.t) / b.h) * (Y1 - Y0));
    };
    cv.addEventListener('click', to);
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && e.buttons & 1) to(e);
    });
    cv.addEventListener('keydown', (e) => {
      const d: Record<string, [number, number]> = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] };
      if (!d[e.key]) return;
      this.move(this.lt + d[e.key][0], this.ls + d[e.key][1]);
      e.preventDefault();
      e.stopPropagation();
    });
    this.on('.png', 'click', () => this.savePng([cv], 'The map of methods', 'method-map.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ event: this.happening?.id ?? '', t: Number((10 ** this.lt).toPrecision(3)), s: Number((10 ** this.ls).toPrecision(3)), healthy: this.filter.healthy ? 1 : 0, cause: this.filter.cause ? 1 : 0 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('t') || this.hasAttribute('s')) {
      this.happening = null;
      this.lt = Math.log10(this.numAttr('t', 0.0003, 3e9, 10 ** this.lt));
      this.ls = Math.log10(this.numAttr('s', 0.007, 300, 10 ** this.ls));
    }
    const ev = EVENTS.find((e) => e.id === this.getAttribute('event'));
    if (ev) this.go(ev);
    for (const k of ['healthy', 'cause'] as const) if (this.hasAttribute(k)) this.filter[k] = this.getAttribute(k) !== '0';
    this.sync();
  }

  applyPreset(name: string): void {
    const p = MAP_PRESETS[name] ?? MAP_PRESETS.start;
    this.filter = { healthy: !!p.healthy, cause: !!p.cause };
    const e = EVENTS.find((x) => x.id === p.event);
    if (e) this.go(e);
    else {
      this.happening = null;
      this.lt = Math.log10(p.t ?? 1);
      this.ls = Math.log10(p.s ?? 10);
    }
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private go(e: Happening) {
    this.happening = e;
    this.lt = Math.log10(e.t);
    this.ls = Math.log10(e.s);
  }
  private move(t: number, s: number) {
    this.lt = clamp(t, X0 + 0.1, X1 - 0.1);
    this.ls = clamp(s, Y0 + 0.05, Y1 - 0.05);
    this.happening = null;
    this.sync();
  }
  private now() {
    const all = fits(10 ** this.lt, 10 ** this.ls, this.filter);
    return this.happening ? all.filter((m) => this.happening!.yes.includes(m.id)) : all;
  }

  private sync() {
    for (const e of EVENTS) this.$(`.e-${e.id}`).setAttribute('aria-pressed', String(e === this.happening));
    this.setChecked('healthy', this.filter.healthy);
    this.setChecked('cause', this.filter.cause);
    const good = this.now();
    this.text('.count', good.length ? `${good.length} ${good.length === 1 ? 'method reaches' : 'methods reach'} this point` : 'No method reaches this point');
    this.$('.list').innerHTML = METHODS.map((m) => `<li style="--c:${KIND[m.kind].color}"${good.includes(m) ? '' : ' class="off"'}><b>${m.name}${good.includes(m) ? '' : '<span class="visually-hidden"> (no)</span>'}</b><span>${m.line}</span></li>`).join('');
    const [t, s] = [10 ** this.lt, 10 ** this.ls];
    let text = this.happening ? `<strong>${this.happening.name[0].toUpperCase()}${this.happening.name.slice(1)}.</strong> ${this.happening.text} ` : `<strong>Something that takes ${duration(t)} and is ${size(s)} large.</strong> `;
    if (!good.length) {
      const free = fits(t, s).filter((m) => !this.happening || this.happening.yes.includes(m.id));
      if (free.length) text += `With your rules, nothing is left. Without them you could use: ${free.map((m) => m.name).join(', ')}.`;
      else if (t < 1 && s > 0.3 && s < 8) text += '<strong>This is the great gap.</strong> Fast and small at once, over more than one spot, without opening the skull: nobody can do this yet in people. In animals, one uses hundreds of electrodes or cells that glow.';
      else text += 'None of these nine methods can catch it.';
    } else if (this.happening?.id === 'dose') text += 'Other methods are fast enough and sharp enough, but they do not know what dopamine is. The map shows only two of the things that matter.';
    else if (this.happening?.id === 'words') text += 'A CT would be quick enough too, but it sees no activity.';
    else if (this.happening?.id === 'face') text += 'EEG gives you the moment, but hardly the place. fMRI gives you the place, but not the moment. So many studies use both.';
    else if (good.length === 1) text += `Only one method is left: ${good[0].name}.`;
    else text += 'Which of them would you take, and what else would you ask before you decide?';
    const el = this.$('.say');
    if (el.innerHTML !== text) el.innerHTML = text;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-map') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const small = w < 460;
    const b = (this.box = { l: small ? 46 : 58, t: 12, w: w - (small ? 54 : 70), h: h - 56 });
    const X = (v: number) => b.l + ((v - X0) / (X1 - X0)) * b.w;
    const Y = (v: number) => b.t + ((Y1 - v) / (Y1 - Y0)) * b.h;
    const px = small ? 10.5 : 12.5;
    ctx.font = `600 ${px}px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    ctx.strokeStyle = pal.line;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    TICK_X.forEach(([v, s], i) => {
      ctx.beginPath();
      ctx.moveTo(X(v), b.t);
      ctx.lineTo(X(v), b.t + b.h);
      ctx.stroke();
      ctx.fillText(s, X(v), b.t + b.h + (small && i % 2 ? 24 : 12));
    });
    ctx.textAlign = 'right';
    for (const [v, s] of TICK_Y) {
      ctx.beginPath();
      ctx.moveTo(b.l, Y(v));
      ctx.lineTo(b.l + b.w, Y(v));
      ctx.stroke();
      ctx.fillText(s, b.l - 6, Y(v));
    }
    ctx.fillText('time →', b.l + b.w, h - 9);
    ctx.textAlign = 'left';
    ctx.fillText('↑ size', 6, h - 9);
    const good = this.now();
    // Large areas first, so that small ones stay visible
    const area = (m: (typeof METHODS)[number]) => Math.log10(m.t[1] / m.t[0]) * Math.log10(m.s[1] / m.s[0]);
    for (const m of [...METHODS].sort((p, q) => area(q) - area(p))) {
      const ok = allowed(m, this.filter);
      const hit = good.includes(m);
      const [x0, x1, y0, y1] = [X(Math.log10(m.t[0])), Math.min(b.l + b.w, X(Math.log10(m.t[1]))), Y(Math.log10(m.s[1])), Y(Math.log10(m.s[0]))];
      const c = KIND[m.kind].color;
      roundRect(ctx, x0, y0, x1 - x0, y1 - y0, 9);
      ctx.fillStyle = withAlpha(c, !ok ? 0.02 : hit ? 0.3 : 0.07);
      ctx.fill();
      ctx.strokeStyle = withAlpha(c, !ok ? 0.25 : hit ? 1 : 0.6);
      ctx.lineWidth = hit ? 2.6 : 1.3;
      ctx.setLineDash(ok ? [] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.textAlign = 'left';
    for (const m of METHODS) {
      const ok = allowed(m, this.filter);
      const [x, y] = [X(LABEL[m.id][0]), Y(LABEL[m.id][1])];
      ctx.font = `${good.includes(m) ? 700 : 600} ${px}px ${pal.font}`;
      const width = ctx.measureText(m.name).width;
      ctx.fillStyle = withAlpha(pal.bg, 0.8);
      ctx.fillRect(x - 2, y - px * 0.62, width + 4, px * 1.24);
      ctx.fillStyle = ok ? pal.text : pal.muted;
      ctx.fillText(m.name, x, y);
    }
    // The question
    const [x, y] = [X(this.lt), Y(this.ls)];
    ctx.strokeStyle = withAlpha(pal.text, 0.5);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(x, b.t);
    ctx.lineTo(x, b.t + b.h);
    ctx.moveTo(b.l, y);
    ctx.lineTo(b.l + b.w, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#b89cff';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1b1030';
    ctx.stroke();
    ctx.fillStyle = '#1b1030';
    ctx.font = `700 14px ${pal.font}`;
    ctx.textAlign = 'center';
    ctx.fillText('?', x, y + 1);
  }
}

if (!customElements.get('nc-method-map')) customElements.define('nc-method-map', MethodMapElement);
