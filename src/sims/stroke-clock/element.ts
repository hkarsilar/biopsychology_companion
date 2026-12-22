import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { smooth, type XY } from '../shared/animal';
import { BrainPicture } from '../shared/brain/picture';
import { ARTERIES, type Artery } from '../shared/brain/regions';
import { drawBedside } from './bedside';
import { awake, clock, dead, fresh, grown, jobsOf, LAST, loss, nameOf, neurons, orders, shares, trouble, years, type Hemi, type Order, type Roads, type Share, type Stroke } from './model';

/**
 * <nc-stroke-clock>: shut an artery of the brain, watch the tissue fall silent and die, and open it in time.
 *
 * Attributes: preset, artery (anterior | middle | posterior), side (left | right), roads (few | some | many), present, lab-href.
 */

export const STROKE_PRESETS: Record<string, { artery?: Artery; side?: Hemi; roads?: Roads; open?: number }> = {
  start: {},
  early: { open: 1 },
  late: { open: 8 },
  few: { roads: 'few', open: 4 },
  many: { roads: 'many', open: 4 },
  right: { side: 'right' },
  anterior: { artery: 'anterior', side: 'right' },
  posterior: { artery: 'posterior', side: 'left' },
};

const PLAIN = '#e8b9ab';
const SILENT = [255, 176, 46];
const DEAD = [84, 66, 104];
const css = (c: number[]) => `rgb(${c.join(',')})`;
type Side2 = 'lateral' | 'medial';

/** Arteries on the surface as lines of (y, z) in mm. The first line of each is the stem, where the clot sits. */
const VESSELS: Record<Artery, { view: Side2; lines: XY[][] }> = {
  middle: {
    view: 'lateral',
    lines: [
      [[22, -20], [15, -10], [4, -4], [-10, 1], [-26, 7], [-42, 14]],
      [[15, -10], [27, 2], [38, 14], [50, 20]],
      [[4, -4], [15, 12], [22, 30], [28, 42]],
      [[-10, 1], [-7, 20], [-13, 38], [-20, 54]],
      [[-26, 7], [-32, 26], [-36, 42], [-46, 54]],
      [[-42, 14], [-54, 26], [-66, 34]],
      [[-42, 14], [-56, 8], [-70, 6]],
      [[4, -4], [0, -16], [-10, -26], [-14, -32]],
      [[-16, 3], [-28, -8], [-42, -14], [-54, -18]],
    ],
  },
  anterior: {
    view: 'medial',
    lines: [
      [[8, -16], [16, -14], [28, -8], [36, 2], [37, 14], [30, 25], [16, 31], [-2, 33], [-20, 33], [-34, 28]],
      [[28, -8], [44, -12], [58, -10]],
      [[37, 10], [50, 16], [62, 18]],
      [[30, 25], [38, 38], [44, 48]],
      [[12, 32], [14, 46], [14, 60]],
      [[-8, 33], [-10, 48], [-14, 62]],
      [[-24, 32], [-34, 44], [-42, 58]],
    ],
  },
  posterior: {
    view: 'medial',
    lines: [
      [[-18, -16], [-30, -17], [-42, -12], [-54, -4], [-68, 1], [-86, 3]],
      [[-54, -4], [-62, 10], [-72, 24]],
      [[-36, -15], [-52, -18], [-70, -17], [-86, -12]],
      [[-24, -17], [-18, -26], [-8, -32]],
    ],
  },
};
const CLOT: Record<Artery, number> = { middle: 0.12, anterior: 0.09, posterior: 0.12 };

export class StrokeClockElement extends SimElement {
  private s: Stroke = fresh();
  private auto: number | null = null;
  private speed = 0.5;
  private beat = 0;
  private pics: Record<Side2, BrainPicture> | null = null;
  private order: Record<Side2, Order> | null = null;
  private share: Record<Artery, Record<string, Share>> | null = null;
  private layer = document.createElement('canvas');

  protected build(): void {
    this.html(`
      <style>
        .set { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; margin-bottom: 0.8rem; }
        .set > div > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; }
        .c-lateral, .c-medial { aspect-ratio: 192 / 158; }
        .legend { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; margin: 0.5rem 0 0; padding: 0; list-style: none; font-size: 0.88em; color: var(--text-muted); }
        .legend i { display: inline-block; width: 0.9em; height: 0.9em; border-radius: 3px; margin-right: 0.35em; vertical-align: -0.1em; }
        .act { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 1.2rem; margin: 0.9rem 0; }
        .act .big { font-family: var(--font-mono); font-size: 1.15em; font-weight: 600; }
        .act small { display: block; font-size: 0.8em; color: var(--text-muted); }
        .body { display: grid; grid-template-columns: 1.05fr 1fr; gap: 0.8rem; align-items: start; }
        .c-bed { aspect-ratio: 1.42; }
        .jobs { width: 100%; border-collapse: collapse; font-size: 0.92em; }
        .jobs th { text-align: left; font-weight: 500; padding: 0.28rem 0.5rem 0.28rem 0; }
        .jobs td { padding: 0.28rem 0.7rem 0.28rem 0; } .jobs td:last-child { width: 32%; padding-right: 0; }
        .jobs [data-t='1'] { color: var(--warn); font-weight: 600; } .jobs [data-t='2'] { color: var(--bad); font-weight: 700; }
        .bar { display: flex; height: 0.65rem; border-radius: 99px; overflow: hidden; background: ${PLAIN}; }
        .bar i { display: block; } .bar .g { background: ${css(DEAD)}; } .bar .q { background: ${css(SILENT)}; }
        .c-time { aspect-ratio: 5.2; margin-top: 0.8rem; }
        .say { margin-top: 0.8rem; min-height: 4.6em; }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .two, .body { grid-template-columns: 1fr; } .c-time { aspect-ratio: 2.4; } }
      </style>
      <div class="sim" part="sim">
        ${head('Stroke against the clock', 'A clot shuts one artery. How much can you save?', transport({ speeds: [[0.5, '30 minutes per second'], [0.1667, '10 minutes per second'], [1, '1 hour per second']] }))}
        <div class="set">
          <div><span>Cerebral artery</span>${seg('artery', 'Cerebral artery', [['anterior', 'Anterior'], ['middle', 'Middle'], ['posterior', 'Posterior']])}</div>
          <div><span>Hemisphere</span>${seg('side', 'Hemisphere', [['left', 'Left'], ['right', 'Right']])}</div>
          <div><span>Side roads for the blood</span>${seg('roads', 'Side roads for the blood', [['few', 'Few'], ['some', 'Some'], ['many', 'Many']])}</div>
        </div>
        <p class="wait">Loading the brain…</p>
        <div class="show" hidden>
          <div class="two">
            <figure><canvas class="c-lateral" role="img" aria-label="The hemisphere from outside"></canvas><figcaption class="f-lateral"></figcaption></figure>
            <figure><canvas class="c-medial" role="img" aria-label="The hemisphere from the midline"></canvas><figcaption class="f-medial"></figcaption></figure>
          </div>
          <ul class="legend"><li><i style="background:${PLAIN}"></i>gets blood</li><li><i style="background:${css(SILENT)}"></i>silent, can still be saved</li><li><i style="background:${css(DEAD)}"></i>dead</li></ul>
          <div class="act">
            <button type="button" class="open primary">Open the artery</button>
            <div><span class="big r-time"></span><small>since the clot</small></div>
            <div><span class="big r-neurons"></span><small>neurons lost</small></div>
            <div><span class="big r-years"></span><small>of normal ageing</small></div>
          </div>
          <canvas class="c-time" role="img" aria-label="Dead, silent and working tissue over 24 hours"></canvas>
          <p class="caption say" aria-live="polite"></p>
          <div class="body">
            <canvas class="c-bed" role="img" aria-label="The patient holds up both arms and legs and smiles"></canvas>
            <table class="jobs"><tbody></tbody></table>
          </div>
        </div>
        ${footer([['space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    for (const k of ['artery', 'side', 'roads'] as const)
      this.root.querySelectorAll<HTMLInputElement>(`input[name=${k}]`).forEach((i) =>
        i.addEventListener('change', () => {
          this.s = { ...this.s, [k]: i.value, hours: 0, opened: null } as Stroke;
          this.auto = null;
          this.play();
          this.sync();
        }),
      );
    this.on('.open', 'click', () => {
      this.s.opened = this.s.hours;
      this.auto = null;
      if (!this.playing) this.play();
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.canvas('lateral'), this.canvas('medial'), this.$('.c-bed') as HTMLCanvasElement], `Stroke after ${clock(this.s.hours)}`, 'stroke.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ artery: this.s.artery, side: this.s.side, roads: this.s.roads }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const take = (k: 'artery' | 'side' | 'roads', ok: string[]) => {
      const v = this.getAttribute(k);
      if (v && ok.includes(v)) this.s = { ...this.s, [k]: v } as Stroke;
    };
    take('artery', [...ARTERIES]);
    take('side', ['left', 'right']);
    take('roads', ['few', 'some', 'many']);
    if (this.reducedMotion) {
      this.pause();
      this.s.hours = 3;
    }
    this.sync();
    void this.fetch();
  }

  private canvas(v: Side2) {
    return this.$(`.c-${v}`) as HTMLCanvasElement;
  }

  private async fetch() {
    try {
      const [lateral, medial] = await Promise.all([BrainPicture.load('lateral'), BrainPicture.load('medial')]);
      const [a, b] = orders([lateral, medial]);
      this.order = { lateral: a, medial: b };
      this.pics = { lateral, medial };
      this.share = shares(this.pics, this.order);
      lateral.paint(PLAIN, () => null);
      medial.paint(PLAIN, () => null);
      this.$('.wait').hidden = true;
      this.$('.show').hidden = false;
      this.sync();
    } catch {
      this.$('.wait').textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    const p = STROKE_PRESETS[name] ?? STROKE_PRESETS.start;
    this.s = { ...fresh(), artery: p.artery ?? 'middle', side: p.side ?? 'left', roads: p.roads ?? 'some' };
    this.auto = p.open ?? null;
    this.play();
    this.sync();
  }
  reset(): void {
    this.s = { ...this.s, hours: 0, opened: null };
    this.auto = null;
    this.sync();
  }
  stepOnce(): void {}

  protected tick(dt: number): void {
    if (!this.pics) return;
    this.beat += this.reducedMotion ? 0 : dt;
    this.s.hours = Math.min(LAST, this.s.hours + dt * this.speed);
    if (this.auto !== null && this.s.hours >= this.auto) {
      this.s.opened = this.auto;
      this.auto = null;
    }
    this.sync(false);
    if (this.s.hours >= LAST) this.pause();
  }

  private sync(draw = true) {
    const s = this.s;
    for (const k of ['artery', 'side', 'roads'] as const) this.setRadio(k, s[k]);
    const b = this.$('.open') as HTMLButtonElement;
    b.disabled = s.opened !== null;
    this.text('.open', s.opened === null ? 'Open the artery' : `Opened after ${clock(s.opened)}`);
    this.text('.r-time', clock(s.hours));
    const n = neurons(s);
    this.text('.r-neurons', n >= 1e9 ? `${(n / 1e9).toFixed(2)} billion` : `${Math.round(n / 1e6)} million`);
    const y = years(s);
    this.text('.r-years', `${y < 10 ? y.toFixed(1) : Math.round(y)} years`);
    const away = s.side === 'left' ? 'left' : 'right';
    this.text('.f-lateral', `The ${away} hemisphere from outside. The forehead is on the ${s.side}.`);
    this.text('.f-medial', `The same hemisphere from the midline. The forehead is on the ${s.side === 'left' ? 'right' : 'left'}.`);
    if (this.share) this.table();
    this.words();
    if (draw) this.render();
  }

  private lost(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const j of jobsOf(this.s.side)) {
      const l = loss(this.share![this.s.artery][j.id], this.s);
      out[j.id] = l.gone + l.silent;
    }
    return out;
  }

  private table() {
    const s = this.s;
    const rows = jobsOf(s.side)
      .map((j) => {
        const l = loss(this.share![s.artery][j.id], s);
        const t = trouble(l);
        return `<tr><th scope="row">${nameOf(j, s.side)}</th><td data-t="${t}">${j.words[t]}</td><td><div class="bar"><i class="g" style="width:${(l.gone * 100).toFixed(0)}%"></i><i class="q" style="width:${(l.silent * 100).toFixed(0)}%"></i></div></td></tr>`;
      })
      .join('');
    const body = this.$('.jobs tbody');
    if (body.innerHTML !== rows) body.innerHTML = rows;
  }

  private words() {
    const s = this.s;
    const d = Math.round(dead(s) * 100);
    const name = `${s.side} ${s.artery} cerebral artery`;
    const roads = s.roads === 'few' ? ' Hardly any blood arrives by side roads, so it goes fast.' : s.roads === 'many' ? ' Neighbouring arteries send blood through side roads, and that buys time.' : '';
    const t =
      s.opened === null
        ? s.hours < 0.3
          ? `<strong>The ${name} is shut.</strong> The whole territory falls silent within seconds. Nothing is dead yet.`
          : d < 97
            ? `<strong>${d}% of the territory is dead.</strong> The patient does not feel the difference: silent tissue and dead tissue look the same from outside. Only the silent part can come back.${roads}`
            : '<strong>Nearly all of the territory is dead.</strong> Opening the artery now brings little back, and can cause a bleeding.'
        : awake(s) < 1
          ? `<strong>The artery is open.</strong> The silent cells wake up. The ${d}% that died stay dead.`
          : `<strong>${100 - d}% of the territory was saved.</strong> What is still wrong now comes from dead tissue. Some of it improves in the next months, when other areas take over a part of the work.`;
    const el = this.$('.say');
    if (el.innerHTML !== t) el.innerHTML = t;
  }

  protected render(): void {
    if (!this.pics || !this.share || this.$('.show').hidden) return;
    this.brain('lateral');
    this.brain('medial');
    this.bed();
    this.chart();
  }

  private brain(v: Side2) {
    const cv = this.canvas(v);
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const p = this.pics![v];
    const s = this.s;
    const wide = Math.min(w, h * p.aspect * 0.99);
    const [x0, y0] = [(w - wide) / 2, (h - wide / p.aspect) / 2];
    const flip = (v === 'lateral') === (s.side === 'right');
    p.draw(ctx, x0, y0, wide, flip);

    // Colour of the territory, multiplied into the picture
    const lay = this.layer;
    if (lay.width !== p.w || lay.height !== p.h) [lay.width, lay.height] = [p.w, p.h];
    const lc = lay.getContext('2d')!;
    const im = lc.createImageData(p.w, p.h);
    const a = ARTERIES.indexOf(s.artery) + 1;
    const [d, on] = [dead(s), awake(s)];
    const order = this.order![v];
    for (let q = 0; q < order.length; q++) {
      if (p.arteries[q] !== a || !p.codes[q]) continue;
      const core = clamp((d - order[q]) / 0.03 + 0.5, 0, 1) * (d > 0 ? 1 : 0);
      for (let c = 0; c < 3; c++) im.data[q * 4 + c] = SILENT[c] + (DEAD[c] - SILENT[c]) * core;
      im.data[q * 4 + 3] = 255 * Math.max(core * 0.95, 0.9 * (1 - on));
    }
    lc.putImageData(im, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.imageSmoothingQuality = 'high';
    if (flip) {
      ctx.translate(2 * x0 + wide, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(lay, x0, y0, wide, wide / p.aspect);
    ctx.restore();

    const X = (y: number, z: number): XY => {
      const [u, t] = p.place([0, y, z]);
      return [x0 + (flip ? 1 - u : u) * wide, y0 + (t * wide) / p.aspect];
    };
    const k = wide / 192;
    for (const [id, vessel] of Object.entries(VESSELS) as [Artery, (typeof VESSELS)[Artery]][]) {
      if (vessel.view !== v) continue;
      const shut = id === s.artery && s.opened === null;
      vessel.lines.forEach((line, i) => {
        const path = smooth(line, 8).map(([y, z]) => X(y, z));
        const trace = (from = 0, to = path.length) => {
          ctx.beginPath();
          path.slice(from, to).forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        };
        ctx.lineCap = ctx.lineJoin = 'round';
        const width = (i ? 1.5 : 2.3) * k;
        ctx.strokeStyle = withAlpha('#3a0f14', 0.75);
        ctx.lineWidth = width + 1.4 * k;
        trace();
        ctx.stroke();
        ctx.strokeStyle = shut ? '#6d5a63' : '#e0343f';
        ctx.lineWidth = width;
        trace();
        ctx.stroke();
        if (shut && !i) {
          ctx.strokeStyle = '#e0343f';
          trace(0, Math.ceil(path.length * CLOT[id]) + 1);
          ctx.stroke();
        }
        if (shut) return;
        // Beats run along the open vessels
        ctx.fillStyle = '#ffd9d2';
        const n = i ? 2 : 4;
        for (let j = 0; j < n; j++) {
          const u = (this.beat * 0.55 + j / n) % 1;
          const [x, y] = path[Math.min(path.length - 1, Math.floor(u * path.length))];
          ctx.beginPath();
          ctx.arc(x, y, width * 0.42, 0, 7);
          ctx.fill();
        }
      });
      if (shut) {
        const path = smooth(vessel.lines[0], 8).map(([y, z]) => X(y, z));
        const [x, y] = path[Math.ceil(path.length * CLOT[id])];
        ctx.fillStyle = '#7c0f1c';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, 3.4 * k, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  private bed() {
    const cv = this.$('.c-bed') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', surface: '--surface-2', border: '--border-strong', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    drawBedside(ctx, w, h, this.lost(), this.s.side, this.beat, { ...pal });
  }

  private chart() {
    const cv = this.$('.c-time') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body', border: '--border-strong' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const s = this.s;
    const [l, r, t, b] = [44, w - 20, 12, h - 26];
    const X = (hour: number) => l + (hour / LAST) * (r - l);
    const Y = (f: number) => b - f * (b - t);
    const area = (top: (h: number) => number, bottom: (h: number) => number, color: string, from: number, to: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      const n = 90;
      for (let i = 0; i <= n; i++) ctx.lineTo(X(from + ((to - from) * i) / n), Y(top(from + ((to - from) * i) / n)));
      for (let i = n; i >= 0; i--) ctx.lineTo(X(from + ((to - from) * i) / n), Y(bottom(from + ((to - from) * i) / n)));
      ctx.fill();
    };
    if (s.hours > 0) {
      const gone = (x: number) => dead(s, x);
      const still = (x: number) => gone(x) + (1 - gone(x)) * (1 - awake(s, x));
      area(() => 1, still, PLAIN, 0, s.hours);
      area(still, gone, css(SILENT), 0, s.hours);
      area(gone, () => 0, css(DEAD), 0, s.hours);
    }
    // What happens without help
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    const from = s.opened ?? s.hours;
    for (let i = 0; i <= 60; i++) {
      const x = from + ((LAST - from) * i) / 60;
      ctx.lineTo(X(x), Y(grown(x, s.roads)));
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(l, t);
    ctx.lineTo(l, b);
    ctx.lineTo(r, b);
    ctx.stroke();
    ctx.font = `500 12px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    for (let x = 0; x <= LAST; x += w < 460 ? 6 : 3) ctx.fillText(x ? `${x} h` : '0', X(x), h - 8);
    ctx.textAlign = 'right';
    ctx.fillText('100%', l - 5, t + 9);
    ctx.fillText('0%', l - 5, b);
    if (s.opened !== null) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(s.opened), t);
      ctx.lineTo(X(s.opened), b);
      ctx.stroke();
    }
    const put = (text: string, x: number, y: number, align: CanvasTextAlign) => {
      ctx.textAlign = align;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 4;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = pal.text;
      ctx.fillText(text, x, y);
    };
    ctx.font = `600 12.5px ${pal.font}`;
    if (s.hours < 17) put('dead tissue if nobody helps', r - 6, Y(grown(20, s.roads)) + 18, 'right');
  }
}

if (!customElements.get('nc-stroke-clock')) customElements.define('nc-stroke-clock', StrokeClockElement);
