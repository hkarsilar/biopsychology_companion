import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { capyHead } from '../shared/capy-head';
import { hot } from '../shared/hot';
import { above, bar, count, scan, top, type Body } from './model';

/**
 * <nc-dead-salmon>: an fMRI study of a dead fish and a living capybara, with a threshold that you set.
 *
 * Attributes: preset, p (threshold as minus the power of ten, 1.3 to 9), seed, present, lab-href.
 */

export const SALMON_PRESETS: Record<string, { p: number | 'fair' }> = {
  start: { p: -Math.log10(0.05) },
  famous: { p: 3 },
  corrected: { p: 'fair' },
  strict: { p: 9 },
};
/** One panel in its own units, and the size of a voxel */
const W = 470;
const H = 300;
const V = 4;
const FISH = 'M44 178 C 70 140, 130 112, 200 110 C 270 108, 330 134, 384 156 C 404 150, 424 128, 446 108 C 436 140, 432 160, 432 176 C 432 194, 436 214, 446 246 C 424 226, 404 204, 384 196 C 330 222, 262 248, 196 246 C 128 244, 74 218, 52 194 C 60 190, 66 188, 70 186 C 60 184, 50 182, 44 178 Z';
const FINS = 'M196 111 C 206 84, 226 78, 246 82 C 244 96, 250 106, 262 114 Z M338 136 C 344 122, 354 118, 362 122 C 358 130, 358 138, 362 146 Z M214 246 C 224 262, 238 272, 254 272 C 252 260, 252 250, 256 240 Z M312 230 C 320 246, 334 254, 350 252 C 344 238, 346 224, 352 210 Z';
const HEAD = 'M60 20 C 54 19, 50 18.5, 45 17.5 C 40 15.5, 32 15, 26 16.5 C 20 17.5, 13 18, 9.5 20.5 C 6.5 23, 6 28, 6.4 33 C 6.7 37, 8 41, 11.5 42.6 C 15 44.2, 20 43.6, 25 44.4 C 31 45.6, 34 49, 38 54 L 60 60 Z';
const BRAIN = 'M31 27 C 30 21, 35 18.5, 39 19.5 C 44 20.5, 46.6 25, 46.4 29.5 C 46 34, 42 35, 38.5 34 C 35 34.5, 31.5 32, 31 27 Z';
/** Where the capybara's head stands in its panel */
const K = 6.4;
const AT = [122, -58];

interface Animal extends Body {
  z: Float32Array;
}

export class DeadSalmonElement extends SimElement {
  private p = 1.3;
  private seed = 1;
  private clock = 0;
  private fish: Animal | null = null;
  private capy: Animal | null = null;
  /** The largest value in each of the last twenty fish, the newest last */
  private tops: number[] = [];

  protected build(): void {
    this.html(`
      <style>
        canvas { aspect-ratio: 3.1; } .row { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 0.4rem 1.6rem; align-items: start; margin-top: 0.9rem; } .say { min-height: 6.4em; margin-top: 0.8rem; }
        .shoal { display: flex; flex-wrap: wrap; gap: 0.25rem; margin: 0.35rem 0 0; padding: 0; list-style: none; } .shoal svg { width: 2rem; height: auto; display: block; fill: var(--border-strong); } .shoal .hit svg { fill: #f0803c; } .shoal-text { margin: 0; font-size: 0.93em; }
        @container (max-width: 620px) { canvas { aspect-ratio: 0.79; } .row { grid-template-columns: minmax(0, 1fr); } .shoal svg { width: 1.7rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('The dead salmon', 'Both look at the same photos. One of them is a dead fish.', transport({ step: 'Scan a new fish', reset: 'Start again' }))}
        <canvas class="c-main" role="img"></canvas>
        <div class="row">
          <div>
            ${seg('rule', 'How strict are you?', [['1.3', 'p < .05'], ['3', 'p < .001'], ['fair', 'corrected'], ['own', 'my own']])}
            ${slider('strict', 'Colour a voxel if luck alone would do this in', 1, 9, 0.1)}
          </div>
          <div>
            <p class="shoal-text"></p>
            <ul class="shoal" aria-hidden="true">${`<li><svg viewBox="40 74 410 200"><path d="${FISH}"/><path d="${FINS}"/></svg></li>`.repeat(20)}</ul>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'scan fish after fish'], ['→', 'one new fish'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRange('strict', (v) => {
      this.p = v;
      this.sync();
    });
    this.onRadio('rule', (v) => {
      if (v !== 'own') this.p = v === 'fair' ? this.fair() : v === '1.3' ? SALMON_PRESETS.start.p as number : Number(v);
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-main') as HTMLCanvasElement], 'A dead salmon and a living capybara look at photos', 'dead-salmon.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ p: this.p.toFixed(2), seed: this.seed }));
    this.animals();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('p')) this.p = this.numAttr('p', 1, 9, this.p);
    this.sync();
  }

  /** Cut both animals into voxels */
  private animals() {
    const ctx = document.createElement('canvas').getContext('2d')!;
    const [cols, rows] = [Math.floor(W / V), Math.floor(H / V)];
    const cut = (hit: (x: number, y: number) => boolean) => {
      const inside: boolean[] = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) inside.push(hit((c + 0.5) * V, (r + 0.5) * V));
      return inside;
    };
    const [fish, headPath, brain] = [new Path2D(FISH), new Path2D(HEAD), new Path2D(BRAIN)];
    const none = new Float32Array(0);
    this.fish = { cols, rows, inside: cut((x, y) => ctx.isPointInPath(fish, x, y)), z: none };
    const inside = cut((x, y) => ctx.isPointInPath(headPath, (x - AT[0]) / K, (y - AT[1]) / K));
    const signal = new Float32Array(cols * rows);
    for (let i = 0; i < signal.length; i++) {
      const [x, y] = [((i % cols) + 0.5) * V, (Math.floor(i / cols) + 0.5) * V];
      const [u, v] = [(x - AT[0]) / K, (y - AT[1]) / K];
      if (ctx.isPointInPath(brain, u, v)) signal[i] = 6.4 * Math.exp(-(((u - 44) / 2.6) ** 4) - ((v - 26.5) / 4.6) ** 4);
      if (signal[i] < 3) signal[i] = 0;
    }
    this.capy = { cols, rows, inside, signal, z: none };
  }

  applyPreset(name: string): void {
    const p = SALMON_PRESETS[name] ?? SALMON_PRESETS.start;
    this.seed = Math.round(this.numAttr('seed', 1, 1e6, 7));
    this.p = p.p === 'fair' ? this.fair() : p.p;
    this.tops = [];
    if (this.fish) for (let i = 19; i > 0; i--) this.tops.push(top(scan(this.fish, this.fishSeed(this.seed - i))));
    this.look();
  }
  reset(): void {
    this.pause();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {
    this.seed++;
    this.look();
  }
  protected tick(dt: number): void {
    this.clock += dt;
    if (this.clock < (this.reducedMotion ? 2.4 : 1.1)) return;
    this.clock = 0;
    this.stepOnce();
  }
  private fishSeed(n: number): number {
    return 5000 + n * 13;
  }
  /** One false alarm in twenty whole animals, shared by all voxels */
  private fair(): number {
    return -Math.log10(0.05 / (this.fish ? count(this.fish) : 1800));
  }

  private look() {
    if (!this.fish || !this.capy) return;
    this.fish.z = scan(this.fish, this.fishSeed(this.seed));
    this.capy.z = scan(this.capy, 900000 + this.seed * 17);
    this.tops = [...this.tops.slice(-19), top(this.fish.z)];
    this.sync();
  }

  private sync() {
    if (!this.fish || !this.capy || !this.capy.z.length) return;
    const p = 10 ** -this.p;
    const limit = bar(p);
    const one = 1 / p;
    const digits = 10 ** Math.max(0, Math.floor(Math.log10(one)) - 1);
    this.setRange('strict', this.p, `1 of ${(Math.round(one / digits) * digits).toLocaleString('en')} voxels`);
    const near = (x: number) => Math.abs(this.p - x) < 0.02;
    this.setRadio('rule', near(-Math.log10(0.05)) ? '1.3' : near(3) ? '3' : near(this.fair()) ? 'fair' : 'own');
    const n = above(this.fish.z, limit);
    const sig = this.capy.signal!;
    const cells = sig.reduce((k, v) => k + (v > 0 ? 1 : 0), 0);
    const found = above(this.capy.z, limit, (i) => sig[i] > 0) / cells;
    const extra = above(this.capy.z, limit, (i) => sig[i] === 0);
    const hits = this.tops.filter((t) => t > limit).length;
    this.$('.shoal').querySelectorAll('li').forEach((li, i) => li.classList.toggle('hit', this.tops[i] > limit));
    this.text('.shoal-text', `Of the last 20 dead fish, ${hits} ${hits === 1 ? 'has' : 'have'} at least one coloured voxel.`);
    const total = count(this.fish).toLocaleString('en');
    let s: string;
    if (found < 0.5) s = '<strong>Now you miss the truth as well.</strong> The fish is clean, but most of the capybara’s visual cortex is gone, and that was real. Being strict has a price.';
    else if (!n && this.p > this.fair() - 0.05) s = `<strong>That works.</strong> ${hits ? `Only ${hits} of the last 20 dead fish ${hits === 1 ? 'has' : 'have'} something to show` : 'All of the last 20 dead fish are clean'}, and the capybara’s visual cortex is still there. The rule behind “corrected” is simple: you test ${total} voxels, so ask for ${total} times more proof.`;
    else if (n > 20) s = `<strong>${n} voxels of a dead fish react to the photos.</strong> Nothing in there is alive. But we tested ${total} voxels, and at p < .05 luck alone colours about one in twenty. The capybara has ${extra} such voxels outside its visual cortex, and there you would have believed them.`;
    else if (n) s = `<strong>Still ${n === 1 ? 'one voxel' : `${n} voxels`} in the dead fish.</strong> One in ${Math.round(one).toLocaleString('en')} sounds strict. With ${total} voxels it is not strict enough: ${hits} of the last 20 fish have something to show.`;
    else s = `<strong>This fish is clean.</strong> That was luck: ${hits} of the last 20 are not. Scan some more, or be stricter.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-main').setAttribute('aria-label', `A dead salmon with ${n} coloured voxels, and a living capybara with ${Math.round(found * 100)} percent of its visual cortex coloured and ${extra} coloured voxels elsewhere`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth || !this.fish?.z.length || !this.capy) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { font: '--font-body' });
    ctx.fillStyle = '#07080f';
    ctx.fillRect(0, 0, w, h);
    const limit = bar(10 ** -this.p);
    const tall = h > w;
    const k = tall ? Math.min(w / W, h / 2 / H) : Math.min(w / 2 / W, h / H);
    for (const [i, animal] of [this.fish, this.capy].entries()) {
      ctx.save();
      if (tall) ctx.translate((w - W * k) / 2, (h / 2) * i + (h / 2 - H * k) / 2);
      else ctx.translate((w / 2) * i + (w / 2 - W * k) / 2, (h - H * k) / 2);
      ctx.scale(k, k);
      if (i) this.drawCapy(ctx);
      else this.drawFish(ctx);
      for (let c = 0; c < animal.z.length; c++) {
        const z = animal.z[c];
        if (z <= limit) continue;
        const [r, g, b] = hot(0.62 + 0.07 * (z - limit));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect((c % animal.cols) * V, Math.floor(c / animal.cols) * V, V + 0.3, V + 0.3);
      }
      const px = Math.max(12, 13 * k) / k;
      ctx.font = `600 ${px}px ${pal.font}`;
      ctx.fillStyle = '#e9e6f4';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const n = above(animal.z, limit);
      ctx.fillText(`${i ? 'Living capybara' : 'Dead salmon'}: ${n.toLocaleString('en')} of ${count(animal).toLocaleString('en')} voxels`, 14, 20);
      if (i) {
        ctx.textAlign = 'right';
        ctx.fillText('visual cortex', W - 8, 212);
        ctx.strokeStyle = '#e9e6f4';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(W - 48, 201);
        ctx.lineTo(AT[0] + 45 * K, AT[1] + 31 * K);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** The photo that both look at: two friends */
  private photo(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.fillStyle = '#bcd6e6';
    ctx.strokeStyle = '#f4f1ea';
    ctx.lineWidth = 4;
    roundRect(ctx, x, y, 92, 62, 3);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#7fae6a';
    ctx.fillRect(x, y + 42, 92, 24);
    capyHead(ctx, x + 63, y + 37, 34, 'yum');
    ctx.translate(x + 29, 0);
    ctx.scale(-1, 1);
    capyHead(ctx, 0, y + 37, 34, 'yum');
    ctx.restore();
    roundRect(ctx, x, y, 92, 62, 3);
    ctx.stroke();
    ctx.restore();
  }

  private drawFish(ctx: CanvasRenderingContext2D) {
    this.photo(ctx, 16, 42);
    const body = new Path2D(FISH);
    ctx.fillStyle = '#3b3e4b';
    ctx.fill(new Path2D(FINS));
    const g = ctx.createLinearGradient(0, 108, 0, 248);
    g.addColorStop(0, '#5d6170');
    g.addColorStop(0.45, '#8b8f9d');
    g.addColorStop(1, '#666a78');
    ctx.fillStyle = g;
    ctx.fill(body);
    ctx.save();
    ctx.clip(body);
    // The muscles of a fish lie in folded sheets
    ctx.strokeStyle = 'rgba(20, 22, 34, 0.42)';
    ctx.lineWidth = 1.6;
    for (let x = 150; x < 400; x += 11) {
      ctx.beginPath();
      ctx.moveTo(x + 22, 100);
      ctx.lineTo(x + 4, 138);
      ctx.lineTo(x + 16, 174);
      ctx.lineTo(x + 4, 208);
      ctx.lineTo(x + 24, 252);
      ctx.stroke();
    }
    // Belly, spine and brain
    ctx.fillStyle = 'rgba(28, 30, 42, 0.72)';
    ctx.beginPath();
    ctx.ellipse(196, 214, 62, 20, 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1f2c';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(136, 160);
    ctx.quadraticCurveTo(260, 162, 396, 176);
    ctx.stroke();
    ctx.setLineDash([5, 3]);
    ctx.strokeStyle = '#d9dbe4';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d6d2dc';
    ctx.beginPath();
    ctx.ellipse(116, 151, 13, 7.5, -0.12, 0, Math.PI * 2);
    ctx.ellipse(132, 154, 7, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(20, 22, 34, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(142, 132);
    ctx.quadraticCurveTo(160, 178, 134, 218);
    ctx.stroke();
    // The eye of a dead fish
    ctx.fillStyle = '#c9ccd6';
    ctx.beginPath();
    ctx.arc(90, 166, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1c28';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(85, 161);
    ctx.lineTo(95, 171);
    ctx.moveTo(95, 161);
    ctx.lineTo(85, 171);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  private drawCapy(ctx: CanvasRenderingContext2D) {
    this.photo(ctx, 16, 42);
    ctx.save();
    ctx.translate(AT[0], AT[1]);
    ctx.scale(K, K);
    const g = ctx.createLinearGradient(0, 12, 0, 48);
    g.addColorStop(0, '#70737f');
    g.addColorStop(1, '#4f525f');
    ctx.fillStyle = g;
    const face = new Path2D(HEAD);
    ctx.fill(face);
    // The small round ear
    ctx.fillStyle = '#5a5d6a';
    ctx.beginPath();
    ctx.ellipse(44.5, 15.2, 2.6, 3.4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip(face);
    // Nose, mouth and throat are dark holes; the front teeth are bright
    ctx.strokeStyle = 'rgba(18, 20, 32, 0.62)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.stroke(new Path2D('M11 24 C 16 22.5, 20 25, 26 28.5'));
    ctx.lineWidth = 1.7;
    ctx.stroke(new Path2D('M8 37.6 C 14 35.5, 22 35, 28 35.5 C 34 36, 38 42, 42 52'));
    ctx.strokeStyle = 'rgba(224, 224, 234, 0.85)';
    ctx.lineWidth = 1.1;
    ctx.stroke(new Path2D('M9.4 34 C 9 35.5, 9.2 36.8, 9.8 37.8 M9.6 41.4 C 9.4 40, 9.8 38.8, 10.6 38'));
    ctx.restore();
    const brain = new Path2D(BRAIN);
    ctx.strokeStyle = '#171a27';
    ctx.lineWidth = 1.3;
    ctx.stroke(brain);
    ctx.fillStyle = '#c3bfcb';
    ctx.fill(brain);
    ctx.clip(brain);
    ctx.strokeStyle = 'rgba(60, 58, 78, 0.55)';
    ctx.lineWidth = 0.42;
    const r = rng(4);
    for (let i = 0; i < 15; i++) {
      const [x, y, a] = [31.5 + r() * 14, 20 + r() * 13, r() * 6];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x + 1.6 * Math.cos(a), y + 1.6 * Math.sin(a), x + 1.8 * Math.cos(a + 1), y + 1.8 * Math.sin(a + 1), x + 3 * Math.cos(a + 0.4), y + 3 * Math.sin(a + 0.4));
      ctx.stroke();
    }
    ctx.restore();
    // A bright eye
    const [x, y] = [AT[0] + 28 * K, AT[1] + 21.2 * K];
    ctx.fillStyle = '#eef0f6';
    ctx.beginPath();
    ctx.arc(x, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14161f';
    ctx.beginPath();
    ctx.arc(x - 2.5, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = withAlpha('#ffffff', 0.95);
    ctx.beginPath();
    ctx.arc(x - 4, y - 2, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

if (!customElements.get('nc-dead-salmon')) customElements.define('nc-dead-salmon', DeadSalmonElement);
