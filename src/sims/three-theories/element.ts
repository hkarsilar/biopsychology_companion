import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, roundRect, withAlpha } from '../shared/canvas';
import { film, FOUND, TESTS, THEORIES, WIRES, type Film, type Mark, type Node, type Test, type Theory } from './model';

/**
 * <nc-three-theories>: the same scene played by three theories of emotion, and four tests that tell them apart.
 *
 * Attributes: preset (start | clock | cut | needle | bridge), lab-href.
 */
export const THEORY_PRESETS: Record<string, Test> = { start: 'snake', clock: 'clock', cut: 'cut', needle: 'needle', bridge: 'bridge' };
const [WIDTH, HEIGHT] = [700, 372];
type Places = Record<Node, [number, number]>;
const WIDE: Places = { event: [78, 150], brain: [236, 150], body: [424, 232], thought: [424, 70], feeling: [606, 150] };
/** On a phone the same five discs stand in two rows */
const [TW, TH] = [400, 420];
const TALL: Places = { event: [62, 92], brain: [200, 92], body: [96, 246], thought: [336, 92], feeling: [326, 246] };
const INK = '#20242e';
const PAPER = '#f4f1e8';
const COL = { body: '#d1495b', thought: '#3d7fc1', feeling: '#7b4fc9' };
/** Slow motion: seconds on the wall for one second in the story */
const SLOW = 2.4;

export class ThreeTheoriesElement extends SimElement {
  private theory: Theory = 'james';
  private test: Test = 'snake';
  private at = 0;
  private done = new Set<string>();

  protected build(): void {
    this.html(`
      <style>
        .c-film { aspect-ratio: ${WIDTH} / ${HEIGHT}; border-radius: 12px; } .set { display: grid; gap: 0.5rem; margin-bottom: 0.8rem; } .set > div > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; } .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 0.9rem; margin-top: 0.8rem; align-items: start; } .say { min-height: 9em; margin: 0; } .say p { margin: 0 0 0.5rem; } table { width: 100%; border-collapse: collapse; font-size: 0.88em; } th, td { text-align: left; padding: 0.35rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 400; } thead th { color: var(--text-muted); } td { text-align: center; white-space: nowrap; } thead th + th { text-align: center; } td b { font-size: 1.15em; } .yes { color: var(--good, #3ecf8e); } .no { color: var(--bad, #ff6b6b); } .half { color: var(--warn, #e6b84a); } td small { display: block; font-size: 0.85em; }
        @container (max-width: 520px) { .c-film { aspect-ratio: ${TW} / ${TH}; } }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } .say { min-height: 0; } }
      </style>
      <div class="sim" part="sim">
        ${head('Three theories on trial', 'The same scene, played by three theories. Which one fits with the facts?', '<div class="transport"><button class="go primary" type="button">Play it</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="set"><div><span>What happens?</span>${seg('test', 'What happens?', TESTS)}</div><div><span>Whose theory?</span>${seg('theory', 'Whose theory?', THEORIES)}</div></div>
        <canvas class="c-film" role="img"></canvas>
        <div class="two">
          <div class="caption say" aria-live="polite"></div>
          <table><thead><tr><th scope="col">Test</th>${['James–Lange', 'Cannon–Bard', 'Schachter–Singer'].map((q) => `<th scope="col">${q}</th>`).join('')}</tr></thead><tbody></tbody></table>
        </div>
        ${footer([['P', 'play it'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ p: () => this.go() });
    this.onRadio('test', (v) => this.choose({ test: v as Test }));
    this.onRadio('theory', (v) => this.choose({ theory: v as Theory }));
    this.on('.go', 'click', () => this.go());
    this.on('.png', 'click', () => this.savePng([this.$('.c-film') as HTMLCanvasElement], `${THEORIES.find((q) => q[0] === this.theory)![1]}: ${TESTS.find((q) => q[0] === this.test)![1]}`, 'three-theories.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(THEORY_PRESETS).find((k) => THEORY_PRESETS[k] === this.test)! }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.choose({ test: THEORY_PRESETS[name] ?? 'snake', theory: 'james' });
  }
  reset(): void {
    this.done.clear();
    this.choose({ test: 'snake', theory: 'james' });
  }
  stepOnce(): void {}
  private get f(): Film {
    return film(this.theory, this.test);
  }
  private get ended(): boolean {
    return this.at >= this.f.end;
  }
  private choose(p: { test?: Test; theory?: Theory }) {
    this.pause();
    if (p.test) this.test = p.test;
    if (p.theory) this.theory = p.theory;
    this.at = 0;
    this.sync();
  }
  private go() {
    this.at = 0;
    if (this.reducedMotion) {
      this.at = this.f.end;
      this.finish();
    } else {
      this.play();
      this.sync();
    }
  }
  private finish() {
    this.pause();
    this.done.add(`${this.theory} ${this.test}`);
    this.sync();
  }
  protected tick(dt: number): void {
    this.at = Math.min(this.f.end, this.at + dt / SLOW);
    if (this.ended) this.finish();
    else this.render();
  }

  private words(): string {
    const f = this.f;
    const who = THEORIES.find((q) => q[0] === this.theory)![1];
    if (!this.ended) {
      const idea = {
        james: '“We are afraid <em>because</em> we tremble.” First the body answers, and the brain feels this answer. That is the emotion.',
        cannon: 'The brain sends two messages at the same time: one to the body, and one to the feeling. Neither of them waits for the other.',
        schachter: 'The body gives the strength, and a thought gives the name. Only both together make an emotion.',
      }[this.theory];
      const scene = {
        snake: 'You walk through high grass. Something moves.',
        clock: 'The same snake. But now look at the times at the bottom.',
        cut: 'This person has an injury high up in the spinal cord. The brain hears nearly nothing from the heart, the stomach and the skin.',
        needle: 'A needle, and the heart begins to race. Nobody has said why. There is nothing to be afraid of.',
        bridge: 'A narrow bridge, 70 metres above a river. It swings. In the middle, somebody friendly asks you some questions.',
      }[this.test];
      return `<p><strong>${who}:</strong> ${idea}</p><p>${scene}</p>`;
    }
    const s = f.start;
    const claim =
      this.test === 'clock'
        ? `the feeling comes ${s.feeling! < s.body! ? `after ${s.feeling!.toFixed(1)} seconds, long before the heart` : `after ${s.feeling!.toFixed(1)} seconds, after the heart`}.`
        : f.strength === 0
          ? 'there should be no emotion at all.'
          : this.test === 'needle'
            ? this.theory === 'james' ? 'this body is the body of a frightened person, so there must be fear.' : 'there is strength without a name. The person looks for a reason and finds none.'
            : this.test === 'cut' && f.strength < 0.5
              ? 'the thought is there, but the strength is missing. The feeling must be weak and pale.'
              : this.test === 'bridge'
                ? this.theory === 'schachter' ? 'the heart races because of the bridge, but the thought is busy with the person. So a part of the fear gets the wrong name.' : 'there is fear of the bridge, and the stranger has nothing to do with it.'
                : `fear. ${this.theory === 'james' ? 'And the feeling is the last one to arrive.' : this.theory === 'cannon' ? 'And it is there before the heart has even begun.' : 'And it needs the heart and the thought.'}`;
    const found = this.test === 'snake' ? '<p>All three end with fear. So this scene cannot tell us who is right. We need a test in which they say <em>different</em> things.</p>' : `<p><strong>What was found:</strong> ${FOUND[this.test].text}</p>`;
    const all = [...this.done].filter((k) => !k.endsWith('snake')).length === 12 ? '<p><strong>All twelve played.</strong> None of the three wins everywhere. The next part of the lesson takes the best of each.</p>' : '';
    return `<p><strong>${who} say:</strong> ${claim}</p>${found}${all}`;
  }
  private sync() {
    this.setRadio('test', this.test);
    this.setRadio('theory', this.theory);
    this.text('.go', this.playing ? 'From the beginning' : this.ended ? 'Play it again' : 'Play it');
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const mark: Record<Mark, string> = { yes: '<b class="yes">✓</b><small>fits</small>', half: '<b class="half">~</b><small>half</small>', no: '<b class="no">✗</b><small>does not fit</small>' };
    const rows = TESTS.filter(([t]) => t !== 'snake')
      .map(([t, n]) => `<tr><th scope="row">${n}</th>${THEORIES.map(([q]) => `<td>${this.done.has(`${q} ${t}`) ? mark[FOUND[t as 'cut'].marks[q]] : '·'}</td>`).join('')}</tr>`)
      .join('');
    if (this.$('tbody').innerHTML !== rows) this.$('tbody').innerHTML = rows;
    const f = this.f;
    const time = (k: 'body' | 'thought' | 'feeling') => (f.start[k] === undefined ? '' : `${k} after ${f.start[k]!.toFixed(1)} seconds`);
    this.$('.c-film').setAttribute('aria-label', `${THEORIES.find((q) => q[0] === this.theory)![1]}: ${WIRES[this.theory].map(([a, b]) => `${a} to ${b}`).join(', ')}. ${this.ended ? [time('body'), time('thought'), time('feeling')].filter(Boolean).join(', ') + `. The feeling: ${f.word}.` : 'Not played yet.'}`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-film') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const tall = cv.offsetHeight > cv.offsetWidth * 0.8;
    const [W, H] = tall ? [TW, TH] : [WIDTH, HEIGHT];
    const AT = tall ? TALL : WIDE;
    const z = w / W;
    const f = this.f;
    const t = this.at;
    const fs = Math.max(14.5, 11.5 / z);
    c.save();
    c.scale(z, z);
    c.fillStyle = PAPER;
    c.fillRect(0, 0, W, H);
    c.lineCap = 'round';
    const wires: [Node, Node][] = this.test === 'needle' ? [['event', 'body'], ...WIRES[this.theory].filter(([a]) => a !== 'event' && a !== 'brain'), ...(this.theory === 'schachter' ? [['brain', 'thought'] as [Node, Node]] : [])] : WIRES[this.theory];
    const ends = (a: Node, b: Node): [number, number, number, number] => {
      const [x0, y0] = AT[a];
      const [x1, y1] = AT[b];
      const l = Math.hypot(x1 - x0, y1 - y0);
      const r = 48;
      return [x0 + ((x1 - x0) / l) * r, y0 + ((y1 - y0) / l) * r, x1 - ((x1 - x0) / l) * (r + 8), y1 - ((y1 - y0) / l) * (r + 8)];
    };
    for (const [a, b] of wires) {
      const [x0, y0, x1, y1] = ends(a, b);
      c.strokeStyle = '#b9b3a4';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
      const g = Math.atan2(y1 - y0, x1 - x0);
      c.fillStyle = '#b9b3a4';
      c.beginPath();
      c.moveTo(x1 + 10 * Math.cos(g), y1 + 10 * Math.sin(g));
      c.lineTo(x1 + 9 * Math.cos(g + 2.2), y1 + 9 * Math.sin(g + 2.2));
      c.lineTo(x1 + 9 * Math.cos(g - 2.2), y1 + 9 * Math.sin(g - 2.2));
      c.fill();
      if (this.test === 'cut' && a === 'body') {
        const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
        c.strokeStyle = PAPER;
        c.lineWidth = 16;
        c.beginPath();
        c.moveTo(mx - 9, my - 11);
        c.lineTo(mx + 9, my + 11);
        c.stroke();
        c.strokeStyle = COL.body;
        c.lineWidth = 3;
        for (const d of [-7, 7]) {
          c.beginPath();
          c.moveTo(mx - 8 + d, my - 12);
          c.lineTo(mx + 8 + d, my + 12);
          c.stroke();
        }
      }
    }
    for (const p of f.pulses) {
      if (t <= p.t0 || t >= p.t1) continue;
      const u = (t - p.t0) / (p.t1 - p.t0);
      if (p.stopped && u > 0.45) continue;
      const [x0, y0, x1, y1] = ends(p.from, p.to);
      c.fillStyle = p.to === 'body' || p.from === 'body' ? COL.body : p.to === 'thought' || p.from === 'thought' ? COL.thought : COL.feeling;
      c.beginPath();
      c.arc(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 9, 0, 7);
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 2;
      c.stroke();
    }
    const on = (k: 'body' | 'thought' | 'feeling') => (f.start[k] !== undefined && t >= f.start[k]! ? Math.min(1, (t - f.start[k]!) / 0.15) : 0);
    c.textAlign = 'center';
    c.font = `600 ${fs}px system-ui, sans-serif`;
    // The event
    const disc = (n: Node, fill: string, line: string, r = 44) => {
      const [x, y] = AT[n];
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fillStyle = fill;
      c.fill();
      c.strokeStyle = line;
      c.lineWidth = 2.5;
      c.stroke();
    };
    const label = (n: Node, s: string, dy = tall && n !== 'body' ? -54 : 64) => {
      c.fillStyle = INK;
      c.fillText(s, AT[n][0], AT[n][1] + dy);
    };
    disc('event', '#dfe8d3', '#8a9a72');
    this.scene(c, t, AT.event);
    label('event', this.test === 'needle' ? 'the needle' : this.test === 'bridge' ? 'the bridge' : 'the snake');
    // The brain
    const seen = this.test === 'needle' ? 0 : t > 0.2 ? 1 : 0;
    disc('brain', seen ? '#f3dcc9' : '#ece6d8', '#b08968');
    c.save();
    c.translate(AT.brain[0], AT.brain[1] + 2);
    c.fillStyle = '#dba58f';
    c.beginPath();
    c.ellipse(-2, -4, 30, 21, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(17, 14, 11, 8, 0, 0, 7);
    c.fillStyle = '#c98d78';
    c.fill();
    c.fillRect(3, 12, 8, 17);
    c.strokeStyle = '#a5654f';
    c.lineWidth = 2;
    for (const [x, y, r] of [[-15, -6, 8], [2, -10, 9], [14, -2, 6], [-6, 6, 7]]) {
      c.beginPath();
      c.arc(x, y, r, 0.4, 3.6);
      c.stroke();
    }
    c.restore();
    label('brain', 'the brain sees it');
    // The body
    const b = on('body');
    disc('body', b ? '#f6d3d3' : '#ece6d8', COL.body);
    this.body(c, b, t, AT.body);
    label('body', b ? 'heart races, sweat' : 'the body', 64);
    if (this.theory === 'schachter') {
      const th = on('thought');
      disc('thought', th ? '#cfe2f5' : '#ece6d8', COL.thought, 40);
      c.fillStyle = COL.thought;
      c.font = `700 ${34}px system-ui, sans-serif`;
      c.fillText(th ? '!' : '?', AT.thought[0], AT.thought[1] + 12);
      c.font = `600 ${fs}px system-ui, sans-serif`;
      if (th) {
        const tw = c.measureText(f.thought).width + 18;
        const tx = Math.min(W - 8 - tw, AT.thought[0] + 50);
        const ty = tall ? AT.thought[1] + 46 : 26;
        c.fillStyle = '#ffffff';
        roundRect(c, tx, ty, tw, fs * 1.9, 9);
        c.fill();
        c.strokeStyle = COL.thought;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = INK;
        c.textAlign = 'left';
        c.fillText(f.thought, tx + 9, ty + fs * 1.28);
        c.textAlign = 'center';
      }
      label('thought', 'a thought', -48);
    }
    // The feeling
    const fe = on('feeling') * f.strength;
    const [fx, fy] = AT.feeling;
    c.setLineDash(fe > 0.05 ? [] : [5, 6]);
    disc('feeling', fe > 0.05 ? withAlpha(COL.feeling, 0.16 + 0.75 * fe) : '#ece6d8', COL.feeling, 46 + 6 * fe);
    c.setLineDash([]);
    c.fillStyle = fe > 0.5 ? '#ffffff' : INK;
    c.font = `700 ${fs * 1.25}px system-ui, sans-serif`;
    c.fillText(fe > 0.05 ? f.word : this.ended ? 'nothing' : '', fx, fy + fs * 0.4);
    c.font = `600 ${fs}px system-ui, sans-serif`;
    label('feeling', 'the feeling', 72);
    // Times
    const x0 = tall ? 84 : 108;
    const wide = W - x0 - 26;
    const max = 2.6;
    const y0 = H - 62;
    c.strokeStyle = '#8d8878';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x0, H - 20);
    c.lineTo(x0 + wide, H - 20);
    c.stroke();
    c.font = `${fs * 0.93}px system-ui, sans-serif`;
    c.fillStyle = '#5b5748';
    for (const s of [0, 1, 2]) {
      const x = x0 + (s / max) * wide;
      c.fillRect(x - 0.75, H - 24, 1.5, 8);
      c.fillText(s === 0 ? '0 s' : `${s} s`, x, H - 4);
    }
    (['body', 'feeling'] as const).forEach((k, i) => {
      const y = y0 + i * 20;
      c.textAlign = 'right';
      c.fillStyle = COL[k];
      c.font = `600 ${fs * 0.95}px system-ui, sans-serif`;
      c.fillText(k, x0 - 10, y + 5);
      const s = f.start[k];
      if (s === undefined || t < s) return;
      c.fillStyle = withAlpha(COL[k], k === 'feeling' ? 0.3 + 0.7 * f.strength : 1);
      const a = x0 + (s / max) * wide;
      c.fillRect(a, y - 6, Math.max(2, (Math.min(t, max) - s) / max) * wide > 0 ? ((Math.min(t, max) - s) / max) * wide : 0, 12);
      c.fillRect(a, y - 6, 3, 12);
    });
    c.textAlign = 'left';
    c.restore();
  }
  private scene(c: CanvasRenderingContext2D, t: number, [x, y]: [number, number]) {
    c.save();
    c.translate(x, y);
    if (this.test === 'needle') {
      c.rotate(-0.7);
      c.fillStyle = '#ffffff';
      c.strokeStyle = INK;
      c.lineWidth = 2.2;
      c.fillRect(-10, -7, 32, 14);
      c.strokeRect(-10, -7, 32, 14);
      c.fillStyle = '#e8a33d';
      c.fillRect(-8 + 2, -5, 22, 10);
      c.beginPath();
      c.moveTo(22, 0);
      c.lineTo(38, 0);
      c.moveTo(-10, 0);
      c.lineTo(-26, 0);
      c.moveTo(-26, -8);
      c.lineTo(-26, 8);
      c.stroke();
    } else if (this.test === 'bridge') {
      const s = Math.sin(t * 9) * (t > 0 ? 2.5 : 0);
      c.strokeStyle = '#6a4b32';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(-40, -4);
      c.quadraticCurveTo(0, 20 + s, 40, -4);
      c.moveTo(-41, -20);
      c.quadraticCurveTo(0, 4 + s, 41, -20);
      c.stroke();
      c.lineWidth = 1.6;
      for (let i = -3; i <= 3; i++) {
        const u = i / 3.6;
        const d = (1 - u * u) * 12;
        c.beginPath();
        c.moveTo(i * 11, -4 + d + s * (1 - u * u) * 0.5);
        c.lineTo(i * 11, -20 + d + s * (1 - u * u) * 0.5);
        c.stroke();
      }
      for (const [px, col] of [[-9, '#3d7fc1'], [10, '#d1495b']] as const) {
        c.fillStyle = col;
        c.fillRect(px - 4, -13 + s, 8, 18);
        c.beginPath();
        c.arc(px, -18 + s, 5, 0, 7);
        c.fillStyle = '#b17c56';
        c.fill();
      }
    } else {
      c.strokeStyle = '#4c6b2f';
      c.lineWidth = 9;
      c.lineJoin = 'round';
      c.beginPath();
      const wave = t > 0 && t < 3 ? t * 5 : 0;
      for (let i = 0; i <= 30; i++) {
        const q = i / 30;
        const px = -28 + q * 48;
        const py = 6 + Math.sin(q * 9 + wave) * 11 * (1 - q * 0.5) - q * 8;
        if (i) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
      const hy = 6 + Math.sin(9 + wave) * 5.5 - 8;
      c.fillStyle = '#4c6b2f';
      c.beginPath();
      c.ellipse(25, hy, 11, 7.5, 0, 0, 7);
      c.fill();
      c.fillStyle = '#ffd84d';
      c.beginPath();
      c.arc(28, hy - 2.5, 2.3, 0, 7);
      c.fill();
      c.strokeStyle = '#d1495b';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(36, hy + 1);
      c.lineTo(42, hy - 1);
      c.moveTo(36, hy + 1);
      c.lineTo(42, hy + 4);
      c.stroke();
    }
    c.restore();
  }
  private body(c: CanvasRenderingContext2D, on: number, t: number, [x, y]: [number, number]) {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#8b98ad';
    c.beginPath();
    c.arc(0, -25, 9, 0, 7);
    c.fill();
    roundRect(c, -15, -14, 30, 36, 10);
    c.fill();
    const beat = 1 + (on ? 0.28 : 0.1) * Math.max(0, Math.sin(t * (on ? 26 : 9)));
    c.translate(3, 0);
    c.scale(beat, beat);
    c.fillStyle = on ? '#e0253c' : '#b65a66';
    c.beginPath();
    c.moveTo(0, 7);
    c.bezierCurveTo(-11, -1, -7, -10, 0, -4);
    c.bezierCurveTo(7, -10, 11, -1, 0, 7);
    c.fill();
    c.restore();
    if (!on) return;
    c.fillStyle = '#56a5dc';
    for (const [dx, dy] of [[-16, -28], [17, -20], [-22, -8]]) {
      c.beginPath();
      c.arc(x + dx, y + dy + 2, 3, 0, 7);
      c.fill();
    }
  }
}

if (!customElements.get('nc-three-theories')) customElements.define('nc-three-theories', ThreeTheoriesElement);
