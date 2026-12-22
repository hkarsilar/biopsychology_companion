import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { cones, css, cssOfCones, EYES, LACKS, lamp, mix, NM, through, toLinear, type Eyes, type Spectrum, type V3 } from '../shared/colour';
import { answer, LAMPS, MATCH, mixed, off, say, TARGETS, type Target } from './model';

/**
 * <nc-colour-match>: a round field in two halves. One half is a light, the other one is the student's mix of three lamps.
 *
 * Attributes: preset (street | lemon | sun | plum | sea | two), light, eyes (all | noL | noM | noS), lab-href.
 */
interface Preset {
  light: Target;
  eyes?: Eyes;
  set?: V3;
  /** 'eyes' = set the lamps as this person would */
  solved?: Eyes;
}
export const MATCH_PRESETS: Record<string, Preset> = {
  street: { light: 'street' },
  lemon: { light: 'lemon' },
  sun: { light: 'sun' },
  plum: { light: 'plum' },
  sea: { light: 'sea' },
  two: { light: 'sun', eyes: 'noL', solved: 'noL' },
  solved: { light: 'street', solved: 'all' },
};
const CONE = ['L', 'M', 'S'];
const CONE_CSS = ['#e0705a', '#57b87b', '#6f8ff0'];
const HUE = NM.map((n) => css(toLinear(cones(lamp(n)).map((v) => v * 1.6) as V3)));

export class ColourMatchElement extends SimElement {
  private light: Target = 'street';
  private eyes: Eyes = 'all';
  private set: V3 = [30, 60, 40];
  private left = false;
  private tries = 0;

  protected build(): void {
    this.html(`
      <style>
        .c-main { aspect-ratio: 2.1; } .c-spec { aspect-ratio: 1.75; } .c-cone { aspect-ratio: 1.75; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.8rem; margin-top: 0.8rem; } .say { min-height: 5.4em; margin: 0.8rem 0; }
        .lamps { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 1.2rem; } .acts { display: flex; flex-wrap: wrap; gap: 0.5rem 1.4rem; align-items: center; margin-top: 0.3rem; } h4 { margin: 0.6rem 0 0; font-size: 0.95em; }
        @container (max-width: 640px) { .c-main { aspect-ratio: 1.25; } .two, .lamps { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Make this colour', 'A light on the left, three lamps on the right. Set the lamps until the border disappears.', '<div class="transport"><button class="solve" type="button">Do it for me</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <h4>The light on the left</h4>${seg('light', 'The light on the left', Object.entries(TARGETS).map(([k, t]) => [k, t.name]))}
        <h4>Whose eyes?</h4>${seg('eyes', 'Whose eyes?', EYES)}
        <figure style="margin-top:0.8rem"><canvas class="c-main" role="img"></canvas></figure>
        <div class="lamps">${LAMPS.map((l, i) => slider(`l${i}`, `${l.name} lamp, ${l.nm} nm`, 0, 120, 1)).join('')}</div>
        <div class="acts">${toggle('left', 'Shine the red lamp on the left half')}</div>
        <div class="caption say" aria-live="polite"></div>
        <div class="two">
          <figure><canvas class="c-spec" role="img"></canvas><figcaption>What the two halves are made of.</figcaption></figure>
          <figure><canvas class="c-cone" role="img"></canvas><figcaption>What the three kinds of cones say to them.</figcaption></figure>
        </div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('light', (v) => ((this.light = v as Target), (this.left = false), this.sync()));
    this.onRadio('eyes', (v) => ((this.eyes = v as Eyes), this.sync()));
    LAMPS.forEach((_, i) => this.onRange(`l${i}`, (v) => ((this.set[i] = v), this.tries++, this.sync())));
    this.on('.left', 'change', (e) => ((this.left = (e.target as HTMLInputElement).checked), this.sync()));
    this.on('.solve', 'click', () => {
      this.solve(this.eyes);
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-main'), this.$('.c-spec'), this.$('.c-cone')] as HTMLCanvasElement[], 'Make this colour', 'colour-match.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ light: this.light, eyes: this.eyes }));
    this.applyPreset(this.getAttribute('preset') ?? 'street');
    const l = this.getAttribute('light') as Target;
    if (l in TARGETS) this.light = l;
    const e = this.getAttribute('eyes') as Eyes;
    if (EYES.some(([k]) => k === e)) this.eyes = e;
    this.sync();
  }
  applyPreset(name: string): void {
    const p = MATCH_PRESETS[name] ?? MATCH_PRESETS.street;
    this.light = p.light;
    this.eyes = p.eyes ?? 'all';
    this.set = p.set ?? [30, 60, 40];
    this.left = false;
    this.tries = 0;
    if (p.solved) this.solve(p.solved);
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'street');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private solve(eyes: Eyes) {
    const a = answer(this.light, eyes);
    this.left = a[0] < -3;
    this.set = a.map((v, i) => Math.min(120, Math.round(i === 0 ? Math.abs(v) : Math.max(0, v)))) as V3;
    if (!this.left && a[0] < 0) this.set[0] = 0;
  }
  /** Both halves: light and cones */
  private halves(): { a: Spectrum; b: Spectrum; ca: V3; cb: V3 } {
    const red: V3 = [this.set[0], 0, 0];
    const right: V3 = this.left ? [0, this.set[1], this.set[2]] : this.set;
    const base = TARGETS[this.light].light;
    const a = this.left ? mix([base, 1], [mixed(red), 1]) : base;
    return { a, b: mixed(right), ca: cones(a), cb: say(right) };
  }

  private sync() {
    this.setRadio('light', this.light);
    this.setRadio('eyes', this.eyes);
    LAMPS.forEach((_, i) => this.setRange(`l${i}`, this.set[i], `${this.set[i]} %`));
    this.setChecked('left', this.left);
    const el = this.$('.say');
    const s = this.story();
    if (el.innerHTML !== s) el.innerHTML = s;
    const { ca, cb } = this.halves();
    const d = off(ca, cb, this.eyes);
    this.$('.c-main').setAttribute('aria-label', `A round field. Left half: ${TARGETS[this.light].name.toLowerCase()}. Right half: red ${this.left ? 0 : this.set[0]}, green ${this.set[1]}, blue ${this.set[2]} percent. ${d < MATCH ? 'No difference can be seen' : `They differ by ${Math.round(d * 100)} percent`}.`);
    this.$('.c-spec').setAttribute('aria-label', `Above, the light on the left: ${TARGETS[this.light].what}. Below, your mix: three narrow peaks.`);
    this.$('.c-cone').setAttribute('aria-label', `Cone answers, left and right half: ${CONE.map((c, i) => (i === LACKS[this.eyes] ? `${c} missing` : `${c} ${Math.round(ca[i] * 100)} and ${Math.round(cb[i] * 100)}`)).join(', ')}.`);
    this.render();
  }
  private story(): string {
    const { ca, cb } = this.halves();
    const d = off(ca, cb, this.eyes);
    const all = off(ca, cb, 'all');
    const { eyes, light } = this;
    if (d < MATCH) {
      if (eyes !== 'all')
        return all < MATCH
          ? `<strong>A match, for this person and for you.</strong> But this person could do it with two lamps. Press “Do it for me”.`
          : '<strong>For this person, there is no difference at all.</strong> In the small picture, you see what your own cones make of it. With two kinds of cones, two lamps are enough for every colour there is.';
      if (this.left) return '<strong>A match, but with a trick.</strong> You had to add red to the <em>other</em> side. In 1931, the colours of the whole world were measured like this, with lamps that sometimes had to change sides.';
      return `<strong>You cannot see the border any more.</strong> And now look below. The left half is ${TARGETS[light].what}. Yours is ${['nothing', 'one narrow peak', 'two narrow peaks', 'three narrow peaks'][this.set.filter((v) => v > 1).length]}. They have nothing in common, except that your cones say the same to both.`;
    }
    if (light === 'sea' && eyes === 'all' && !this.left) {
      const best = this.set[0] === 0 && d < 0.35;
      if (best) return '<strong>This is as close as you can get.</strong> The green lamp also reaches your L cones, more than the pure light does. You would have to take red <em>away</em>, but the red lamp is off already. Is there another side where you could add it?';
    }
    const worst = [0, 1, 2].filter((i) => i !== LACKS[eyes]).sort((i, j) => Math.abs(cb[j] - ca[j]) / (ca[j] + cb[j] + 0.08) - Math.abs(cb[i] - ca[i]) / (ca[i] + cb[i] + 0.08))[0];
    const much = cb[worst] > ca[worst];
    const which = ['the red lamp, and also by the green one', 'the green lamp more than by any other', 'the blue lamp and by nothing else'][worst];
    return `<strong>${d < 0.12 ? 'Close.' : 'Not yet.'}</strong> The ${CONE[worst]} cones get too ${much ? 'much' : 'little'} from the right half. They are excited by ${which}.`;
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawField(cv);
    this.drawSpectra(this.$('.c-spec') as HTMLCanvasElement);
    this.drawCones(this.$('.c-cone') as HTMLCanvasElement);
  }

  private drawField(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#07090f';
    c.fillRect(0, 0, w, h);
    const { ca, cb } = this.halves();
    const col = (q: V3, e: Eyes) => cssOfCones(through(q, e));
    const x = w / 2;
    const y = h * 0.5;
    const r = Math.min(h * 0.42, w * 0.3);
    // Beams
    const beam = (fx: number, fy: number, tx: number, color: string, power: number, back = false) => {
      if (power < 0.01) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const g = c.createLinearGradient(fx, fy, tx, y);
      g.addColorStop(0, withAlpha2(color, 0.7 * power));
      g.addColorStop(1, withAlpha2(color, 0.12 * power));
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(fx, fy - 5);
      c.lineTo(tx, y - r * (back ? 0.9 : 0.9));
      c.lineTo(tx, y + r * 0.9);
      c.lineTo(fx, fy + 5);
      c.fill();
      c.restore();
    };
    const lampX = w - Math.max(20, w * 0.045);
    const where = [0.2, 0.5, 0.8].map((q) => h * q);
    const base = cssOfCones(through(cones(TARGETS[this.light].light), this.eyes));
    beam(Math.max(20, w * 0.045), y, x - r * 0.55, base, 0.9);
    const lampCol = LAMPS.map((l) => css(toLinear(through(cones(l.light), this.eyes))));
    LAMPS.forEach((_, i) => {
      if (i === 0 && this.left) beam(Math.max(20, w * 0.045), where[0], x - r * 0.55, lampCol[0], this.set[0] / 100, true);
      else beam(lampX, where[i], x + r * 0.55, lampCol[i], this.set[i] / 100);
    });
    const bulb = (bx: number, by: number, color: string, on: boolean, name: string, left: boolean) => {
      c.fillStyle = '#39415a';
      c.beginPath();
      c.roundRect(bx - 13, by - 13, 26, 26, 6);
      c.fill();
      c.fillStyle = on ? color : '#1b2031';
      c.beginPath();
      c.arc(bx, by, 7.5, 0, 7);
      c.fill();
      c.fillStyle = '#cdd6ea';
      c.font = `500 12px ${pal.font}`;
      c.textAlign = left ? 'left' : 'right';
      c.textBaseline = 'middle';
      c.fillText(name, left ? bx - 12 : bx + 12, by + 24);
    };
    bulb(Math.max(20, w * 0.045), y, base, true, 'the light', true);
    LAMPS.forEach((l, i) => (i === 0 && this.left ? bulb(Math.max(20, w * 0.045), where[0], lampCol[0], this.set[0] > 0, l.name.toLowerCase(), true) : bulb(lampX, where[i], lampCol[i], this.set[i] > 0, l.name.toLowerCase(), false)));
    const disc = (dx: number, dy: number, dr: number, e: Eyes) => {
      c.fillStyle = col(ca, e);
      c.beginPath();
      c.arc(dx, dy, dr, Math.PI / 2, -Math.PI / 2);
      c.fill();
      c.fillStyle = col(cb, e);
      c.beginPath();
      c.arc(dx, dy, dr, -Math.PI / 2, Math.PI / 2);
      c.fill();
    };
    disc(x, y, r, this.eyes);
    if (this.eyes !== 'all') {
      const q = r * 0.3;
      const ix = x;
      const iy = h - q - 8;
      c.fillStyle = '#07090f';
      c.beginPath();
      c.arc(ix, iy, q + 6, 0, 7);
      c.fill();
      disc(ix, iy, q, 'all');
      c.fillStyle = '#e8edf9';
      c.font = `600 12px ${pal.font}`;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('for you', ix + q + 10, iy + q * 0.6);
    }
  }

  private drawSpectra(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const { a, b } = this.halves();
    const B = 22;
    const each = (h - B) / 2;
    const X = (nm: number) => 10 + ((nm - 390) / 320) * (w - 20);
    c.font = `600 12px ${pal.font}`;
    c.textBaseline = 'middle';
    [a, b].forEach((s, k) => {
      const base = (k + 1) * each - 4;
      const top = Math.max(0.9, ...s);
      s.forEach((v, i) => {
        c.fillStyle = HUE[i];
        const q = (v / top) * (each - 24);
        c.fillRect(X(NM[i]) - (w - 20) / 130, base - q, (w - 20) / 64 + 0.6, q);
      });
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(6, base);
      c.lineTo(w - 6, base);
      c.stroke();
      c.fillStyle = pal.text;
      c.textAlign = 'left';
      c.fillText(k ? 'your mix' : 'the light on the left', 10, k * each + 12);
    });
    c.fillStyle = pal.muted;
    c.font = `500 12px ${pal.font}`;
    c.textAlign = 'center';
    for (const nm of [400, 500, 600, 700]) c.fillText(`${nm} nm`, Math.min(w - 26, X(nm) + (nm === 400 ? 14 : 0)), h - 10);
  }

  private drawCones(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', surface: '--surface', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const { ca, cb } = this.halves();
    const B = 40;
    const top = Math.max(0.6, ...ca, ...cb) * 1.08;
    const Y = (v: number) => h - B - (v / top) * (h - B - 14);
    const cw = w / 3;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const x = cw * (i + 0.5);
      const miss = i === LACKS[this.eyes];
      c.fillStyle = miss ? pal.muted : pal.text;
      c.font = `600 13px ${pal.font}`;
      c.fillText(`${CONE[i]} cones`, x, h - 12);
      c.font = `500 11.5px ${pal.font}`;
      if (miss) {
        c.fillStyle = pal.muted;
        c.fillText('missing', x, h - B - 12);
        continue;
      }
      const bw = Math.min(42, cw * 0.3);
      c.fillStyle = CONE_CSS[i];
      c.fillRect(x - bw - 2, Y(ca[i]), bw, h - B - Y(ca[i]));
      c.fillStyle = withAlpha(CONE_CSS[i], 0.35);
      c.fillRect(x + 2, Y(cb[i]), bw, h - B - Y(cb[i]));
      c.strokeStyle = CONE_CSS[i];
      c.lineWidth = 2;
      c.strokeRect(x + 3, Y(cb[i]) + 1, bw - 2, Math.max(0, h - B - Y(cb[i]) - 1));
      c.fillStyle = pal.muted;
      c.fillText('left', x - bw / 2 - 2, h - B + 11);
      c.fillText('right', x + bw / 2 + 2, h - B + 11);
    }
    c.strokeStyle = pal.border;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(6, h - B);
    c.lineTo(w - 6, h - B);
    c.stroke();
  }
}
/** rgb(r g b) with an alpha */
const withAlpha2 = (rgb: string, a: number) => rgb.replace(')', ` / ${a})`);

if (!customElements.get('nc-colour-match')) customElements.define('nc-colour-match', ColourMatchElement);
