import { fmt, SimElement } from '../shared/sim-element';
import { footer, head, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, smoothstep, withAlpha } from '../shared/canvas';
import { capyWalk } from '../shared/capy-walk';
import { bright, coneLimit, faintest, limit, PLOUGH, rested, rodLimit, sky, until, wait, type Eye, type Lamp, type Star } from './model';

/**
 * <nc-dark-adaptation>: step out of a bright house and wait for the stars. Then make the mistake of looking at a phone.
 *
 * Attributes: preset (start | ready | phone | red | patch), lab-href.
 */

export const DARK_PRESETS: Record<string, { minutes: number; patch: boolean; lamp?: 'white' | 'red' }> = {
  start: { minutes: 0, patch: false },
  ready: { minutes: 30, patch: false },
  phone: { minutes: 30, patch: false, lamp: 'white' },
  red: { minutes: 30, patch: false, lamp: 'red' },
  patch: { minutes: 0, patch: true },
};
interface Mark {
  t: number;
  lamp: Lamp;
}
const SPAN = 45;

export class DarkAdaptationElement extends SimElement {
  private eye: Eye = bright();
  /** The eye behind the patch */
  private spare: Eye = rested();
  private patch = false;
  private t = 0;
  private log: { t: number; c: number; r: number; b: number }[] = [];
  private marks: Mark[] = [];
  private lamp: Lamp = 'none';
  private lampFor = 0;
  private stars: Star[] = sky(1500, rng(6)).filter((s) => s.m > 3.6 || s.x > 0.45 || s.y > 0.62);
  private said = 0;

  protected build(): void {
    this.html(`
      <style>
        .c-main { aspect-ratio: 2.1; } .c-graph { aspect-ratio: 3.4; } figure { margin: 0 0 0.8rem; } figcaption { margin-bottom: 0.2rem; } .acts { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0 0 0.8rem; align-items: center; } .say { min-height: 5.2em; } .key { font-size: 0.85em; margin: 0.4rem 0 0; } .key i { display: inline-block; width: 1.2em; border-top: 3px solid; vertical-align: middle; margin-right: 0.35em; }
        @container (max-width: 600px) { .c-main { aspect-ratio: 1.3; } .c-graph { aspect-ratio: 1.9; } }
      </style>
      <div class="sim" part="sim">
        ${head('Wait for the stars', 'You step out of a bright house into a night without a moon.', transport({ step: '1 minute', reset: 'Back into the house', speeds: [['1', '1 second = 1 minute'], ['3', '1 second = 3 minutes'], ['0.25', '1 second = 15 seconds']] }))}
        <figure><canvas class="c-main" role="img"></canvas><figcaption class="cap"></figcaption></figure>
        <div class="acts"><button type="button" class="phone">Look at your phone for ten seconds</button><button type="button" class="map">Read the map with a red lamp</button></div>
        ${toggle('patch', 'Keep one eye closed whenever there is light', 'You also wore an eye patch in the house')}
        <div class="caption say" aria-live="polite" style="margin-top:0.8rem"></div>
        <figure><canvas class="c-graph" role="img"></canvas><p class="key"><i style="border-color:#e0a030"></i>limit of the cones &nbsp; <i style="border-color:#7f97d0"></i>limit of the rods &nbsp; <i style="border-color:var(--accent)"></i>what you can see</p></figure>
        ${footer([['Space', 'wait'], ['S', 'one minute'], ['P', 'phone'], ['M', 'map'], ['R', 'back into the house']])}
      </div>`);
    this.wireTransport({ p: () => this.shine('white'), m: () => this.shine('red') });
    this.on('.phone', 'click', () => this.shine('white'));
    this.on('.map', 'click', () => this.shine('red'));
    this.on('.patch', 'change', (e) => {
      this.patch = (e.target as HTMLInputElement).checked;
      this.start(0);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-main'), this.$('.c-graph')] as HTMLCanvasElement[], 'Wait for the stars', 'stars.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.patch ? 'patch' : this.t > 20 ? 'ready' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  private start(minutes: number) {
    this.pause();
    this.eye = bright();
    this.spare = this.patch ? rested() : bright();
    this.t = 0;
    this.lamp = 'none';
    this.lampFor = 0;
    this.log = [];
    this.marks = [];
    this.note();
    for (let i = 0; i < minutes * 5; i++) this.advance(0.2);
    this.sync();
  }
  applyPreset(name: string): void {
    const p = DARK_PRESETS[name] ?? DARK_PRESETS.start;
    this.patch = p.patch;
    this.start(p.minutes);
    if (p.lamp) this.shine(p.lamp);
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  private shine(lamp: 'white' | 'red') {
    this.eye = wait(this.eye, 10 / 60, lamp);
    if (!this.patch) this.spare = this.eye;
    this.t += 10 / 60;
    this.marks.push({ t: this.t, lamp });
    this.lamp = lamp;
    this.lampFor = 1;
    this.note();
    this.sync();
    if (!this.reducedMotion && !this.playing) this.play();
  }
  private advance(m: number) {
    this.eye = wait(this.eye, m);
    this.spare = this.patch ? wait(this.spare, m) : this.eye;
    this.t += m;
    this.note();
  }
  private get best(): Eye {
    return limit(this.spare) < limit(this.eye) ? this.spare : this.eye;
  }
  private note() {
    this.log.push({ t: this.t, c: coneLimit(this.eye), r: rodLimit(this.eye), b: limit(this.best) });
    while (this.log[0].t < this.t - SPAN) this.log.shift();
  }
  protected tick(dt: number): void {
    if (this.lampFor > 0) {
      this.lampFor -= dt * 0.9;
      if (this.lampFor <= 0) this.lamp = 'none';
      return;
    }
    this.advance(dt * Number((this.$('.speed') as HTMLSelectElement).value));
    this.said += dt;
    if (this.said > 0.3) {
      this.said = 0;
      this.words();
    }
    if (this.t > 120) this.pause();
  }
  stepOnce(): void {
    this.lamp = 'none';
    this.lampFor = 0;
    for (let i = 0; i < 5; i++) this.advance(0.2);
    this.sync();
  }

  private sync() {
    this.setChecked('patch', this.patch);
    this.words();
    this.render();
  }
  private words() {
    const L = limit(this.best);
    const f = faintest(this.best);
    const n = this.stars.filter((s) => s.m < f).length + PLOUGH.filter((s) => s.m < f).length;
    this.text('.cap', `${fmt(this.t, this.t < 10 ? 1 : 0)} minutes in the dark. You can see ${n.toLocaleString('en')} star${n === 1 ? '' : 's'}.`);
    const last = this.marks[this.marks.length - 1];
    const rodsLead = rodLimit(this.best) < coneLimit(this.best);
    let s: string;
    if (this.patch && this.t < 1.5) s = '<strong>One eye is ready at once.</strong> It has been in the dark all evening. Some people say that this is why pirates wore a patch: one eye for the deck, one for below. There is no proof for it, but it would have worked.';
    else if (last && this.t - last.t < 8) {
      const back = until(0.7, this.best);
      if (last.lamp === 'red') s = '<strong>Hardly any harm done.</strong> Rods catch almost no red light. Your cones could read the map, and your rods did not notice it. Astronomers and sailors use red lamps for this reason.';
      else if (this.patch) s = '<strong>You kept one eye closed.</strong> The open one is blinded, but the other one still sees the stars. Now blink with each eye in turn.';
      else s = `<strong>Ten seconds, and the night is black again.</strong> You need about ${Math.max(1, Math.round(back))} more minutes until the faint stars are back. Rods recover slowly: used pigment must be cleared away and rebuilt, molecule by molecule.`;
    } else if (!rodsLead && this.t < 3) s = '<strong>Nearly black.</strong> Your rods are blinded by the light of the house, and your cones are not made for this. Wait a little.';
    else if (!rodsLead) s = '<strong>The cones are ready, and it is not enough.</strong> They have done all they can. For a few minutes, nothing seems to change. Do not go back inside!';
    else if (L > 1.6) s = '<strong>Now the rods take over.</strong> This is the bend in the curve. From now on, you see better and better, but without colours, and best a little to the side of where you look.';
    else if (L > 0.55) s = '<strong>Are those capybaras?</strong> You see shapes on the ground that were not there before. They were there all the time.';
    else s = '<strong>As good as it gets.</strong> The band across the sky is the Milky Way. You now see light that is several hundred thousand times weaker than the light in the house.';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-main').setAttribute('aria-label', `A night sky. ${n} stars are visible.${f > 3.4 ? ' The Plough can be seen.' : ''}${L < 1.4 ? ' Capybaras stand on the ground.' : ''}${L < 0.7 ? ' The Milky Way can be seen.' : ''}`);
    this.$('.c-graph').setAttribute('aria-label', `The dimmest light you can see, over time. It is now ${fmt(L, 1)} powers of ten above the best that an eye can do, and the ${rodsLead ? 'rods' : 'cones'} decide.`);
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawSky(cv);
    this.drawGraph(this.$('.c-graph') as HTMLCanvasElement);
  }

  private drawSky(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const L = limit(this.best);
    const f = 6.4 - L;
    c.fillStyle = '#04060d';
    c.fillRect(0, 0, w, h);
    const dim = (level: number, span = 1.1) => smoothstep(level + span * 0.5, level - span * 0.5, L);
    const gy = h * 0.76;
    // The sky is not quite black
    const g = c.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, withAlpha('#131c3a', dim(1.2, 2)));
    g.addColorStop(1, withAlpha('#2b3a58', dim(1.2, 2)));
    c.fillStyle = g;
    c.fillRect(0, 0, w, gy);
    const mw = dim(0.7, 1.2);
    if (mw > 0) {
      c.save();
      c.translate(w * 0.62, gy * 0.42);
      c.rotate(-0.72);
      const r = rng(3);
      for (let i = 0; i < 80; i++) {
        const x = (r() - 0.5) * w * 1.35;
        const y = (r() + r() - 1) * h * 0.13;
        const s = h * (0.09 + r() * 0.13);
        const q = c.createRadialGradient(x, y, 0, x, y, s);
        q.addColorStop(0, `rgba(205, 214, 240, ${0.075 * mw})`);
        q.addColorStop(1, 'rgba(205, 214, 240, 0)');
        c.fillStyle = q;
        c.fillRect(x - s, y - s, 2 * s, 2 * s);
      }
      c.restore();
    }
    const colour = L > 2.2 ? 1 : 0;
    const dot = (s: Star, x: number, y: number) => {
      if (s.m >= f) return;
      const a = Math.min(1, 0.22 + (f - s.m) * 0.3);
      const r = Math.max(0.55, (6.8 - s.m) * 0.34) * Math.max(0.75, w / 900);
      c.fillStyle = s.m < 2.6 || colour ? (s.hue < 0.2 ? `rgba(255, 205, 170, ${a})` : s.hue > 0.7 ? `rgba(180, 205, 255, ${a})` : `rgba(255, 252, 240, ${a})`) : `rgba(226, 230, 240, ${a})`;
      if (r < 1.1) c.fillRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
      else {
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
      }
    };
    for (const s of this.stars) dot(s, s.x * w, s.y * gy);
    for (const s of PLOUGH) dot({ ...s, m: s.m - 0.5 }, w * (0.05 + s.x * 0.36), gy * (0.1 + s.y * 0.75));
    // The ground: first a black edge, then a meadow, then who stands in it
    c.fillStyle = '#04060d';
    c.beginPath();
    c.moveTo(0, gy);
    c.bezierCurveTo(w * 0.3, gy - h * 0.05, w * 0.6, gy + h * 0.03, w, gy - h * 0.03);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fill();
    c.fillStyle = withAlpha('#4a5468', dim(1.5, 1.6) * 0.85);
    c.fill();
    c.fillStyle = withAlpha('#8792a8', dim(1.8, 1.4) * 0.8);
    c.beginPath();
    c.ellipse(w * 0.7, h * 0.9, w * 0.2, h * 0.045, 0, 0, 7);
    c.fill();
    const cap = dim(1.1, 0.9);
    if (cap > 0.02) {
      const off = document.createElement('canvas');
      off.width = cv.width;
      off.height = cv.height;
      const o = off.getContext('2d')!;
      o.scale(cv.width / w, cv.height / h);
      const s = Math.min(h * 0.3, w * 0.13);
      for (const [x, y, k] of [[0.42, 0.9, 1], [0.53, 0.94, 1.15], [0.86, 0.86, 0.8]]) capyWalk(o, w * x, h * y, s * k, { step: 0, walk: 0, graze: x > 0.5 && x < 0.6 ? 1 : 0, scratch: 0, t: 0 });
      o.globalCompositeOperation = 'source-in';
      o.fillStyle = '#1b2130';
      o.fillRect(0, 0, w, h);
      c.globalAlpha = cap;
      c.drawImage(off, 0, 0, w, h);
      c.globalAlpha = 1;
    }
    if (this.lamp !== 'none' && this.lampFor > 0) {
      const col = this.lamp === 'white' ? '235, 242, 255' : '255, 50, 40';
      const a = Math.min(1, this.lampFor * 1.6);
      const q = c.createRadialGradient(w / 2, h, 0, w / 2, h, w * 0.62);
      q.addColorStop(0, `rgba(${col}, ${0.95 * a})`);
      q.addColorStop(1, `rgba(${col}, 0)`);
      c.fillStyle = q;
      c.fillRect(0, 0, w, h);
      const pw = h * 0.3;
      c.fillStyle = `rgba(20, 22, 30, ${a})`;
      c.beginPath();
      c.roundRect(w / 2 - pw * 0.56, h * 0.42, pw * 1.12, h, 14);
      c.fill();
      c.fillStyle = `rgba(${this.lamp === 'white' ? '250, 252, 255' : '190, 30, 24'}, ${a})`;
      c.beginPath();
      c.roundRect(w / 2 - pw * 0.5, h * 0.455, pw, h, 9);
      c.fill();
      c.fillStyle = `rgba(20, 22, 30, ${0.7 * a})`;
      for (let i = 0; i < 6; i++) c.fillRect(w / 2 - pw * 0.4, h * (0.53 + i * 0.07), pw * (0.5 + ((i * 7) % 4) * 0.1), h * 0.022);
    }
  }

  private drawGraph(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const t0 = Math.max(0, this.t - SPAN);
    const X = (t: number) => 46 + ((t - t0) / SPAN) * (w - 60);
    const Y = (v: number) => 14 + ((8.2 - v) / 8.6) * (h - 42);
    c.font = `600 11.5px ${pal.font}`;
    c.textBaseline = 'middle';
    c.lineWidth = 1;
    const sup = ['1', '10', '100', '10³', '10⁴', '10⁵', '10⁶', '10⁷', '10⁸'];
    for (let v = 0; v <= 8; v += 2) {
      c.strokeStyle = pal.line;
      c.beginPath();
      c.moveTo(46, Y(v));
      c.lineTo(w - 12, Y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(sup[v], 40, Y(v));
    }
    c.textAlign = 'center';
    for (let t = Math.ceil(t0 / 10) * 10; t <= t0 + SPAN; t += 10) c.fillText(`${t} min`, Math.min(w - 24, X(t)), h - 12);
    for (const m of this.marks) {
      if (m.t < t0) continue;
      c.fillStyle = withAlpha(m.lamp === 'red' ? '#ff4a3a' : pal.text, 0.7);
      c.fillRect(X(m.t) - 1, 8, 2, h - 32);
    }
    const line = (key: 'c' | 'r' | 'b', col: string, wd: number, dash: number[]) => {
      c.strokeStyle = col;
      c.lineWidth = wd;
      c.setLineDash(dash);
      c.beginPath();
      this.log.forEach((q, i) => (i ? c.lineTo(X(q.t), Y(q[key])) : c.moveTo(X(q.t), Y(q[key]))));
      c.stroke();
      c.setLineDash([]);
    };
    line('c', '#e0a030', 2, [6, 4]);
    line('r', '#7f97d0', 2, [2, 3]);
    line('b', pal.accent, 3.2, []);
    const q = this.log[this.log.length - 1];
    c.fillStyle = pal.accent;
    c.beginPath();
    c.arc(X(q.t), Y(q.b), 5.5, 0, 7);
    c.fill();
    c.fillStyle = pal.muted;
    c.textAlign = 'right';
    c.fillText('dimmest light that you can see', w - 14, 14);
  }
}

if (!customElements.get('nc-dark-adaptation')) customElements.define('nc-dark-adaptation', DarkAdaptationElement);
