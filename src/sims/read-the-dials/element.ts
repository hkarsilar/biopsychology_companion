import { SimElement } from '../shared/sim-element';
import { footer, head, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { SCENES, someone, STATES, table, type Person, type State } from './model';

/**
 * <nc-read-the-dials>: five numbers from the body of a stranger. Which emotion is it?
 *
 * Attributes: preset (start | context | table), lab-href.
 */
export const DIAL_PRESETS = { start: 0, context: 1, table: 2 };
const [WIDTH, HEIGHT] = [720, 268];
/** On a phone: the heart on top, the four others in two rows */
const [TW, TH] = [380, 398];
const LONG = 6;
/** Points per second in the line of the heart */
const RATE = 150;
const RED = '#e0525f';
const BLUE = '#56b4e9';

export class ReadTheDialsElement extends SimElement {
  private seed = 11;
  private r = rng(11);
  private who: Person = someone(this.r);
  private said: State | null = null;
  private told = false;
  private time = 0;
  /** Heart and breath run in their own time, so that a new rate does not make them jump */
  private beat = 0;
  private air = 0;
  private trace: number[] = [];
  private rest = 0;
  private score = { alone: [0, 0], told: [0, 0] };
  private grid: { grid: number[][]; right: number } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .c-dials { aspect-ratio: ${WIDTH} / ${HEIGHT}; border-radius: 12px; } .scene { min-height: 3.2em; margin: 0.7rem 0 0.4rem; } .scene b { color: var(--text-muted); font-weight: 600; } .six { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.45rem; } .six button { min-height: 2.7rem; font-weight: 600; } .six button.true { outline: 3px solid var(--good, #3ecf8e); } .six button.false { outline: 3px solid var(--bad, #ff6b6b); } .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: center; margin: 0.7rem 0; } .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; align-items: start; } .say { min-height: 6.5em; margin: 0; } table { width: 100%; border-collapse: collapse; font-size: 0.9em; } th, td { text-align: left; padding: 0.3rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 400; } td { text-align: right; }
        .grid table { font-size: 0.82em; table-layout: fixed; } .grid td { text-align: center; padding: 0.4rem 0.1rem; border: 2px solid var(--surface); border-radius: 6px; } .grid td b { font-weight: 700; } .grid th { padding: 0.3rem 0.2rem; border: 0; } .grid thead th { text-align: center; color: var(--text-muted); overflow-wrap: anywhere; } .grid { margin-top: 0.9rem; } .grid h4 { margin: 0 0 0.4rem; }
        @container (max-width: 520px) { .c-dials { aspect-ratio: ${TW} / ${TH}; } .six button { padding: 0.35rem 0.4rem; white-space: normal; line-height: 1.2; } }
        @container (max-width: 640px) { .two { grid-template-columns: minmax(0, 1fr); } .six { grid-template-columns: repeat(2, 1fr); } .say { min-height: 4em; } .grid table { font-size: 0.7em; } }
      </style>
      <div class="sim" part="sim">
        ${head('Read the dials', 'The body of a stranger, and nothing else. What do they feel?', '<div class="transport"><button class="next primary" type="button">Next person</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <canvas class="c-dials" role="img"></canvas>
        <p class="scene" aria-live="polite"></p>
        <div class="six">${STATES.map(([s, n], i) => `<button type="button" data-s="${s}">${i + 1}. ${n}</button>`).join('')}</div>
        <div class="bar">${toggle('told', 'Tell me what has just happened')}<button type="button" class="many">Let a computer guess 600 people</button></div>
        <div class="two">
          <div class="caption say" aria-live="polite"></div>
          <table><tbody class="scores"></tbody></table>
        </div>
        <div class="grid" hidden></div>
        ${footer([['1 to 6', 'choose'], ['N', 'next person'], ['R', 'start again']], { png: true })}
      </div>`);
    const keys: Record<string, () => void> = { n: () => this.next() };
    STATES.forEach(([s], i) => (keys[String(i + 1)] = () => this.choose(s)));
    this.wireTransport(keys);
    this.root.querySelectorAll<HTMLButtonElement>('.six button').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.s as State)));
    this.on('.next', 'click', () => this.next());
    this.on('.told', 'change', (e) => {
      this.told = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    this.on('.many', 'click', () => this.many());
    this.on('.png', 'click', () => this.savePng([this.$('.c-dials') as HTMLCanvasElement], 'Read the dials', 'read-the-dials.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.grid ? 'table' : this.told ? 'context' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (!this.reducedMotion) this.play();
  }
  applyPreset(name: string): void {
    this.seed += 13;
    this.r = rng(this.seed * 104729);
    this.told = name === 'context';
    this.grid = null;
    this.next();
    if (name === 'table') this.many();
  }
  reset(): void {
    this.score = { alone: [0, 0], told: [0, 0] };
    this.applyPreset('start');
  }
  stepOnce(): void {
    this.next();
  }
  protected onSettings(): void {
    if (!this.reducedMotion && !this.playing) this.play();
  }
  private next() {
    const old = this.who.state;
    for (let i = 0; i < 4 && (i === 0 || this.who.state === old); i++) this.who = someone(this.r);
    this.said = null;
    this.trace = [];
    if (this.reducedMotion || !this.playing) for (let i = 0; i < 360; i++) this.run(1 / 60);
    this.sync();
  }
  private choose(s: State) {
    if (this.said) return;
    this.said = s;
    const k = this.told ? 'told' : 'alone';
    this.score[k][1]++;
    if (s === this.who.state) this.score[k][0]++;
    this.sync();
  }
  private many() {
    this.grid = table(rng(this.seed * 31), 100);
    this.sync();
  }
  protected tick(dt: number): void {
    this.run(Math.min(dt, 0.1));
    this.render();
  }
  private run(dt: number) {
    const { now } = this.who;
    this.time += dt;
    this.air += (now.breath / 60) * dt;
    // The spike of the heart is short, so the line needs more points than there are pictures
    for (this.rest += dt; this.rest >= 1 / RATE; this.rest -= 1 / RATE) {
      this.beat += now.heart / 60 / RATE;
      this.trace.push(ecg(this.beat % 1));
    }
    if (this.trace.length > LONG * RATE) this.trace.splice(0, this.trace.length - LONG * RATE);
  }

  private words(): string {
    const n = (s: State) => STATES.find((q) => q[0] === s)![1].toLowerCase();
    const p = this.who;
    if (!this.said) return this.told ? 'Now you also know the story. Look at the body again, and choose.' : '<strong>Each dial shows two values:</strong> a thin mark for this person at rest, and the value now. What has changed? Then choose one of the six.';
    const right = this.said === p.state;
    if (this.told) return `<strong>${right ? 'Yes, of course.' : `No, it was: ${n(p.state)}.`}</strong> With the story, it is hardly a question. The body tells you <em>how much</em>, and the situation tells you <em>what</em>.`;
    return `<strong>${right ? `Yes: ${n(p.state)}.` : `No, it was: ${n(p.state)}.`}</strong> ${
      { anger: 'A fast heart, and often warm fingers: blood goes to the hands.', fear: 'A fast heart, and often cold fingers: the skin gets less blood.', joy: 'Joy also makes the heart faster. It looks a lot like a little anger.', sadness: 'Often there is hardly anything to see.', disgust: 'The heart does not speed up, but the hands sweat.', stairs: 'The heart is really fast, and it means nothing at all.' }[p.state]
    } But this is only the average. Every person is a little different.`;
  }
  private sync() {
    const p = this.who;
    this.setChecked('told', this.told);
    const open = this.said !== null || this.told;
    this.$('.scene').innerHTML = open ? `<b>What has just happened:</b> ${SCENES[p.state][p.scene]}` : '<b>What has just happened:</b> you do not know.';
    this.root.querySelectorAll<HTMLButtonElement>('.six button').forEach((b) => {
      b.classList.toggle('true', this.said !== null && b.dataset.s === p.state);
      b.classList.toggle('false', this.said !== null && b.dataset.s === this.said && this.said !== p.state);
      b.disabled = this.said !== null && b.dataset.s !== p.state && b.dataset.s !== this.said;
    });
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const sc = (k: 'alone' | 'told') => (this.score[k][1] ? `${this.score[k][0]} of ${this.score[k][1]}` : '');
    this.$('.scores').innerHTML = `<tr><th scope="row">You, with the dials only</th><td>${sc('alone')}</td></tr><tr><th scope="row">You, with the story too</th><td>${sc('told')}</td></tr><tr><th scope="row">Somebody who guesses blindly</th><td>1 of 6</td></tr>${this.grid ? `<tr><th scope="row">A computer that knows all the averages</th><td>${Math.round(this.grid.right * 100)} of 100</td></tr>` : ''}`;
    const g = this.$('.grid') as HTMLElement;
    g.hidden = !this.grid;
    if (this.grid) {
      const short = ['Anger', 'Fear', 'Joy', 'Sad', 'Disgust', 'Stairs'];
      g.innerHTML = `<h4>What the computer said about 100 people in each state</h4><table><thead><tr><th scope="col">It was</th>${short.map((q) => `<th scope="col">${q}</th>`).join('')}</tr></thead><tbody>${this.grid.grid
        .map((row, i) => `<tr><th scope="row">${short[i]}</th>${row.map((v, j) => `<td style="background: color-mix(in srgb, ${i === j ? '#2fb58a' : '#d55e00'} ${Math.round(v * 62)}%, var(--surface-2))">${i === j ? '<b>' : ''}${Math.round(v * 100)}${i === j ? '</b>' : ''}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`;
    }
    const f = (v: number, d = 0) => v.toFixed(d);
    this.$('.c-dials').setAttribute('aria-label', `Five dials. Heart ${f(p.now.heart)} per minute, at rest ${f(p.rest.heart)}. Breath ${f(p.now.breath)} per minute, at rest ${f(p.rest.breath)}. Finger ${f(p.now.finger, 1)} degrees, at rest ${f(p.rest.finger, 1)}. Sweat ${f(p.now.sweat, 1)}, at rest ${f(p.rest.sweat, 1)}. Pupil ${f(p.now.pupil, 1)} millimetres, at rest ${f(p.rest.pupil, 1)}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-dials') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', panel: '--surface-2' });
    const tall = cv.offsetHeight > cv.offsetWidth * 0.8;
    const [W, H] = tall ? [TW, TH] : [WIDTH, HEIGHT];
    const z = w / W;
    const { rest, now } = this.who;
    const fs = Math.max(13.5, 10.8 / z);
    c.save();
    c.scale(z, z);
    c.clearRect(0, 0, W, H);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const panel = (x: number, y: number, pw: number, ph: number, name: string, value: string) => {
      c.fillStyle = pal.panel;
      roundRect(c, x, y, pw, ph, 10);
      c.fill();
      c.textAlign = 'left';
      c.fillStyle = pal.muted;
      c.font = `${fs}px system-ui, sans-serif`;
      c.fillText(name, x + 11, y + 8 + fs);
      c.textAlign = 'right';
      c.fillStyle = pal.text;
      c.font = `700 ${fs * 1.15}px system-ui, sans-serif`;
      c.fillText(value, x + pw - 11, y + 8 + fs);
    };
    // Heart
    const hw = tall ? 360 : 430;
    panel(10, 10, hw, 118, 'Heart', `${now.heart.toFixed(0)} per minute`);
    c.save();
    c.beginPath();
    c.rect(18, 34, hw - 16, 90);
    c.clip();
    c.strokeStyle = RED;
    c.lineWidth = 2.6;
    c.beginPath();
    this.trace.forEach((v, i) => {
      const x = hw + 2 - (this.trace.length - 1 - i) * (414 / (LONG * RATE));
      const y = 96 - v * 46;
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.stroke();
    c.restore();
    this.scale(c, 22, 116, hw - 24, 45, 130, rest.heart, now.heart, pal);
    // Breath: a chest that rises and falls
    const [bx, by, bw] = tall ? [10, 138, 175] : [450, 10, 260];
    panel(bx, by, bw, tall ? 120 : 118, 'Breath', `${now.breath.toFixed(0)} per minute`);
    const u = 0.5 - 0.5 * Math.cos(this.air * 2 * Math.PI);
    c.save();
    c.translate(bx + bw / 2, by + 64);
    for (const m of [-1, 1]) {
      c.save();
      c.scale(m * (0.86 + 0.24 * u), 0.88 + 0.2 * u);
      c.fillStyle = withAlpha(BLUE, 0.45 + 0.4 * u);
      c.strokeStyle = BLUE;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(5, -20);
      c.bezierCurveTo(28, -34, 42, 8, 38, 26);
      c.bezierCurveTo(28, 32, 10, 24, 6, 14);
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }
    c.strokeStyle = BLUE;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, -34);
    c.lineTo(0, -12);
    c.stroke();
    c.restore();
    this.scale(c, bx + 12, by + 106, bw - 24, 6, 32, rest.breath, now.breath, pal);
    // Finger
    const pw = tall ? 175 : 226;
    let x = tall ? 195 : 10;
    let y = 138;
    panel(x, y, pw, 120, 'Finger', `${now.finger.toFixed(1)} °C`);
    const heat = Math.min(1, Math.max(0, (now.finger - 30) / 5));
    c.save();
    c.translate(x + (tall ? 12 : 26), y + 46);
    c.fillStyle = heat > 0.5 ? blend('#e8c3ae', '#e2654d', (heat - 0.5) * 2) : blend('#93b7dc', '#e8c3ae', heat * 2);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(130, 0);
    c.arc(130, 19, 19, -Math.PI / 2, Math.PI / 2);
    c.lineTo(0, 38);
    c.closePath();
    c.fill();
    c.fillStyle = '#f7e6dc';
    roundRect(c, 118, 3, 27, 17, 8);
    c.fill();
    c.strokeStyle = 'rgba(60,30,20,0.35)';
    c.lineWidth = 2;
    for (const k of [58, 64]) {
      c.beginPath();
      c.moveTo(k, 6);
      c.quadraticCurveTo(k + 3, 14, k, 22);
      c.stroke();
    }
    c.restore();
    this.scale(c, x + 12, y + 107, pw - 24, 29, 36, rest.finger, now.finger, pal);
    // Sweat
    [x, y] = tall ? [10, 268] : [247, 138];
    panel(x, y, pw, 120, 'Sweat on the hand', now.sweat.toFixed(1));
    c.save();
    c.translate(x + pw / 2, y + 62);
    c.fillStyle = '#d8a582';
    c.beginPath();
    c.ellipse(0, 0, 62, 27, 0, 0, 7);
    c.fill();
    const n = Math.round(Math.min(22, now.sweat * 2.1));
    for (let i = 0; i < n; i++) {
      const a = i * 2.4;
      const q = Math.sqrt((i + 0.5) / 24);
      c.fillStyle = 'rgba(86, 165, 220, 0.95)';
      c.beginPath();
      const s = 2.6 + 1.2 * Math.sin(this.time * 1.4 + i * 1.7);
      c.arc(Math.cos(a) * 54 * q, Math.sin(a) * 21 * q, s, 0, 7);
      c.fill();
    }
    c.restore();
    this.scale(c, x + 12, y + 107, pw - 24, 0, 11, rest.sweat, now.sweat, pal);
    // Pupil
    x = tall ? 195 : 484;
    panel(x, y, pw, 120, 'Pupil', `${now.pupil.toFixed(1)} mm`);
    c.save();
    c.translate(x + pw / 2, y + 63);
    c.beginPath();
    c.moveTo(-66, 0);
    c.quadraticCurveTo(0, -48, 66, 0);
    c.quadraticCurveTo(0, 44, -66, 0);
    c.fillStyle = '#fbf8f3';
    c.fill();
    c.clip();
    c.fillStyle = '#5c88ac';
    c.beginPath();
    c.arc(0, -1, 25, 0, 7);
    c.fill();
    c.fillStyle = '#0c0908';
    c.beginPath();
    c.arc(0, -1, 25 * Math.min(0.9, now.pupil / 7.6) * (1 + 0.02 * Math.sin(this.time * 2)), 0, 7);
    c.fill();
    c.restore();
    this.scale(c, x + 12, y + 107, pw - 24, 2, 7, rest.pupil, now.pupil, pal);
    c.restore();
  }
  /** A line with a thin mark at rest and a knob now */
  private scale(c: CanvasRenderingContext2D, x: number, y: number, long: number, lo: number, hi: number, rest: number, now: number, pal: { text: string; muted: string; bg: string }) {
    const at = (v: number) => x + Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * long;
    c.strokeStyle = withAlpha(pal.muted, 0.45);
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + long, y);
    c.stroke();
    c.strokeStyle = '#e69f00';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(at(rest), y);
    c.lineTo(at(now), y);
    c.stroke();
    c.strokeStyle = pal.text;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(at(rest), y - 7);
    c.lineTo(at(rest), y + 7);
    c.stroke();
    c.fillStyle = '#e69f00';
    c.beginPath();
    c.arc(at(now), y, 6, 0, 7);
    c.fill();
  }
}
/** One heartbeat as an ECG: p wave, spike, t wave; phase 0 to 1 */
function ecg(p: number): number {
  const b = (at: number, wide: number, high: number) => high * Math.exp(-(((p - at) / wide) ** 2));
  return b(0.18, 0.035, 0.14) - b(0.283, 0.011, 0.16) + b(0.31, 0.013, 1) - b(0.338, 0.012, 0.28) + b(0.55, 0.06, 0.26);
}
function blend(a: string, b: string, f: number): string {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

if (!customElements.get('nc-read-the-dials')) customElements.define('nc-read-the-dials', ReadTheDialsElement);
