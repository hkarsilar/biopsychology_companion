import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { drawHand } from '../shared/hand';
import { Belief, GAP, LONG, type Lies } from './model';

/**
 * <nc-rubber-hand>: two brushes, one hidden hand and one of rubber. When does the brain take the wrong one? And a hammer.
 *
 * Attributes: preset (start | late | turned | block), lab-href.
 */
export const RUBBER_PRESETS: Record<string, { delay: number; lies: Lies }> = {
  start: { delay: 0, lies: 'like' },
  late: { delay: 700, lies: 'like' },
  turned: { delay: 0, lies: 'turned' },
  block: { delay: 0, lies: 'block' },
};
const [W, H] = [640, 350];
const [HX, RX, HY] = [150, 390, 190];
const BEAT = 1.15;

export class RubberHandElement extends SimElement {
  private b = new Belief();
  private delay = 0;
  private lies: Lies = 'like';
  private log: [number, number][] = [];
  private clock = 0;
  private hammer = -1;
  private hit: { jump: number; own: number } | null = null;
  private rows: string[] = [];

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 0.9rem; } .c-table { aspect-ratio: ${W} / ${H}; border-radius: 12px; } .c-own { height: 170px; border-radius: 12px; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin: 0.6rem 0 0; } .say { min-height: 6.2em; } table { width: 100%; border-collapse: collapse; font-size: 0.88em; margin-top: 0.7rem; } th, td { text-align: left; padding: 0.25rem 0.4rem; border-bottom: 1px solid var(--border); font-weight: 400; } thead th { color: var(--text-muted); }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The rubber hand', 'You see one hand and feel another.', transport({ reset: 'Take a break and start again', speeds: [['1', 'real time'], ['4', '4 times faster'], ['10', '10 times faster']], extra: '<button type="button" class="hit">The hammer!</button>' }))}
        <div class="two"><div><canvas class="c-table" role="img"></canvas>
          <div class="bar">${seg('lies', 'What lies on the table?', [['like', 'A rubber hand'], ['turned', 'The same, turned round'], ['block', 'A block of wood']])}</div>
          ${slider('delay', 'The second brush comes later by', 0, 1000, 50)}
        </div><div>
          <div class="caption say" aria-live="polite"></div>
          <canvas class="c-own" role="img"></canvas>
          <table><thead><tr><th scope="col">What you tried</th><th scope="col">“It is mine”</th><th scope="col">Fright</th></tr></thead><tbody></tbody></table>
        </div></div>
        ${footer([['Space', 'play or pause'], ['H', 'the hammer'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ h: () => this.strike() });
    (this.$('.speed') as HTMLSelectElement).value = '4';
    this.on('.hit', 'click', () => this.strike());
    this.onRange('delay', (v) => {
      this.delay = v;
      this.sync();
    });
    this.onRadio('lies', (v) => {
      this.lies = v as Lies;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-table') as HTMLCanvasElement, this.$('.c-own') as HTMLCanvasElement], 'The rubber hand', 'rubber-hand.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(RUBBER_PRESETS).find((k) => RUBBER_PRESETS[k].lies === this.lies && RUBBER_PRESETS[k].delay >= 500 === this.delay >= 250) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = RUBBER_PRESETS[name] ?? RUBBER_PRESETS.start;
    this.delay = p.delay;
    this.lies = p.lies;
    this.rows = [];
    this.reset();
  }
  reset(): void {
    this.pause();
    this.b = new Belief();
    this.log = [];
    this.clock = 0;
    this.hammer = -1;
    this.hit = null;
    this.sync();
  }
  stepOnce(): void {}
  private strike() {
    if (this.hammer >= 0) return;
    this.hammer = 0;
    this.hit = null;
    this.play();
  }
  play(): void {
    if (this.b.t >= LONG && this.hammer < 0) this.reset();
    super.play();
  }
  protected onPlayState(): void {
    super.onPlayState();
    if (this.root.querySelector('.say')) this.sync();
  }
  protected tick(dt: number): void {
    if (this.hammer >= 0) {
      const old = this.hammer;
      this.hammer += dt;
      if (old < 0.55 && this.hammer >= 0.55) {
        const own = this.b.own;
        this.hit = { jump: this.b.scare(), own: this.b.answer };
        const what = `${this.lies === 'like' ? 'Rubber hand' : this.lies === 'turned' ? 'Turned round' : 'Block of wood'}, ${this.delay ? `${this.delay} ms late` : 'together'}, ${this.b.t.toFixed(0)} s`;
        this.rows.unshift(`<tr><td>${what}</td><td>${sign(this.b.answer)}</td><td>${own > 0.6 ? 'big' : own > 0.25 ? 'some' : 'small'}</td></tr>`);
        this.rows = this.rows.slice(0, 4);
        this.sync();
      }
      if (this.hammer > 2.6) {
        this.pause();
        this.hammer = -1;
        this.b = new Belief();
        this.log = [];
        this.sync();
      }
      return;
    }
    this.clock += dt;
    const speed = Number((this.$('.speed') as HTMLSelectElement).value);
    const before = this.b.t;
    this.b.step(dt * speed, this.delay / 1000, this.lies, true);
    if (!this.log.length || Math.floor(before * 2) !== Math.floor(this.b.t * 2)) this.log.push([this.b.t, this.b.answer]);
    if (Math.floor(before / 6) !== Math.floor(this.b.t / 6)) this.tell();
    if (this.b.t >= LONG) this.pause();
  }

  private words(): string {
    const a = this.b.answer;
    const t = this.b.t;
    if (this.hit) return this.hit.jump > 0.6 ? '<strong>You jump!</strong> Your hand sweats, and you pull it back. The hammer has hit a piece of rubber, and your real hand was never in danger.' : this.hit.jump > 0.35 ? '<strong>A small fright.</strong> You were not sure whose hand it was.' : '<strong>Hardly any fright.</strong> Somebody has hit a thing on the table. That is all.';
    if (t < 1) {
      if (this.lies === 'block') return '<strong>A block of wood lies on the table.</strong> The brushes move together. Will your brain also take a block of wood?';
      if (this.lies === 'turned') return '<strong>The rubber hand points at you.</strong> No arm of yours could come from there. Press Play.';
      return `<strong>Your right hand lies behind the board.</strong> In front of you lies a hand of rubber. ${this.delay ? 'Two brushes stroke them, but one is late.' : 'Two brushes stroke both at the same moment.'} You look at the rubber one. Press Play.`;
    }
    const far = this.b.drift > 1.5 ? ` With closed eyes, you would now point ${this.b.drift.toFixed(0)} cm beside your real hand.` : '';
    if (a > 1) return `<strong>“This is my hand.”</strong> You feel the brush where you see it, on the rubber.${far} ${t > 30 ? 'Now take the hammer.' : ''}`;
    if (a > -0.6) return `<strong>Something strange begins.</strong> The touch seems to come from the hand that you see.${far}`;
    if (t > 25) return `<strong>Nothing happens.</strong> ${this.lies === 'block' ? 'A block does not look like a hand. The strokes alone are not enough.' : this.lies === 'turned' ? 'The strokes fit, but the position does not. This cannot be your arm.' : 'You feel the stroke, and you see it at another moment. So these must be two different hands.'}`;
    return '<strong>You feel one brush and see another.</strong> Your brain is asking: is this one hand or two?';
  }
  private tell() {
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
  }
  private sync() {
    this.setRadio('lies', this.lies);
    this.setRange('delay', this.delay, this.delay ? `${this.delay} ms` : 'together');
    const body = this.rows.join('') || '<tr><td colspan="3">Play for a while, and then take the hammer.</td></tr>';
    if (this.$('tbody').innerHTML !== body) this.$('tbody').innerHTML = body;
    this.tell();
    this.$('.c-table').setAttribute('aria-label', `A table from above. Behind a board on the left is the real right hand. In front of the person lies ${this.lies === 'like' ? 'a rubber hand' : this.lies === 'turned' ? 'a rubber hand that points at the person' : 'a block of wood'}. One brush on each.`);
    this.$('.c-own').setAttribute('aria-label', `Answer to the sentence: it felt as if the rubber hand were my hand. Now ${sign(this.b.answer)} on a scale from minus 3 to plus 3, after ${this.b.t.toFixed(0)} seconds.`);
    this.render();
  }

  protected render(): void {
    this.paintTable();
    this.paintOwn();
  }
  private paintTable() {
    const cv = this.$('.c-table') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / W;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#b9c4c9';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#a7b3b9';
    for (let i = 0; i < 9; i++) c.fillRect(0, i * 42, W, 1.5);
    const skin = '#c98f6b';
    const own = this.b.own;
    const shake = this.hit && this.hammer < 1.4 ? Math.sin(this.hammer * 60) * 5 * this.hit.jump * Math.max(0, 1.4 - this.hammer) : 0;
    // The real hand, in the dark behind the board
    drawHand(c, HX + shake, HY + 14, 1.75, { open: 0.75, thumb: 'left', fill: skin, line: '#7d4c33', nails: '#efc9b2', sleeve: '#394b78' });
    c.fillStyle = 'rgba(18, 22, 40, 0.42)';
    c.fillRect(0, 0, HX + 118, H);
    c.fillStyle = '#6d4a2a';
    c.fillRect(HX + 118, 0, 14, H);
    c.fillStyle = '#8d6238';
    c.fillRect(HX + 118, 0, 5, H);
    // What lies in front of the person
    const rubber = '#e3b9a0';
    if (this.lies === 'block') {
      c.fillStyle = '#c99c5e';
      c.strokeStyle = '#7a5628';
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(RX - 42, HY - 92, 84, 190, 6);
      c.fill();
      c.stroke();
      c.strokeStyle = 'rgba(122, 86, 40, 0.45)';
      for (const r of [12, 24, 36]) {
        c.beginPath();
        c.ellipse(RX, HY - 10, r, r * 2.1, 0, 0, 7);
        c.stroke();
      }
    } else {
      c.save();
      c.translate(RX, HY + 14);
      if (this.lies === 'turned') c.rotate(Math.PI);
      drawHand(c, 0, this.lies === 'turned' ? 20 : 0, 1.75, { open: 0.75, thumb: 'left', fill: rubber, line: '#a4705a', nails: '#f7dccd', sleeve: '#394b78' });
      c.restore();
    }
    // The person: a cloth over the shoulder covers the space between
    c.fillStyle = '#394b78';
    c.beginPath();
    c.moveTo(60, H);
    c.quadraticCurveTo(150, H - 40, 270, H - 34);
    c.quadraticCurveTo(420, H - 44, 560, H);
    c.fill();
    // Felt place of the hand
    if (this.b.drift > 0.25 || own > 0.1) {
      const x = HX + ((RX - HX) * this.b.drift) / GAP;
      drawHand(c, x, HY + 14, 1.75, { open: 0.75, thumb: 'left', fill: null, line: '#ffd166', dash: [4, 4], width: 1.8 });
    }
    // Brushes on the index finger, moving from the knuckle to the tip
    const on = this.playing && this.hammer < 0;
    const stroke = (x: number, late: number, turned: boolean) => {
      const f = on || this.clock ? (((this.clock - late) % BEAT) + BEAT) % BEAT / BEAT : 0.2;
      const down = f < 0.62;
      const u = down ? f / 0.62 : 1 - (f - 0.62) / 0.38;
      const lift = down ? 0 : Math.sin(((f - 0.62) / 0.38) * Math.PI) * 26;
      const dir = turned ? -1 : 1;
      const px = x + dir * (-26 - 10 * u) + lift * 0.6;
      const py = HY + 14 - dir * (30 + 55 * u) - lift;
      c.save();
      c.translate(px, py);
      c.rotate(0.7);
      c.fillStyle = '#e8d9b5';
      c.strokeStyle = '#6b542c';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, 6);
      c.quadraticCurveTo(-9, -8, -6, -24);
      c.lineTo(6, -24);
      c.quadraticCurveTo(9, -8, 0, 6);
      c.fill();
      c.stroke();
      c.fillStyle = '#c0392b';
      c.fillRect(-5, -86, 10, 62);
      c.strokeRect(-5, -86, 10, 62);
      c.restore();
    };
    if (this.hammer < 0) {
      stroke(HX, this.delay / 1000, false);
      stroke(RX, 0, this.lies === 'turned');
    } else {
      // The hammer
      const t = Math.min(1, this.hammer / 0.55);
      const a = this.hammer < 0.55 ? -1.25 * (1 - t ** 3) : -0.12 * Math.min(1, (this.hammer - 0.55) * 2);
      c.save();
      c.translate(RX + 190, HY + 24);
      c.rotate(a + 0.02);
      c.fillStyle = '#8a5a2b';
      c.strokeStyle = '#3f2813';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(-170, -8, 190, 16, 7);
      c.fill();
      c.stroke();
      c.fillStyle = '#59636e';
      c.beginPath();
      c.roundRect(-206, -34, 46, 68, 7);
      c.fill();
      c.stroke();
      c.restore();
      if (this.hammer > 0.55 && this.hammer < 0.9) {
        c.strokeStyle = '#fff';
        c.lineWidth = 5;
        c.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const g = (i / 8) * Math.PI * 2;
          c.beginPath();
          c.moveTo(RX + Math.cos(g) * 58, HY + 20 + Math.sin(g) * 58);
          c.lineTo(RX + Math.cos(g) * 82, HY + 20 + Math.sin(g) * 82);
          c.stroke();
        }
      }
    }
    c.font = `600 ${Math.max(16, 12.5 / z)}px system-ui, sans-serif`;
    c.fillStyle = '#fff';
    c.fillText('your hand, hidden', 12, 26);
    c.fillStyle = '#1d2433';
    c.fillText(this.lies === 'block' ? 'wood' : 'rubber', HX + 146, 26);
    if (this.b.drift > 1) {
      c.fillStyle = '#ffe9a8';
      c.fillText('felt here', HX + 20, H - 48);
    }
    c.restore();
  }
  private paintOwn() {
    const cv = this.$('.c-own') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', grid: '--border', accent: '--accent', bad: '--bad' });
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const [l, r, t, b] = [34, 12, 26, 24];
    const X = (s: number) => l + ((w - l - r) * s) / LONG;
    const Y = (v: number) => t + ((h - t - b) * (3 - v)) / 6;
    c.font = '12px system-ui, sans-serif';
    c.fillStyle = pal.text;
    c.fillText('“It felt as if it were my hand”', 10, 16);
    c.fillStyle = pal.muted;
    c.strokeStyle = pal.grid;
    c.lineWidth = 1;
    for (const v of [-3, 0, 3]) {
      c.beginPath();
      c.moveTo(l, Y(v));
      c.lineTo(w - r, Y(v));
      c.stroke();
      c.textAlign = 'right';
      c.fillText(sign(v, 0), l - 6, Y(v) + 4);
    }
    c.textAlign = 'center';
    for (const s of [30, 60, 90, 120]) c.fillText(s === 120 ? '2 min' : `${s} s`, Math.min(X(s), w - 22), h - 7);
    c.textAlign = 'left';
    c.strokeStyle = pal.accent;
    c.lineWidth = 3;
    c.beginPath();
    this.log.forEach(([s, v], i) => (i ? c.lineTo(X(s), Y(v)) : c.moveTo(X(s), Y(v))));
    c.stroke();
    if (this.hit) {
      const x = X(this.b.t);
      c.fillStyle = withAlpha(pal.bad.startsWith('#') ? pal.bad : '#ff6b6b', 0.9);
      const top = (h - t - b) * this.hit.jump;
      c.fillRect(Math.min(x, w - 60), h - b - top, 14, top);
      c.fillStyle = pal.text;
      c.fillText('fright', Math.min(x, w - 60) + 18, h - b - 6);
    }
  }
}
function sign(v: number, d = 1): string {
  const s = Math.abs(v).toFixed(d);
  return Number(s) === 0 ? s : v > 0 ? `+${s}` : `−${s}`;
}

if (!customElements.get('nc-rubber-hand')) customElements.define('nc-rubber-hand', RubberHandElement);
