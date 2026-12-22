import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect } from '../shared/canvas';
import { drawFace, geometry, somebody, turnParts, type Face } from '../shared/face';
import { cost, count, empty, rate, STRANGE, TRIALS, trials, TYPICAL, type Thing, type Trial } from './model';

/**
 * <nc-upside-down>: a face that is only strange when it stands upright, and a memory test with faces and houses.
 *
 * Attributes: preset (start | test | houses), lab-href.
 */
type Job = 'strange' | 'test';
export const UPSIDE_PRESETS: Record<string, { job: Job; thing: Thing }> = {
  start: { job: 'strange', thing: 'face' },
  test: { job: 'test', thing: 'face' },
  houses: { job: 'test', thing: 'house' },
};
const W = 760;
const H = 360;
const PAPER = '#ebe5d9';
/** Seconds to look, to wait, and to see the answer */
const LOOK = 2;
const GAP = 0.6;
const SHOWN = 1.1;
type Phase = 'ready' | 'look' | 'gap' | 'choose' | 'shown' | 'end';

export class UpsideDownElement extends SimElement {
  private job: Job = 'strange';
  private thing: Thing = 'face';
  private angle = 180;
  private seed = 3;
  private noted: number[] = [];
  private flipped = false;
  private list: Trial[] = [];
  private n = 0;
  private phase: Phase = 'ready';
  private clock = 0;
  private lastRight = true;
  private board = empty();
  private cards = new Map<string, HTMLCanvasElement>();

  protected build(): void {
    this.html(`
      <style>
        .c-stage { aspect-ratio: ${W} / ${H}; border-radius: 12px; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.8rem; margin: 0.6rem 0; align-items: center; } .bar > button { min-width: 8rem; } .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .low[data-one] { grid-template-columns: minmax(0, 1fr); } .c-chart { aspect-ratio: 1.75; } .say { min-height: 7em; margin: 0; } .turn { max-width: 34rem; }
        @container (max-width: 640px) { .low { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Faces upside down', 'A picture is only a picture. A face is something else.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="bar">${seg('job', 'What do you want to do?', [['strange', 'Turn two faces'], ['test', 'Which one did you see?']])}<span class="things">${seg('thing', 'Pictures', [['face', 'Faces'], ['house', 'Houses']])}</span></div>
        <canvas class="c-stage" role="img"></canvas>
        <div class="turner"><div class="turn">${slider('angle', 'Turned by', 0, 180, 1)}</div><div class="bar"><button type="button" class="primary strange">Now it looks strange</button><button type="button" class="other">Two other faces</button></div></div>
        <div class="bar tester"><button type="button" class="primary go">Start</button><button type="button" class="left">The left one</button><button type="button" class="right">The right one</button></div>
        <div class="low"><div class="caption say" aria-live="polite"></div><figure class="chart"><canvas class="c-chart" role="img"></canvas><figcaption>Bars: you. White marks: rounded results of many people. Half is pure guessing.</figcaption></figure></div>
        ${footer([['← →', 'choose the left or the right one'], ['Enter', 'start'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ arrowleft: () => this.choose(true), arrowright: () => this.choose(false) });
    this.onRadio('job', (v) => this.enter(v as Job, this.thing));
    this.onRadio('thing', (v) => this.enter('test', v as Thing));
    this.onRange('angle', (v) => {
      this.angle = v;
      this.sync();
    });
    this.on('.strange', 'click', () => {
      this.noted.push(this.angle);
      this.sync();
    });
    this.on('.other', 'click', () => this.fresh());
    this.on('.go', 'click', () => this.begin());
    this.on('.left', 'click', () => this.choose(true));
    this.on('.right', 'click', () => this.choose(false));
    this.on('.png', 'click', () => this.savePng([this.$('.c-stage'), ...(this.job === 'test' ? [this.$('.c-chart')] : [])] as HTMLCanvasElement[], 'Faces upside down', 'upside-down.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.job === 'strange' ? 'start' : this.thing === 'face' ? 'test' : 'houses' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = UPSIDE_PRESETS[name] ?? UPSIDE_PRESETS.start;
    this.angle = 180;
    this.enter(p.job, p.thing);
  }
  reset(): void {
    this.board = empty();
    this.noted = [];
    this.applyPreset(this.job === 'strange' ? 'start' : this.thing === 'face' ? 'test' : 'houses');
  }
  stepOnce(): void {}
  private enter(job: Job, thing: Thing) {
    this.job = job;
    this.thing = thing;
    this.phase = 'ready';
    this.pause();
    this.sync();
  }
  private fresh() {
    this.seed = Math.floor(Math.random() * 1e6);
    this.flipped = Math.random() < 0.5;
    this.angle = 180;
    this.sync();
  }
  private begin() {
    this.list = trials(this.thing, Math.floor(Math.random() * 1e6));
    this.n = 0;
    this.board[this.thing] = empty()[this.thing];
    this.cards.clear();
    this.to('look');
    this.play();
  }
  private to(p: Phase) {
    this.phase = p;
    this.clock = 0;
    this.sync();
  }
  private choose(left: boolean) {
    if (this.job !== 'test' || this.phase !== 'choose') return;
    const t = this.list[this.n];
    this.lastRight = left === t.left;
    count(this.board, t, this.lastRight);
    this.to('shown');
    this.play();
  }
  protected tick(dt: number): void {
    this.clock += dt;
    if (this.phase === 'look' && this.clock > LOOK) this.to('gap');
    else if (this.phase === 'gap' && this.clock > GAP) {
      this.to('choose');
      this.pause();
      (this.root.activeElement === null ? this.$('.left') : null)?.focus({ preventScroll: true });
    } else if (this.phase === 'shown' && this.clock > (this.lastRight ? SHOWN : SHOWN * 2)) {
      this.n++;
      if (this.n < TRIALS) this.to('look');
      else {
        this.to('end');
        this.pause();
      }
    }
  }

  private sync() {
    const test = this.job === 'test';
    this.setRadio('job', this.job);
    this.setRadio('thing', this.thing);
    this.$('.things').hidden = !test;
    this.$('.turner').hidden = test;
    this.$('.tester').hidden = !test;
    this.$('.chart').hidden = !test;
    this.$('.low').toggleAttribute('data-one', !test);
    this.setRange('angle', this.angle, `${Math.round(this.angle)}°`);
    const idle = this.phase === 'ready' || this.phase === 'end';
    this.$('.go').hidden = !idle;
    this.$('.go').textContent = this.phase === 'end' ? 'Once more' : 'Start';
    for (const b of ['.left', '.right']) {
      this.$(b).hidden = idle;
      this.$(b).toggleAttribute('disabled', this.phase !== 'choose');
    }
    let s: string;
    const what = this.thing === 'face' ? 'face' : 'house';
    if (!test) {
      const mean = this.noted.length ? this.noted.reduce((a, b) => a + b, 0) / this.noted.length : null;
      s =
        this.angle > 165
          ? '<strong>Two pictures of the same person.</strong> Something was done to one of them. Do you see to which one, and what? Now turn them slowly.'
          : this.angle > STRANGE + 15
            ? 'Perhaps you already notice something. Go on, and press the button when one of the faces gets strange.'
            : this.angle > 30
              ? 'For most people, it happens somewhere around here, and quite suddenly.'
              : `<strong>The eyes and the mouth ${this.flipped ? 'on the left' : 'on the right'} are upside down.</strong> This was so all the time. But your brain reads a face as a whole only when it stands more or less upright. Turned around, a face is a collection of parts, and each part looks fine.`;
      if (mean !== null) s += ` You have pressed the button at ${Math.round(mean)}°${this.noted.length > 1 ? ' on average' : ''}.`;
    } else if (this.phase === 'ready') s = `<strong>Twelve short memories.</strong> You see a ${what} for two seconds, then two of them side by side. They differ only a little in the distances between the ${this.thing === 'face' ? 'eyes and in the height of the mouth' : 'windows and in the height of the door'}. Which one did you see? Half of the time, everything is upside down.`;
    else if (this.phase === 'look') s = `<strong>${this.n + 1} of ${TRIALS}.</strong> Look at this ${what}.`;
    else if (this.phase === 'gap') s = '…';
    else if (this.phase === 'choose') s = `<strong>${this.n + 1} of ${TRIALS}.</strong> Which one did you see?`;
    else if (this.phase === 'shown') s = this.lastRight ? '<strong>Right.</strong>' : `<strong>No, it was the ${this.list[this.n].left ? 'left' : 'right'} one.</strong> Compare the distances.`;
    else {
      const b = this.board[this.thing];
      const other: Thing = this.thing === 'face' ? 'house' : 'face';
      const [mine, theirs] = [cost(this.board, this.thing)!, cost(this.board, other)];
      s = `<strong>Upright ${b.up.right} of ${b.up.n}, upside down ${b.down.right} of ${b.down.n}.</strong> ${theirs === null ? `Now do the same with ${other === 'face' ? 'faces' : 'houses'}, and compare.` : (this.thing === 'face' ? mine : theirs) > (this.thing === 'face' ? theirs : mine) ? 'Turning costs you more with faces than with houses. This is what most people find.' : 'With so few pictures, chance plays a big part. In large groups, turning costs much more with faces than with houses.'}`;
    }
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-stage').setAttribute('aria-label', test ? (this.phase === 'choose' || this.phase === 'shown' ? `Two pictures of a ${what}, nearly the same.` : this.phase === 'look' ? `A ${what}${this.list[this.n].down ? ', upside down' : ''}.` : 'An empty stage.') : `The same face two times, turned by ${Math.round(this.angle)} degrees. In one of them, eyes and mouth are upside down.`);
    const pc = (t: Thing, k: 'up' | 'down') => {
      const v = rate(this.board[t][k]);
      return v === null ? 'not done yet' : `${Math.round(v * 100)} percent`;
    };
    this.$('.c-chart').setAttribute('aria-label', `Right answers. Faces upright: ${pc('face', 'up')}, upside down: ${pc('face', 'down')}. Houses upright: ${pc('house', 'up')}, upside down: ${pc('house', 'down')}.`);
    this.render();
  }

  /** A picture, drawn once and kept */
  private card(key: string, draw: (cv: HTMLCanvasElement) => void): HTMLCanvasElement {
    const have = this.cards.get(key);
    if (have) return have;
    const cv = Object.assign(document.createElement('canvas'), { width: 600, height: 640 });
    const c = cv.getContext('2d')!;
    c.fillStyle = PAPER;
    c.fillRect(0, 0, 600, 640);
    draw(cv);
    if (this.cards.size > 12) this.cards.clear();
    this.cards.set(key, cv);
    return cv;
  }
  private person(seed: number): Face {
    const f = somebody(rng(seed), 0.75);
    // Room for the changes in both directions
    return { ...f, apart: f.apart * 0.3, mouth: f.mouth * 0.3, eyes: f.eyes * 0.5, smile: 0.45, lips: Math.abs(f.lips) };
  }
  private picture(t: Trial, wrong: boolean): HTMLCanvasElement {
    return this.card(`${t.thing}${t.seed}${wrong}`, (cv) => {
      const c = cv.getContext('2d')!;
      const f = this.person(t.seed);
      const g: Face = wrong ? { ...f, apart: f.apart + t.change.apart, mouth: f.mouth + t.change.mouth } : f;
      if (t.thing === 'face') drawFace(c, 300, 290, 205, g);
      else house(c, g, t.seed);
    });
  }
  protected render(): void {
    const cv = this.$('.c-stage') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { good: '--good', bad: '--bad', text: '--text', muted: '--text-muted', border: '--border', accent: '--accent' });
    c.save();
    c.scale(w / W, w / W);
    c.fillStyle = PAPER;
    c.fillRect(0, 0, W, H);
    const put = (pic: HTMLCanvasElement, x: number, a: number, s = 0.52) => {
      c.save();
      c.translate(x, H / 2);
      c.rotate((a * Math.PI) / 180);
      c.beginPath();
      c.arc(0, 0, 172, 0, 7);
      c.clip();
      c.drawImage(pic, -300 * s, -318 * s, 600 * s, 640 * s);
      c.restore();
    };
    if (this.job === 'strange') {
      const f = this.person(this.seed);
      f.smile = 0.9;
      const plain = this.card(`p${this.seed}`, (k) => drawFace(k.getContext('2d')!, 300, 300, 215, f));
      const odd = this.card(`o${this.seed}`, (k) => {
        drawFace(k.getContext('2d')!, 300, 300, 215, f);
        turnParts(k, 300, 300, 215, f);
      });
      put(this.flipped ? odd : plain, 200, this.angle);
      put(this.flipped ? plain : odd, 560, this.angle);
    } else if (this.phase === 'ready' || this.phase === 'end') {
      c.fillStyle = '#5c564b';
      c.font = `600 ${Math.max(20, 13 * (W / w))}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.fillText(this.phase === 'ready' ? 'Look at the middle, and press Start.' : 'Done.', W / 2, H / 2);
    } else {
      const t = this.list[this.n];
      const a = t.down ? 180 : 0;
      if (this.phase === 'look') put(this.picture(t, false), W / 2, a);
      else if (this.phase === 'gap') {
        c.fillStyle = '#5c564b';
        c.fillRect(W / 2 - 10, H / 2 - 1.5, 20, 3);
        c.fillRect(W / 2 - 1.5, H / 2 - 10, 3, 20);
      } else {
        put(this.picture(t, !t.left), 200, a);
        put(this.picture(t, t.left), 560, a);
        if (this.phase === 'shown') {
          const x = t.left ? 200 : 560;
          c.strokeStyle = '#17794a';
          c.lineWidth = 6;
          c.beginPath();
          c.arc(x, H / 2, 172, 0, 7);
          c.stroke();
          c.fillStyle = '#17794a';
          c.font = '700 34px system-ui, sans-serif';
          c.textAlign = 'center';
          c.fillText('✓', x + (t.left ? 162 : -162), 44);
        }
      }
    }
    c.restore();
    if (this.job === 'test') this.chart(pal);
  }
  private chart(pal: Record<string, string>) {
    const cv = this.$('.c-chart') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const fs = Math.max(11, Math.min(14, w / 30));
    const [l, r, t, b] = [44, w - 8, 14, h - 2.9 * fs];
    const y = (v: number) => b - ((v - 0.3) / 0.7) * (b - t);
    c.font = `500 ${fs}px system-ui, sans-serif`;
    c.textBaseline = 'middle';
    for (const v of [0.5, 0.75, 1]) {
      c.strokeStyle = pal.border;
      c.setLineDash(v === 0.5 ? [4, 4] : []);
      c.beginPath();
      c.moveTo(l, y(v));
      c.lineTo(r, y(v));
      c.stroke();
      c.fillStyle = pal.muted;
      c.textAlign = 'right';
      c.fillText(`${v * 100}%`, l - 6, y(v));
    }
    c.setLineDash([]);
    const step = (r - l) / 4.4;
    c.textAlign = 'center';
    (['face', 'house'] as Thing[]).forEach((thing, i) => {
      (['up', 'down'] as const).forEach((k, j) => {
        const x = l + step * (0.55 + i * 2.2 + j);
        const v = rate(this.board[thing][k]);
        const bw = step * 0.62;
        if (v !== null) {
          c.fillStyle = k === 'up' ? pal.accent : '#e39a2d';
          roundRect(c, x - bw / 2, y(Math.max(0.32, v)), bw, b - y(Math.max(0.32, v)), 4);
          c.fill();
        }
        const m = y(TYPICAL[thing][k]);
        c.fillStyle = '#10131c';
        c.fillRect(x - bw * 0.62, m - 3, bw * 1.24, 6);
        c.fillStyle = '#ffffff';
        c.fillRect(x - bw * 0.62 + 1.2, m - 1.8, bw * 1.24 - 2.4, 3.6);
        c.fillStyle = pal.muted;
        c.fillText(k === 'up' ? 'upright' : 'turned', x, b + fs * 0.8);
      });
      c.fillStyle = pal.text;
      c.fillText(thing === 'face' ? 'Faces' : 'Houses', l + step * (1.05 + i * 2.2), b + fs * 2.1);
    });
  }
}

/** A house with the same distances as a face: two windows for the eyes, a door for the mouth. */
function house(c: CanvasRenderingContext2D, f: Face, seed: number) {
  const r = rng(seed + 5);
  const g = geometry(f);
  const s = 205;
  const [x, y] = [300, 300];
  const wall = ['#b9664a', '#d7a464', '#6f8f86', '#86707a', '#c9b48c', '#7d8fa8'][Math.floor(r() * 6)];
  const roof = ['#5a4038', '#6e3b30', '#4b5560'][Math.floor(r() * 3)];
  const trim = '#f6f1e6';
  const door = ['#3d6a55', '#7a3230', '#34506e', '#5c4630'][Math.floor(r() * 4)];
  const hw = 0.82 * s;
  c.fillStyle = '#8fae78';
  c.fillRect(0, y + 0.92 * s, 600, 200);
  c.fillStyle = wall;
  c.fillRect(x - hw, y - 0.5 * s, 2 * hw, 1.45 * s);
  c.fillStyle = roof;
  c.beginPath();
  c.moveTo(x - hw - 22, y - 0.48 * s);
  c.lineTo(x - 0.35 * s * r(), y - (1.05 + 0.15 * r()) * s);
  c.lineTo(x + hw + 22, y - 0.48 * s);
  c.fill();
  if (r() < 0.6) c.fillRect(x + 0.34 * s, y - 1.05 * s, 0.17 * s, 0.4 * s);
  const win = (wx: number, wy: number, ww: number, wh: number) => {
    c.fillStyle = trim;
    c.fillRect(wx - ww / 2 - 6, wy - wh / 2 - 6, ww + 12, wh + 12);
    c.fillStyle = '#54708a';
    c.fillRect(wx - ww / 2, wy - wh / 2, ww, wh);
    c.fillStyle = trim;
    c.fillRect(wx - 2, wy - wh / 2, 4, wh);
    c.fillRect(wx - ww / 2, wy - 2, ww, 4);
  };
  const size = 0.24 * s + 8 * f.eyeSize;
  for (const m of [-1, 1]) win(x + m * (g.ex + 0.1) * s, y + (g.ey - 0.05) * s, size, size * 1.25);
  const dw = 0.26 * s + 6 * f.mouthWide;
  const dy = y + (g.my - 0.12) * s;
  c.fillStyle = trim;
  c.fillRect(x - dw / 2 - 7, dy - 7, dw + 14, y + 0.95 * s - dy + 7);
  c.fillStyle = door;
  c.fillRect(x - dw / 2, dy, dw, y + 0.95 * s - dy);
  c.fillStyle = '#e8c65a';
  c.beginPath();
  c.arc(x + dw / 2 - 10, dy + 0.27 * s, 4, 0, 7);
  c.fill();
}

if (!customElements.get('nc-upside-down')) customElements.define('nc-upside-down', UpsideDownElement);
