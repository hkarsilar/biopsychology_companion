import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { drawHand } from '../shared/hand';
import { felt, FINGER, fingerAt, moved, Phantom, PLACES, STRIP, type Place } from './model';

/**
 * <nc-the-missing-hand>: after the loss of a hand, a touch on the lip is also felt in a finger that is not there.
 * And a mirror that opens a fist.
 *
 * Attributes: preset (start | later | mirror), lab-href.
 */
export const MISSING_PRESETS: Record<string, { mode: 'map' | 'mirror'; weeks?: number }> = {
  start: { mode: 'map', weeks: 0 },
  later: { mode: 'map', weeks: 12 },
  mirror: { mode: 'mirror' },
};
const [BW, BH] = [360, 340];
const [MW, MH] = [560, 340];
const GLOW = '#ff7a00';
const PART = { face: '#56b4e9', hand: '#cc79a7', arm: '#e69f00', trunk: '#8b95a3' };

export class TheMissingHandElement extends SimElement {
  private mode: 'map' | 'mirror' = 'map';
  private weeks = 0;
  private spot: Place | null = null;
  private ph = new Phantom();
  private mirror = false;
  private good = 0.05;
  private moves = 0;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 0.9rem; } .c-body { aspect-ratio: ${BW} / ${BH}; border-radius: 12px; cursor: pointer; } .c-strip { height: 210px; border-radius: 12px; } .c-box { aspect-ratio: ${MW} / ${MH}; border-radius: 12px; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; margin-bottom: 0.7rem; align-items: center; } .say { min-height: 6.2em; } .places { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.7rem; } .places button { min-height: 2.2rem; padding: 0.2rem 0.7rem; } .pain { display: grid; grid-template-columns: auto 1fr auto; gap: 0.6rem; align-items: center; margin-top: 0.8rem; } .track { height: 0.9rem; border-radius: 9px; background: var(--surface-2); border: 1px solid var(--border-strong); overflow: hidden; } .track i { display: block; height: 100%; background: var(--bad, #ff6b6b); }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('The missing hand', 'The hand is gone. Its place in the cortex is not.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="bar">${seg('mode', 'What do you want to do?', [['map', 'Touch and ask'], ['mirror', 'The mirror']])}</div>
        <div class="m-map"><div class="two"><canvas class="c-body" role="img"></canvas><div>
          <div class="caption say s-map" aria-live="polite"></div>
          <canvas class="c-strip" role="img"></canvas>
          ${slider('weeks', 'Weeks after the hand was lost', 0, 20, 1)}
          <div class="places" role="group" aria-label="Touch this person">${PLACES.map((p) => `<button type="button" data-at="${p.id}">${p.name}</button>`).join('')}</div>
        </div></div></div>
        <div class="m-mirror"><div class="two" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)"><canvas class="c-box" role="img"></canvas><div>
          <div class="caption say s-mirror" aria-live="polite"></div>
          ${toggle('glass', 'Put the mirror on the table', 'It stands between the hands. You look into it from the right.')}
          ${slider('good', 'Open and close the right hand', 0, 1, 0.01)}
          <div class="pain"><span>Pain</span><span class="track"><i></i></span><output class="o-pain"></output></div>
        </div></div></div>
        ${footer([['R', 'start again']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('mode', (v) => this.enter({ mode: v as 'map', weeks: this.weeks }));
    this.onRange('weeks', (v) => {
      this.weeks = v;
      this.sync();
    });
    this.root.querySelectorAll<HTMLElement>('[data-at]').forEach((b) =>
      b.addEventListener('click', () => {
        this.spot = PLACES.find((p) => p.id === b.dataset.at)!;
        this.sync();
      }),
    );
    this.on('.c-body', 'click', (e) => {
      const ev = e as MouseEvent;
      const r = this.$('.c-body').getBoundingClientRect();
      const [x, y] = [((ev.clientX - r.left) / r.width) * BW, ((ev.clientY - r.top) / r.height) * BH];
      const near = PLACES.map((p) => ({ p, d: Math.hypot(p.x - x, p.y - y) })).sort((a, b) => a.d - b.d)[0];
      if (near.d < 60) this.spot = near.p;
      this.sync();
    });
    this.on('.glass', 'change', (e) => {
      this.mirror = (e.target as HTMLInputElement).checked;
      this.moves = 0;
      this.sync();
      this.play();
    });
    this.onRange('good', (v) => {
      this.moves += Math.abs(v - this.good);
      this.good = v;
      this.play();
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng(this.mode === 'map' ? [this.$('.c-body') as HTMLCanvasElement, this.$('.c-strip') as HTMLCanvasElement] : [this.$('.c-box') as HTMLCanvasElement], 'The missing hand', 'the-missing-hand.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'mirror' ? 'mirror' : this.weeks > 0 ? 'later' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.enter(MISSING_PRESETS[name] ?? MISSING_PRESETS.start);
  }
  reset(): void {
    this.enter({ mode: this.mode, weeks: 0 });
  }
  stepOnce(): void {}
  private enter(p: { mode: 'map' | 'mirror'; weeks?: number }) {
    this.pause();
    this.mode = p.mode;
    this.weeks = p.weeks ?? 0;
    this.spot = null;
    this.ph = new Phantom();
    this.mirror = false;
    this.good = 0.05;
    this.moves = 0;
    this.sync();
  }
  protected tick(dt: number): void {
    const goal = this.mirror ? this.good : 0.05;
    this.ph.step(dt, this.mirror ? this.good : null);
    if (Math.abs(this.ph.open - goal) < 0.012) {
      this.ph.open = goal;
      this.pause();
      this.sync();
    } else this.meter();
  }

  private mapWords(): string {
    const p = this.spot;
    if (!p)
      return this.weeks === 0
        ? '<strong>Yesterday, this person lost the left hand.</strong> But they still feel it: it has a place in space, and it itches. Touch the person somewhere and ask: where do you feel it?'
        : `<strong>${this.weeks} ${this.weeks === 1 ? 'week' : 'weeks'} later.</strong> The piece of cortex between face and arm has got no messages for a long time. Touch the person again.`;
    const f = felt(p, this.weeks);
    const at = p.name.toLowerCase();
    if (f !== null) return `<strong>“On my ${at === 'upper arm' ? 'arm' : at}. And on my left ${FINGER[f]}!”</strong> There is no ${FINGER[f]}. But the message from the ${at} now also reaches the cortex that has always meant this finger. The label has not changed, only the sender.`;
    if (p.id === 'other') return '<strong>“On my right hand.”</strong> Its map is in the other hemisphere, and nothing has changed there.';
    if (p.into !== undefined) return `<strong>“On my ${at}.”</strong> One place, as it should be. ${this.weeks === 0 ? 'Now move the weeks and touch the same place again.' : 'Its neighbours have not come this far yet. Wait some more weeks.'}`;
    return `<strong>“On my ${at}.”</strong> Its piece of the map lies too far away from the empty place. It will not reach it.`;
  }
  private mirrorWords(): string {
    if (!this.mirror) {
      if (this.moves > 0.5) return '<strong>The right hand moves, the left one does not.</strong> The missing hand stays a tight fist, and the nails press into the palm. The person sends the command to open it, and no eye and no muscle ever answers.';
      return '<strong>The missing hand hurts.</strong> It feels like a fist that has been closed for months. Try to help: open the right hand. Then put the mirror on the table.';
    }
    if (this.ph.open > 0.7) return '<strong>“It opens!”</strong> The person knows that this is only a mirror. The brain does not care. For the first time, the command to open the hand gets an answer: the eyes see it happen.';
    if (this.moves > 0.4) return '<strong>The two hands move together.</strong> Open the right one completely.';
    return '<strong>In the mirror, there are two hands again.</strong> The picture of the right hand lies exactly where the left one should be. Now open and close the right hand slowly.';
  }
  private meter() {
    this.text('.o-pain', `${this.ph.pain.toFixed(0)} of 10`);
    (this.$('.track i') as HTMLElement).style.width = `${this.ph.pain * 10}%`;
    const el = this.$('.s-mirror');
    const s = this.mirrorWords();
    if (el.innerHTML !== s) el.innerHTML = s;
  }
  private sync() {
    const map = this.mode === 'map';
    this.setRadio('mode', this.mode);
    this.$('.m-map').style.display = map ? '' : 'none';
    this.$('.m-mirror').style.display = map ? 'none' : '';
    this.setRange('weeks', this.weeks, String(this.weeks));
    this.setRange('good', this.good, this.good < 0.2 ? 'closed' : this.good > 0.8 ? 'open' : 'half open');
    this.setChecked('glass', this.mirror);
    this.root.querySelectorAll<HTMLElement>('[data-at]').forEach((b) => b.setAttribute('aria-pressed', String(this.spot?.id === b.dataset.at)));
    const el = this.$('.s-map');
    const s = this.mapWords();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.meter();
    const f = this.spot ? felt(this.spot, this.weeks) : null;
    this.$('.c-body').setAttribute('aria-label', `A person from the front. The left hand is missing and drawn with a dashed line. ${this.spot ? `Touched: ${this.spot.name.toLowerCase()}.${f !== null ? ` Also felt in the missing ${FINGER[f]}.` : ''}` : ''}`);
    const m = moved(this.weeks);
    this.$('.c-strip').setAttribute('aria-label', `A strip of S1 with face, hand, arm and trunk. ${m.face + m.arm > 0 ? `${Math.round(((m.face + m.arm) / 0.36) * 100)}% of the hand area now gets messages from the face and the arm.` : 'The hand area gets no messages.'}`);
    this.$('.c-box').setAttribute('aria-label', `A table from above. ${this.mirror ? 'A mirror stands in the middle and shows a second hand on the left.' : 'On the left, the missing hand is drawn with a dashed line.'}`);
    this.render();
  }

  protected render(): void {
    if (this.mode === 'map') {
      this.paintBody();
      this.paintStrip();
    } else this.paintBox();
  }
  private paintBody() {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / BW;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#dde6ea';
    c.fillRect(0, 0, BW, BH);
    const [skin, line] = ['#c98f6b', '#7d4c33'];
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.lineWidth = 2;
    c.strokeStyle = line;
    // The good arm (the right one: left in the picture)
    const limb = (pts: [number, number][], wide: number, col: string) => {
      const p = new Path2D();
      pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
      c.lineWidth = wide + 4;
      c.strokeStyle = line;
      c.stroke(p);
      c.lineWidth = wide;
      c.strokeStyle = col;
      c.stroke(p);
    };
    limb([[86, 208], [58, 262], [38, 300]], 30, skin);
    limb([[250, 208], [276, 256]], 34, skin);
    // End of the arm: a soft scar
    c.strokeStyle = '#a35f45';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(270, 274);
    c.lineTo(291, 262);
    c.stroke();
    // Trunk with a shirt
    c.beginPath();
    c.moveTo(140, 168);
    c.quadraticCurveTo(100, 178, 72, 194);
    c.lineTo(76, 236);
    c.lineTo(102, 236);
    c.lineTo(102, 345);
    c.lineTo(232, 345);
    c.lineTo(232, 236);
    c.lineTo(262, 236);
    c.lineTo(266, 194);
    c.quadraticCurveTo(230, 178, 192, 168);
    c.quadraticCurveTo(166, 188, 140, 168);
    c.closePath();
    c.fillStyle = '#3f6f6a';
    c.fill();
    c.strokeStyle = '#26443f';
    c.lineWidth = 2;
    c.stroke();
    // Neck and head
    c.fillStyle = skin;
    c.strokeStyle = line;
    c.beginPath();
    c.moveTo(145, 140);
    c.lineTo(143, 170);
    c.quadraticCurveTo(166, 184, 189, 170);
    c.lineTo(187, 140);
    c.fill();
    c.stroke();
    for (const m of [-1, 1]) {
      c.beginPath();
      c.ellipse(166 + m * 48, 98, 9, 14, 0, 0, 7);
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.ellipse(166, 96, 47, 62, 0, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = '#2f2622';
    c.beginPath();
    c.moveTo(118, 92);
    c.bezierCurveTo(108, 20, 224, 20, 214, 92);
    c.quadraticCurveTo(206, 52, 166, 50);
    c.quadraticCurveTo(126, 52, 118, 92);
    c.fill();
    for (const m of [-1, 1]) {
      c.fillStyle = '#fff';
      c.beginPath();
      c.ellipse(166 + m * 20, 90, 9, 6, 0, 0, 7);
      c.fill();
      c.fillStyle = '#2d2016';
      c.beginPath();
      c.arc(166 + m * 20, 90, 4, 0, 7);
      c.fill();
      c.strokeStyle = '#2f2622';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(166 + m * 11, 78);
      c.lineTo(166 + m * 30, 77);
      c.stroke();
    }
    c.strokeStyle = line;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(166, 94);
    c.quadraticCurveTo(156, 112, 169, 112);
    c.stroke();
    c.fillStyle = '#a5524d';
    c.beginPath();
    c.ellipse(166, 129, 15, 5, 0, 0, 7);
    c.fill();
    c.save();
    c.translate(30, 312);
    c.rotate(Math.PI * 1.08);
    drawHand(c, 0, 0, 0.55, { open: 0.7, thumb: 'left', fill: skin, line, nails: null });
    c.restore();
    // The hand that is not there
    const f = this.spot ? felt(this.spot, this.weeks) : null;
    c.strokeStyle = '#5b4a78';
    c.setLineDash([6, 6]);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(274, 278);
    c.quadraticCurveTo(322, 290, 327, 262);
    c.moveTo(297, 262);
    c.lineTo(305, 260);
    c.stroke();
    c.setLineDash([]);
    c.save();
    c.translate(316, 226);
    drawHand(c, 0, 0, 0.74, { open: 0.75, thumb: 'left', fill: null, line: '#5b4a78', dash: [5, 5], width: 2, lit: f !== null ? { [f]: GLOW } : {} });
    c.restore();
    c.font = `600 ${Math.max(14, 12 / z)}px system-ui, sans-serif`;
    c.fillStyle = '#43345f';
    c.textAlign = 'center';
    c.fillText('not there', 312, 166);
    c.textAlign = 'left';
    for (const p of PLACES) {
      const now = this.spot?.id === p.id;
      c.beginPath();
      c.arc(p.x, p.y, now ? 10 : 6, 0, 7);
      c.fillStyle = now ? GLOW : 'rgba(255, 255, 255, 0.55)';
      c.fill();
      c.strokeStyle = now ? '#fff' : 'rgba(40, 30, 30, 0.6)';
      c.lineWidth = now ? 2.6 : 1.4;
      c.stroke();
    }
    c.restore();
  }
  private paintStrip() {
    const cv = this.$('.c-strip') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted' });
    c.fillStyle = pal.bg;
    c.fillRect(0, 0, w, h);
    const [l, r] = [12, 12];
    const X = (v: number) => l + (w - l - r) * v;
    const [cy, sy, bh] = [34, h - 44, 34];
    c.font = '600 13px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.fillText('S1, right hemisphere', l, 22);
    c.fillText('Skin, left half of the body', l, h - 4 - 2);
    c.textAlign = 'center';
    const m = moved(this.weeks);
    for (const s of STRIP) {
      const [a, b] = [X(s.from), X(s.to)];
      c.fillStyle = withAlpha(PART[s.id], 0.85);
      c.fillRect(a, cy, b - a - 2, bh);
      c.fillStyle = '#10131f';
      c.fillText(s.id === 'hand' ? (w > 420 ? 'hand (still says “hand”)' : 'hand') : s.name, (a + b) / 2, cy + 21);
      if (s.id === 'hand') {
        c.strokeStyle = pal.muted;
        c.setLineDash([5, 5]);
        c.strokeRect(a, sy - 10, b - a - 2, bh - 8);
        c.setLineDash([]);
        c.fillStyle = pal.muted;
        c.fillText('gone', (a + b) / 2, sy + 8);
      } else {
        c.fillStyle = withAlpha(PART[s.id], 0.85);
        c.fillRect(a, sy - 10, b - a - 2, bh - 8);
        c.fillStyle = '#10131f';
        c.fillText(s.name, (a + b) / 2, sy + 8);
      }
    }
    c.textAlign = 'left';
    // Fibres straight up, and new ones that cross into the empty part
    const top = cy + bh + 2;
    const bot = sy - 12;
    const fibre = (x1: number, x2: number, col: string, lw: number) => {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(x1, bot);
      c.bezierCurveTo(x1, (top + bot) / 2, x2, (top + bot) / 2, x2, top);
      c.stroke();
    };
    for (let v = 0.012; v < 1; v += 0.024) {
      const s = STRIP.find((q) => v >= q.from && v < q.to)!;
      if (s.id !== 'hand') fibre(X(v), X(v), withAlpha(PART[s.id], 0.6), 1.4);
      else if (v < 0.32 + m.face) fibre(X(0.32 - (v - 0.32) * 0.8), X(v), withAlpha(PART.face, 0.75), 1.4);
      else if (v > 0.68 - m.arm) fibre(X(0.68 + (0.68 - v) * 1.1), X(v), withAlpha(PART.arm, 0.75), 1.4);
    }
    const p = this.spot;
    if (p && p.id !== 'other') {
      fibre(X(p.own), X(p.own), GLOW, 4);
      const f = felt(p, this.weeks);
      const mark = (x: number, wide: number, t: string) => {
        c.strokeStyle = GLOW;
        c.lineWidth = 4;
        c.strokeRect(x - wide / 2, cy, wide, bh);
        c.fillStyle = pal.text;
        c.textAlign = x > w - 60 ? 'right' : x < 60 ? 'left' : 'center';
        const tx = x > w - 60 ? w - r : x < 60 ? l : x;
        const tw = c.measureText(t).width;
        c.fillStyle = pal.bg;
        c.fillRect(tx - (c.textAlign === 'center' ? tw / 2 : c.textAlign === 'right' ? tw : 0) - 4, cy + bh + 21, tw + 8, 18);
        c.fillStyle = pal.text;
        c.fillText(t, tx, cy + bh + 34);
        c.textAlign = 'left';
      };
      mark(X(p.own), 18, p.name.toLowerCase());
      if (f !== null) {
        fibre(X(p.own), X(fingerAt(f)), GLOW, 4);
        mark(X(fingerAt(f)), ((w - l - r) * 0.36) / 5 - 2, FINGER[f]);
      }
    }
  }
  private paintBox() {
    const cv = this.$('.c-box') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const z = w / MW;
    c.save();
    c.scale(z, z);
    c.fillStyle = '#c9a77c';
    c.fillRect(0, 0, MW, MH);
    c.strokeStyle = 'rgba(110, 75, 40, 0.25)';
    c.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      c.beginPath();
      c.moveTo(0, 20 + i * 40);
      c.bezierCurveTo(MW * 0.3, 10 + i * 40, MW * 0.6, 34 + i * 40, MW, 18 + i * 40);
      c.stroke();
    }
    const [x1, x2, y] = [150, 410, 185];
    const skin = '#c98f6b';
    if (this.mirror) {
      // What the eyes see in the glass
      c.fillStyle = 'rgba(214, 232, 244, 0.72)';
      c.fillRect(10, 14, MW / 2 - 14, MH - 28);
      c.save();
      c.globalAlpha = 0.72;
      drawHand(c, x1, y, 2, { open: this.good, thumb: 'right', fill: '#c3a08d', line: '#6d5d58', nails: '#e4cdbf', sleeve: '#5f8581' });
      c.restore();
      c.fillStyle = '#5d6b78';
      c.fillRect(MW / 2 - 6, 6, 8, MH - 12);
      c.fillStyle = '#dff1fb';
      c.fillRect(MW / 2 - 1, 6, 4, MH - 12);
    }
    drawHand(c, x1, y, 2, { open: this.ph.open, thumb: 'right', fill: null, line: '#4c2f78', dash: [4, 4], width: 1.6 });
    drawHand(c, x2, y, 2, { open: this.good, thumb: 'left', fill: skin, line: '#7d4c33', nails: '#efc9b2', sleeve: '#3f6f6a' });
    if (this.ph.pain > 5) {
      c.strokeStyle = '#d32638';
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * (0.1 + i * 0.135);
        const l = 6 + (this.ph.pain - 5) * 5;
        c.beginPath();
        c.moveTo(x1 + Math.cos(a) * 92, y - 14 + Math.sin(a) * 92);
        c.lineTo(x1 + Math.cos(a) * (92 + l), y - 14 + Math.sin(a) * (92 + l));
        c.stroke();
      }
    }
    c.font = `600 ${Math.max(16, 12.5 / z)}px system-ui, sans-serif`;
    c.fillStyle = '#2a1b10';
    c.textAlign = 'center';
    c.fillText(this.mirror ? 'felt (dashed) and seen' : 'the left hand, only felt', x1, 34);
    c.fillText('the right hand', x2, 34);
    c.textAlign = 'left';
    c.restore();
  }
}

if (!customElements.get('nc-the-missing-hand')) customElements.define('nc-the-missing-hand', TheMissingHandElement);
