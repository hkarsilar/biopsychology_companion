import { fmt, SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { answers, average, CHANNELS, gain, seen, STARTS, vote } from './model';

/**
 * <nc-tilt>: what is upright? The student measures it, looks at tilted stripes for a while, and measures again.
 *
 * Attributes: preset (start | left | far | cells), side (15 | -15 | 60), lab-href.
 */
interface Preset {
  tilt: number;
  /** Skip the experiment and show the cells after 40 seconds */
  cells?: boolean;
}
export const TILT_PRESETS: Record<string, Preset> = {
  start: { tilt: 15 },
  left: { tilt: -15 },
  far: { tilt: 60 },
  cells: { tilt: 15, cells: true },
};
type Phase = 'ready' | 'before' | 'stare' | 'test' | 'done';
const STARE = 40;
const TOP_UP = 6;

export class TiltElement extends SimElement {
  private tilt = 15;
  private phase: Phase = 'ready';
  private line = 0;
  private n = 0;
  private left = 0;
  private stared = 0;
  private first: number[] = [];
  private second: number[] = [];
  private model = false;
  private drift = 0;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; margin-top: 0.8rem; align-items: start; } .c-eye { aspect-ratio: 1; touch-action: none; cursor: ew-resize; } .c-cells { aspect-ratio: 1.35; } .turn { display: grid; grid-template-columns: 1fr 1.6fr 1fr; gap: 0.5rem; margin-top: 0.6rem; } .turn button { min-height: 3.1rem; font-size: 1.05em; } .turn[hidden] { display: none; } .say { min-height: 7.6em; margin: 0 0 0.8rem; } .res { width: 100%; border-collapse: collapse; margin-top: 0.8rem; font-size: 0.92em; } .res td, .res th { text-align: left; padding: 0.3rem 0.4rem; border-top: 1px solid var(--border); font-weight: 400; } .res td:last-child { font-family: var(--font-mono); white-space: nowrap; }
        .go { min-height: 3.1rem; margin-top: 0.6rem; width: 100%; font-size: 1.05em; }
        @container (max-width: 700px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Tired of tilting', 'Measure what is upright for you, before and after.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('tilt', 'The stripes', [['15', 'Stripes tilted to the right'], ['-15', 'Tilted to the left'], ['60', 'Tilted a lot']])}
        <div class="two">
          <div><canvas class="c-eye" tabindex="0" role="application"></canvas>
            <div class="turn"><button type="button" class="ccw" aria-label="Turn left">↺</button><button type="button" class="ok primary">Now it is upright</button><button type="button" class="cw" aria-label="Turn right">↻</button></div>
            <button type="button" class="go primary">Start</button></div>
          <div><div class="caption say" aria-live="polite"></div>
            <canvas class="c-cells" role="img"></canvas><figcaption>Your orientation cells and how much each group answers to an upright line. The small arrow is where they vote. (It is moved three times as far as in reality, so that you can see it.)</figcaption>
            <table class="res"><tbody><tr><th scope="row">Upright for you, before</th><td class="r1">–</td></tr><tr><th scope="row">Upright for you, after</th><td class="r2">–</td></tr><tr><th scope="row">Your aftereffect</th><td class="r3">–</td></tr></tbody></table></div>
        </div>
        ${footer([['←→', 'turn the line'], ['Enter', 'it is upright'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('tilt', (v) => {
      this.tilt = Number(v);
      this.begin('ready');
    });
    this.on('.ccw', 'click', () => this.turn(-0.5));
    this.on('.cw', 'click', () => this.turn(0.5));
    this.on('.ok', 'click', () => this.accept());
    this.on('.go', 'click', () => this.go());
    this.on('.png', 'click', () => this.savePng([this.$('.c-cells') as HTMLCanvasElement], 'My tilt aftereffect', 'tilt.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.entries(TILT_PRESETS).find(([, p]) => p.tilt === this.tilt)?.[0] }));
    const cv = this.$('.c-eye') as HTMLCanvasElement;
    let last: number | null = null;
    cv.addEventListener('pointerdown', (e) => {
      last = e.clientX;
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (last === null) return;
      this.turn((e.clientX - last) * 0.05);
      last = e.clientX;
    });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (last = null));
    cv.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') this.turn(-0.5);
      else if (e.key === 'ArrowRight') this.turn(0.5);
      else if (e.key === 'Enter') this.phase === 'before' || this.phase === 'test' ? this.accept() : this.go();
      else return;
      e.preventDefault();
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = TILT_PRESETS[name] ?? TILT_PRESETS.start;
    this.tilt = p.tilt;
    this.begin('ready');
    this.model = !!p.cells;
    if (this.model) this.stared = STARE;
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}

  private begin(p: Phase) {
    this.phase = p;
    if (p === 'ready') {
      this.first = [];
      this.second = [];
      this.stared = 0;
      this.model = false;
    }
    if (p === 'before' || p === 'test') {
      this.n = p === 'before' ? this.first.length : this.second.length;
      this.line = STARTS[this.n] * (p === 'test' ? -1 : 1);
    }
    if (p === 'stare') this.left = this.second.length ? TOP_UP : STARE;
    if (p === 'stare') this.play();
    else this.pause();
    this.sync();
  }
  private go() {
    if (this.phase === 'ready') this.begin('before');
    else if (this.phase === 'done') {
      this.begin('ready');
      this.begin('before');
    } else if (this.phase === 'stare') this.begin('test');
  }
  private turn(d: number) {
    if (this.phase !== 'before' && this.phase !== 'test') return;
    this.line = Math.max(-20, Math.min(20, this.line + d));
    this.render();
  }
  private accept() {
    if (this.phase === 'before') {
      this.first.push(this.line);
      this.begin(this.first.length < STARTS.length ? 'before' : 'stare');
    } else if (this.phase === 'test') {
      this.second.push(this.line);
      this.begin(this.second.length < STARTS.length ? 'stare' : 'done');
    }
  }
  protected tick(dt: number): void {
    if (this.phase !== 'stare') return this.pause();
    this.left -= dt;
    this.stared = Math.min(STARE, this.stared + dt);
    // The stripes change places once per second, so that no afterimage can form
    this.drift += dt;
    if (this.left <= 0) this.begin('test');
    else this.text('.go', `Look along the small bar. ${Math.ceil(this.left)} s`);
  }

  private sync() {
    const { phase, tilt } = this;
    const way = tilt > 0 ? 'right' : 'left';
    this.setRadio('tilt', String(tilt));
    const testing = phase === 'before' || phase === 'test';
    this.$('.turn').hidden = !testing;
    this.$('.go').hidden = testing;
    if (phase !== 'stare') this.text('.go', phase === 'done' ? 'Do it again' : 'Start');
    const [a, b] = [average(this.first), average(this.second)];
    const deg = (v: number) => (Math.abs(v) < 0.05 ? '0.0°' : `${fmt(Math.abs(v))}° ${v > 0 ? 'right' : 'left'}`);
    this.text('.r1', this.first.length ? deg(a) : '–');
    this.text('.r2', this.second.length ? deg(b) : '–');
    this.text('.r3', phase === 'done' ? deg(b - a) : '–');
    const toward = (b - a) * Math.sign(tilt);
    let s = '';
    if (this.model) s = `<strong>After ${STARE} seconds.</strong> The cells that like stripes tilted to the ${way} are tired. An upright line comes, and they answer less than their partners on the other side. The vote of all cells is no longer at zero, but ${deg(seen(0, tilt, STARE)).replace(' ', ' to the ')}.`;
    else if (phase === 'ready') s = 'First you put a line upright, four times. Then you look at tilted stripes for 40 seconds. Then you do it again. <strong>Keep your head straight</strong>, and do not compare the line with the edge of the screen. Trust your feeling.';
    else if (phase === 'before') s = `<strong>Line ${this.n + 1} of 4.</strong> Turn it until it looks upright. Use the arrows, drag the picture, or use the arrow keys.`;
    else if (phase === 'stare') s = `<strong>Let your eyes wander up and down the small bar in the middle.</strong> ${this.second.length ? 'Only a few seconds, to refresh it.' : `${STARE} seconds. Meanwhile, look at the graph: these cells are getting tired.`}`;
    else if (phase === 'test') s = `<strong>Quickly now: line ${this.n + 1} of 4.</strong> When does it look upright? The effect fades within seconds.`;
    else if (Math.abs(tilt) > 45) s = `<strong>${Math.abs(b - a) < 1 ? 'Hardly any change.' : `${deg(b - a)}.`}</strong> The tired cells do not care much about upright lines anyway, so the vote stays where it was. With such a large angle, some people even see a small effect in the other direction.`;
    else if (toward > 0.6) s = `<strong>A line has to lean ${fmt(toward)}° to the ${way} now, so that it looks upright to you.</strong> So a line that is really upright looks tilted to the ${tilt > 0 ? 'left' : 'right'}, away from the stripes. Most people get 1 to 4 degrees.`;
    else s = `<strong>No clear effect this time (${deg(b - a)}).</strong> It is small and fades quickly. Try it again: keep your eyes on the bar for the whole time, and answer fast.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-eye').setAttribute('aria-label', testing ? 'A line. Left and right arrow keys turn it, Enter says that it is upright.' : phase === 'stare' ? `Stripes tilted ${Math.abs(tilt)} degrees to the ${way}.` : 'An upright bar.');
    this.$('.c-cells').setAttribute('aria-label', `Answers of 18 groups of cells to an upright line. The vote is at ${deg(seen(0, tilt, this.stared))}.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-eye') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#7f7f7f';
    c.fillRect(0, 0, w, w);
    c.save();
    c.beginPath();
    c.arc(w / 2, w / 2, w * 0.44, 0, 7);
    c.clip();
    c.translate(w / 2, w / 2);
    const stare = this.phase === 'stare';
    const testing = this.phase === 'before' || this.phase === 'test';
    if (stare || (this.phase === 'ready' && !this.model)) {
      c.save();
      c.rotate((this.tilt * Math.PI) / 180);
      const p = w / 11;
      const flip = Math.floor(this.drift) % 2;
      c.globalAlpha = stare ? 1 : 0.4;
      for (let x = -14; x <= 14; x++) {
        c.fillStyle = (x + 20 + flip) % 2 ? '#f2f2f2' : '#121212';
        c.fillRect((x * p) / 2, -w, p / 2 + 0.5, w * 2);
      }
      c.restore();
      // The bar to look along
      c.fillStyle = '#7f7f7f';
      c.fillRect(-w * 0.035, -w * 0.13, w * 0.07, w * 0.26);
      c.fillStyle = '#d3245f';
      c.fillRect(-w * 0.006, -w * 0.11, w * 0.012, w * 0.22);
    }
    if (testing || this.model || this.phase === 'done') {
      c.rotate(((testing ? this.line : 0) * Math.PI) / 180);
      const p = w / 11;
      for (let i = -1; i <= 1; i++) {
        c.fillStyle = i ? '#121212' : '#f2f2f2';
        c.fillRect((i * p) / 2 - p / 4, -w * 0.26, p / 2, w * 0.52);
      }
    }
    c.restore();
    this.drawCells();
  }
  private drawCells() {
    const cv = this.$('.c-cells') as HTMLCanvasElement;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', a: '--excite', b: '--accent', line: '--border-strong' });
    c.clearRect(0, 0, w, h);
    const fresh = answers(0);
    const now = answers(0, this.tilt, this.stared);
    const pad = 14;
    const bw = (w - 2 * pad) / CHANNELS.length;
    const base = h - 46;
    const top = 40;
    CHANNELS.forEach((ch, i) => {
      const x = pad + i * bw;
      const g = gain(ch, this.tilt, this.stared);
      const H = (v: number) => v * (base - top);
      c.strokeStyle = pal.muted;
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.strokeRect(x + 2.5, base - H(fresh[i]), bw - 5, H(fresh[i]));
      c.setLineDash([]);
      c.fillStyle = g < 0.9 ? pal.a : pal.b;
      c.fillRect(x + 2, base - H(now[i]), bw - 4, H(now[i]));
      // The favourite line of this group
      c.save();
      c.translate(x + bw / 2, base + 14);
      c.rotate((ch * Math.PI) / 180);
      c.strokeStyle = g < 0.9 ? pal.a : pal.text;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(0, -7);
      c.lineTo(0, 7);
      c.stroke();
      c.restore();
    });
    c.strokeStyle = pal.line;
    c.beginPath();
    c.moveTo(pad, base);
    c.lineTo(w - pad, base);
    c.stroke();
    const at = (deg: number) => pad + ((deg + 90) / 180) * (w - 2 * pad) + bw / 2;
    const v = vote(now);
    c.font = '600 12px system-ui, sans-serif';
    c.textAlign = 'center';
    c.strokeStyle = withAlpha(pal.text, 0.45);
    c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(at(0), 26);
    c.lineTo(at(0), base);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = pal.text;
    const vx = at(v * 3);
    c.beginPath();
    c.moveTo(vx - 7, 20);
    c.lineTo(vx + 7, 20);
    c.lineTo(vx, 31);
    c.fill();
    c.fillText(`the vote: ${Math.abs(v) < 0.05 ? 'upright' : `${fmt(Math.abs(v))}° ${v > 0 ? 'to the right' : 'to the left'}`}`, w / 2, 13);
    c.fillStyle = pal.muted;
    c.fillText('what each group likes best', w / 2, h - 8);
  }
}

if (!customElements.get('nc-tilt')) customElements.define('nc-tilt', TiltElement);
