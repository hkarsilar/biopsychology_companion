import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, roundRect, withAlpha } from '../shared/canvas';
import { activity, found, PLACES, says2, sigma, spacing, type Place, type Trial } from './model';

/**
 * <nc-two-point>: touch a person with one or two needles, find the smallest distance that is felt as two, and look at the fields in the skin.
 *
 * Attributes: preset (start | leg | sharper | one), lab-href.
 */
export const POINT_PRESETS: Record<string, { place: string; d: number; n?: number; inhibit?: boolean }> = {
  start: { place: 'finger', d: 6 },
  leg: { place: 'calf', d: 30 },
  sharper: { place: 'finger', d: 2.2, inhibit: true },
  one: { place: 'forearm', d: 30, n: 1 },
};
const LO = 1;
const HI = 90;
const BW = 300;
const BH = 520;
const SKIN = '#d9a27e';
const round = (d: number) => (d < 10 ? d.toFixed(1) : String(Math.round(d)));

export class TwoPointElement extends SimElement {
  private place: Place = PLACES[3];
  private d = 6;
  private n = 2;
  private inhibit = false;
  private trials = new Map<string, Trial[]>();
  private said: 'one' | 'two' | null = null;
  /** 1 right after a touch, then it fades */
  private lit = 0;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 0.62fr) minmax(0, 1.38fr); gap: 0.9rem; } .c-body { aspect-ratio: ${BW} / ${BH}; border-radius: 12px; cursor: pointer; } .side { display: flex; flex-direction: column; gap: 0.7rem; min-width: 0; } .c-skin { width: 100%; aspect-ratio: 2.05; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.8rem; margin: 0.6rem 0; align-items: center; } .say { min-height: 5.2em; margin: 0; } .real { display: flex; align-items: center; gap: 0.7rem; font-size: 0.88em; color: var(--text-muted); min-height: 1.4rem; overflow: hidden; } .real i { position: relative; display: block; height: 10px; flex: none; } .real i::before, .real i::after { content: ''; position: absolute; top: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--text); } .real i::before { left: 0; } .real i::after { right: 0; } .real i.one::after { display: none; } dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.1rem 1.2rem; margin: 0; font-size: 0.9em; } dl > div { display: grid; grid-template-columns: 6rem minmax(0, 1fr) 3.6rem; gap: 0.5rem; align-items: center; padding: 0.2rem 0; } dt { color: var(--text-muted); } dt.here { color: var(--text); font-weight: 700; } dd { margin: 0; font-variant-numeric: tabular-nums; } dd.num { text-align: right; font-weight: 700; } .line { height: 9px; border-radius: 5px; background: var(--surface-2); overflow: hidden; } .line span { display: block; height: 100%; background: var(--accent); border-radius: 5px; }
        @container (max-width: 640px) { .two { grid-template-columns: minmax(0, 1fr); } .c-body { aspect-ratio: 1.02; } }
      </style>
      <div class="sim" part="sim">
        ${head('Two-point touch', 'One needle or two? The person has the eyes closed.', '<div class="transport"><button class="reset" type="button" aria-label="Forget all answers" title="Forget all answers">↺</button></div>')}
        <div class="bar"><label>Where: <select class="where">${PLACES.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}</select></label>${seg('n', 'How many needles?', [['2', 'Two needles'], ['1', 'One needle']])}<button type="button" class="primary touch">Touch</button></div>
        ${slider('d', 'Distance between the needles (keys ← →)', 0, 1, 0.005)}
        <div class="real"><span>In real size, more or less:</span><i></i></div>
        <div class="two"><canvas class="c-body" role="img"></canvas><div class="side"><canvas class="c-skin" role="img"></canvas><div class="caption say" aria-live="polite"></div>${toggle('inhibit', 'Neighbours inhibit each other', 'as in the retina')}<dl></dl></div></div>
        ${footer([['T', 'touch'], ['← →', 'distance'], ['R', 'forget all answers']])}
      </div>`);
    this.wireTransport({ t: () => this.touch(), arrowleft: () => this.far(this.d / 1.08), arrowright: () => this.far(this.d * 1.08) });
    this.on('.where', 'change', (e) => this.go((e.target as HTMLSelectElement).value));
    this.onRadio('n', (v) => {
      this.n = Number(v);
      this.said = null;
      this.sync();
    });
    this.onRange('d', (v) => this.far(LO * (HI / LO) ** v));
    this.on('.touch', 'click', () => this.touch());
    this.on('.inhibit', 'change', (e) => {
      this.inhibit = (e.target as HTMLInputElement).checked;
      this.said = null;
      this.sync();
    });
    this.on('.c-body', 'click', (e) => {
      const ev = e as MouseEvent;
      const [x, y] = this.toBody(ev);
      const near = PLACES.map((p) => ({ p, q: Math.hypot(p.x * BW - x, p.y * BH - y) })).sort((a, b) => a.q - b.q)[0];
      if (near.q < 34) this.go(near.p.id);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-body'), this.$('.c-skin')] as HTMLCanvasElement[], `Two-point touch: ${this.place.name.toLowerCase()}, ${round(this.d)} mm`, 'two-point.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.inhibit ? 'sharper' : this.n === 1 ? 'one' : this.place.mm > 20 ? 'leg' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  private view(): { z: number; ox: number; oy: number } {
    const r = this.$('.c-body').getBoundingClientRect();
    const z = Math.min(r.width / BW, r.height / BH);
    return { z, ox: (r.width - BW * z) / 2, oy: (r.height - BH * z) / 2 };
  }
  private toBody(e: MouseEvent): [number, number] {
    const r = this.$('.c-body').getBoundingClientRect();
    const { z, ox, oy } = this.view();
    return [(e.clientX - r.left - ox) / z, (e.clientY - r.top - oy) / z];
  }
  applyPreset(name: string): void {
    const p = POINT_PRESETS[name] ?? POINT_PRESETS.start;
    this.place = PLACES.find((q) => q.id === p.place)!;
    this.d = p.d;
    this.n = p.n ?? 2;
    this.inhibit = !!p.inhibit;
    this.said = null;
    this.lit = 0;
    this.pause();
    this.sync();
  }
  reset(): void {
    this.trials.clear();
    this.said = null;
    this.sync();
  }
  stepOnce(): void {
    this.touch();
  }
  private go(id: string) {
    this.place = PLACES.find((q) => q.id === id)!;
    this.said = null;
    this.lit = 0;
    this.sync();
  }
  private far(d: number) {
    this.d = Math.max(LO, Math.min(HI, d));
    this.said = null;
    this.sync();
  }
  private touch() {
    const two = Math.random() < says2(this.place, this.d, this.n, this.inhibit ? 1 : 0);
    this.said = two ? 'two' : 'one';
    if (this.n === 2 && !this.inhibit) {
      const list = this.trials.get(this.place.id) ?? [];
      this.trials.set(this.place.id, [...list, { d: this.d, two }].slice(-24));
    }
    this.lit = 1;
    this.play();
    this.sync();
  }
  protected tick(dt: number): void {
    this.lit = Math.max(0, this.lit - dt / 1.6);
    if (this.lit === 0) this.pause();
  }

  private words(): string {
    const p = this.place;
    const at = p.name.toLowerCase();
    const t = this.trials.get(p.id) ?? [];
    const thr = found(t);
    if (this.said === null) {
      if (this.n === 1) return '<strong>Only one needle.</strong> Good experimenters mix in such trials. Otherwise one could simply always say “two”.';
      if (this.inhibit) return '<strong>Now each fibre quietens its neighbours.</strong> Compare the hills with and without this. Do you find a smaller distance that still gives two?';
      if (!t.length) return `<strong>${p.name}, ${round(this.d)} mm apart.</strong> What will the person say? Press “Touch”. Then go closer until “two” becomes “one”.`;
      return thr ? `<strong>${p.name}: about ${round(thr)} mm.</strong> Go to another place, and compare.` : 'Go on until you have a “one” and a “two” at nearly the same distance.';
    }
    if (this.n === 1) return this.said === 'one' ? '“One.” <strong>Correct.</strong>' : '“Two.” <strong>There was only one needle.</strong> People guess, and one has to count how often.';
    const bubble = this.said === 'two' ? '“Two.”' : '“One.”';
    const why = this.said === 'two' ? 'Two hills, and a valley between them that is deep enough.' : 'The two needles are in the same fields. Their hills have become one.';
    return `${bubble} <strong>${why}</strong> ${this.inhibit ? '' : thr ? `The threshold of the ${at} is about ${round(thr)} mm. In a large study, it was ${p.mm} mm on average.` : this.said === 'two' ? 'Go closer.' : 'Go further apart.'}`;
  }
  private sync() {
    (this.$('.where') as HTMLSelectElement).value = this.place.id;
    this.setRadio('n', String(this.n));
    this.setChecked('inhibit', this.inhibit);
    this.setRange('d', Math.log(this.d / LO) / Math.log(HI / LO), `${round(this.d)} mm`);
    const real = this.$('.real i');
    real.style.width = `calc(${this.n === 2 ? this.d : 0}mm + 4px)`;
    real.classList.toggle('one', this.n === 1);
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('dl').innerHTML = [...PLACES]
      .sort((a, b) => a.y - b.y)
      .map((p) => {
        const t = found(this.trials.get(p.id) ?? []);
        return `<div><dt class="${p === this.place ? 'here' : ''}">${p.name}</dt><dd class="line">${t ? `<span style="width:${Math.min(100, (t / 60) * 100).toFixed(1)}%"></span>` : ''}</dd><dd class="num">${t ? `${round(t)} mm` : '·'}</dd></div>`;
      })
      .join('');
    this.$('.c-body').setAttribute('aria-label', `A person with closed eyes. You touch the ${this.place.name.toLowerCase()}.${this.said ? ` The person says ${this.said}.` : ''}`);
    this.$('.c-skin').setAttribute('aria-label', `The skin from above with the fields of its fibres, each about ${round(sigma(this.place) * 2)} mm wide, and ${this.n === 2 ? `two needles ${round(this.d)} mm apart` : 'one needle'}. Below, the activity of the fibres.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    this.drawBody(cv);
    this.drawPatch(this.$('.c-skin') as HTMLCanvasElement);
  }
  private drawBody(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#e7ecef';
    c.fillRect(0, 0, w, h);
    const { z, ox, oy } = this.view();
    c.save();
    c.translate(ox, oy);
    c.scale(z, z);
    const limb = (pts: number[][], wide: number, col = SKIN) => {
      c.strokeStyle = col;
      c.lineWidth = wide;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
      c.stroke();
    };
    for (const m of [-1, 1]) {
      const X = (x: number) => 150 + m * (x - 150);
      limb([[X(190), 138], [X(216), 205], [X(250), 268]], 25);
      // Hand and fingers
      limb([[X(251), 268], [X(258), 286]], 22);
      for (const [a, b] of [[262, 316], [271, 312], [279, 303]]) limb([[X(258), 288], [X(a), b]], 7.5);
      limb([[X(250), 272], [X(268), 279]], 7);
      limb([[X(176), 280], [X(179), 380], [X(181), 480]], 37);
      limb([[X(181), 492], [X(177), 502]], 29);
    }
    // Trunk
    c.fillStyle = SKIN;
    c.beginPath();
    c.moveTo(100, 134);
    c.quadraticCurveTo(108, 118, 136, 114);
    c.lineTo(164, 114);
    c.quadraticCurveTo(192, 118, 200, 134);
    c.quadraticCurveTo(190, 200, 196, 290);
    c.lineTo(104, 290);
    c.quadraticCurveTo(110, 200, 100, 134);
    c.fill();
    limb([[150, 100], [150, 120]], 28);
    // Shorts
    c.fillStyle = '#3f6fa8';
    c.beginPath();
    c.moveTo(105, 262);
    c.lineTo(195, 262);
    c.lineTo(199, 304);
    c.lineTo(155, 304);
    c.lineTo(150, 290);
    c.lineTo(145, 304);
    c.lineTo(101, 304);
    c.fill();
    // Head with closed eyes
    c.fillStyle = SKIN;
    c.beginPath();
    c.ellipse(150, 62, 33, 42, 0, 0, 7);
    c.fill();
    c.fillStyle = '#4a3527';
    c.beginPath();
    c.moveTo(116, 56);
    c.quadraticCurveTo(114, 12, 150, 14);
    c.quadraticCurveTo(186, 12, 184, 56);
    c.quadraticCurveTo(180, 30, 150, 28);
    c.quadraticCurveTo(120, 30, 116, 56);
    c.fill();
    c.strokeStyle = '#5b3a26';
    c.lineWidth = 2.4;
    c.lineCap = 'round';
    for (const m of [-1, 1]) {
      c.beginPath();
      c.arc(150 + m * 13, 57, 6, 0.3, Math.PI - 0.3);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(150, 62);
    c.lineTo(147, 73);
    c.lineTo(151, 74);
    c.stroke();
    c.strokeStyle = '#a54b43';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(142, 86);
    c.quadraticCurveTo(150, this.said ? 92 : 88, 158, 86);
    c.stroke();
    c.strokeStyle = '#a8704f';
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(150, 236, 2.4, 0, 7);
    c.stroke();
    for (const p of PLACES) {
      const here = p === this.place;
      c.beginPath();
      c.arc(p.x * BW, p.y * BH, here ? 8 : 4.6, 0, 7);
      c.fillStyle = here ? '#6b46d6' : 'rgba(255, 255, 255, 0.92)';
      c.strokeStyle = here ? '#fff' : '#5b3a26';
      c.lineWidth = here ? 2.5 : 1.4;
      c.fill();
      c.stroke();
    }
    if (this.said) {
      const s = this.said === 'two' ? 'Two.' : 'One.';
      const fs = Math.max(20, 13 / z);
      c.font = `700 ${fs}px system-ui, sans-serif`;
      const lw = c.measureText(s).width + 22;
      c.fillStyle = '#fff';
      roundRect(c, 200, 22, lw, fs + 16, 12);
      c.fill();
      c.beginPath();
      c.moveTo(204, 46);
      c.lineTo(176, 72);
      c.lineTo(216, 54);
      c.fill();
      c.fillStyle = '#1d2433';
      c.fillText(s, 211, 22 + fs + 3);
    }
    c.restore();
  }
  private drawPatch(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const p = this.place;
    const wide = p.mm * 5.4;
    const Z = w / wide;
    const top = h * 0.55;
    const X = (mm: number) => w / 2 + mm * Z;
    const needles = this.n === 2 ? [-this.d / 2, this.d / 2] : [0];
    const inh = this.inhibit ? 1 : 0;
    // The skin from above
    c.save();
    roundRect(c, 0, 0, w, top, 10);
    c.clip();
    c.fillStyle = '#e4b697';
    c.fillRect(0, 0, w, top);
    const sp = spacing(p);
    const R = sigma(p) * 1.15 * Z;
    const cols = Math.ceil(wide / sp / 2) + 1;
    const rows = Math.ceil(top / 2 / (sp * 0.87 * Z)) + 1;
    for (let j = -rows; j <= rows; j++)
      for (let i = -cols; i <= cols; i++) {
        const x = (i + (j & 1 ? 0.5 : 0)) * sp;
        const y = j * sp * 0.87;
        const a = activity(p, x, needles, inh) * Math.exp(-0.5 * (y / sigma(p)) ** 2);
        c.beginPath();
        c.arc(X(x), top / 2 + y * Z, R, 0, 7);
        if (a > 0.06) {
          c.fillStyle = `rgba(107, 70, 214, ${Math.min(0.3, a * 0.16 * (0.45 + 0.55 * this.lit))})`;
          c.fill();
        }
        c.strokeStyle = 'rgba(120, 66, 34, 0.32)';
        c.lineWidth = 1;
        c.stroke();
      }
    for (const n of needles) {
      c.fillStyle = '#1d2433';
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(X(n), top / 2, 6, 0, 7);
      c.fill();
      c.stroke();
    }
    c.restore();
    const fs = Math.max(11.5, Math.min(14, w / 40));
    c.font = `600 ${fs}px system-ui, sans-serif`;
    // Scale bar: a round number of mm
    const bar = [1, 2, 5, 10, 20, 50].filter((b) => b * Z < w * 0.3).pop() ?? 1;
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    const bw = Math.max(bar * Z, c.measureText(`${bar} mm`).width) + 16;
    roundRect(c, 8, top - fs - 24, bw, fs + 17, 7);
    c.fill();
    c.fillStyle = '#1d2433';
    c.fillText(`${bar} mm`, 16, top - 24);
    c.fillRect(16, top - 17, bar * Z, 3);
    c.fillStyle = 'rgba(255, 255, 255, 0.92)';
    const label = `${p.name}: the fields of its fibres`;
    const lw = c.measureText(label).width + 16;
    roundRect(c, 8, 8, lw, fs + 11, 7);
    c.fill();
    c.fillStyle = '#1d2433';
    c.fillText(label, 16, 8 + fs + 3);
    // Below: how active is each fibre along the middle line
    const base = h - 6;
    const tall = base - top - fs - 16;
    const most = this.inhibit ? 0.75 : 1.5;
    c.fillStyle = pal.text;
    c.fillText('How active they are', 8, top + fs + 7);
    const half = sp / 2;
    const n = Math.ceil(wide / half / 2) + 1;
    for (let i = -n; i <= n; i++) {
      const a = activity(p, i * half, needles, inh);
      const y = Math.min(1, a / most) * tall;
      c.fillStyle = withAlpha(pal.accent, 0.5 + 0.5 * Math.max(this.lit, this.said ? 0.6 : 0.3));
      const bwid = Math.max(2, half * Z - 3);
      c.fillRect(X(i * half) - bwid / 2, base - Math.max(1.5, y), bwid, Math.max(1.5, y));
    }
    c.strokeStyle = pal.border;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, base + 1);
    c.lineTo(w, base + 1);
    c.stroke();
  }
}

if (!customElements.get('nc-two-point')) customElements.define('nc-two-point', TwoPointElement);
