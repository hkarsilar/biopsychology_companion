import { SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { capyHead } from '../shared/capy-head';
import { DIRECTIONS, edges, middle, outline, size, typical, type P } from './model';

/**
 * <nc-blind-spot>: the student maps their own blind spot with one button, then puts things into it.
 *
 * Attributes: preset (start | head | line | dots), eye (right | left), show, lab-href.
 */

type Show = 'outline' | 'head' | 'line' | 'dots';
type Phase = 'idle' | 'out' | 'in' | 'map' | 'done';
export const SPOT_PRESETS: Record<string, { show: Show; ready: boolean }> = {
  start: { show: 'outline', ready: false },
  head: { show: 'head', ready: true },
  line: { show: 'line', ready: true },
  dots: { show: 'dots', ready: true },
};
/** Everything is measured in widths of the picture */
const FROM = 0.09;
const FAST = 0.105;
const SLOW = 0.05;

export class BlindSpotElement extends SimElement {
  private eye: 'right' | 'left' = 'right';
  private phase: Phase = 'idle';
  private show: Show = 'outline';
  private mine: P[] | null = null;
  private measured = false;
  /** Key presses of the two sweeps */
  private marks: number[] = [];
  private radii: number[] = [];
  private late = 0;
  private centre: P = [0, 0];
  private at = 0;
  private hint = '';

  protected build(): void {
    this.html(`
      <style>
        .c-main { aspect-ratio: 2; cursor: pointer; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin: 0.8rem 0; } .go { min-height: 3.2rem; padding: 0 1.6rem; font-size: 1.1em; min-width: 11rem; } .say { min-height: 6.6em; margin: 0.8rem 0 0; } h4 { margin: 0.8rem 0 0.3rem; font-size: 0.95em; }
      </style>
      <div class="sim" part="sim">
        ${head('Your blind spot', 'Not a picture of one. Yours.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('eye', 'Which eye is open?', [['right', 'Right eye open, left eye covered'], ['left', 'Left eye open, right eye covered']])}
        <div class="caption say" aria-live="polite" style="margin-bottom:0.8rem"></div>
        <canvas class="c-main" role="img"></canvas>
        <div class="bar"><button type="button" class="go primary">Start</button><button type="button" class="typ">Show me a typical one instead</button></div>
        <div class="after" hidden><h4>Now put something into it</h4>${seg('show', 'What lies in the blind spot?', [['outline', 'Only the outline'], ['head', 'The head of a friend'], ['line', 'A gap in a line'], ['dots', 'A hole in a pattern']])}</div>
        ${footer([['R', 'start again']], { png: true, link: false })}
      </div>`);
    this.wireTransport();
    this.onRadio('eye', (v) => {
      this.eye = v as 'right' | 'left';
      this.begin('idle');
      this.mine = null;
      this.sync();
    });
    this.onRadio('show', (v) => ((this.show = v as Show), this.sync()));
    this.on('.go', 'click', () => this.press());
    this.on('.c-main', 'click', () => {
      if (this.phase !== 'done') this.press();
    });
    this.on('.typ', 'click', () => this.useTypical());
    this.on('.png', 'click', () => this.savePng([this.$('.c-main') as HTMLCanvasElement], this.measured ? 'My blind spot' : 'A typical blind spot', 'blind-spot.png'));
    if (this.getAttribute('eye') === 'left') this.eye = 'left';
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  private get side(): 1 | -1 {
    return this.eye === 'right' ? 1 : -1;
  }
  private useTypical() {
    this.mine = typical(0.55 / 15.5, this.side);
    this.measured = false;
    this.begin('done');
  }
  applyPreset(name: string): void {
    const p = SPOT_PRESETS[name] ?? SPOT_PRESETS.start;
    this.show = p.show;
    if (p.ready) {
      if (this.mine) this.begin('done');
      else this.useTypical();
    } else {
      this.mine = null;
      this.begin('idle');
    }
  }
  reset(): void {
    this.mine = null;
    this.show = 'outline';
    this.begin('idle');
  }
  stepOnce(): void {}

  private begin(p: Phase) {
    this.phase = p;
    this.hint = '';
    if (p === 'out') this.marks = [];
    this.at = p === 'out' ? 0.12 : p === 'in' ? 0.89 : 0;
    if (p === 'map') this.radii = [];
    if (p === 'idle' || p === 'done') this.pause();
    else this.play();
    this.sync();
  }

  /** The one button */
  private press() {
    const { phase } = this;
    if (phase === 'idle' || phase === 'done') return this.begin('out');
    if (phase === 'out' || phase === 'in') {
      this.marks.push(this.at);
      if (this.marks.length === 2) this.begin('in');
      else if (this.marks.length === 4) {
        const [a, b, c, d] = this.marks;
        const e = edges(a, b, c, d);
        this.late = Math.max(0, e.late);
        this.centre = [this.side * ((e.near + e.far) / 2), 0.02];
        if (e.far - e.near < 0.02) {
          this.begin('idle');
          this.hint = 'That did not work. Perhaps your eye followed the dot. Hold on to the cross, and try once more.';
          return this.sync();
        }
        this.begin('map');
      } else this.sync();
      return;
    }
    this.radii.push(this.at);
    this.at = 0;
    if (this.radii.length === DIRECTIONS) {
      this.mine = outline(this.centre, this.radii, (this.late * SLOW) / FAST);
      this.measured = true;
      this.begin('done');
      this.announce(this.$('.say').textContent ?? '', true);
    } else this.sync();
  }

  protected tick(dt: number): void {
    if (this.phase === 'map') {
      this.at += dt * SLOW;
      if (this.at > 0.3) this.at = 0;
    } else {
      this.at += dt * FAST * (this.phase === 'out' ? 1 : -1);
      if (this.at > 0.9 || this.at < 0.12) {
        const back = this.phase;
        this.marks = back === 'out' ? [] : this.marks.slice(0, 2);
        this.at = back === 'out' ? 0.12 : 0.89;
        this.hint = 'It never disappeared? Then come closer. Check that the right eye is covered, and look only at the cross.';
        this.sync();
      }
    }
  }

  private sync() {
    this.setRadio('eye', this.eye);
    this.setRadio('show', this.show);
    const { phase } = this;
    const n = this.marks.length % 2;
    this.text('.go', phase === 'idle' ? 'Start' : phase === 'done' ? 'Measure again' : phase === 'map' ? 'I see it!' : n ? 'It is back!' : 'It is gone!');
    this.$('.after').hidden = phase !== 'done';
    (this.$('.typ') as HTMLElement).hidden = phase !== 'idle';
    const cover = this.eye === 'right' ? 'left' : 'right';
    let s = '';
    if (phase === 'idle') s = `<strong>Cover your ${cover} eye.</strong> Sit so that your head is about twice as far away as the picture is wide (on a phone: very close, and turn it sideways). Look at the cross, and only at the cross. A dot will wander outwards. Press as soon as it disappears, and again when it comes back.`;
    if (phase === 'out') s = `<strong>Look at the cross.</strong> ${n ? 'Now it is gone. Wait until it comes back, and press.' : 'Press when the dot disappears.'}`;
    if (phase === 'in') s = `<strong>The same, the other way round.</strong> ${n ? 'Press when it comes back.' : 'The dot comes from outside now. Press when it disappears.'} (Your finger is always a little late. This way, the two delays cancel.)`;
    if (phase === 'map') s = `<strong>Direction ${this.radii.length + 1} of ${DIRECTIONS}.</strong> Now the dot starts inside your blind spot and crawls out. Keep looking at the cross. Press as soon as you see something.`;
    if (phase === 'done' && this.mine) {
      const z = size(this.mine);
      const r = (v: number) => v.toFixed(1);
      const odd = this.measured && (z.w < 2 || z.w > 12 || z.h > 16);
      const what = this.measured ? 'Your blind spot' : 'A typical blind spot';
      const look = `Cover your ${cover} eye and look at the cross. If it does not work, move your head slowly closer or farther away.`;
      if (this.show === 'outline') s = `<strong>${what} is ${r(z.w)}° wide and ${r(z.h)}° high.</strong> About ${Math.round(z.moons / 10) * 10} full moons would fit into it. ${odd ? 'That is unusual. Perhaps your eye moved. Try again?' : this.measured ? `Your finger was ${r(this.late / FAST)} seconds late, and we have taken that out.` : 'The dotted line is the one of an average eye.'} So why did you never notice it?`;
      if (this.show === 'head') s = `<strong>Your friend has no head.</strong> ${look} What do you see where the head was? Black? Nothing?`;
      if (this.show === 'line') s = `<strong>A line with a gap.</strong> ${look} Is the line broken?`;
      if (this.show === 'dots') s = `<strong>A pattern with a hole.</strong> ${look} Where did the hole go? Your brain has filled it with what is around it.`;
    }
    if (this.hint) s = `<strong>${this.hint}</strong>`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-main').setAttribute('aria-label', phase === 'done' ? `A cross, and ${{ outline: 'the outline of the blind spot', head: 'a friend whose head lies in the blind spot', line: 'a line with a gap in the blind spot', dots: 'a pattern of dots with a hole in the blind spot' }[this.show]}.` : 'A cross and a wandering dot.');
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', accent: '--accent' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#f4f1ea';
    c.fillRect(0, 0, w, h);
    const s = this.side;
    const ox = s > 0 ? FROM * w : (1 - FROM) * w;
    const oy = h * 0.46;
    const X = (x: number) => ox + x * w;
    const Y = (y: number) => oy + y * w;
    if (this.phase === 'done' && this.mine) this.paintAfter(c, w, h, X, Y, pal.accent);
    // The cross
    c.strokeStyle = '#1b2233';
    c.lineWidth = Math.max(2.5, w * 0.004);
    const q = w * 0.014;
    c.beginPath();
    c.moveTo(ox - q, oy);
    c.lineTo(ox + q, oy);
    c.moveTo(ox, oy - q);
    c.lineTo(ox, oy + q);
    c.stroke();
    if (this.phase === 'idle' || this.phase === 'done') return;
    let x = s * this.at;
    let y = 0.02;
    if (this.phase === 'map') {
      const a = (this.radii.length / DIRECTIONS) * Math.PI * 2;
      x = this.centre[0] + Math.cos(a) * this.at;
      y = this.centre[1] + Math.sin(a) * this.at;
    }
    c.fillStyle = '#c2185b';
    c.beginPath();
    c.arc(X(x), Y(y), w * (this.phase === 'map' ? 0.0065 : 0.0095), 0, 7);
    c.fill();
  }

  private paintAfter(c: CanvasRenderingContext2D, w: number, h: number, X: (x: number) => number, Y: (y: number) => number, accent: string) {
    const p = this.mine!;
    const m = middle(p);
    const xs = p.map((q) => q[0]);
    const ys = p.map((q) => q[1]);
    const rx = ((Math.max(...xs) - Math.min(...xs)) / 2) * w;
    const ry = ((Math.max(...ys) - Math.min(...ys)) / 2) * w;
    const mx = X(m[0]);
    const my = Y(m[1]);
    const safe = Math.min(rx, ry);
    if (this.show === 'outline') {
      const loop = (q: P[]) => {
        c.beginPath();
        q.forEach((_, i) => {
          const a = q[i];
          const b = q[(i + 1) % q.length];
          const mid: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (!i) {
            const z = q[q.length - 1];
            c.moveTo(X((z[0] + a[0]) / 2), Y((z[1] + a[1]) / 2));
          }
          c.quadraticCurveTo(X(a[0]), Y(a[1]), X(mid[0]), Y(mid[1]));
        });
        c.closePath();
      };
      loop(p);
      c.fillStyle = '#1b2233';
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 2;
      for (const q of p) {
        c.beginPath();
        c.arc(X(q[0]), Y(q[1]), 4, 0, 7);
        c.fillStyle = '#c2185b';
        c.fill();
      }
      if (this.measured) {
        loop(typical(Math.abs(m[0]) / 15.5, this.side));
        c.setLineDash([5, 5]);
        c.strokeStyle = '#6b46d9';
        c.stroke();
        c.setLineDash([]);
      }
      // One full moon, for comparison
      const deg = (Math.abs(m[0]) * w) / 15.5;
      c.fillStyle = '#ffd98a';
      c.beginPath();
      c.arc(mx, my, 0.26 * deg, 0, 7);
      c.fill();
      c.fillStyle = '#1b2233';
      c.font = `600 ${Math.max(11, w * 0.016)}px sans-serif`;
      c.textAlign = 'center';
      c.fillText('the full moon, for comparison: the small dot in the middle', Math.min(w - 210, Math.max(210, mx - this.side * w * 0.1)), h - 14);
    } else if (this.show === 'head') {
      c.fillStyle = '#4b6ea8';
      c.beginPath();
      c.roundRect(mx - safe * 1.5, my + safe * 1.12, safe * 3, h, safe * 1.1);
      c.fill();
      c.fillStyle = '#e9edf5';
      for (let i = 0; i < 9; i++) c.fillRect(mx - safe * 1.5, my + safe * (1.9 + i * 0.7), safe * 3, safe * 0.2);
      capyHead(c, mx, my, safe * 1.45, 'calm');
    } else if (this.show === 'line') {
      c.fillStyle = '#c2185b';
      const t = safe * 0.42;
      c.fillRect(mx - t / 2, 0, t, my - ry * 0.72);
      c.fillRect(mx - t / 2, my + ry * 0.72, t, h);
    } else {
      const r = rng(12);
      const step = w * 0.026;
      const cols = ['#2f6f9f', '#c2185b', '#e0901f'];
      for (let y = step / 2; y < h; y += step)
        for (let x = step / 2; x < w; x += step) {
          const px = x + (r() - 0.5) * step * 0.5;
          const py = y + (r() - 0.5) * step * 0.5;
          const col = cols[Math.floor(r() * 3)];
          if (Math.hypot((px - mx) / rx, (py - my) / ry) < 0.92 || Math.hypot(px - X(0), py - Y(0)) < w * 0.03) continue;
          c.fillStyle = col;
          c.beginPath();
          c.arc(px, py, step * 0.27, 0, 7);
          c.fill();
        }
    }
  }
}

if (!customElements.get('nc-blind-spot')) customElements.define('nc-blind-spot', BlindSpotElement);
