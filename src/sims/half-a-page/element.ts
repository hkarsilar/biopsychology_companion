import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, rng, roundRect } from '../shared/canvas';
import { cross, halve, hours, HOUSES, isLeft, LINES, missed, named, off, PH, PW, SHEET, STARS, type Job, type Stand, type Who } from './model';

/**
 * <nc-half-a-page>: the paper tests for neglect. Do them yourself, then watch somebody with neglect, and somebody who is blind on the left.
 *
 * Attributes: preset (start | lines | stars | cue | half | clock | town), lab-href.
 */
interface Preset {
  who: Who;
  job: Job;
  cue?: boolean;
  /** Let the patient do it at once */
  go?: boolean;
}
export const PAGE_PRESETS: Record<string, Preset> = {
  start: { who: 'you', job: 'lines' },
  lines: { who: 'neglect', job: 'lines', go: true },
  stars: { who: 'neglect', job: 'stars', go: true },
  cue: { who: 'neglect', job: 'stars', cue: true, go: true },
  half: { who: 'half', job: 'stars', go: true },
  clock: { who: 'neglect', job: 'clock', go: true },
  town: { who: 'neglect', job: 'town', go: true },
};
const NAME: Record<Who, string> = { you: 'You', neglect: 'Neglect', half: 'Half a field' };
const INK = '#2b2f3a';
const CLOCK = { x: 380, y: 222, r: 172 };
interface Step {
  x: number;
  y: number;
  /** Star, line, hour or house */
  id: number;
  /** Where on the line */
  at?: number;
  name?: string;
}

export class HalfAPageElement extends SimElement {
  private who: Who = 'you';
  private job: Job = 'lines';
  private cue = false;
  private stand: Stand = 'church';
  private todo: Step[] = [];
  private done: Step[] = [];
  private pen = { x: 640, y: 420 };
  private wait = 0;
  private seed = 5;
  /** Results: lines (percent) and stars (missed) */
  private lines: Partial<Record<Who | 'cue', number>> = {};
  private stars: Partial<Record<Who | 'cue', { left: number; right: number }>> = {};
  private cursor = { x: 380, y: 220, on: false };

  protected build(): void {
    this.html(`
      <style>
        .c-page { aspect-ratio: ${PW} / ${PH}; border-radius: 10px; touch-action: manipulation; } .c-page[data-mine] { cursor: crosshair; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.9rem; margin: 0.6rem 0; align-items: center; } .low { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 1rem; align-items: start; } .low[data-one] { grid-template-columns: minmax(0, 1fr); } .low[data-one] table { display: none; } .say { min-height: 8em; margin: 0; } table { width: 100%; border-collapse: collapse; font-size: 0.9em; } th, td { text-align: left; padding: 0.3rem 0.4rem; border-bottom: 1px solid var(--border); } th { font-weight: 600; } td { font-variant-numeric: tabular-nums; }
        @container (max-width: 680px) { .low { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Half a page', 'Four tests that need nothing but paper and a pencil.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="bar">${seg('job', 'Test', [['lines', 'Halve the lines'], ['stars', 'Cross out the stars'], ['clock', 'Draw a clock'], ['town', 'The square in the head']])}</div>
        <div class="bar">${seg('who', 'Who does it?', [['you', 'You'], ['neglect', 'Somebody with neglect'], ['half', 'Somebody with half a field']])}</div>
        <canvas class="c-page" tabindex="0" role="application"></canvas>
        <div class="bar"><button type="button" class="primary go">Let them do it</button><button type="button" class="ready">I am done</button><button type="button" class="fresh">A clean page</button><button type="button" class="turn">Go to the other side</button><span class="cuebox">${toggle('cue', 'A red line on the left edge', '“Always start at the red line”')}</span></div>
        <div class="low"><div class="caption say" aria-live="polite"></div>
          <table><thead><tr><th scope="col">Results</th><th scope="col">The middle of the lines</th><th scope="col">Stars missed</th></tr></thead><tbody></tbody></table></div>
        ${footer([['← → ↑ ↓', 'move the pencil on the page'], ['Enter', 'make a mark'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('job', (v) => this.enter({ who: this.who, job: v as Job, cue: this.cue }));
    this.onRadio('who', (v) => this.enter({ who: v as Who, job: this.job, cue: this.cue, go: v !== 'you' }));
    this.on('.cue', 'change', (e) => this.enter({ who: this.who, job: this.job, cue: (e.target as HTMLInputElement).checked, go: this.who !== 'you' }));
    this.on('.go', 'click', () => this.start());
    this.on('.ready', 'click', () => this.finish());
    this.on('.fresh', 'click', () => this.enter({ who: this.who, job: this.job, cue: this.cue }));
    this.on('.turn', 'click', () => {
      this.stand = this.stand === 'church' ? 'hall' : 'church';
      this.start();
    });
    const cv = this.$('.c-page');
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      this.mark((((e as PointerEvent).clientX - r.left) / r.width) * PW, (((e as PointerEvent).clientY - r.top) / r.height) * PH);
    });
    cv.addEventListener('keydown', (e) => {
      const k = (e as KeyboardEvent).key;
      const d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[k];
      if (!d && k !== 'Enter') return;
      e.preventDefault();
      e.stopPropagation();
      const c = this.cursor;
      c.on = true;
      if (d) this.cursor = { x: clamp(c.x + d[0], 0, PW), y: clamp(c.y + d[1], 0, PH), on: true };
      else this.mark(c.x, c.y);
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([cv as HTMLCanvasElement], 'Half a page', 'half-a-page.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.entries(PAGE_PRESETS).find(([, p]) => p.who === this.who && p.job === this.job && Boolean(p.cue) === this.cue)?.[0] ?? this.job }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.stand = 'church';
    this.enter(PAGE_PRESETS[name] ?? PAGE_PRESETS.start);
  }
  reset(): void {
    this.lines = {};
    this.stars = {};
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}
  private enter(p: Preset) {
    this.who = p.who;
    this.job = p.job;
    this.cue = p.cue ?? false;
    this.done = [];
    this.todo = [];
    this.pause();
    if (p.go) this.start();
    else this.sync();
  }
  /** Somebody else holds the pencil */
  private start() {
    const r = rng(this.seed++);
    const { who, cue } = this;
    this.done = [];
    this.pen = { x: 660, y: 425 };
    if (this.job === 'lines')
      this.todo = LINES.map((l, i) => {
        const at = halve(who, l, cue, r);
        return { x: at, y: l[2], id: i, at };
      });
    else if (this.job === 'stars') this.todo = cross(who, cue, r).map((i) => ({ x: SHEET[i].x, y: SHEET[i].y, id: i }));
    else if (this.job === 'clock')
      this.todo = hours(who, cue).map(({ h, angle }) => {
        const a = ((angle - 90) * Math.PI) / 180;
        return { x: CLOCK.x + Math.cos(a) * (CLOCK.r - 26), y: CLOCK.y + Math.sin(a) * (CLOCK.r - 26), id: h };
      });
    else
      this.todo = named(who, this.stand).map((n) => {
        const i = HOUSES.findIndex((h) => h.name === n);
        return { ...house(i), id: i, name: n };
      });
    this.wait = 0.5;
    if (this.reducedMotion) {
      this.done = this.todo;
      this.todo = [];
      this.finish();
    } else {
      this.sync();
      this.play();
    }
  }
  private mark(x: number, y: number) {
    if (this.who !== 'you' || this.todo.length) return;
    if (this.job === 'lines') {
      let best = -1;
      LINES.forEach(([a, b, ly], i) => {
        if (x > a - 12 && x < b + 12 && Math.abs(y - ly) < 24 && (best < 0 || Math.abs(y - ly) < Math.abs(y - LINES[best][2]))) best = i;
      });
      if (best < 0) return;
      this.done = [...this.done.filter((d) => d.id !== best), { x: clamp(x, LINES[best][0], LINES[best][1]), y: LINES[best][2], id: best, at: x }];
      if (this.done.length === LINES.length) return this.finish();
    } else if (this.job === 'stars') {
      const i = SHEET.findIndex((m) => Math.hypot(m.x - x, m.y - y) < 21);
      if (i < 0 || SHEET[i].kind !== 'star') return;
      if (this.done.some((d) => d.id === i)) this.done = this.done.filter((d) => d.id !== i);
      else this.done.push({ x: SHEET[i].x, y: SHEET[i].y, id: i });
      if (this.done.length === STARS.length) return this.finish();
    } else return;
    this.sync();
  }
  private get slotName(): Who | 'cue' {
    return this.who === 'neglect' && this.cue ? 'cue' : this.who;
  }
  private finish() {
    if (this.job === 'lines' && this.done.length) this.lines[this.slotName] = this.done.reduce((s, d) => s + off(LINES[d.id], d.at ?? d.x), 0) / this.done.length;
    if (this.job === 'stars') this.stars[this.slotName] = missed(this.done.map((d) => d.id));
    this.pause();
    this.sync(true);
  }
  protected tick(dt: number): void {
    const next = this.todo[0];
    if (!next) return this.finish();
    this.wait -= dt;
    const k = 1 - Math.exp(-dt * 13);
    this.pen.x += (next.x - this.pen.x) * k;
    this.pen.y += (next.y - this.pen.y) * k;
    if (this.wait <= 0) {
      this.done.push(next);
      this.todo.shift();
      this.pen = { x: next.x, y: next.y };
      this.wait = this.job === 'stars' ? 0.26 : this.job === 'town' ? 0.6 : 0.5;
    }
  }

  private sync(end = false) {
    const { who, job } = this;
    const mine = who === 'you' && (job === 'lines' || job === 'stars');
    this.setRadio('job', job);
    this.setRadio('who', who);
    this.setChecked('cue', this.cue);
    this.$('.cuebox').hidden = who !== 'neglect' || job === 'town';
    this.$('.go').hidden = mine;
    this.$('.go').textContent = who === 'you' ? 'Show how it usually goes' : 'Let them do it';
    this.$('.ready').hidden = !(mine && job === 'stars');
    this.$('.turn').hidden = job !== 'town';
    this.$('.low').toggleAttribute('data-one', job === 'clock' || job === 'town');
    this.$('.c-page').toggleAttribute('data-mine', mine);
    const kind = this.slotName;
    let s = '';
    if (job === 'lines') {
      const v = this.lines[kind];
      if (mine) s = this.done.length < LINES.length || v === undefined ? `<strong>Click on the middle of every line.</strong> Do not measure. ${this.done.length} of ${LINES.length} done.` : `<strong>You are off by ${Math.abs(v).toFixed(1)} percent of half a line, to the ${v < 0 ? 'left' : 'right'}.</strong> Most people miss the middle by one or two percent, and a little more often to the left.`;
      else if (!end) s = 'The lines are not hard to see. Look where the marks go.';
      else if (who === 'half') s = '<strong>A little too far to the left.</strong> These people see nothing on the left of where they look, but they know it. They look over there, and they rather do too much of it.';
      else s = this.cue ? '<strong>Better.</strong> The red line is a thing to look for, and with it, the left half of each line begins to exist.' : '<strong>Much too far to the right.</strong> The mark is in the middle of the part that counts. It is the longest lines that go wrong most. And ask her: she is quite satisfied with it.';
    } else if (job === 'stars') {
      const m = missed(this.done.map((d) => d.id));
      const twice = this.done.length - new Set(this.done.map((d) => d.id)).size;
      if (mine) s = end || this.stars.you ? (this.stars.you && end ? `<strong>You missed ${m.left} on the left and ${m.right} on the right.</strong> ${m.left + m.right ? 'Nobody is perfect.' : 'All of them.'} Now let somebody else do it.` : `<strong>Cross out every small star.</strong> ${this.done.length} so far.`) : `<strong>Cross out every small star. No big ones, no letters.</strong> Click on them. ${this.done.length} so far. Say when you are done.`;
      else if (!end) s = who === 'neglect' ? 'Look where she begins.' : 'Watch how often he goes back to the left edge.';
      else if (who === 'half') s = '<strong>Nearly all of them.</strong> Half of the view is blind. But eyes can move, and his attention can go to the left. It takes him longer.';
      else s = `<strong>She missed ${m.left} on the left and ${m.right} on the right${twice ? `, and she crossed out ${twice} on the right a second time` : ''}.</strong> ${this.cue ? 'The red line helps, but only as long as somebody reminds her of it.' : 'Then she puts the pencil down. “Finished.” Nobody has told her that there is a left half.'}`;
    } else if (job === 'clock') {
      s = !end ? 'A circle is given. The task is to write in the hours.' : who === 'neglect' ? (this.cue ? '<strong>Better.</strong> The hours reach the other side now.' : '<strong>All twelve hours have to fit into the right half.</strong> Seven to eleven belong to the left. She knows them, she writes them, and she puts them where there is a place for her.') : who === 'half' ? '<strong>A normal clock.</strong> Whoever is blind on one side still knows that a clock has a left half.' : '<strong>A normal clock.</strong>';
    } else {
      const from = this.stand === 'church' ? 'the church' : 'the town hall';
      s = !end ? `“Close your eyes. You are standing in front of ${from}, and you look across the square. Tell me what you see.”` : who === 'neglect' ? `<strong>Only the houses on the right, seen from ${from}.</strong> There is no paper and nothing to look at. ${this.stand === 'church' ? 'Does she not know the others any more? Let her go to the other side of the square, in her mind.' : 'Now she names exactly the houses that were missing, and does not mention the first ones. She knew all of them, all the time.'}` : '<strong>All ten houses, from both sides.</strong>';
    }
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const side = (v: number) => (Math.abs(v) < 1 ? 'in the middle' : `${Math.round(Math.abs(v))}% too far ${v > 0 ? 'right' : 'left'}`);
    const rows: [Who | 'cue', string][] = [['you', NAME.you], ['neglect', NAME.neglect], ['cue', 'Neglect, with the red line'], ['half', NAME.half]];
    const html = rows
      .map(([k, n]) => {
        const [l, m] = [this.lines[k], this.stars[k]];
        return `<tr><th scope="row">${n}</th><td>${l === undefined ? '·' : side(l)}</td><td>${m ? `${m.left} left, ${m.right} right` : '·'}</td></tr>`;
      })
      .join('');
    const body = this.$('tbody');
    if (body.innerHTML !== html) body.innerHTML = html;
    const label = { lines: `A page with ${LINES.length} lines. ${this.done.length} are halved.`, stars: `A page with ${STARS.length} small stars, and big ones and letters between them. ${this.done.length} crosses.`, clock: `A clock with ${this.done.length} hours.`, town: `A plan of a square with ten houses. ${this.done.length} are named${this.done.length ? `: ${this.done.map((d) => d.name).join(', ')}` : ''}.` }[job];
    this.$('.c-page').setAttribute('aria-label', label);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-page') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.save();
    c.scale(w / PW, w / PW);
    c.fillStyle = '#fbf8f0';
    c.fillRect(0, 0, PW, PH);
    c.lineCap = 'round';
    if (this.cue && this.job !== 'town') {
      c.fillStyle = '#d23a2c';
      c.fillRect(0, 0, 9, PH);
    }
    const slash = (x: number, y: number, r: number) => {
      c.strokeStyle = '#1b56c4';
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(x - r * 0.7, y + r);
      c.lineTo(x + r * 0.7, y - r);
      c.stroke();
    };
    const font = (px: number, weight = 600) => `${weight} ${px}px system-ui, sans-serif`;
    if (this.job === 'lines') {
      const over = this.who !== 'you' ? !this.todo.length : this.done.length === LINES.length;
      LINES.forEach(([a, b, y], i) => {
        c.strokeStyle = INK;
        c.lineWidth = 3.4;
        c.beginPath();
        c.moveTo(a, y);
        c.lineTo(b, y);
        c.stroke();
        const d = this.done.find((q) => q.id === i);
        if (d) slash(d.at ?? d.x, y, 14);
        if (over && d) {
          c.fillStyle = '#17794a';
          const m = (a + b) / 2;
          c.beginPath();
          c.moveTo(m, y + 5);
          c.lineTo(m - 7, y + 17);
          c.lineTo(m + 7, y + 17);
          c.fill();
        }
      });
    } else if (this.job === 'stars') {
      const times = new Map<number, number>();
      for (const d of this.done) times.set(d.id, (times.get(d.id) ?? 0) + 1);
      SHEET.forEach((m, i) => {
        c.save();
        c.translate(m.x, m.y);
        c.fillStyle = INK;
        c.strokeStyle = INK;
        if (m.kind === 'letter') {
          c.font = font(23, 500);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(m.text!, 0, 0);
        } else {
          c.rotate(m.turn);
          star(c, m.kind === 'big' ? 19 : 10.5);
          c.lineWidth = 1.8;
          c.stroke();
        }
        c.restore();
        const n = times.get(i) ?? 0;
        if (n) slash(m.x, m.y, 15);
        if (n > 1) slash(m.x + 7, m.y, 15);
        if (!n && m.kind === 'star' && this.who !== 'you' && !this.todo.length && this.done.length && isLeft(i)) {
          c.strokeStyle = '#d2502c';
          c.lineWidth = 2;
          c.setLineDash([3, 4]);
          c.beginPath();
          c.arc(m.x, m.y, 18, 0, 7);
          c.stroke();
          c.setLineDash([]);
        }
      });
    } else if (this.job === 'clock') {
      c.strokeStyle = INK;
      c.lineWidth = 3.4;
      c.beginPath();
      c.arc(CLOCK.x, CLOCK.y, CLOCK.r, 0, 7);
      c.stroke();
      c.fillStyle = '#1b56c4';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'italic 600 27px Georgia, serif';
      for (const d of this.done) c.fillText(String(d.id), d.x, d.y);
      if (this.done.length === 12) {
        c.strokeStyle = '#1b56c4';
        c.lineWidth = 3.6;
        const hand = (h: number, len: number) => {
          const p = this.done.find((d) => d.id === h)!;
          const a = Math.atan2(p.y - CLOCK.y, p.x - CLOCK.x);
          c.beginPath();
          c.moveTo(CLOCK.x, CLOCK.y);
          c.lineTo(CLOCK.x + Math.cos(a) * len, CLOCK.y + Math.sin(a) * len);
          c.stroke();
        };
        hand(10, 74);
        hand(2, 112);
      }
    } else this.town(c, font);
    // The pencil
    const p = this.todo.length ? this.pen : this.who === 'you' && this.cursor.on ? this.cursor : null;
    if (p && this.job !== 'town') {
      c.save();
      c.translate(p.x, p.y);
      c.rotate(0.62);
      c.fillStyle = '#e8c9a0';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-7, -17);
      c.lineTo(7, -17);
      c.fill();
      c.fillStyle = '#1b56c4';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-2.6, -6.5);
      c.lineTo(2.6, -6.5);
      c.fill();
      c.fillStyle = '#e0a52c';
      c.fillRect(-7, -112, 14, 95);
      c.fillStyle = '#c78c1c';
      c.fillRect(2.4, -112, 4.6, 95);
      c.restore();
    }
    c.restore();
  }
  private town(c: CanvasRenderingContext2D, font: (px: number, w?: number) => string) {
    c.fillStyle = '#e6dfcd';
    c.fillRect(0, 0, PW, PH);
    c.fillStyle = '#f7f2e4';
    roundRect(c, 250, 74, 260, 292, 6);
    c.fill();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const big = (y: number, name: string, col: string) => {
      c.fillStyle = col;
      roundRect(c, 290, y, 180, 50, 6);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = font(17);
      c.fillText(name, 380, y + 26);
    };
    big(12, 'Town hall', '#5d6f86');
    big(378, 'Church', '#7b5a48');
    const up = this.stand === 'church';
    const [mx, my] = [380, up ? 348 : 92];
    // What lies in front of the inner eye
    c.fillStyle = 'rgba(242, 164, 49, 0.22)';
    c.beginPath();
    c.moveTo(mx, my);
    c.lineTo(mx - 230, up ? 70 : 370);
    c.lineTo(mx + 230, up ? 70 : 370);
    c.fill();
    HOUSES.forEach((h, i) => {
      const { x, y } = house(i);
      const on = this.done.some((d) => d.id === i);
      c.fillStyle = on ? '#2f7d5c' : '#cfc6b0';
      roundRect(c, x - 82, y - 24, 164, 48, 6);
      c.fill();
      c.fillStyle = on ? '#ffffff' : '#5e5644';
      c.font = font(16, on ? 700 : 500);
      c.fillText(h.name, x, y + 1);
    });
    // Somebody seen from above, with a nose
    c.save();
    c.translate(mx, my);
    if (!up) c.rotate(Math.PI);
    c.fillStyle = '#3f6fa8';
    c.beginPath();
    c.ellipse(0, 4, 23, 11, 0, 0, 7);
    c.fill();
    c.fillStyle = '#d8a27c';
    c.beginPath();
    c.moveTo(-4, -9);
    c.lineTo(0, -17);
    c.lineTo(4, -9);
    c.fill();
    c.fillStyle = '#4b3324';
    c.beginPath();
    c.arc(0, 0, 11, 0, 7);
    c.fill();
    c.restore();
    c.fillStyle = '#5e5644';
    c.font = font(15, 600);
    c.fillText('left', mx + (up ? -52 : 52), my + 4);
    c.fillText('right', mx + (up ? 56 : -56), my + 4);
  }
}
const house = (i: number): { x: number; y: number } => ({ x: HOUSES[i].side < 0 ? 132 : 628, y: 344 - HOUSES[i].at * 62 });
function star(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  c.closePath();
}

if (!customElements.get('nc-half-a-page')) customElements.define('nc-half-a-page', HalfAPageElement);
