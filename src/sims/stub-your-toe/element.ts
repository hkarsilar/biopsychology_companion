import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { drawPerson, drawRoute, ENTRY, FIG_H, FIG_W, MEDULLA, PAIN, route, THALAMUS, TOUCH, type Node } from '../shared/pathways';
import { KINDS, nearest, reflex, show, times, WAKES, type Fibre, type From, type Thing } from './model';

/**
 * <nc-stub-your-toe>: three messages start at the same moment, on three kinds of fibres and two ways to the cortex.
 *
 * Attributes: preset (start | feather | face | whale), lab-href.
 */
export const TOE_PRESETS: Record<string, { thing: Thing; from: From; m: number; slow: number }> = {
  start: { thing: 'brick', from: 'foot', m: 1.75, slow: 5 },
  feather: { thing: 'feather', from: 'foot', m: 1.75, slow: 20 },
  face: { thing: 'brick', from: 'face', m: 1.75, slow: 5 },
  whale: { thing: 'brick', from: 'foot', m: 27, slow: 1 },
};
const COLOR: Record<Fibre, string> = { ab: TOUCH, ad: PAIN, c: '#a3216f' };
const SMALL = 0.1;
const LARGE = 30;
const PLACE: Record<From, string> = { foot: 'toe', hand: 'finger', face: 'lip' };

export class StubYourToeElement extends SimElement {
  private thing: Thing = 'brick';
  private from: From = 'foot';
  private m = 1.75;
  private slow = 5;
  private t = -1;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 0.82fr) minmax(0, 1.18fr); gap: 0.9rem; } .c-body { aspect-ratio: ${FIG_W} / ${FIG_H}; border-radius: 12px; } .side { display: flex; flex-direction: column; gap: 0.8rem; min-width: 0; } .c-time { width: 100%; aspect-ratio: 2.1; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin: 0.6rem 0; align-items: center; } .say { min-height: 8em; margin: 0; } ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; } ol li { display: grid; grid-template-columns: 0.9rem minmax(0, 1fr) 5rem; gap: 0.6rem; align-items: center; padding: 0.4rem 0.6rem; border: 1px solid var(--border); border-radius: 10px; } ol i { width: 0.9rem; height: 0.9rem; border-radius: 50%; } ol b { text-align: right; font-variant-numeric: tabular-nums; } ol li.no { color: var(--text-muted); border-style: dashed; }
        @container (max-width: 640px) { .two { grid-template-columns: minmax(0, 1fr); } .c-time { aspect-ratio: 1.7; } }
      </style>
      <div class="sim" part="sim">
        ${head('Stub your toe', 'Three messages start at the same moment.', transport({ reset: 'Back to the start', speeds: [[1, 'as fast as in life'], [5, '5 times slower'], [20, '20 times slower']] }))}
        <div class="bar">${seg('thing', 'What touches you?', [['brick', 'A toy brick'], ['feather', 'A feather'], ['sand', 'Hot sand']])}${seg('from', 'Where?', [['foot', 'Toe'], ['hand', 'Finger'], ['face', 'Lip']])}</div>
        ${slider('m', 'Length of the body', 0, 1, 0.005)}
        <div class="two"><canvas class="c-body" role="img"></canvas><div class="side"><canvas class="c-time" role="img"></canvas><ol aria-label="What arrives in the cortex, and when"></ol><div class="caption say" aria-live="polite"></div></div></div>
        ${footer([['Space', 'go'], ['R', 'back to the start']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('thing', (v) => this.enter({ ...this.now(), thing: v as Thing }));
    this.onRadio('from', (v) => this.enter({ ...this.now(), from: v as From }));
    this.onRange('m', (v) => this.enter({ ...this.now(), m: SMALL * (LARGE / SMALL) ** v }));
    this.on('.speed', 'change', (e) => (this.slow = Number((e.target as HTMLSelectElement).value)));
    this.on('.png', 'click', () => this.savePng([this.$('.c-body'), this.$('.c-time')] as HTMLCanvasElement[], 'Three messages on their way', 'stub-your-toe.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.m > 10 ? 'whale' : this.from === 'face' ? 'face' : this.thing === 'feather' ? 'feather' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  private now() {
    return { thing: this.thing, from: this.from, m: this.m, slow: this.slow };
  }
  applyPreset(name: string): void {
    this.enter(TOE_PRESETS[name] ?? TOE_PRESETS.start);
  }
  private enter(p: { thing: Thing; from: From; m: number; slow: number }) {
    Object.assign(this, p);
    this.reset();
  }
  reset(): void {
    this.t = -1;
    this.pause();
    this.sync();
  }
  stepOnce(): void {
    this.t = Math.max(0, this.t) + 0.02;
  }
  toggle(): void {
    if (this.t >= this.end) this.t = -1;
    if (this.t < 0) this.t = 0;
    super.toggle();
    this.sync();
  }
  private get end(): number {
    return Math.max(...this.kinds.map((k) => times(k, this.from, this.m).cortex)) * 1.06 + 0.012;
  }
  private get kinds() {
    return KINDS.filter((k) => WAKES[this.thing].includes(k.id));
  }
  protected tick(dt: number): void {
    const before = this.stage();
    this.t += dt / this.slow;
    if (this.t >= this.end) {
      this.t = this.end;
      this.pause();
    }
    if (this.stage() !== before) this.sync();
  }
  /** Counts everything that has arrived */
  private stage(): number {
    if (this.t < 0) return -1;
    return this.kinds.filter((k) => times(k, this.from, this.m).cortex <= this.t).length + (this.hurts && reflex(this.from, this.m) <= this.t ? 10 : 0) + (this.t >= this.end ? 100 : 0);
  }
  private get hurts() {
    return this.thing !== 'feather' && this.from !== 'face';
  }

  private words(): string {
    const [ab, ad, c] = KINDS.map((k) => times(k, this.from, this.m).cortex);
    const at = PLACE[this.from];
    if (this.t < 0)
      return this.m > 10
        ? '<strong>A blue whale, 27 metres long, bumps its tail.</strong> How long does the news take? Press Play, and be patient.'
        : `<strong>${this.thing === 'feather' ? `A feather touches your ${at}.` : this.thing === 'sand' ? `Your ${at} touches hot sand.` : `Your ${at} finds a toy brick in the dark.`}</strong> Which message is the first to arrive? Press Play.`;
    if (this.t >= this.end) {
      if (this.thing === 'feather') return `<strong>Only one kind of fibre, and it is the fastest one: ${show(ab)}.</strong> It goes up on the same side and crosses in the medulla.`;
      if (this.m > 10) return `<strong>The whale knows after ${show(ab)} that something has touched it, and after ${show(c)} that it burns.</strong> Nobody has ever asked a whale. But the speed of the fibres is not very different from yours.`;
      if (this.from === 'face') return `<strong>The way is so short that everything arrives nearly together.</strong> This is why a bitten lip does not hurt twice. The first and the second pain are only ${show(c - ad)} apart.`;
      return `<strong>${this.thing === 'brick' ? 'First the touch, then a sharp pain, and after a pause the dull one that stays.' : 'First a sharp pain, then a dull, burning one.'}</strong> There is time enough to think “oh no” before the second pain arrives.`;
    }
    const s = this.stage();
    if (s % 10 === 0 && s < 10) return 'All of them are on their way.';
    const bits: string[] = [];
    if (this.t >= ab && this.thing !== 'sand') bits.push(`<strong>Touch: “There is something.”</strong>${this.t < ad && this.thing === 'brick' ? ' It does not hurt yet.' : ''}`);
    if (this.hurts && this.t >= reflex(this.from, this.m)) bits.push(`Your spinal cord has already pulled the ${this.from === 'foot' ? 'foot' : 'hand'} away. The brain was not asked.`);
    if (this.t >= ad) bits.push('<strong>Sharp pain: “Ouch, here!”</strong>');
    return bits.join(' ') || 'All of them are on their way.';
  }
  private sync() {
    this.setRadio('thing', this.thing);
    this.setRadio('from', this.from);
    this.setRange('m', Math.log(this.m / SMALL) / Math.log(LARGE / SMALL), `${this.m < 1 ? `${Math.round(this.m * 100)} cm` : `${this.m.toFixed(this.m < 10 ? 2 : 0)} m`}, ${nearest(this.m)}`);
    (this.$('.speed') as HTMLSelectElement).value = String(this.slow);
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('ol').innerHTML = KINDS.map((k) => {
      const on = this.kinds.includes(k);
      const t = times(k, this.from, this.m).cortex;
      return `<li class="${on ? '' : 'no'}"><i style="background:${COLOR[k.id]}"></i><span>${k.name}, ${k.nerve} m/s: ${on ? k.feels : 'silent'}</span><b>${on && this.t >= t ? show(t) : '·'}</b></li>`;
    }).join('');
    this.$('.c-body').setAttribute('aria-label', `A person from the front, with the ways of touch and pain from the ${PLACE[this.from]} to the cortex. Touch crosses in the medulla, pain in the spinal cord${this.from === 'face' ? ', or for the face in the medulla' : ''}.`);
    this.$('.c-time').setAttribute('aria-label', `Time line. ${this.kinds.map((k) => `${k.feels} arrives after ${show(times(k, this.from, this.m).cortex)}`).join(', ')}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    this.drawBody(cv);
    this.drawTime(this.$('.c-time') as HTMLCanvasElement);
  }
  /** The time at which a message passes each station */
  private clock(r: Node[], k: (typeof KINDS)[number]): number[] {
    const { cord, cortex } = times(k, this.from, this.m);
    const last = r.findIndex((n) => !n.site.startsWith('tip') && !n.site.startsWith('nerve')) - 1;
    const len = (a: number, b: number) => {
      let s = 0;
      for (let i = a; i < b; i++) s += Math.hypot(r[i + 1].x - r[i].x, r[i + 1].y - r[i].y);
      return s;
    };
    const [A, B] = [len(0, last), len(last, r.length - 1)];
    return r.map((_, i) => (i <= last ? (cord * len(0, i)) / A : cord + ((cortex - cord) * len(last, i)) / B));
  }
  private drawBody(cv: HTMLCanvasElement) {
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / FIG_W;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#dfe7ec';
    c.fillRect(0, 0, FIG_W, FIG_H);
    drawPerson(c);
    const spot = this.from;
    for (const sense of ['touch', 'pain'] as const) {
      const need = sense === 'touch' ? WAKES[this.thing].includes('ab') : WAKES[this.thing].includes('ad');
      if (need) drawRoute(c, route(spot, 'R', sense), withAlpha(sense === 'touch' ? TOUCH : PAIN, 0.4), 3);
    }
    const [tx, ty] = [route(spot, 'R', 'touch')[0].x, route(spot, 'R', 'touch')[0].y];
    if (this.thing === 'brick') {
      c.fillStyle = '#c8342b';
      c.fillRect(tx - 34, ty - 2, 24, 14);
      c.fillRect(tx - 31, ty - 7, 7, 6);
      c.fillRect(tx - 20, ty - 7, 7, 6);
    } else if (this.thing === 'sand') {
      c.fillStyle = '#dba03a';
      for (let i = 0; i < 14; i++) {
        c.beginPath();
        c.arc(tx - 30 + (i % 7) * 5, ty + 2 + Math.floor(i / 7) * 5, 2.6, 0, 7);
        c.fill();
      }
    } else {
      c.strokeStyle = '#4d5a6b';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(tx - 6, ty);
      c.quadraticCurveTo(tx - 26, ty - 4, tx - 40, ty - 24);
      for (let i = 1; i < 7; i++) {
        const [x, y] = [tx - 10 - i * 4.4, ty - 1 - i * i * 0.45];
        c.moveTo(x, y);
        c.lineTo(x - 7, y + 3);
        c.moveTo(x, y);
        c.lineTo(x + 1, y - 9);
      }
      c.stroke();
    }
    if (this.t >= 0)
      for (const k of this.kinds) {
        const r = route(spot, 'R', k.id === 'ab' ? 'touch' : 'pain');
        const ts = this.clock(r, k);
        let i = ts.findIndex((x) => x > this.t);
        if (i < 0) i = ts.length;
        const to = i >= ts.length ? r.length - 1 : i - 1 + (this.t - ts[i - 1]) / (ts[i] - ts[i - 1] || 1);
        const [x, y] = drawRoute(c, r, COLOR[k.id], k.id === 'c' ? 2.6 : 4.5, 0, Math.max(0.001, to));
        const there = i >= ts.length;
        const rad = there ? 17 : 8;
        c.fillStyle = withAlpha(COLOR[k.id], there ? 0.45 : 1);
        c.beginPath();
        c.arc(x, y, rad, 0, 7);
        c.fill();
        if (!there) {
          c.strokeStyle = '#fff';
          c.lineWidth = 2;
          c.stroke();
        }
      }
    if (this.hurts && this.t >= reflex(spot, this.m)) {
      const [x, y] = [spot === 'foot' ? 108 : 26, spot === 'foot' ? 560 : 330];
      c.strokeStyle = '#1b7a4b';
      c.fillStyle = '#1b7a4b';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x, y + 26);
      c.lineTo(x, y - 16);
      c.stroke();
      c.beginPath();
      c.moveTo(x - 10, y - 12);
      c.lineTo(x, y - 30);
      c.lineTo(x + 10, y - 12);
      c.fill();
    }
    // Names of the stations
    const fs = Math.max(14.5, 11.5 / z);
    c.font = `600 ${fs}px system-ui, sans-serif`;
    c.fillStyle = '#233043';
    c.strokeStyle = 'rgba(35, 48, 67, 0.55)';
    c.lineWidth = 1.3;
    const names: [string, number, number, number][] = [
      ['S1', 24, spot === 'foot' ? 220 : 238, spot === 'foot' ? 28 : 40],
      ['thalamus', THALAMUS + 2, 232, THALAMUS],
      ['medulla', MEDULLA + 4, 226, MEDULLA],
    ];
    if (spot !== 'face') names.push(['spinal cord', ENTRY[spot] - 28, 225, ENTRY[spot] - 28]);
    c.textAlign = 'right';
    for (const [s, y, x2, y2] of names) {
      c.fillText(s, FIG_W - 8, y + fs * 0.35);
      c.beginPath();
      c.moveTo(FIG_W - 14 - c.measureText(s).width, y);
      c.lineTo(x2, y2);
      c.stroke();
    }
    c.textAlign = 'left';
    c.fillText('right', 10, 24);
    c.fillText('side', 10, 24 + fs * 1.15);
    c.restore();
  }
  private drawTime(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border' });
    c.clearRect(0, 0, w, h);
    const fs = Math.max(11.5, Math.min(14, w / 38));
    c.font = `500 ${fs}px system-ui, sans-serif`;
    const span = this.end;
    const [l, r] = [10, w - 14];
    const X = (t: number) => l + (t / span) * (r - l);
    const base = h - fs * 1.9;
    // A round number of ticks
    const raw = span / 5;
    const p = 10 ** Math.floor(Math.log10(raw));
    const tick = [1, 2, 5, 10].map((q) => q * p).find((q) => q >= raw)!;
    c.textAlign = 'center';
    for (let t = 0; t <= span; t += tick) {
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(X(t), 6);
      c.lineTo(X(t), base);
      c.stroke();
      c.fillStyle = pal.muted;
      c.fillText(t === 0 ? '0' : span < 1 ? `${Math.round(t * 1000)} ms` : `${Number(t.toFixed(2))} s`, Math.min(r - 16, Math.max(l + 6, X(t))), base + fs * 1.4);
    }
    c.textAlign = 'left';
    const rows = KINDS.length + (this.hurts ? 1 : 0);
    const tall = (base - 6) / rows;
    const t = Math.max(0, this.t);
    const bar = (i: number, name: string, end: number, color: string, on: boolean, word: string) => {
      const y = 6 + i * tall;
      c.fillStyle = on ? pal.text : pal.muted;
      c.fillText(on ? name : `${name}: silent`, l + 2, y + fs + 2);
      if (!on) return;
      const top = y + fs + 7;
      const deep = Math.max(5, tall - fs - 14);
      c.fillStyle = withAlpha(color, 0.25);
      c.fillRect(l, top, X(Math.min(t, end)) - l, deep);
      c.fillStyle = color;
      c.fillRect(X(Math.min(t, end)) - 2, top, 4, deep);
      if (this.t >= end) {
        const s = `${word} ${show(end)}`;
        const lw = c.measureText(s).width;
        c.fillStyle = pal.text;
        c.fillText(s, X(end) + lw + 10 > r ? X(end) - lw - 9 : X(end) + 8, top + deep / 2 + fs * 0.35);
      }
    };
    KINDS.forEach((k, i) => bar(i, `${k.name}: ${k.feels}`, times(k, this.from, this.m).cortex, COLOR[k.id], this.kinds.includes(k), ''));
    if (this.hurts) bar(3, `Reflex: the ${this.from === 'foot' ? 'foot' : 'hand'} moves, without the brain`, reflex(this.from, this.m), '#2f9e68', true, '');
    if (this.t >= 0) {
      c.strokeStyle = pal.text;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(X(this.t), 4);
      c.lineTo(X(this.t), base);
      c.stroke();
    }
  }
}

if (!customElements.get('nc-stub-your-toe')) customElements.define('nc-stub-your-toe', StubYourToeElement);
