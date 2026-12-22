import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { smooth } from '../shared/animal';
import { BrainPicture } from '../shared/brain/picture';
import { DIVISION_COLOR } from '../shared/brain/palette';
import { infoOf, PART_INFO, type Division, type Part } from '../shared/brain/regions';
import { BIRTH, closed, FAMILY, FIRST, outline, shape, SPANS, story, unit, type P } from './shape';

/**
 * <nc-tube-to-brain>: a plate becomes a tube, the tube gets five rooms, and one of them outgrows all the others.
 *
 * Attributes: preset, week (3 to 38), present, lab-href.
 */

export const TUBE_PRESETS: Record<string, { week: number; to?: number; inside?: boolean; division?: Division }> = {
  start: { week: FIRST },
  plate: { week: 3, to: 4 },
  five: { week: 4, to: 5.4, inside: true },
  cover: { week: 6, to: 20, inside: true, division: 'diencephalon' },
  folds: { week: 20, to: BIRTH },
  fluid: { week: 5.4, inside: true },
};
const WATER = '#3f6fc4';

export class TubeToBrainElement extends SimElement {
  private week = FIRST;
  private goal = BIRTH;
  private inside = false;
  private lit: Division | null = null;
  private speed = 1;
  private pic: BrainPicture | null = null;
  private grown: number[] = [];

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); gap: 0.8rem; }
        .c-brain { aspect-ratio: 1.3; cursor: pointer; } .c-plate { aspect-ratio: 1.15; } .c-size { aspect-ratio: 1.15; }
        .aside { display: grid; gap: 0.6rem; align-content: start; }
        .row2 { display: grid; grid-template-columns: 1fr auto; gap: 0.3rem 1.4rem; align-items: center; margin: 0.6rem 0; }
        .say { min-height: 4.8em; } .say b { font-family: var(--font-display); font-size: 1.08em; display: block; }
        .wrap { overflow-x: auto; }
        table { width: 100%; border-collapse: collapse; font-size: 0.92em; }
        th { text-align: left; font-weight: 600; color: var(--text-muted); font-size: 0.88em; padding: 0.25rem 0.6rem 0.25rem 0; }
        td { padding: 0.32rem 0.6rem 0.32rem 0; border-top: 1px solid var(--border); vertical-align: middle; } td > span { transition: opacity 0.6s; }
        td.later > span { visibility: hidden; opacity: 0; }
        td button { min-height: 2rem; padding: 0.1rem 0.7rem; font-weight: 600; font-size: 1em; }
        td i { width: 0.75em; height: 0.75em; border-radius: 50%; }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } .aside { grid-template-columns: 1fr 1fr; } .row2 { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('From a tube to a brain', 'Week 3 to birth, 38 weeks after conception', transport({ speeds: [[1, 'Normal speed'], [0.35, 'Slow']] }))}
        <p class="wait">Loading…</p>
        <div class="show" hidden>
          <div class="main">
            <figure><canvas class="c-brain" role="img" aria-label="The growing brain from the left side"></canvas><figcaption>From the left side. The nose is on the left. The picture is always the same size, see the scale.</figcaption></figure>
            <div class="aside">
              <figure><canvas class="c-plate" role="img" aria-label="Cut across the plate that becomes the neural tube"></canvas><figcaption>A cut across the back</figcaption></figure>
              <figure><canvas class="c-size" role="img" aria-label="Real size of the brain"></canvas><figcaption>Size, next to a 2 euro coin</figcaption></figure>
            </div>
          </div>
          <div class="row2">${slider('week', 'Week', FIRST, BIRTH, 0.1)}${toggle('inside', 'Look inside', 'Makes the hemispheres transparent')}</div>
          <p class="caption say" aria-live="polite"></p>
          <div class="wrap" tabindex="0" role="region" aria-label="From three rooms to your brain"><table><thead><tr><th>Week 4: three rooms</th><th>Week 5: five rooms</th><th>In your brain</th><th>The hollow becomes</th></tr></thead><tbody>
          ${FAMILY.map((f) => `<tr><td class="t3"><span>${f.three}</span></td><td class="t5"><span><button type="button" data-d="${f.division}" aria-pressed="false"><i style="background:${DIVISION_COLOR[f.division]}"></i>${f.five}</button></span></td><td class="t9"><span>${f.parts}</span></td><td class="t9"><span>${f.fluid}</span></td></tr>`).join('')}
          </tbody></table></div>
        </div>
        ${footer([['space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.onRange('week', (v) => {
      this.pause();
      this.week = v;
      this.goal = BIRTH;
      this.sync();
    });
    this.on('.inside', 'change', (e) => {
      this.inside = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.root.querySelectorAll<HTMLButtonElement>('td button').forEach((b) =>
      b.addEventListener('click', () => {
        this.lit = this.lit === b.dataset.d ? null : (b.dataset.d as Division);
        this.sync();
      }),
    );
    this.on('.png', 'click', () => this.savePng([this.$('.c-brain') as HTMLCanvasElement], `The brain in week ${this.week.toFixed(0)}`, 'development.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ week: this.week.toFixed(1) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const w = Number(this.getAttribute('week'));
    if (w >= FIRST && w <= BIRTH) {
      this.week = w;
      this.pause();
    }
    if (this.reducedMotion) this.pause();
    this.sync();
    void this.fetch();
  }

  private async fetch() {
    try {
      const pic = await BrainPicture.load('lateral');
      this.grown = outline(pic);
      this.pic = pic;
      this.$('.wait').hidden = true;
      this.$('.show').hidden = false;
      this.sync();
    } catch {
      this.$('.wait').textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    const p = TUBE_PRESETS[name] ?? TUBE_PRESETS.start;
    this.week = p.week;
    this.goal = p.to ?? (p.week === FIRST ? BIRTH : p.week);
    this.inside = !!p.inside;
    this.lit = p.division ?? null;
    if (this.goal > this.week) this.play();
    this.sync();
  }
  reset(): void {
    this.week = FIRST;
    this.goal = BIRTH;
    this.sync();
  }
  stepOnce(): void {}
  play(): void {
    if (this.week >= this.goal) this.goal = BIRTH;
    if (this.week >= BIRTH) this.week = FIRST;
    super.play();
  }

  protected tick(dt: number): void {
    if (!this.pic) return;
    // Slow at first, when most happens in days, and faster later
    const pace = this.week < 4 ? 0.22 : this.week < 6 ? 0.45 : this.week < 12 ? 1 : 2.2;
    this.week = Math.min(this.goal, this.week + dt * pace * this.speed);
    this.sync(false);
    if (this.week >= this.goal) this.pause();
  }

  private sync(draw = true) {
    const w = this.week;
    this.setRange('week', w, w < 10 ? w.toFixed(1) : String(Math.round(w)));
    this.setChecked('inside', this.inside);
    const [title, text] = story(w);
    const t = `<b>${title}</b>${text}`;
    const say = this.$('.say');
    if (say.innerHTML !== t) say.innerHTML = t;
    const later = (sel: string, from: number) => this.root.querySelectorAll(sel).forEach((c) => c.classList.toggle('later', w < from));
    later('.t3', 3.95);
    later('.t5', 4.7);
    later('.t9', 10);
    this.root.querySelectorAll<HTMLElement>('td button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.d === this.lit)));
    if (draw) this.render();
  }

  protected render(): void {
    if (!this.pic || this.$('.show').hidden) return;
    this.brain();
    this.plate();
    this.real();
  }

  private tone(d: Division): string {
    // Before week four there are no rooms yet, only tube
    const early = clamp((this.week - 3.6) / 0.5, 0, 1);
    const five = clamp((this.week - 4.5) / 0.5, 0, 1);
    const three: Record<string, string> = { telencephalon: '#cb9ba0', diencephalon: '#cb9ba0', metencephalon: '#56aaba', myelencephalon: '#56aaba' };
    let c = mixColor(three[d] ?? DIVISION_COLOR[d], DIVISION_COLOR[d], five);
    c = mixColor('#d9b7a4', c, early);
    return this.lit && this.lit !== d && early > 0.5 ? mixColor(c, '#8b8791', 0.72) : c;
  }

  private brain() {
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const s = Math.min(w / 10.6, h / 9.4);
    const [ox, oy] = [w * 0.485, h * 0.485];
    const X = (x: number) => ox + x * s;
    const Y = (y: number) => oy - y * s;
    const wk = this.week;
    const sh = shape(wk, this.grown);
    const ready = clamp((wk - 24) / 11, 0, 1);
    const line = (c: string) => mixColor(c, '#1c1420', 0.55);
    ctx.lineJoin = ctx.lineCap = 'round';

    const through = this.inside ? 0.3 : 1;
    // The tube, from the back to the front
    const mid = smooth(sh.tube.map(([x, y]) => [x, y] as P), 10);
    const rad = smooth(sh.tube.map(([, , r], i) => [i, r] as P), 10).map((p) => p[1]);
    const per = (mid.length - 1) / (sh.tube.length - 1);
    const edge = (from: number, to: number, side: 1 | -1, k: number): P[] => {
      const out: P[] = [];
      for (let i = Math.round(from * per); i <= Math.round(to * per); i++) {
        const [a, b] = [mid[Math.max(0, i - 1)], mid[Math.min(mid.length - 1, i + 1)]];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        out.push([mid[i][0] - ((b[1] - a[1]) / l) * rad[i] * k * side, mid[i][1] + ((b[0] - a[0]) / l) * rad[i] * k * side]);
      }
      return out;
    };
    const body = (from: number, to: number, k: number) => {
      const [up, down] = [edge(from, to, 1, k), edge(from, to, -1, k).reverse()];
      ctx.beginPath();
      [...up, ...down].forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.closePath();
    };
    const cap = (i: number, k: number) => {
      const j = Math.round(i * per);
      ctx.beginPath();
      ctx.arc(X(mid[j][0]), Y(mid[j][1]), rad[j] * k * s, 0, 7);
    };
    const showTube = wk < 35.5 || this.inside;
    if (showTube) {
      // Outline first, then colours, then light
      for (const [, from, to] of SPANS) {
        ctx.strokeStyle = line('#a98a86');
        ctx.lineWidth = 0.09 * s;
        body(from, to, 1);
        ctx.stroke();
      }
      ctx.lineWidth = 0.09 * s;
      cap(0, 1);
      ctx.stroke();
      for (const [d, from, to] of SPANS) {
        ctx.fillStyle = this.tone(d);
        if (from === 0) {
          cap(0, 1);
          ctx.fill();
        }
        body(from, to, 1);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 0.12 * s;
      ctx.beginPath();
      edge(0, 12, 1, 0.62).forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
      if (wk > 3.9 && (wk < 6 || this.inside)) {
        ctx.globalAlpha = clamp((wk - 3.9) * 4, 0, 1);
        ctx.fillStyle = WATER;
        body(wk > 5 ? 2 : 0.4, 11.6, 0.42);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // Cerebellum
    const [bx, by, brx, bry] = sh.cerebellum;
    if (brx > 0.1 && ready < 1) {
      ctx.beginPath();
      ctx.ellipse(X(bx), Y(by), brx * s, bry * s, 0.12, 0, 7);
      ctx.fillStyle = this.tone('metencephalon');
      ctx.strokeStyle = line(DIVISION_COLOR.metencephalon);
      ctx.lineWidth = 0.05 * s;
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 0.03 * s;
      ctx.globalAlpha = clamp((wk - 12) / 8, 0, 0.5);
      for (let i = 1; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(X(bx - brx * 0.95), Y(by), brx * s * 0.42 * i, bry * s * 0.24 * i, 0.12, -1.1, 1.1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // Hemisphere
    if (wk > 4.3 && ready < 1) {
      ctx.globalAlpha = clamp((wk - 4.3) * 3, 0, 1);
      ctx.beginPath();
      sh.half.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.closePath();
      const c = this.tone('telencephalon');
      const xs = sh.half.map((p) => p[0]);
      const ys = sh.half.map((p) => p[1]);
      const [hx, hy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
      const g = ctx.createRadialGradient(X(hx - 0.6), Y(hy + 0.9), 0, X(hx), Y(hy), (Math.max(...xs) - hx) * 1.25 * s);
      g.addColorStop(0, mixColor(c, '#ffffff', 0.3));
      g.addColorStop(0.55, c);
      g.addColorStop(1, mixColor(c, '#3a2418', 0.35));
      ctx.save();
      ctx.globalAlpha *= through;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = line(c);
      ctx.lineWidth = 0.05 * s;
      ctx.stroke();
      ctx.globalAlpha = 1;
      // The lateral fissure begins as a dent
      const dent = clamp((wk - 12) / 10, 0, 1) * (this.inside ? 0.35 : 0.8);
      if (dent > 0) {
        ctx.strokeStyle = withAlpha(line(c), dent);
        ctx.lineWidth = 0.13 * s;
        ctx.beginPath();
        smooth([unit(20, -14), unit(4, -4), unit(-14, 2), unit(-34, 10)], 8).forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
        ctx.stroke();
      }
      if (this.inside && wk > 5) {
        // Lateral ventricle: a bubble that becomes a C
        const k = clamp((wk - 9) / 9, 0, 1);
        const c0 = sh.half.length ? [hx, hy] : [0, 0];
        const arc: P[] = [unit(30, 6), unit(10, 22), unit(-14, 24), unit(-34, 14), unit(-34, -6), unit(-16, -14)];
        ctx.strokeStyle = WATER;
        ctx.globalAlpha = 0.9;
        const from = Math.min(...xs);
        ctx.lineWidth = mixN(0.7 * (hx - from), 0.42, k) * s;
        ctx.beginPath();
        smooth(arc.map(([x, y]) => [mixN(c0[0] + x * 0.12, x, k), mixN(c0[1] + (y - 0.4) * 0.12, y, k)] as P), 8).forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
    // The grown shape with its folds
    if (ready > 0) {
      const p = this.pic!;
      p.paint(DIVISION_COLOR.telencephalon, (code) => {
        const i = infoOf(code);
        const d: Division = code < 64 ? 'telencephalon' : i ? PART_INFO[i.id as Part].division : 'telencephalon';
        return this.lit && this.lit !== d ? mixColor(DIVISION_COLOR[d], '#8b8791', 0.72) : DIVISION_COLOR[d];
      }, `${this.lit}`);
      const [x0, y0] = unit(80, 84);
      ctx.globalAlpha = ready * (this.inside ? 0.45 : 1);
      p.draw(ctx, X(x0), Y(y0), (192 / 19) * s);
      ctx.globalAlpha = 1;
    }

    // Scale
    const mm = (n: number) => (n / sh.size) * 9 * s;
    const n = [1, 2, 5, 10, 20, 50].filter((v) => mm(v) < w * 0.3).pop() ?? 1;
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 2;
    const [sx, sy] = [14, h - 16];
    ctx.beginPath();
    ctx.moveTo(sx, sy - 5);
    ctx.lineTo(sx, sy);
    ctx.lineTo(sx + mm(n), sy);
    ctx.lineTo(sx + mm(n), sy - 5);
    ctx.stroke();
    ctx.font = `600 13px ${pal.font}`;
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'left';
    ctx.fillText(n >= 10 ? `${n / 10} cm` : `${n} mm`, sx + 5, sy - 7);
    ctx.textAlign = 'right';
    ctx.font = `700 15px ${pal.font}`;
    ctx.fillText(`Week ${wk < 10 ? wk.toFixed(1) : Math.round(wk)}`, w - 12, 22);
  }

  /** Cut across the plate: a strip of fixed length that bends more and more */
  private plate() {
    const cv = this.$('.c-plate') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const k = closed(this.week);
    const L = w * 0.62;
    const turn = Math.max(0.001, k) * 2 * Math.PI;
    const r = L / turn;
    const down = h * 0.3 + k * h * 0.14;
    const cy = down + (turn > 0.01 ? 0 : 0);
    // Bottom of the groove stays in the middle; the edges come up and meet
    const at = (u: number): P => {
      const a = (u - 0.5) * turn;
      return [w / 2 + Math.sin(a) * r, cy + Math.cos(a) * r - r + k * h * 0.2];
    };
    const thick = h * 0.085;
    const skin = '#d9a184';
    const [l0, r0] = [at(0), at(1)];
    // Tissue below
    ctx.fillStyle = withAlpha('#c46a5e', 0.28);
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.34);
    ctx.quadraticCurveTo(l0[0] * 0.6, h * 0.3, l0[0], l0[1]);
    for (let i = 0; i <= 40; i++) ctx.lineTo(...at(i / 40));
    ctx.quadraticCurveTo(w - (w - r0[0]) * 0.6, h * 0.3, w, h * 0.34);
    ctx.lineTo(w, h);
    ctx.fill();
    // Skin on both sides; it closes over the tube
    ctx.strokeStyle = skin;
    ctx.lineWidth = thick * 0.6;
    ctx.lineCap = 'round';
    const over = clamp((this.week - 3.85) / 0.2, 0, 1);
    ctx.beginPath();
    ctx.moveTo(-5, h * 0.34);
    ctx.quadraticCurveTo(l0[0] * 0.6, h * 0.3, l0[0], l0[1] - over * h * 0.07);
    ctx.moveTo(w + 5, h * 0.34);
    ctx.quadraticCurveTo(w - (w - r0[0]) * 0.6, h * 0.3, r0[0], r0[1] - over * h * 0.07);
    if (over > 0.9) {
      ctx.moveTo(l0[0], l0[1] - h * 0.07);
      ctx.lineTo(r0[0], r0[1] - h * 0.07);
    }
    ctx.stroke();
    ctx.strokeStyle = '#9b7be0';
    ctx.lineWidth = thick;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) (i ? ctx.lineTo : ctx.moveTo).apply(ctx, at(i / 60));
    if (k >= 1) ctx.closePath();
    ctx.stroke();
    // Notochord
    ctx.fillStyle = '#efb155';
    ctx.beginPath();
    const b = at(0.5);
    ctx.arc(b[0], b[1] + thick * 1.5, thick * 0.55, 0, 7);
    ctx.fill();
    ctx.font = `600 12px ${pal.font}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.text;
    ctx.fillText(k < 0.25 ? 'neural plate' : k < 1 ? 'neural groove' : 'neural tube', 8, h - 9);
  }

  /** Real proportions, next to a coin of 26 mm */
  private real() {
    const cv = this.$('.c-size') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const px = (w * 0.94) / 145;
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath();
    ctx.arc(px * 18, h - px * 17 - 4, px * 13, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#d8b866';
    ctx.beginPath();
    ctx.arc(px * 18, h - px * 17 - 4, px * 9, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#5c4a1c';
    ctx.font = `700 ${px * 12}px ${pal.font}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2', px * 18, h - px * 17 - 3);
    ctx.textBaseline = 'alphabetic';
    const sh = shape(this.week, this.grown);
    const u = (sh.size / 9) * px;
    const [cx, cy] = [w * 0.6, h * 0.47];
    const c = this.tone('telencephalon');
    ctx.fillStyle = c;
    ctx.strokeStyle = c;
    ctx.lineJoin = ctx.lineCap = 'round';
    for (let i = 1; i < sh.tube.length; i++) {
      ctx.lineWidth = Math.max(1, sh.tube[i][2] * 2 * u);
      ctx.beginPath();
      ctx.moveTo(cx + sh.tube[i - 1][0] * u, cy - sh.tube[i - 1][1] * u);
      ctx.lineTo(cx + sh.tube[i][0] * u, cy - sh.tube[i][1] * u);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(cx + sh.cerebellum[0] * u, cy - sh.cerebellum[1] * u, sh.cerebellum[2] * u, sh.cerebellum[3] * u, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    sh.half.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x * u, cy - y * u) : ctx.moveTo(cx + x * u, cy - y * u)));
    ctx.fill();
    ctx.fillStyle = pal.text;
    ctx.font = `600 12px ${pal.font}`;
    ctx.textAlign = 'right';
    ctx.fillText(sh.size < 10 ? `${sh.size.toFixed(1)} mm` : `${(sh.size / 10).toFixed(1)} cm`, w - 8, h - 9);
  }
}

const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
function mixColor(a: string, b: string, t: number): string {
  const p = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

if (!customElements.get('nc-tube-to-brain')) customElements.define('nc-tube-to-brain', TubeToBrainElement);
