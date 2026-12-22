import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette, rng, roundRect, withAlpha } from '../shared/canvas';
import { ARROWS, EVENTS, INDEX, landscape, Life, MOOD, PARTS, trap } from './model';

/**
 * <nc-spiral>: eight parts of a life that push each other, three things that can happen, and scissors.
 *
 * Attributes: preset (start | loss | weak | strong | cut | two | second), lab-href.
 */
type View = 'spiral' | 'valley';
interface Start {
  level: number;
  scars?: boolean;
  /** Something that has already happened, and how many days ago */
  event?: number;
  days?: number;
  view?: View;
  arrow?: number;
}
export const SPIRAL_PRESETS: Record<string, Start> = {
  start: { level: 5 },
  loss: { level: 5, event: 2, days: 0 },
  weak: { level: 1, event: 2, days: 0 },
  strong: { level: 8, event: 1, days: 0 },
  cut: { level: 6, event: 2, days: 126 },
  two: { level: 9, event: 2, days: 126 },
  second: { level: 5, scars: true, event: 2, days: 0 },
  valley: { level: 5, view: 'valley' },
};
const [GOOD, MID, LOW] = [[47, 165, 138], [92, 122, 214], [126, 70, 190]];
/** The colour of a mood: green when well, violet when low */
const shade = (m: number, a = 1) => {
  const [p, q, t] = m < 0.5 ? [GOOD, MID, m * 2] : [MID, LOW, m * 2 - 1];
  return `rgba(${p.map((v, i) => Math.round(v + (q[i] - v) * clamp(t, 0, 1))).join(', ')}, ${a})`;
};
const YEAR = 364;
const TURN = 14;
const [CUT, PUSH] = ['#dc5a6a', '#e0a030'];

export class SpiralElement extends SimElement {
  private level = 5;
  private scars = false;
  private cuts = new Set<number>();
  private life = new Life(5, new Set(), false, rng(5));
  private view: View = 'spiral';
  private arrow = 6;
  private rest = 0;
  private beat = 0;
  private hills: number[] = [];
  private drawn = '';
  /** Day on which the last episode began, its length, and the day of the last cut */
  private since = -1;
  private length = 0;
  private cutDay = -1;
  private event = -1;

  protected build(): void {
    this.html(`
      <style>
        .ev { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; margin-bottom: 0.8rem; } .ev span { color: var(--text-muted); font-size: 0.92em; } .two { display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr); gap: 0.9rem; align-items: stretch; } .c-net { aspect-ratio: 460 / 440; cursor: pointer; } .side { display: flex; flex-direction: column; gap: 0.5rem; min-width: 0; } .side .seg { margin: 0; } .c-view { flex: 1; min-height: 300px; height: 300px; } .c-time { height: 118px; margin-top: 0.7rem; border: 0; background: none; border-radius: 0; }
        .low { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); gap: 1.1rem; margin-top: 0.6rem; align-items: start; } .card { border: 1px solid var(--border); border-radius: 12px; padding: 0.7rem 0.9rem 0.8rem; } .card label { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.3rem; } .card select { width: 100%; } .card p { margin: 0.55rem 0 0; } .card .quote { font-style: italic; } .card .reason { font-size: 0.92em; color: var(--text-muted); min-height: 4.4em; } .card button { margin-top: 0.6rem; } .cut-n { font-size: 0.9em; margin-left: 0.6rem; } .say { margin: 0.8rem 0 0; min-height: 5.6em; } .say p { margin: 0 0 0.45rem; }
        @container (max-width: 700px) { .two, .low { grid-template-columns: minmax(0, 1fr); } .c-view { flex: none; } .say { min-height: 9.5em; } } @container (max-width: 520px) { .c-net { aspect-ratio: 340 / 380; } }
      </style>
      <div class="sim" part="sim">
        ${head('The downward spiral', 'Eight parts of a life that push each other. Fourteen arrows. One pair of scissors', '<div class="transport"><button class="play primary" type="button" aria-label="Play"><span aria-hidden="true">▶</span> <span class="lbl">Play</span></button><button class="step" type="button">One week</button><button class="reset" type="button" aria-label="Start again with a new life" title="Start again with a new life">↺</button></div>')}
        <div class="ev"><span>Something happens:</span>${EVENTS.map((e, i) => `<button type="button" data-e="${i}">${e.name}</button>`).join('')}</div>
        <div class="two"><canvas class="c-net" tabindex="0" role="application"></canvas><div class="side">${seg('view', 'Picture', [['spiral', 'the mood as a spiral'], ['valley', 'the mood in a landscape']])}<canvas class="c-view" role="img"></canvas></div></div>
        <canvas class="c-time" role="img"></canvas>
        <div class="low"><div>${slider('pull', 'How strongly the parts pull on each other', 0, 10, 1)}${toggle('scars', 'Every episode leaves a trace', 'afterwards, the parts pull on each other more strongly')}</div>
        <div class="card"><label for="which">Choose an arrow, here or in the picture</label><select id="which">${ARROWS.map((a, i) => `<option value="${i}">${PARTS[INDEX[a.from]].name} → ${PARTS[INDEX[a.to]].name}</option>`).join('')}</select><p class="quote"></p><p class="reason"></p><button class="snip" type="button">Cut this arrow</button><span class="cut-n"></span></div></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['.', 'one week'], ['← →', 'choose an arrow'], ['X', 'cut it or put it back'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ x: () => this.snip() });
    this.root.querySelectorAll<HTMLButtonElement>('.ev button').forEach((b) => b.addEventListener('click', () => this.happen(Number(b.dataset.e))));
    this.onRadio('view', (v) => {
      this.view = v as View;
      this.sync();
    });
    this.onRange('pull', (v) => {
      this.level = v;
      this.life.level = v;
      this.sync();
    });
    this.on('.scars', 'change', (e) => {
      this.scars = (e.target as HTMLInputElement).checked;
      this.life.scars = this.scars;
      if (!this.scars) this.life.trace = 0;
      this.sync();
    });
    this.on('#which', 'change', (e) => {
      this.arrow = Number((e.target as HTMLSelectElement).value);
      this.sync();
    });
    this.on('.snip', 'click', () => this.snip());
    const cv = this.$('.c-net') as HTMLCanvasElement;
    cv.addEventListener('click', (e) => {
      const r = cv.getBoundingClientRect();
      const g = this.shape(r.width);
      const [x, y] = [(e.clientX - r.left) / g.k, (e.clientY - r.top) / g.k];
      let [best, near] = [-1, 17];
      ARROWS.forEach((_, i) => {
        const p = g.path(i);
        for (let t = 0.1; t <= 0.9; t += 0.04) {
          const [a, b] = p(t);
          const d = Math.hypot(a - x, b - y);
          if (d < near) [best, near] = [i, d];
        }
      });
      if (best < 0) return;
      if (best === this.arrow) this.snip();
      else {
        this.arrow = best;
        this.sync();
      }
    });
    cv.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (d) {
        this.arrow = (this.arrow + d + ARROWS.length) % ARROWS.length;
        this.sync();
        this.announce(this.label(this.arrow));
      } else if (e.key === 'Enter') this.snip();
      else return;
      e.preventDefault();
    });
    this.on('.png', 'click', () => this.savePng(['.c-net', '.c-view', '.c-time'].map((s) => this.$(s) as HTMLCanvasElement), 'The downward spiral', 'downward-spiral.png'));
    this.on('.link', 'click', () => {
      const k = Object.keys(SPIRAL_PRESETS).find((n) => SPIRAL_PRESETS[n].level === this.level && !!SPIRAL_PRESETS[n].scars === this.scars);
      void this.copyLinkWith({ preset: k ?? 'start' });
    });
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const p = SPIRAL_PRESETS[name] ?? SPIRAL_PRESETS.start;
    this.level = p.level;
    this.scars = !!p.scars;
    this.view = p.view ?? 'spiral';
    this.arrow = p.arrow ?? 6;
    this.setRadio('view', this.view);
    this.setChecked('scars', this.scars);
    this.fresh();
    if (p.event !== undefined) {
      this.event = p.event;
      this.life.happen(EVENTS[p.event]);
      for (let i = 0; i < (p.days ?? 0); i++) this.live();
    }
    this.sync();
  }
  private fresh() {
    this.cuts.clear();
    this.life = new Life(this.level, new Set(), this.scars, rng(5));
    this.since = this.cutDay = this.event = -1;
    this.length = 0;
    this.rest = 0;
    this.pause();
    this.sync();
  }
  reset(): void {
    this.fresh();
  }
  private happen(i: number) {
    this.event = i;
    this.life.happen(EVENTS[i]);
    if (!this.playing && !this.reducedMotion) this.play();
    else this.sync();
  }
  private snip() {
    if (this.cuts.has(this.arrow)) this.cuts.delete(this.arrow);
    else this.cuts.add(this.arrow);
    this.life.cut = new Set(this.cuts);
    this.cutDay = this.life.day;
    this.sync();
    this.announce(`${this.label(this.arrow)}: ${this.cuts.has(this.arrow) ? 'cut' : 'back in place'}`);
  }
  private label = (i: number) => `${PARTS[INDEX[ARROWS[i].from]].name} → ${PARTS[INDEX[ARROWS[i].to]].name}`;
  /** One day */
  private live() {
    const { ill } = this.life;
    this.life.next();
    if (this.life.ill && !ill) this.since = this.life.day;
    if (ill && !this.life.ill) this.length = this.life.day - this.since;
  }
  stepOnce(): void {
    this.pause();
    for (let i = 0; i < 7; i++) this.live();
    this.sync();
  }
  protected onPlayState(): void {
    if (this.playing && this.reducedMotion) {
      // Without animation: a quarter of a year at once
      this.playing = false;
      for (let i = 0; i < 91; i++) this.live();
    }
    super.onPlayState();
    this.sync();
  }
  protected tick(dt: number): void {
    this.beat += dt;
    this.rest += dt * 12;
    const week = Math.floor(this.life.day / 7);
    for (; this.rest >= 1; this.rest--) this.live();
    if (Math.floor(this.life.day / 7) !== week) this.sync();
    else this.render();
  }

  private words(): string {
    const { life } = this;
    const m = life.x[MOOD];
    const n = this.cuts.size;
    const weeks = (d: number) => `${Math.max(1, Math.round(d / 7))} week${Math.round(d / 7) > 1 ? 's' : ''}`;
    const last = life.events[life.events.length - 1];
    if (!last) return `<p><strong>${life.day ? `Week ${Math.floor(life.day / 7) + 1}. ` : ''}Everything is quiet.</strong> The discs show how full each part is. The mood goes up and down a little, as it does in everybody. Now let something happen, and watch in which order the discs fill.</p>`;
    const name = EVENTS[this.event].name;
    const loop = trap(life.setting);
    if (life.left > 0) return `<p><strong>${name[0].toUpperCase()}${name.slice(1)}.</strong> ${life.left > last[1] / 2 ? 'The trouble comes from outside. Follow the arrows: what fills next?' : m > 0.5 ? 'By now, most of the push comes from the parts themselves.' : 'The parts push each other. Will it still go on when the push from outside is over?'}</p>`;
    const over = life.day - last[0] - last[1];
    if (life.ill) {
      const text = n
        ? loop
          ? `You have cut ${n === 1 ? 'one arrow' : `${n} arrows`}, but there are other ways round, and the loop still holds. ${n === 1 ? 'Try another arrow, or a second one.' : 'Look for the arrows with the strongest flow.'}`
          : `With ${n === 1 ? 'this arrow' : 'these arrows'} cut, the loop cannot keep itself going any more. The parts let go one after another, each with its own speed. The hippocampus is the slowest.`
        : !loop
          ? 'But the parts push each other only weakly, and they are already letting go.'
          : `Nobody is pushing from outside any more. The parts push each other, round and round. This is what a downward spiral is. Choose an arrow and cut it.`;
      return `<p><strong>${last[1] === EVENTS[0].days ? 'The bad week' : last[1] === EVENTS[1].days ? 'The hard month' : 'The event'} has been over for ${weeks(over)}, and the mood is still low.</strong> ${text}</p>`;
    }
    if (this.length > 70 && this.since >= last[0]) {
      const head = `<p><strong>The episode is over after ${weeks(this.length)}.</strong> `;
      if (n && Math.max(...life.x) > 0.4) return `${head}But the discs are not empty yet. If you put the arrow${n > 1 ? 's' : ''} back now, everything may begin again. Many people stop a treatment at exactly this point, because they feel well. Wait some more weeks.</p>`;
      if (n) return `${head}You can put the arrow${n > 1 ? 's' : ''} back now. Try it: ${loop ? 'nothing happens' : 'probably nothing happens'}, because all the parts are at rest. The second resting place is still there, but nobody is in it.</p>`;
      return `${head}It ended without a cut. In all these months, life outside the loop changes as well: other people help, and problems get solved.${this.scars ? ` But it has left a trace: the parts pull on each other more strongly now (${Math.min(10, this.level + life.trace)} of 10). What does a hard month do now?` : ''}</p>`;
    }
    if (m > 0.3) return `<p><strong>The event is over.</strong> ${loop ? 'Now it is a question of a few weeks: back up, or further down?' : 'The mood is low, but the parts do not hold it there.'}</p>`;
    if (this.length && this.since >= last[0]) return `<p><strong>Back to normal ${weeks(over)} after the event.</strong> It was a hard time, and the mood was far down for some weeks. That is what a loss does to people. But the arrows were too weak to hold it there. ${this.event < 2 ? '' : 'Now make them stronger, and let the same thing happen again.'}</p>`;
    return `<p><strong>Back to normal${over > 0 ? ` ${weeks(over)} after the event` : ''}.</strong> All the arrows were there, and they did push. But it was not enough to keep the loop going. ${this.event < 2 ? 'Try a stronger event, or a stronger pull.' : 'Now make the pull stronger.'}</p>`;
  }
  private sync() {
    const { life } = this;
    this.setRange('pull', this.level, life.trace ? `${this.level} + ${life.trace}` : `${this.level} of 10`);
    const a = ARROWS[this.arrow];
    const cut = this.cuts.has(this.arrow);
    (this.$('#which') as HTMLSelectElement).value = String(this.arrow);
    this.text('.quote', a.say);
    this.text('.reason', a.why);
    this.text('.snip', cut ? 'Put this arrow back' : 'Cut this arrow');
    this.text('.cut-n', this.cuts.size ? `${this.cuts.size} cut` : '');
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const pc = (v: number) => `${Math.round(v * 100)}%`;
    this.$('.c-net').setAttribute('aria-label', `A loop of eight parts. ${PARTS.map((p, i) => `${p.name} ${pc(life.x[i])}`).join(', ')}. Chosen arrow: ${this.label(this.arrow)}${cut ? ', cut' : ''}. Left and right choose another arrow, Enter cuts it.`);
    const down = life.x[MOOD];
    this.$('.c-view').setAttribute('aria-label', this.view === 'spiral' ? `The mood of the last year as a line that goes round once in two weeks. It is now ${down > 0.6 ? 'far down' : down > 0.3 ? 'half-way down' : 'near the top'}.` : `A landscape with ${trap(life.setting) ? 'two valleys, one for “well” and one for “depressed”' : 'one valley, “well”'}. The ball is ${down > 0.6 ? 'in the valley “depressed”' : down > 0.3 ? 'between the two sides' : 'in the valley “well”'}.`);
    this.$('.c-time').setAttribute('aria-label', `The mood over the last year, week ${Math.floor(life.day / 7) + 1}: ${pc(1 - down)} of the best.`);
    this.render();
  }

  protected render(): void {
    this.net();
    if (this.view === 'spiral') this.helix();
    else this.valley();
    this.strip();
  }
  private shape(width: number) {
    const small = width < 440;
    const [W, H, R, r] = small ? [340, 380, 131, 33] : [460, 440, 171, 38];
    const [cx, cy] = [W / 2, H / 2];
    const at = (i: number): [number, number] => {
      const a = (-112.5 + i * 45) * (Math.PI / 180);
      return [cx + Math.cos(a) * R, cy + Math.sin(a) * R * (small ? 1.14 : 1)];
    };
    const path = (i: number) => {
      const [p, q] = [at(INDEX[ARROWS[i].from]), at(INDEX[ARROWS[i].to])];
      const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
      const d = Math.hypot(dx, dy);
      const b = d < R ? 13 : 26;
      const [mx, my] = [(p[0] + q[0]) / 2 + (dy / d) * b, (p[1] + q[1]) / 2 - (dx / d) * b];
      const e = (r + 5) / d;
      return (u: number): [number, number] => {
        const t = e + u * (1 - 2 * e - 0.012);
        const k = 1 - t;
        return [k * k * p[0] + 2 * k * t * mx + t * t * q[0], k * k * p[1] + 2 * k * t * my + t * t * q[1]];
      };
    };
    return { k: width / W, small, r, at, path, cx, cy };
  }
  private net() {
    const cv = this.$('.c-net') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', bg: '--bg', body: '--surface-2', line: '--border-strong', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    const g = this.shape(w);
    c.save();
    c.scale(g.k, g.k);
    c.lineCap = 'round';
    const { x } = this.life;
    const order = ARROWS.map((_, i) => i).sort((a, b) => Number(a === this.arrow) - Number(b === this.arrow));
    for (const i of order) {
      const a = ARROWS[i];
      const p = g.path(i);
      const flow = x[INDEX[a.from]];
      const cut = this.cuts.has(i);
      const chosen = i === this.arrow;
      const lw = 1.6 + 5 * a.w * flow;
      const stroke = (u0: number, u1: number) => {
        c.beginPath();
        for (let q = 0; q <= 12; q++) {
          const [X, Y] = p(u0 + ((u1 - u0) * q) / 12);
          q ? c.lineTo(X, Y) : c.moveTo(X, Y);
        }
        c.stroke();
      };
      if (chosen) {
        c.strokeStyle = withAlpha(pal.accent, 0.4);
        c.lineWidth = lw + 9;
        stroke(0, 1);
      }
      const col = cut ? withAlpha(CUT, 0.85) : withAlpha(pal.text, 0.3 + 0.55 * flow);
      c.strokeStyle = col;
      c.lineWidth = cut ? 1.8 : lw;
      if (cut) {
        c.setLineDash([3, 6]);
        stroke(0, 0.4);
        stroke(0.6, 1);
        c.setLineDash([]);
        const [X, Y] = p(0.5);
        c.lineWidth = 3;
        c.beginPath();
        for (const [u, v] of [[1, 1], [1, -1]]) {
          c.moveTo(X - 6 * u, Y - 6 * v);
          c.lineTo(X + 6 * u, Y + 6 * v);
        }
        c.stroke();
      } else stroke(0, 0.93);
      const [ax, ay] = p(0.86);
      const [bx, by] = p(1);
      const t = Math.atan2(by - ay, bx - ax);
      const s = 7 + lw * 0.9;
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(bx, by);
      c.lineTo(bx - Math.cos(t - 0.45) * s, by - Math.sin(t - 0.45) * s);
      c.lineTo(bx - Math.cos(t + 0.45) * s, by - Math.sin(t + 0.45) * s);
      c.fill();
      if (!cut && flow > 0.3) {
        const u = (this.beat * (0.25 + 0.7 * flow) + i * 0.37) % 1;
        const [X, Y] = p(0.04 + u * 0.82);
        c.fillStyle = shade(flow);
        c.strokeStyle = pal.bg;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(X, Y, 4 + 3 * a.w * flow, 0, 7);
        c.fill();
        c.stroke();
      }
    }
    PARTS.forEach((p, i) => {
      const [X, Y] = g.at(i);
      const v = x[i];
      c.fillStyle = pal.body;
      c.beginPath();
      c.arc(X, Y, g.r, 0, 7);
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = shade(v, 0.75);
      const top = Y + g.r - 2 * g.r * v;
      c.beginPath();
      c.moveTo(X - g.r, Y + g.r);
      for (let q = 0; q <= 10; q++) c.lineTo(X - g.r + (2 * g.r * q) / 10, top + (this.reducedMotion ? 0 : Math.sin(this.beat * 2 + q * 0.9 + i) * 1.6));
      c.lineTo(X + g.r, Y + g.r);
      c.fill();
      c.restore();
      c.strokeStyle = i === MOOD ? pal.text : pal.line;
      c.lineWidth = i === MOOD ? 3 : 2;
      c.beginPath();
      c.arc(X, Y, g.r, 0, 7);
      c.stroke();
      if (i === 0 && this.life.left > 0) {
        c.strokeStyle = PUSH;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(X, Y, g.r + 5, 0, 7);
        c.stroke();
      }
      c.textAlign = 'center';
      c.font = `600 ${g.small ? 11 : 12}px system-ui, sans-serif`;
      c.lineJoin = 'round';
      c.strokeStyle = withAlpha(pal.bg, 0.75);
      c.lineWidth = 3.5;
      c.strokeText(p.short, X, Y + 4);
      c.fillStyle = pal.text;
      c.fillText(p.short, X, Y + 4);
    });
    if (this.life.left > 0) {
      const [X, Y] = g.at(0);
      c.fillStyle = pal.text;
      c.textAlign = 'left';
      c.font = `600 ${g.small ? 12 : 13}px system-ui, sans-serif`;
      c.fillText(EVENTS[this.event].name, 10, Math.max(16, Y - g.r - 12));
      c.strokeStyle = PUSH;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(X - g.r - 16, Y - g.r + 2);
      c.lineTo(X - g.r * 0.86 - 3, Y - g.r * 0.62);
      c.stroke();
    }
    c.restore();
  }
  private helix() {
    const cv = this.$('.c-view') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', bg: '--bg', line: '--border-strong' });
    c.clearRect(0, 0, w, h);
    const R = Math.min(w * 0.33, 150);
    const cx = w * 0.45;
    const tilt = 0.27;
    const top = R * tilt + 18;
    const Y = (m: number) => top + ((m - 0.08) / 0.84) * (h - top - R * tilt - 26);
    const { mood, day } = this.life;
    const from = Math.max(0, day - YEAR);
    const pt = (d: number): [number, number, number] => {
      const a = (d / TURN) * Math.PI * 2 - Math.PI / 2;
      const i = Math.floor(d);
      const m = mood[i] + ((mood[i + 1] ?? mood[i]) - mood[i]) * (d - i);
      return [cx + R * Math.cos(a), Y(m) + R * tilt * Math.sin(a), Math.sin(a)];
    };
    c.strokeStyle = withAlpha(pal.line, 0.8);
    c.lineWidth = 1.4;
    c.setLineDash([3, 5]);
    for (const m of [0.13, 0.88]) {
      c.beginPath();
      c.ellipse(cx, Y(m), R, R * tilt, 0, 0, 7);
      c.stroke();
    }
    c.setLineDash([]);
    c.fillStyle = pal.muted;
    c.font = '13px system-ui, sans-serif';
    c.fillText('well', cx + R + 10, Y(0.13) + 4);
    c.fillText('depressed', Math.min(cx + R + 10, w - 68), Y(0.88) + 4);
    c.lineCap = 'round';
    for (const front of [false, true]) {
      for (let d = from + 0.5; d <= day; d += 0.5) {
        const [x0, y0] = pt(d - 0.5);
        const [x1, y1, z] = pt(d);
        if (z > 0 !== front) continue;
        const age = 1 - (day - d) / YEAR;
        c.strokeStyle = shade(mood[Math.floor(d)], (front ? 0.95 : 0.4) * (0.12 + 0.88 * age ** 1.6));
        c.lineWidth = front ? 3.6 : 2.2;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
      }
    }
    const [x, y] = pt(day);
    c.fillStyle = shade(mood[day]);
    c.strokeStyle = pal.text;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(x, y, 8, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = pal.muted;
    c.font = '12px system-ui, sans-serif';
    c.fillText('once round = two weeks', 10, h - 9);
  }
  private valley() {
    const cv = this.$('.c-view') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', body: '--surface-2', line: '--border-strong' });
    const { life } = this;
    const key = `${life.setting.pull} ${[...life.cut]} ${life.push.toFixed(2)}`;
    if (key !== this.drawn) {
      this.drawn = key;
      this.hills = landscape(life.setting, life.push);
    }
    const v = this.hills;
    const N = v.length - 1;
    const low = Math.min(...v.slice(0, Math.round(N * 0.35)));
    const X = (m: number) => 14 + m * (w - 28);
    const Y = (m: number) => {
      const q = clamp(m, 0, 1) * N;
      const i = Math.min(N - 1, Math.floor(q));
      // Very steep parts are flattened, so that the picture stays inside its frame
      const up = (v[i] + (v[i + 1] - v[i]) * (q - i) - low) * h * 3.4;
      return h * 0.5 - 0.4 * h * Math.tanh(up / (0.4 * h));
    };
    c.clearRect(0, 0, w, h);
    c.fillStyle = pal.body;
    c.beginPath();
    c.moveTo(X(0), h - 26);
    for (let i = 0; i <= 80; i++) c.lineTo(X(i / 80), Y(i / 80));
    c.lineTo(X(1), h - 26);
    c.fill();
    c.lineWidth = 3.5;
    for (let i = 1; i <= 80; i++) {
      c.strokeStyle = shade(i / 80);
      c.beginPath();
      c.moveTo(X((i - 1) / 80), Y((i - 1) / 80));
      c.lineTo(X(i / 80), Y(i / 80));
      c.stroke();
    }
    const m = life.x[MOOD];
    c.fillStyle = shade(m);
    c.strokeStyle = pal.text;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(X(m), Y(m) - 12, 11, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = pal.muted;
    c.font = '13px system-ui, sans-serif';
    c.fillText('well', X(0) + 4, h - 9);
    c.textAlign = 'right';
    c.fillText('depressed', X(1) - 4, h - 9);
    c.textAlign = 'center';
    c.fillText('the ball rolls downhill', w / 2, 20);
    c.textAlign = 'left';
  }
  private strip() {
    const cv = this.$('.c-time') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { muted: '--text-muted', text: '--text', body: '--surface-2' });
    c.clearRect(0, 0, w, h);
    const { mood, day, events } = this.life;
    const from = Math.max(0, day - YEAR);
    const [L, R, T, B] = [2, w - 2, 20, h - 20];
    const X = (d: number) => L + ((d - from) / YEAR) * (R - L);
    const Y = (m: number) => T + 4 + m * (B - T - 8);
    c.fillStyle = withAlpha(pal.body, 0.8);
    roundRect(c, L, T, R - L, B - T, 6);
    c.fill();
    c.save();
    c.beginPath();
    c.rect(L, 0, R - L, h);
    c.clip();
    for (const [d, n] of events) {
      c.fillStyle = withAlpha(PUSH, 0.42);
      c.fillRect(X(d), T, Math.max(3, X(Math.min(d + n, Math.max(day, d + 1))) - X(d)), B - T);
    }
    c.lineWidth = 3;
    c.lineCap = 'round';
    for (let d = from + 1; d <= day; d++) {
      c.strokeStyle = shade(mood[d]);
      c.beginPath();
      c.moveTo(X(d - 1), Y(mood[d - 1]));
      c.lineTo(X(d), Y(mood[d]));
      c.stroke();
    }
    if (this.cutDay > from && this.cuts.size) {
      c.strokeStyle = CUT;
      c.lineWidth = 2;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(X(this.cutDay), T);
      c.lineTo(X(this.cutDay), B);
      c.stroke();
      c.setLineDash([]);
    }
    c.restore();
    c.fillStyle = pal.text;
    c.font = '600 12.5px system-ui, sans-serif';
    c.fillText('Mood', L, 13);
    c.font = '12px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.textAlign = 'center';
    for (let q = Math.ceil(from / 7 / 13) * 13; q * 7 <= from + YEAR; q += 13) c.fillText(q ? `week ${q}` : 'start', clamp(X(q * 7), 22, w - 28), h - 4);
    c.textAlign = 'left';
  }
}

if (!customElements.get('nc-spiral')) customElements.define('nc-spiral', SpiralElement);
