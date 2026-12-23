import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect } from '../shared/canvas';
import { friction, fresh, G_MAX, least, load, margin, NEWS, POUR, rates, step, WET, type Cup, type Fingers, type Hand } from './model';

/**
 * <nc-hold-the-cup>: lift a cup and keep it, while somebody fills it and it gets wet. With and without news from the skin.
 *
 * Attributes: preset (start | auto | numb | numb-auto), lab-href.
 */
export const CUP_PRESETS: Record<string, { hand: Hand; fingers: Fingers }> = {
  start: { hand: 'auto', fingers: 'normal' },
  mine: { hand: 'mine', fingers: 'normal' },
  numb: { hand: 'mine', fingers: 'numb' },
  'numb-auto': { hand: 'auto', fingers: 'numb' },
};
const W = 380;
const H = 420;
/** Seconds that the chart shows */
const SPAN = 17;
const DT = 0.01;

interface Sample {
  t: number;
  grip: number;
  need: number;
}

export class HoldTheCupElement extends SimElement {
  private hand: Hand = 'auto';
  private fingers: Fingers = 'normal';
  private c: Cup = fresh();
  private want = 0;
  private track: Sample[] = [];
  private spikes: { t: number; row: number }[] = [];
  private rest = 0;
  private r = rng(7);
  private board = new Map<string, string>();
  private saidPhase = '';

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.2fr); gap: 0.9rem; } .c-cup { aspect-ratio: ${W} / ${H}; } .c-news { width: 100%; height: 100%; min-height: 20rem; } .right { display: flex; flex-direction: column; } .right canvas { flex: 1; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin: 0.6rem 0; align-items: center; } .gripper { max-width: 32rem; } .say { min-height: 6.6em; margin-top: 0.7rem; } .res { display: flex; flex-wrap: wrap; gap: 0.3rem 1.2rem; margin: 0.6rem 0 0; padding: 0; list-style: none; font-size: 0.9em; color: var(--text-muted); }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } .c-cup { aspect-ratio: 1.15; } .c-news { min-height: 17rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Hold the cup', 'It gets fuller. It gets wet. And your skin is talking all the time.', transport({ reset: 'A new cup' }))}
        <div class="bar">${seg('hand', 'Who holds it?', [['auto', 'Leave it to the hand'], ['mine', 'You decide']])}${seg('fingers', 'Fingers', [['normal', 'With feeling'], ['numb', 'Numb']])}</div>
        <div class="gripper">${slider('grip', 'How firmly you press (keys ← →)', 0, G_MAX, 0.1)}</div>
        <div class="two"><canvas class="c-cup" role="img"></canvas><div class="right"><canvas class="c-news" role="img"></canvas></div></div>
        <div class="caption say" aria-live="polite"></div>
        <ul class="res"></ul>
        ${footer([['Space', 'start or pause'], ['← →', 'press less or more'], ['R', 'a new cup']])}
      </div>`);
    this.wireTransport({ arrowleft: () => this.press(this.want - 0.4), arrowright: () => this.press(this.want + 0.4) });
    this.onRadio('hand', (v) => this.enter(v as Hand, this.fingers));
    this.onRadio('fingers', (v) => this.enter(this.hand, v as Fingers));
    this.onRange('grip', (v) => this.press(v));
    this.on('.png', 'click', () => this.savePng([this.$('.c-cup'), this.$('.c-news')] as HTMLCanvasElement[], 'Hold the cup', 'hold-the-cup.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.entries(CUP_PRESETS).find(([, p]) => p.hand === this.hand && p.fingers === this.fingers)![0] }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = CUP_PRESETS[name] ?? CUP_PRESETS.start;
    this.enter(p.hand, p.fingers);
  }
  reset(): void {
    this.enter(this.hand, this.fingers);
  }
  stepOnce(): void {
    this.advance(0.1);
  }
  private enter(hand: Hand, fingers: Fingers) {
    this.hand = hand;
    this.fingers = fingers;
    this.c = fresh();
    this.want = 0;
    this.track = [];
    this.spikes = [];
    this.rest = 0;
    this.saidPhase = '';
    this.pause();
    this.sync();
  }
  private get over(): boolean {
    return this.c.phase !== 'table' && this.c.phase !== 'air';
  }
  toggle(): void {
    if (this.over) this.enter(this.hand, this.fingers);
    super.toggle();
  }
  private press(v: number) {
    if (this.hand !== 'mine' || this.over) return;
    this.want = Math.max(0, Math.min(G_MAX, v));
    this.setRange('grip', this.want, `${this.want.toFixed(1)} N`);
    if (!this.playing) this.play();
  }
  protected tick(dt: number): void {
    this.advance(dt);
  }
  private advance(dt: number) {
    this.rest += dt;
    while (this.rest >= DT) {
      this.rest -= DT;
      this.c = step(this.c, DT, this.hand, this.fingers, this.want);
      const f = rates(this.c, this.fingers);
      NEWS.forEach((n, row) => {
        if (this.r() < f[n.id] * DT) this.spikes.push({ t: this.c.clock, row });
      });
      if (this.track.length === 0 || this.c.clock - this.track[this.track.length - 1].t > 0.05) this.track.push({ t: this.c.clock, grip: this.c.grip, need: least(load(this.c.phase === 'table' ? 0 : this.c.t), friction(this.c.phase === 'table' ? 0 : this.c.t)) });
      if (this.over) {
        this.finish();
        break;
      }
    }
    const key = `${this.c.phase}${this.stage()}`;
    if (key !== this.saidPhase) this.sync();
  }
  private stage(): number {
    const { c } = this;
    if (c.phase === 'table') return c.touched >= 0 ? 1 : 0;
    return c.t < 1.4 ? 2 : c.t < POUR[0] ? 3 : c.t < POUR[1] ? 4 : c.t < WET ? 5 : c.t < WET + 1.2 ? 6 : 7;
  }
  private finish() {
    const { c } = this;
    const name = `${this.hand === 'mine' ? 'You' : 'The hand alone'}, ${this.fingers === 'normal' ? 'with feeling' : 'numb'}`;
    const m = Math.round(margin(c) * 100);
    this.board.set(name, c.phase === 'down' ? `${m}% firmer than needed, slipped ${Math.round(c.slip)} mm` : c.phase === 'dropped' ? 'dropped' : 'crushed');
    this.pause();
    this.sync();
  }

  private sync() {
    const { c } = this;
    this.setRadio('hand', this.hand);
    this.setRadio('fingers', this.fingers);
    this.$('.gripper').hidden = this.hand !== 'mine';
    this.setRange('grip', this.want, `${this.want.toFixed(1)} N`);
    this.saidPhase = `${c.phase}${this.stage()}`;
    const numb = this.fingers === 'numb';
    let s: string;
    if (c.phase === 'dropped') s = `<strong>There it goes.</strong> ${numb ? 'Without the skin, you notice a slip only when you see it. Then it is too late.' : 'The upper line trembles before a cup really slides. Press a little harder when it does.'}`;
    else if (c.phase === 'crushed') s = '<strong>Too much. It was a paper cup.</strong> Holding everything as firmly as possible is no solution. Think of an egg, or of a hand.';
    else if (c.phase === 'down') {
      const m = Math.round(margin(c) * 100);
      s = `<strong>Safe on the table.</strong> The grip was on average ${m}% firmer than needed, and the cup slipped by ${Math.round(c.slip)} mm. ${this.hand === 'auto' && !numb ? 'You did not have to think about any of it.' : m > 90 ? 'That costs a lot of strength.' : m < 45 ? 'This is as good as the hand alone.' : 'The hand alone needs only about 40%.'}`;
    } else if (this.hand === 'mine') {
      s = [
        numb ? '<strong>Your fingers are numb now, as after an injection at the dentist.</strong> Move the slider until the cup goes up. The lines of the skin stay empty.' : '<strong>Move the slider until the cup goes up.</strong> Then keep it, with as little force as possible. Watch the first line.',
        'Contact. Press a little more.',
        'It is up. Now not too much, and not too little.',
        'It is up. Now not too much, and not too little.',
        'Somebody pours in tea. It gets heavier.',
        'Full. Hold it.',
        'Careful, some tea goes over the edge. The cup is wet!',
        'Nearly done.',
      ][this.stage()];
    } else
      s = [
        numb ? '<strong>The skin is numb. Only muscles and tendons still report something.</strong> Press Play.' : '<strong>Six kinds of news, all at the same time.</strong> Press Play, and watch which line speaks when.',
        numb ? 'Was that the cup? The fingers cannot say. So they press, just to be safe.' : '<strong>Contact.</strong> Two lines burst for a moment, and then they are silent again. Steady pressure begins.',
        numb ? 'It is up, and the grip is far too firm.' : '<strong>Up.</strong> A small jolt as the cup leaves the table, and the weight pulls on the skin.',
        numb ? 'The grip is several times firmer than needed. Try that for an hour.' : 'Nothing changes, and so the lines for changes are silent. This is why you soon stop noticing the cup at all.',
        numb ? 'The cup gets heavier, and the hand does not know.' : '<strong>Somebody pours in warm tea.</strong> You feel the vibration. Whenever the cup is about to slip, there is a tremble in the first line, and 70 thousandths of a second later, the grip gets firmer.',
        numb ? 'Slowly, the hand gets tired.' : 'Full. The hand has found a new balance.',
        numb ? 'Some tea goes over the edge. The cup is wet, and nobody tells the hand.' : '<strong>Some tea goes over the edge, and the cup is slippery.</strong> Another tremble, another correction. Faster than any thought.',
        numb ? 'It is slipping, millimetre by millimetre.' : 'And all this time, you could have talked to somebody.',
      ][this.stage()];
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.res').innerHTML = [...this.board].map(([k, v]) => `<li><strong>${k}:</strong> ${v}</li>`).join('');
    this.$('.c-cup').setAttribute('aria-label', `A paper cup between finger and thumb, ${c.phase === 'table' ? 'still on the table' : c.phase === 'air' ? 'in the air' : c.phase === 'down' ? 'back on the table' : c.phase}.`);
    this.$('.c-news').setAttribute('aria-label', `Above: how firmly the hand presses, and how much is needed. Below, one line of spikes each for ${NEWS.map((n) => n.name.toLowerCase()).join(', ')}.${numb ? ' The lines of the skin are empty.' : ''}`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-cup') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    this.drawCup(cv);
    this.drawNews(this.$('.c-news') as HTMLCanvasElement);
  }
  private drawCup(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const { c: s } = this;
    c.save();
    const z = Math.max(w / W, h / H);
    c.fillStyle = '#e9e2d3';
    c.fillRect(0, 0, w, h);
    c.translate(w / 2 - (W / 2) * z, h - H * z);
    c.scale(z, z);
    c.fillStyle = '#b98a5c';
    c.fillRect(-100, 352, W + 200, 80);
    c.fillStyle = '#94693f';
    c.fillRect(-100, 352, W + 200, 6);
    const up = s.phase === 'air' ? Math.min(1, s.t / 0.7) : s.phase === 'down' ? 0 : s.phase === 'crushed' ? 1 : 0;
    const lift = 70 * up * up * (3 - 2 * up);
    const dropped = s.phase === 'dropped';
    const fill = s.phase === 'table' ? 0 : Math.max(0, Math.min(1, (s.t - POUR[0]) / (POUR[1] - POUR[0])));
    const [cx, base] = [W / 2, dropped ? 350 : 351 - lift + s.slip * 0.9 * (s.phase === 'down' ? 0 : 1)];
    const crush = s.phase === 'crushed' ? 0.45 : Math.max(0, (s.grip - 7) / 14);
    // Tea from a pot
    if (s.phase === 'air' && s.t > POUR[0] - 0.4 && s.t < POUR[1] + 0.3) {
      c.save();
      c.translate(cx + 96, base - 262);
      c.rotate(-0.75);
      c.fillStyle = '#c9d6dc';
      c.strokeStyle = '#5d8296';
      c.lineWidth = 3;
      roundRect(c, -34, -10, 76, 96, 10);
      c.fill();
      c.stroke();
      c.restore();
      if (s.t > POUR[0] && s.t < POUR[1]) {
        c.strokeStyle = 'rgba(184, 112, 36, 0.9)';
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(cx + 58, base - 246);
        c.quadraticCurveTo(cx + 20, base - 232, cx + 10, base - 20 - 90 * fill);
        c.stroke();
      }
    }
    if (dropped) {
      c.fillStyle = 'rgba(184, 112, 36, 0.75)';
      c.beginPath();
      c.ellipse(cx + 10, 366, 150 * (0.3 + 0.7 * fill), 13, 0, 0, 7);
      c.fill();
    }
    // The cup
    c.save();
    c.translate(cx, base);
    if (dropped) {
      c.translate(30, -34);
      c.rotate(1.45);
      c.translate(0, 60);
    }
    const [r0, r1, tall] = [40, 58, 138];
    const wall = (y: number) => (r0 + ((r1 - r0) * y) / tall) * (1 - crush * Math.exp(-(((y - 78) / 34) ** 2)));
    const side = (m: number) => {
      for (let y = 0; y <= tall; y += 6) c.lineTo(m * wall(m > 0 ? y : tall - y), -(m > 0 ? y : tall - y));
    };
    c.beginPath();
    side(1);
    side(-1);
    c.closePath();
    c.fillStyle = '#fbfaf6';
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = 'rgba(196, 128, 48, 0.42)';
    c.fillRect(-80, -8 - 106 * fill, 160, 8 + 106 * fill);
    c.fillStyle = '#d9583f';
    c.fillRect(-80, -98, 160, 26);
    if (s.t > WET && !dropped) {
      c.fillStyle = 'rgba(166, 96, 24, 0.85)';
      const r = rng(4);
      for (let i = 0; i < 26; i++) {
        c.beginPath();
        c.arc((r() - 0.5) * 100, -12 - r() * 118, 1.6 + r() * 2.2, 0, 7);
        c.fill();
      }
    }
    c.restore();
    c.strokeStyle = '#8d8676';
    c.lineWidth = 2.5;
    c.stroke();
    c.beginPath();
    c.ellipse(0, -tall, r1, 9, 0, 0, 7);
    c.fillStyle = '#e6e2d6';
    c.fill();
    c.stroke();
    c.restore();
    // Finger and thumb from both sides. The skin gets white and flat under pressure.
    const hy = (dropped ? 275 - 70 : 351 - lift) - 78;
    const gap = s.phase === 'down' || dropped ? 1 : s.touched < 0 ? Math.max(0, 1 - s.clock / 0.8) : 0;
    for (const m of [-1, 1]) {
      const x = cx + m * (51 * (1 - crush * 0.95) + gap * 26);
      const flat = Math.min(9, s.grip * 1.1) * (gap > 0 ? 0 : 1);
      c.save();
      c.translate(x, hy);
      c.scale(m, 1);
      const skin = c.createLinearGradient(0, 0, 60, 0);
      const pale = Math.min(1, s.grip / 9);
      skin.addColorStop(0, `rgb(${216 + 24 * pale}, ${162 + 56 * pale}, ${124 + 70 * pale})`);
      skin.addColorStop(1, '#d8a27c');
      c.fillStyle = skin;
      c.beginPath();
      c.moveTo(0, -12 - flat);
      c.bezierCurveTo(6, -34, 40, -31, 70, -27);
      c.lineTo(230, -40);
      c.lineTo(230, 46);
      c.lineTo(70, 29);
      c.bezierCurveTo(40, 33, 6, 34, 0, 12 + flat);
      c.closePath();
      c.fill();
      c.strokeStyle = '#8f6245';
      c.lineWidth = 2.5;
      c.stroke();
      if (m > 0) {
        c.fillStyle = '#f0cbb0';
        roundRect(c, 14, -31, 34, 11, 5);
        c.fill();
      }
      if (this.fingers === 'numb') {
        c.fillStyle = 'rgba(120, 130, 150, 0.42)';
        roundRect(c, 1, -30, 62, 60, 14);
        c.fill();
      }
      c.restore();
    }
    if (s.sliding > 0 && s.phase === 'air') {
      c.fillStyle = '#b3352b';
      c.font = '700 17px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('slipping!', cx, base + 22);
    }
    c.restore();
  }
  private drawNews(cv: HTMLCanvasElement) {
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', accent: '--accent', bad: '--bad' });
    c.clearRect(0, 0, w, h);
    const fs = Math.max(11, Math.min(14, w / 38));
    c.font = `500 ${fs}px system-ui, sans-serif`;
    const [l, r] = [8, w - 8];
    const x = (t: number) => l + (t / SPAN) * (r - l);
    const top = fs * 1.7 + 5;
    const mid = h * 0.36;
    const y = (g: number) => mid - (g / 11) * (mid - top);
    c.textBaseline = 'alphabetic';
    c.fillStyle = pal.text;
    c.fillText('Grip', l, fs + 5);
    const lw = c.measureText('Grip').width;
    c.fillStyle = pal.muted;
    c.fillText('  and the least that would hold the cup', l + lw, fs + 5);
    c.strokeStyle = pal.border;
    c.beginPath();
    c.moveTo(l, mid);
    c.lineTo(r, mid);
    c.stroke();
    const line = (k: 'grip' | 'need', col: string, dash: number[]) => {
      c.strokeStyle = col;
      c.lineWidth = 2.2;
      c.setLineDash(dash);
      c.beginPath();
      this.track.forEach((s, i) => (i ? c.lineTo(x(s.t), y(s[k])) : c.moveTo(x(s.t), y(s[k]))));
      c.stroke();
      c.setLineDash([]);
    };
    line('need', pal.bad, [5, 4]);
    line('grip', pal.accent, []);
    const first = mid + fs * 0.9;
    const step = (h - first - 4) / NEWS.length;
    NEWS.forEach((n, i) => {
      const y0 = first + i * step;
      const dead = this.fingers === 'numb' && n.id !== 'muscle';
      c.fillStyle = dead ? pal.muted : pal.text;
      c.font = `500 ${Math.min(fs, step * 0.42)}px system-ui, sans-serif`;
      c.fillText(`${n.name}${dead ? ' (nothing)' : ''}`, l, y0 + Math.min(fs, step * 0.42));
      c.strokeStyle = pal.border;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(l, y0 + step - 3);
      c.lineTo(r, y0 + step - 3);
      c.stroke();
      c.strokeStyle = n.color;
      c.lineWidth = 1.6;
      c.beginPath();
      for (const s of this.spikes)
        if (s.row === i) {
          c.moveTo(x(s.t), y0 + step * 0.52);
          c.lineTo(x(s.t), y0 + step - 4);
        }
      c.stroke();
    });
    if (this.c.clock > 0) {
      c.strokeStyle = pal.muted;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x(this.c.clock), top);
      c.lineTo(x(this.c.clock), h);
      c.stroke();
    }
  }
}

if (!customElements.get('nc-hold-the-cup')) customElements.define('nc-hold-the-cup', HoldTheCupElement);
