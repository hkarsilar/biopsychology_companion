import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { css, fit, uncurve } from '../shared/colour';
import { conesOf, granted, linear, name, rate, REST, TOP, WISHES, type Point, type Wish } from './model';

/**
 * <nc-opponent>: a plane of colours, three cones and the opponent cells behind them. Some mixtures cannot be found.
 *
 * Attributes: preset (start | red | green | reddish-green), wish, lab-href.
 */
export const OPPONENT_PRESETS: Record<string, { at: Point; wish: Wish }> = {
  start: { at: { a: 0, b: 0 }, wish: 'orange' },
  red: { at: { a: 0.95, b: 0 }, wish: 'orange' },
  green: { at: { a: -0.95, b: 0 }, wish: 'turquoise' },
  'reddish-green': { at: { a: 0.3, b: 0 }, wish: 'redgreen' },
};
const FOUND: Partial<Record<Wish, string>> = { orange: 'Orange', purple: 'Purple', turquoise: 'Turquoise', lime: 'Lime green' };
const CELLS = [
  { up: 'red', down: 'green', upCol: '#ff6b5e', downCol: '#3fbf72', wires: [1, -1, 0] },
  { up: 'yellow', down: 'blue', upCol: '#f2c230', downCol: '#5a8cff', wires: [1, 1, -1] },
];
const CONE_CSS = ['#e0705a', '#57b87b', '#6f8ff0'];
const SPAN = 1.6;

export class OpponentElement extends SimElement {
  private at: Point = { a: 0, b: 0 };
  private wish: Wish = 'orange';
  private done = new Set<Wish>();
  private moved = 0;
  private r = rng(5);
  private t = 0;
  private spikes: number[][] = [[], []];
  private plane: HTMLCanvasElement | null = null;

  protected build(): void {
    this.html(`
      <style>
        .lay { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr); gap: 1rem; margin-top: 0.8rem; } .c-plane { aspect-ratio: 1; cursor: crosshair; touch-action: none; } .c-wire { aspect-ratio: 1.35; } .say { min-height: 5.4em; margin: 0.8rem 0; }
        @container (max-width: 640px) { .lay { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Can you make a reddish green?', 'Move the point through the colours and watch the two cells.', transport({ reset: 'Back to grey' }))}
        ${seg('wish', 'Find a colour that is …', WISHES)}
        <div class="lay"><figure><canvas class="c-plane" tabindex="0" role="application"></canvas></figure><figure><canvas class="c-wire" role="img"></canvas></figure></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Arrows', 'move the point'], ['Space', 'play or pause']])}
      </div>`);
    this.wireTransport();
    this.onRadio('wish', (v) => ((this.wish = v as Wish), (this.moved = 0), this.sync()));
    const cv = this.$('.c-plane') as HTMLCanvasElement;
    const go = (e: PointerEvent) => {
      const b = cv.getBoundingClientRect();
      this.move((e.clientX - b.left - b.width / 2) / (b.width * 0.43), -(e.clientY - b.top - b.height / 2) / (b.height * 0.43));
    };
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId);
      go(e);
    });
    cv.addEventListener('pointermove', (e) => {
      if (e.buttons) go(e);
    });
    cv.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!d) return;
      e.preventDefault();
      this.move(this.at.a + d[0] * 0.06, this.at.b + d[1] * 0.06);
      this.announce(name(this.at), false, 500);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-plane'), this.$('.c-wire')] as HTMLCanvasElement[], 'Opponent cells', 'opponent.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ wish: this.wish }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const w = this.getAttribute('wish') as Wish;
    if (WISHES.some(([k]) => k === w)) this.wish = w;
    this.sync();
  }
  applyPreset(preset: string): void {
    const p = OPPONENT_PRESETS[preset] ?? OPPONENT_PRESETS.start;
    this.at = { ...p.at };
    this.wish = p.wish;
    this.moved = 0;
    this.spikes = [[], []];
    this.t = 0;
    for (let i = 0; i < 40; i++) this.tick(SPAN / 40);
    this.sync();
    if (this.isConnected && !this.reducedMotion && preset !== 'start') this.play();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}
  private move(a: number, b: number) {
    const r = Math.hypot(a, b);
    const k = r > 1 ? 1 / r : 1;
    this.moved += Math.hypot(a * k - this.at.a, b * k - this.at.b);
    this.at = { a: clamp(a * k, -1, 1), b: clamp(b * k, -1, 1) };
    if (granted(this.at, this.wish)) this.done.add(this.wish);
    if (this.reducedMotion) for (let i = 0; i < 40; i++) this.tick(SPAN / 40);
    else if (!this.playing) this.play();
    this.sync();
  }
  protected tick(dt: number): void {
    this.t += dt;
    [this.at.a, this.at.b].forEach((v, i) => {
      const f = rate(v);
      const s = this.spikes[i];
      // Fairly regular impulses: easier to compare by eye
      const gap = f > 0.5 ? 1 / f : 9;
      if (this.t - (s[s.length - 1] ?? -9) > gap * (0.75 + 0.5 * this.r())) s.push(this.t);
      while (s.length && s[0] < this.t - SPAN) s.shift();
    });
  }

  private sync() {
    this.setRadio('wish', this.wish);
    const s = this.story();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-plane').setAttribute('aria-label', `A disc of colours: red to the right, green to the left, yellow at the top, blue at the bottom. Your point is ${name(this.at)}. Arrow keys move it.`);
    this.$('.c-wire').setAttribute('aria-label', `Two opponent cells. The first fires ${Math.round(rate(this.at.a))} times per second: ${this.at.a > 0.1 ? 'red' : this.at.a < -0.1 ? 'green' : 'neither red nor green'}. The second fires ${Math.round(rate(this.at.b))} times per second: ${this.at.b > 0.1 ? 'yellow' : this.at.b < -0.1 ? 'blue' : 'neither yellow nor blue'}.`);
    this.render();
  }
  private story(): string {
    const { wish, at } = this;
    const ask = WISHES.find(([k]) => k === wish)![1];
    if (wish === 'redgreen' || wish === 'blueyellow') {
      const [up, down, v] = wish === 'redgreen' ? ['red', 'green', at.a] : ['yellow', 'blue', at.b];
      if (this.moved > 1.6) return `<strong>You can search all day.</strong> For “${up}”, this cell must fire faster than at rest. For “${down}”, it must fire slower. It cannot do both. That is why there is no ${ask.slice(2)}, and why nobody has ever missed it.`;
      if (Math.abs(v) < 0.12) return `<strong>In the middle, ${up} and ${down} cancel each other.</strong> What is left is not a mixture of the two. It is neither.`;
      return `<strong>Here it is ${v > 0 ? up : down}.</strong> Now add some ${v > 0 ? down : up} to it. Which way do you have to go, and what happens to the colour on the way?`;
    }
    if (granted(at, wish)) return `<strong>${FOUND[wish]}.</strong> Both cells have left their resting rate, each in its own direction. Two cells can say two things at the same time. ${this.done.size >= 4 ? 'You have found all four. Now try the last two wishes.' : ''}`;
    return `<strong>Find ${ask}.</strong> You are at “${name(at)}”. Move the point, and watch which cell gets faster and which gets slower.`;
  }

  protected render(): void {
    const cv = this.$('.c-plane') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawPlane(cv);
    this.drawWires(this.$('.c-wire') as HTMLCanvasElement);
  }
  private colours(): HTMLCanvasElement {
    if (this.plane) return this.plane;
    const n = 180;
    const cv = Object.assign(document.createElement('canvas'), { width: n, height: n });
    const c = cv.getContext('2d')!;
    const im = c.createImageData(n, n);
    const curve = Uint8ClampedArray.from({ length: 1025 }, (_, i) => {
      // Look up the inverse of the screen curve once instead of 100 000 times
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 12; k++) uncurve((lo + hi) / 2) < i / 1024 ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2);
      return lo * 255;
    });
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const a = ((x + 0.5) / n) * 2 - 1;
        const b = 1 - ((y + 0.5) / n) * 2;
        const r = Math.max(1, Math.hypot(a, b));
        const q = fit(linear({ a: a / r, b: b / r }));
        const k = (y * n + x) * 4;
        for (let j = 0; j < 3; j++) im.data[k + j] = curve[Math.round(q[j] * 1024)];
        im.data[k + 3] = 255;
      }
    c.putImageData(im, 0, 0);
    return (this.plane = cv);
  }
  private drawPlane(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { text: '--text', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const R = w * 0.43;
    c.save();
    c.beginPath();
    c.arc(w / 2, h / 2, R, 0, 7);
    c.clip();
    c.drawImage(this.colours(), w / 2 - R, h / 2 - R, 2 * R, 2 * R);
    c.restore();
    c.strokeStyle = 'rgba(20, 24, 36, 0.35)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(w / 2 - R, h / 2);
    c.lineTo(w / 2 + R, h / 2);
    c.moveTo(w / 2, h / 2 - R);
    c.lineTo(w / 2, h / 2 + R);
    c.stroke();
    c.fillStyle = pal.text;
    c.font = `600 13px ${pal.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('yellow', w / 2, h / 2 - R - 10);
    c.fillText('blue', w / 2, h / 2 + R + 11);
    for (const [t, s] of [['green', -1], ['red', 1]] as [string, number][]) {
      c.save();
      c.translate(w / 2 + s * (R + 11), h / 2);
      c.rotate((s * Math.PI) / 2);
      c.fillText(t, 0, 0);
      c.restore();
    }
    const x = w / 2 + this.at.a * R;
    const y = h / 2 - this.at.b * R;
    c.beginPath();
    c.arc(x, y, 15, 0, 7);
    c.fillStyle = css(linear(this.at));
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#ffffff';
    c.stroke();
    c.beginPath();
    c.arc(x, y, 17.5, 0, 7);
    c.lineWidth = 2;
    c.strokeStyle = '#14181f';
    c.stroke();
  }

  private drawWires(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', surface: '--surface-2', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    c.textBaseline = 'middle';
    const cx = w * 0.12;
    const cy = [0.2, 0.5, 0.8].map((q) => q * h);
    const nx = w * 0.47;
    const ny = [0.28, 0.74].map((q) => q * h);
    const q = conesOf(this.at);
    // Wires first
    CELLS.forEach((cell, k) =>
      cell.wires.forEach((s, i) => {
        if (!s) return;
        c.strokeStyle = s > 0 ? '#e69f00' : '#4a90d9';
        c.lineWidth = 1 + q[i] * 4.5;
        c.setLineDash(s > 0 ? [] : [7, 5]);
        const x1 = cx + 24;
        const x2 = nx - 28;
        c.beginPath();
        c.moveTo(x1, cy[i]);
        c.lineTo(x2, ny[k] + (i - 1) * 9);
        c.stroke();
        c.setLineDash([]);
        c.beginPath();
        if (s > 0) c.arc(x2, ny[k] + (i - 1) * 9, 5, 0, 7);
        else c.rect(x2 - 2, ny[k] + (i - 1) * 9 - 7, 4, 14);
        c.fillStyle = c.strokeStyle;
        c.fill();
      }),
    );
    ['L', 'M', 'S'].forEach((n, i) => {
      // A cone, filled as far as it is active
      const x = cx;
      const top = cy[i] - 24;
      const path = () => {
        c.beginPath();
        c.moveTo(x - 22, cy[i] - 14);
        c.lineTo(x + 12, cy[i] - 20);
        c.lineTo(x + 24, cy[i]);
        c.lineTo(x + 12, cy[i] + 20);
        c.lineTo(x - 22, cy[i] + 14);
        c.closePath();
      };
      path();
      c.fillStyle = pal.surface;
      c.fill();
      c.save();
      path();
      c.clip();
      c.fillStyle = CONE_CSS[i];
      c.fillRect(x - 24, top + 48 * (1 - Math.min(1, q[i])), 50, 60);
      c.restore();
      path();
      c.strokeStyle = CONE_CSS[i];
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = pal.text;
      c.textAlign = 'center';
      c.font = `600 12px ${pal.font}`;
      c.fillText(`${n} cones`, x, cy[i] + 34);
    });
    const v = [this.at.a, this.at.b];
    CELLS.forEach((cell, k) => {
      const y = ny[k];
      const up = Math.max(0, v[k]);
      const down = Math.max(0, -v[k]);
      c.beginPath();
      c.arc(nx, y, 24, 0, 7);
      c.fillStyle = pal.surface;
      c.fill();
      c.fillStyle = withAlpha(up > down ? cell.upCol : cell.downCol, Math.min(1, Math.max(up, down) * 1.1));
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = pal.muted;
      c.stroke();
      // Impulses
      const x0 = nx + 30;
      const x1 = w - 10;
      c.strokeStyle = pal.text;
      c.lineWidth = 1.6;
      c.beginPath();
      for (const t of this.spikes[k]) {
        const x = x0 + ((this.t - t) / SPAN) * (x1 - x0);
        c.moveTo(x, y - 15);
        c.lineTo(x, y + 15);
      }
      c.stroke();
      // Scale from "down" to "up" with the resting rate in the middle
      const sy = y + 38;
      const X = (f: number) => x0 + (f / TOP) * (x1 - x0);
      c.fillStyle = withAlpha(cell.downCol, 0.75);
      c.fillRect(x0, sy, X(REST) - x0, 8);
      c.fillStyle = withAlpha(cell.upCol, 0.75);
      c.fillRect(X(REST), sy, x1 - X(REST), 8);
      const f = rate(v[k]);
      c.fillStyle = pal.text;
      c.beginPath();
      c.moveTo(X(f), sy - 2);
      c.lineTo(X(f) - 7, sy - 12);
      c.lineTo(X(f) + 7, sy - 12);
      c.fill();
      c.font = `500 12px ${pal.font}`;
      c.textAlign = 'left';
      c.fillText(`slower: ${cell.down}`, x0, sy + 20);
      c.textAlign = 'right';
      c.fillText(`faster: ${cell.up}`, x1, sy + 20);
      c.textAlign = 'left';
      c.font = `600 13px ${pal.font}`;
      c.fillText(`${Math.round(f)} per second`, x0, y - 28);
    });
  }
}

if (!customElements.get('nc-opponent')) customElements.define('nc-opponent', OpponentElement);
