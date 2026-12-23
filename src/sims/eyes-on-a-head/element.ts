import { SimElement } from '../shared/sim-element';
import { footer, head, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { ANIMALS, attack, blind, leap, overlap, seenBy, total, type Attack, type Head, type Leap } from './model';

/**
 * <nc-eyes-on-a-head>: move the eyes of an animal from the front of its head to the sides.
 * What it wins behind its back, it loses in front of its nose.
 *
 * Attributes: preset (an animal, or start), angle, width, lab-href.
 */

export const EYES_PRESETS: Record<string, Head> = {
  start: { angle: 45, width: 170 },
  ...Object.fromEntries(Object.entries(ANIMALS).map(([k, v]) => [k, { angle: v.angle, width: v.width }])),
};
const NIGHTS = 20;
const LEFT = '#56b4e9';
const RIGHT = '#e69f00';

export class EyesOnAHeadElement extends SimElement {
  private h: Head = { ...EYES_PRESETS.start };
  private cat = 150;
  private attacks: Attack[] = [];
  private leaps: Leap[] = [];
  private r = rng(3);
  private t = 0;
  private seed = 3;

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 0.8rem; align-items: start; } .c-top { aspect-ratio: 1; cursor: grab; touch-action: pan-y; } .c-strip { aspect-ratio: 3.1; } .c-land { aspect-ratio: 3.6; }
        .right { display: grid; gap: 0.6rem; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; } .pick { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; }
        .knobs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 1.2rem; margin-top: 0.8rem; } .say { min-height: 5.2em; margin: 0.8rem 0 0; }
        .score { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; } .score p { margin: 0; padding: 0.5rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius-sm, 8px); font-size: 0.92em; } .score b { display: block; font-size: 1.5em; font-family: var(--font-display); }
        @container (max-width: 680px) { .main, .knobs { grid-template-columns: minmax(0, 1fr); } .c-top { max-width: 420px; } }
      </style>
      <div class="sim" part="sim">
        ${head('Eyes on a head', 'Move the eyes of this animal. Then let it live for twenty nights.', transport({ step: 'One night', reset: 'Start again' }))}
        <div class="pick" role="group" aria-label="Give it the eyes of …">${Object.entries(ANIMALS).map(([k, v]) => `<button type="button" class="a-${k}">${v.name}</button>`).join('')}</div>
        <div class="main">
          <figure><canvas class="c-top" role="img"></canvas><figcaption>From above. <span style="color:var(--text)">Blue: left eye. Orange: right eye.</span> Drag the jaguar around.</figcaption></figure>
          <div class="right">
            <div><h4>What the animal sees, all the way round</h4><canvas class="c-strip" role="img"></canvas></div>
            <div><h4>Its leaps, seen from the side</h4><canvas class="c-land" role="img"></canvas></div>
            <div class="score"><p><b class="n-see">–</b>attacks noticed in time</p><p><b class="n-hit">–</b>leaps that landed on dinner</p></div>
          </div>
        </div>
        <div class="knobs">${slider('angle', 'Eyes point away from the nose', 0, 90, 1)}${slider('width', 'Width of what one eye sees', 80, 207, 1)}${slider('cat', 'Where the jaguar is', -180, 180, 5)}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['S', 'one night'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    for (const k of Object.keys(ANIMALS)) this.on(`.a-${k}`, 'click', () => this.applyPreset(k));
    this.onRange('angle', (v) => this.set({ angle: v }));
    this.onRange('width', (v) => this.set({ width: v }));
    this.onRange('cat', (v) => ((this.cat = v), this.sync()));
    const top = this.$('.c-top') as HTMLCanvasElement;
    let down = false;
    const move = (e: PointerEvent) => {
      const b = top.getBoundingClientRect();
      const a = (Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)) * 180) / Math.PI;
      this.cat = Math.round(a / 5) * 5;
      this.sync();
    };
    top.addEventListener('pointerdown', (e) => {
      down = true;
      top.setPointerCapture(e.pointerId);
      move(e);
    });
    top.addEventListener('pointermove', (e) => down && move(e));
    top.addEventListener('pointerup', () => (down = false));
    top.addEventListener('pointercancel', () => (down = false));
    this.on('.png', 'click', () => this.savePng([this.$('.c-top'), this.$('.c-strip')] as HTMLCanvasElement[], 'Eyes on a head', 'eyes.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ angle: this.h.angle, width: this.h.width }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    this.set({ angle: this.numAttr('angle', 0, 90, this.h.angle), width: this.numAttr('width', 80, 207, this.h.width) });
  }

  private set(h: Partial<Head>) {
    this.h = { ...this.h, ...h };
    this.clear();
  }
  private clear() {
    this.attacks = [];
    this.leaps = [];
    this.r = rng(++this.seed);
    this.t = 0;
    if (this.playing) this.pause();
    this.sync();
  }
  applyPreset(name: string): void {
    this.cat = 150;
    this.set(EYES_PRESETS[name] ?? EYES_PRESETS.start);
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {
    if (this.attacks.length >= NIGHTS) this.clear();
    const a = attack(this.h, this.r);
    this.attacks.push(a);
    this.leaps.push(leap(this.h, this.r));
    this.cat = a.dir;
    this.sync();
    if (this.attacks.length === NIGHTS) {
      if (this.playing) this.pause();
      this.announce(this.$('.say').textContent ?? '', true);
    }
  }
  play(): void {
    if (this.attacks.length >= NIGHTS) this.clear();
    if (this.reducedMotion) {
      while (this.attacks.length < NIGHTS) this.stepOnce();
      return;
    }
    this.t = 0.3;
    super.play();
  }
  protected tick(dt: number): void {
    this.t += dt;
    if (this.t > 0.33) {
      this.t = 0;
      this.stepOnce();
    }
  }

  private sync() {
    const { h } = this;
    this.setRange('angle', h.angle, `${h.angle}°`);
    this.setRange('width', h.width, `${h.width}°`);
    const c = Math.round(this.cat);
    this.setRange('cat', c, c === 0 ? 'ahead' : Math.abs(c) === 180 ? 'behind' : `${Math.abs(c)}° ${c < 0 ? 'left' : 'right'}`);
    for (const [k, v] of Object.entries(ANIMALS)) this.$(`.a-${k}`).setAttribute('aria-pressed', String(v.angle === h.angle && v.width === h.width));
    const n = this.attacks.length;
    const see = this.attacks.filter((a) => a.seen).length;
    const hit = this.leaps.filter((l) => l.hit).length;
    this.text('.n-see', n ? `${see} of ${n}` : '–');
    this.text('.n-hit', n ? `${hit} of ${n}` : '–');
    const s = seenBy(h, this.cat);
    const who = s.left && s.right ? 'both eyes see it' : s.left ? 'only the left eye sees it' : s.right ? 'only the right eye sees it' : 'nobody sees it';
    this.$('.c-top').setAttribute('aria-label', `The animal from above. It sees ${total(h)} degrees, ${overlap(h)} with both eyes. The jaguar: ${who}.`);
    this.$('.c-strip').setAttribute('aria-label', `The view all the way round. ${blind(h)} degrees are blind. ${s.left || s.right ? 'The jaguar is in the picture.' : 'The jaguar is not in the picture.'}`);
    this.$('.c-land').setAttribute('aria-label', n ? `${hit} of ${n} leaps landed on the fish.` : 'No leaps yet.');
    const fields = `It sees <strong>${total(h)}°</strong>, and <strong>${overlap(h)}°</strong> of them with both eyes. ${blind(h) ? `${blind(h)}° behind it are blind.` : 'Nothing is blind.'}`;
    let say = `${fields} The jaguar: ${who}.`;
    const known = Object.values(ANIMALS).find((v) => v.angle === h.angle && v.width === h.width);
    if (known) say = `<strong>${known.name}.</strong> ${known.about}`;
    if (n === NIGHTS) {
      const good = see >= 18;
      const lands = hit >= 16;
      say = `${fields} ${good && lands ? 'Safe and well fed! Such a wide view for one eye has its price, though: the same number of cells must cover more, so each spot gets fewer of them.' : good ? 'It is hard to surprise this animal. But it often jumps too short or too far. It had better eat grass.' : lands ? 'It lands where it wants to. But things come up behind it that it never sees. It had better be the hunter.' : 'It is not very safe, and it goes to bed hungry. Which way will you move the eyes?'}`;
    }
    const el = this.$('.say');
    if (el.innerHTML !== say) el.innerHTML = say;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-top') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    this.drawTop(cv);
    this.drawStrip(this.$('.c-strip') as HTMLCanvasElement);
    this.drawLand(this.$('.c-land') as HTMLCanvasElement);
  }

  private drawTop(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', good: '--good', bad: '--bad', font: '--font-body' });
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const { h } = this;
    c.fillStyle = '#1f3a2c';
    c.fillRect(0, 0, w, w);
    const m = w / 2;
    const u = w / 420;
    // Grass
    const g = rng(9);
    c.strokeStyle = '#33573f';
    c.lineWidth = 1.5 * u;
    for (let i = 0; i < 130; i++) {
      const x = g() * w;
      const y = g() * w;
      c.beginPath();
      c.moveTo(x - 3 * u, y - 6 * u);
      c.lineTo(x, y);
      c.lineTo(x + 3 * u, y - 7 * u);
      c.stroke();
    }
    const rad = (d: number) => ((d - 90) * Math.PI) / 180;
    const R = m * 0.95;
    const wedge = (dir: number, col: string) => {
      c.beginPath();
      c.moveTo(m, m);
      c.arc(m, m, R, rad(dir - h.width / 2), rad(dir + h.width / 2));
      c.closePath();
      c.fillStyle = withAlpha(col, 0.32);
      c.fill();
      c.strokeStyle = col;
      c.lineWidth = 1.5;
      c.stroke();
    };
    wedge(-h.angle, LEFT);
    wedge(h.angle, RIGHT);
    // Nights so far
    for (const a of this.attacks) {
      const x = m + Math.cos(rad(a.dir)) * R * 0.94;
      const y = m + Math.sin(rad(a.dir)) * R * 0.94;
      c.beginPath();
      if (a.seen) c.arc(x, y, 5 * u, 0, 7);
      else c.rect(x - 5 * u, y - 5 * u, 10 * u, 10 * u);
      c.fillStyle = a.seen ? '#9be8b4' : '#ff8a7a';
      c.fill();
      c.strokeStyle = '#10201a';
      c.stroke();
    }
    this.jaguar(c, m, u, rad(this.cat));
    this.animal(c, m, u * 1.12);
    c.font = `600 ${Math.max(11, 13 * u)}px ${pal.font}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#fff';
    if (overlap(h) > 8) c.fillText(`both ${overlap(h)}°`, m, m - R * 0.72);
    if (blind(h) > 14) c.fillText(`blind ${blind(h)}°`, m, m + R * 0.8);
  }

  private animal(c: CanvasRenderingContext2D, m: number, u: number) {
    const { h } = this;
    c.save();
    c.translate(m, m);
    c.scale(u, u);
    c.fillStyle = '#8a5a3b';
    c.beginPath();
    c.ellipse(0, 74, 44, 62, 0, 0, 7);
    c.fill();
    c.fillStyle = '#a8724e';
    c.beginPath();
    c.ellipse(0, 72, 40, 58, 0, 0, 7);
    c.fill();
    // Head from above: broad at the ears, blunt at the nose
    const path = new Path2D('M0 -56 C 18 -56, 22 -42, 24 -26 C 28 -6, 30 12, 20 26 C 12 36, -12 36, -20 26 C -30 12, -28 -6, -24 -26 C -22 -42, -18 -56, 0 -56 Z');
    c.fillStyle = '#b98058';
    c.fill(path);
    c.strokeStyle = '#6f4529';
    c.lineWidth = 2;
    c.stroke(path);
    c.fillStyle = '#6f4529';
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 21, 22, 6, 8, s * 0.5, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(s * 6, -48, 2.6, 3.8, s * 0.4, 0, 7);
      c.fill();
    }
    // Eyes slide from the front to the sides
    for (const s of [-1, 1]) {
      const a = ((h.angle - 90) * Math.PI) / 180;
      const k = h.angle / 90;
      const x = s * (13 + 12.5 * Math.sin(k * 1.57));
      const y = -33 + 22 * k;
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(x, y, 7.5, 0, 7);
      c.fill();
      c.strokeStyle = s < 0 ? LEFT : RIGHT;
      c.lineWidth = 2.4;
      c.stroke();
      c.fillStyle = '#1a1210';
      c.beginPath();
      c.arc(x + s * Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 3.8, 0, 7);
      c.fill();
    }
    c.restore();
  }

  private jaguar(c: CanvasRenderingContext2D, m: number, u: number, a: number) {
    const s = seenBy(this.h, this.cat);
    c.save();
    c.translate(m + Math.cos(a) * m * 0.72, m + Math.sin(a) * m * 0.72);
    c.rotate(a + Math.PI / 2);
    c.scale(u, u);
    // It creeps towards the middle, so its head points down in this frame
    c.strokeStyle = '#c98a2e';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, -26);
    c.quadraticCurveTo(12, -44, 2, -54);
    c.stroke();
    c.fillStyle = '#e0a445';
    for (const [x, y] of [[-13, 12], [13, 12], [-12, -16], [12, -16]]) {
      c.beginPath();
      c.ellipse(x, y, 6, 9, 0, 0, 7);
      c.fill();
    }
    c.beginPath();
    c.ellipse(0, -2, 14, 29, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.arc(0, 31, 12.5, 0, 7);
    c.fill();
    c.fillStyle = '#4a2f14';
    for (let i = 0; i < 13; i++) {
      c.beginPath();
      c.arc(((i * 7) % 19) - 9, -25 + i * 3.7, 2.1, 0, 7);
      c.fill();
    }
    for (const x of [-9, 9]) {
      c.beginPath();
      c.arc(x, 23, 4, 0, 7);
      c.fill();
    }
    c.fillStyle = '#fff3c4';
    for (const x of [-5, 5]) {
      c.beginPath();
      c.arc(x, 35, 2.2, 0, 7);
      c.fill();
    }
    c.restore();
    const x = m + Math.cos(a) * m * 0.72;
    const y = m + Math.sin(a) * m * 0.72;
    c.strokeStyle = s.left || s.right ? '#9be8b4' : '#ff8a7a';
    c.lineWidth = 2.5;
    c.setLineDash(s.left || s.right ? [] : [5, 5]);
    c.beginPath();
    c.arc(x, y, 46 * u, 0, 7);
    c.stroke();
    c.setLineDash([]);
  }

  private drawStrip(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    const { w, h: H } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const { h } = this;
    const X = (d: number) => ((d + 180) / 360) * w;
    const top = 20;
    const hy = top + (H - top) * 0.5;
    const sky = c.createLinearGradient(0, top, 0, hy);
    sky.addColorStop(0, '#2c4f86');
    sky.addColorStop(1, '#e8a86a');
    c.fillStyle = sky;
    c.fillRect(0, top, w, hy - top);
    c.fillStyle = '#3f6d46';
    c.fillRect(0, hy, w, H - hy);
    // A river in front, with a fish; trees all round
    c.fillStyle = '#4f86b8';
    c.beginPath();
    c.ellipse(X(0), hy + (H - hy) * 0.45, w * 0.17, (H - hy) * 0.22, 0, 0, 7);
    c.fill();
    const g = rng(4);
    for (let i = 0; i < 30; i++) {
      const x = g() * w;
      const s = 9 + g() * 16;
      c.fillStyle = ['#2c5236', '#35603d', '#24482f'][i % 3];
      c.beginPath();
      c.ellipse(x, hy - s * 0.35, s * 0.62, s * 0.8, 0, 0, 7);
      c.fill();
    }
    c.fillStyle = '#ffd98a';
    const fx = X(0);
    const fy = hy + (H - hy) * 0.42;
    c.beginPath();
    c.ellipse(fx, fy, 9, 4.5, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(fx + 7, fy);
    c.lineTo(fx + 15, fy - 5);
    c.lineTo(fx + 15, fy + 5);
    c.fill();
    // The jaguar's face
    for (const shift of [0, 360, -360]) {
      const jx = X(this.cat + shift);
      if (jx < -30 || jx > w + 30) continue;
      const jy = hy + (H - hy) * 0.3;
      const s = H * 0.0072;
      c.save();
      c.translate(jx, jy);
      c.scale(s, s);
      c.fillStyle = '#e0a445';
      for (const x of [-12, 12]) {
        c.beginPath();
        c.arc(x, -12, 6, 0, 7);
        c.fill();
      }
      c.beginPath();
      c.arc(0, 0, 17, 0, 7);
      c.fill();
      c.fillStyle = '#4a2f14';
      for (const [x, y] of [[-10, -7], [-4, -11], [4, -11], [10, -7], [-13, 2], [13, 2], [0, -6]]) {
        c.beginPath();
        c.arc(x, y, 1.9, 0, 7);
        c.fill();
      }
      c.fillStyle = '#d6ff8a';
      for (const x of [-6, 6]) {
        c.beginPath();
        c.arc(x, -1, 3.2, 0, 7);
        c.fill();
      }
      c.fillStyle = '#111';
      for (const x of [-6, 6]) {
        c.beginPath();
        c.arc(x, -1, 1.5, 0, 7);
        c.fill();
      }
      c.beginPath();
      c.ellipse(0, 6, 3.4, 2.4, 0, 0, 7);
      c.fill();
      c.strokeStyle = '#4a2f14';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(-6, 11);
      c.quadraticCurveTo(0, 14, 6, 11);
      c.stroke();
      c.restore();
    }
    // What nobody sees is not dark. It is simply not there, so it has the colour of the page.
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, top);
    let from: number | null = null;
    const step = 0.5;
    const cut = (a: number, b: number) => {
      c.fillStyle = pal.bg;
      c.fillRect(X(a), top, X(b) - X(a) + 0.5, H - top);
    };
    for (let d = -180; d <= 180; d += step) {
      const s = seenBy(h, d);
      const not = !s.left && !s.right;
      if (not && from === null) from = d;
      if ((!not || d === 180) && from !== null) {
        cut(from, d);
        from = null;
      }
    }
    // Which eye sees what
    const bar = (dir: number, y: number, col: string) => {
      c.fillStyle = col;
      for (const s of [0, 360, -360]) c.fillRect(X(dir - h.width / 2 + s), y, X(dir + h.width / 2) - X(dir - h.width / 2), 6);
    };
    bar(-h.angle, 1, LEFT);
    bar(h.angle, 9, RIGHT);
    c.font = `600 12px ${pal.font}`;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = pal.muted;
    const b = blind(h);
    if (b > 50) for (const x of [X(-180 + b / 4), X(180 - b / 4)]) c.fillText('nothing', x, (H + top) / 2);
    c.fillStyle = '#fff';
    c.fillText('ahead', X(0), H - 11);
  }

  private drawLand(cv: HTMLCanvasElement) {
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body', line: '--border-strong' });
    const { w, h: H } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, H);
    const X = (d: number) => w * 0.5 + d * w * 0.3;
    const y = H * 0.76;
    c.fillStyle = withAlpha('#4f86b8', 0.4);
    c.fillRect(0, y, w, H - y);
    c.fillStyle = withAlpha('#ffd98a', 0.22);
    c.fillRect(X(-0.3), 0, X(0.3) - X(-0.3), y);
    // Fish
    c.fillStyle = '#ffd98a';
    c.beginPath();
    c.ellipse(X(0), y + 8, 22, 8, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(X(0) + 18, y + 8);
    c.lineTo(X(0) + 33, y);
    c.lineTo(X(0) + 33, y + 16);
    c.fill();
    c.fillStyle = '#23180c';
    c.beginPath();
    c.arc(X(0) - 13, y + 6, 1.8, 0, 7);
    c.fill();
    this.leaps.forEach((l, i) => {
      const x = X(Math.max(-1.6, Math.min(1.6, l.miss)));
      const last = i === this.leaps.length - 1;
      c.strokeStyle = withAlpha(l.both ? '#c9b8ff' : pal.muted, last ? 1 : 0.4);
      c.lineWidth = last ? 2.5 : 1.3;
      c.beginPath();
      c.moveTo(6, y - 4);
      c.quadraticCurveTo((6 + x) / 2, -H * 0.42, x, y - 4);
      c.stroke();
      c.beginPath();
      if (l.hit) c.arc(x, y - 4, 5, 0, 7);
      else c.rect(x - 4.5, y - 8.5, 9, 9);
      c.fillStyle = l.hit ? '#9be8b4' : '#ff8a7a';
      c.fill();
      c.strokeStyle = '#10201a';
      c.lineWidth = 1;
      c.stroke();
    });
    c.font = `600 12px ${pal.font}`;
    c.textBaseline = 'middle';
    c.fillStyle = pal.muted;
    c.textAlign = 'left';
    c.fillText('too short', X(-1.55), H - 9);
    c.textAlign = 'right';
    c.fillText('too far', X(1.55), H - 9);
  }
}

if (!customElements.get('nc-eyes-on-a-head')) customElements.define('nc-eyes-on-a-head', EyesOnAHeadElement);
