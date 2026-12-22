import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { count, excuse, fits, morning, rates, story, town, type Table, type Visitor } from './model';

/**
 * <nc-galls-notebook>: visitors with and without a bump. Write them down, or explain them away?
 *
 * Attributes: preset, present, lab-href.
 */

export const GALL_PRESETS: Record<string, { all?: 'gall' | 'fair' }> = { start: {}, gall: { all: 'gall' }, fair: { all: 'fair' } };

export class GallsNotebookElement extends SimElement {
  private seen: Visitor[] = [];
  private noted: Visitor[] = [];
  private queue: Visitor[] = [];
  private excused = '';
  private seed = Math.floor(Math.random() * 1e6);
  private rule: 'you' | 'gall' | 'fair' = 'you';

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 1rem; align-items: start; }
        .c-head { aspect-ratio: 1.05; } .c-books { aspect-ratio: 1.35; }
        .act { display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; margin-top: 0.6rem; } .many { flex-wrap: wrap; }
        .who { min-height: 3.2em; margin: 0.6rem 0 0; } .say { min-height: 6em; margin-top: 0.7rem; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('Doctor Gall’s notebook', 'Above the ear sits “the organ of wanting to have”. So a thief must have a bump there. Is it true?', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="main">
          <div>
            <figure><canvas class="c-head" role="img" aria-label="The head of the visitor from the side"></canvas></figure>
            <p class="who" aria-live="polite"></p>
            <div class="act"><button type="button" class="b-write primary">Write it down</button><button type="button" class="skip">Explain it away</button></div>
          </div>
          <div>
            <figure><canvas class="c-books" role="img" aria-label="Share of thieves with and without the bump, in the notebook and among all visitors"></canvas></figure>
            <div class="caption say" aria-live="polite"></div>
            <div class="row many"><button type="button" class="b-gall">200 visitors, Gall’s way</button><button type="button" class="b-fair">200 visitors, all written down</button></div>
          </div>
        </div>
        ${footer([['W', 'write it down'], ['E', 'explain it away']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.on('.b-write', 'click', () => this.decide(true));
    this.on('.skip', 'click', () => this.decide(false));
    this.on('.b-gall', 'click', () => this.many('gall'));
    this.on('.b-fair', 'click', () => this.many('fair'));
    this.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'w') this.decide(true);
      else if (e.key === 'e') this.decide(false);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-books') as HTMLCanvasElement], 'Doctor Gall’s notebook', 'notebook.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({}));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  applyPreset(name: string): void {
    this.reset();
    const all = (GALL_PRESETS[name] ?? GALL_PRESETS.start).all;
    if (all) this.many(all);
  }
  reset(): void {
    this.queue = morning(++this.seed);
    this.seen = [];
    this.noted = [];
    this.excused = '';
    this.rule = 'you';
    this.sync();
  }
  stepOnce(): void {}
  protected tick(): void {}

  private many(rule: 'gall' | 'fair') {
    this.rule = rule;
    this.queue = [];
    this.seen = town(200, ++this.seed);
    this.noted = rule === 'gall' ? this.seen.filter(fits) : [...this.seen];
    this.excused = '';
    this.sync();
  }
  private decide(write: boolean) {
    const v = this.queue.shift();
    if (!v) return;
    this.seen.push(v);
    if (write) this.noted.push(v);
    this.excused = write ? '' : fits(v) ? 'You left out a case that fits. Gall would never do that!' : `Your excuse: “${excuse(v)}”`;
    this.sync();
  }

  private sync() {
    const v = this.queue[0];
    const done = !v;
    this.$('.act').hidden = done;
    const he = v ? `This visitor ${story(v)}. ` : '';
    const who = v ? `<strong>Visitor ${this.seen.length + 1} of 12: ${v.bump ? 'a large bump' : 'no bump'}.</strong> ${he}${fits(v) ? 'It fits.' : 'It does not fit.'}` : this.rule === 'you' ? 'The waiting room is empty.' : '200 people have been here. Their bumps and their characters were drawn at random.';
    if (this.$('.who').innerHTML !== who) this.$('.who').innerHTML = who;
    const n = rates(count(this.noted));
    const gap = (r: [number | null, number | null]) => (r[0] === null || r[1] === null ? null : r[0] - r[1]);
    let s: string;
    if (!done) s = this.excused || '<strong>You are the doctor.</strong> Gall wrote down the cases that fitted, and he found an explanation for the others. Do it his way, or write down everybody.';
    else {
      const g = gap(n);
      const lost = this.seen.length - this.noted.length;
      const real = 'Among <em>all</em> visitors, thieves are about as common with the bump as without it.';
      if (!this.noted.length) s = `<strong>An empty notebook.</strong> ${real}`;
      else if (g !== null && g > 0.6 && lost) s = `<strong>What a discovery! In the notebook, the bump makes the thief.</strong> But you left out ${lost} of ${this.seen.length} people. ${real} The relation was made by the notebook, not by the brain.`;
      else if (!lost) s = `<strong>No relation, and you have seen it, because you wrote down everybody.</strong> ${real} This is how Pierre Flourens and others sank phrenology.`;
      else s = `<strong>You left out ${lost} of ${this.seen.length} people.</strong> ${g === null ? '' : 'Compare the two pairs of bars. '}${real}`;
    }
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    this.portrait(pal);
    this.books(pal);
  }
  private portrait(pal: Record<string, string>) {
    const cv = this.$('.c-head') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const v = this.queue[0] ?? this.seen[this.seen.length - 1];
    ctx.fillStyle = '#e9dfc9';
    ctx.fillRect(0, 0, w, h);
    if (!v) return;
    const s = h / 2.35;
    ctx.save();
    ctx.translate(w * 0.5, h * 0.47);
    ctx.scale(s, s);
    ctx.lineJoin = 'round';
    const skin = ['#efc9a6', '#e0b088', '#cf9a72', '#f4d6b8'][v.seed % 4];
    const hair = ['#4a382c', '#83603b', '#a7a29a', '#2f2a28'][Math.floor(v.seed / 5) % 4];
    const coat = ['#4a5d7c', '#6b4c52', '#4f6a55', '#6a5a80'][Math.floor(v.seed / 11) % 4];
    const fill = (d: string, c: string, line = true) => {
      const p = new Path2D(d);
      ctx.fillStyle = c;
      ctx.fill(p);
      if (!line) return;
      ctx.strokeStyle = '#3a2f28';
      ctx.lineWidth = 0.022;
      ctx.stroke(p);
    };
    fill('M-1.1 1.4 C-1.05 .98 -.6 .88 -.35 .84 L.3 .86 C.75 .95 .95 1.1 1 1.4 Z', coat);
    fill('M-.42 .3 L-.42 .95 Q-.1 1.18 .26 .95 L.24 .5 Z', skin);
    fill('M-.5 .84 Q-.1 1.08 .32 .86 L.38 1 Q-.06 1.26 -.56 1 Z', '#f7f3ea');
    // Head in profile, looking to the right
    fill('M.24 .62 C.42 .66 .56 .62 .56 .5 C.56 .42 .52 .4 .54 .36 C.6 .33 .6 .28 .56 .25 C.6 .22 .6 .17 .56 .15 C.54 .1 .6 .08 .68 .04 C.72 .01 .7 -.05 .64 -.12 C.58 -.2 .55 -.26 .57 -.34 C.6 -.42 .6 -.55 .52 -.68 C.36 -.96 -.02 -1.03 -.34 -.96 C-.72 -.86 -.9 -.52 -.84 -.18 C-.8 .06 -.62 .22 -.5 .36 C-.4 .5 -.1 .56 .24 .62 Z', skin);
    // Hair, thin so that the doctor can feel the skull
    fill('M.5 -.7 C.34 -.98 -.02 -1.05 -.34 -.98 C-.74 -.88 -.92 -.52 -.86 -.18 C-.82 .06 -.64 .22 -.52 .34 C-.46 .2 -.42 .04 -.4 -.1 C-.34 -.2 -.2 -.24 -.1 -.3 C.08 -.42 .18 -.56 .5 -.7 Z', hair);
    // Ear, eye, brow, mouth
    fill('M-.24 -.12 C-.1 -.2 .02 -.1 -.02 .04 C-.05 .14 -.1 .24 -.18 .24 C-.26 .22 -.24 .1 -.28 .02 C-.3 -.04 -.3 -.09 -.24 -.12 Z', skin);
    const stroke = (d: string, wd: number) => {
      ctx.strokeStyle = '#3a2f28';
      ctx.lineWidth = wd;
      ctx.lineCap = 'round';
      ctx.stroke(new Path2D(d));
    };
    stroke('M-.2 -.06 Q-.08 -.1 -.09 .04', 0.018);
    stroke('M.36 -.18 Q.44 -.26 .52 -.17', 0.026);
    stroke('M.36 -.34 Q.46 -.42 .56 -.35', 0.035);
    stroke('M.56 .25 Q.46 .26 .38 .28', 0.024);
    ctx.fillStyle = '#3a2f28';
    ctx.beginPath();
    ctx.arc(0.47, -0.17, 0.04, 0, 7);
    ctx.fill();
    // The place above the ear
    const [bx, by] = [-0.14, -0.38];
    if (v.bump) {
      const g = ctx.createRadialGradient(bx - 0.05, by - 0.07, 0.02, bx, by, 0.2);
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(bx, by, 0.185, 0, 7);
      ctx.fill();
      g.addColorStop(0, 'rgba(255, 250, 235, 0.75)');
      g.addColorStop(0.5, 'rgba(255, 240, 215, 0.22)');
      g.addColorStop(0.8, 'rgba(20, 10, 5, 0.12)');
      g.addColorStop(1, 'rgba(20, 10, 5, 0.6)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, 0.18, 0, 7);
      ctx.fill();
    }
    ctx.strokeStyle = '#7d4be0';
    ctx.lineWidth = 0.025;
    ctx.setLineDash([0.07, 0.05]);
    ctx.beginPath();
    ctx.arc(bx, by, 0.23, 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.font = `600 ${Math.max(12, w * 0.034)}px ${pal.font}`;
    ctx.fillStyle = '#2a2420';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(v.bump ? 'large bump' : 'flat', w * 0.03, h * 0.07);
    ctx.textAlign = 'right';
    ctx.fillText(v.thief ? 'a thief' : 'an honest person', w * 0.97, h * 0.07);
  }
  private books(pal: Record<string, string>) {
    const cv = this.$('.c-books') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const size = Math.max(11, Math.min(14, w / 32));
    const sides: [string, Table][] = [['In the notebook', count(this.noted)], ['All visitors', count(this.seen)]];
    ctx.textBaseline = 'middle';
    sides.forEach(([name, t], i) => {
      const x0 = (w / 2) * i;
      const mid = x0 + w / 4;
      ctx.textAlign = 'center';
      ctx.font = `700 ${size + 1}px ${pal.font}`;
      ctx.fillStyle = pal.text;
      ctx.fillText(name, mid, size * 1.4);
      const base = h - size * 4.4;
      const top = size * 4.4;
      const r = rates(t);
      const ns = [t[0] + t[1], t[2] + t[3]];
      ['bump', 'no bump'].forEach((label, k) => {
        const x = mid + (k ? 1 : -1) * w * 0.105;
        const bw = w * 0.13;
        ctx.fillStyle = pal.surface;
        ctx.fillRect(x - bw / 2, top, bw, base - top);
        if (r[k] !== null) {
          ctx.fillStyle = i ? withAlpha(pal.muted, 0.75) : pal.accent;
          ctx.fillRect(x - bw / 2, base - r[k]! * (base - top), bw, r[k]! * (base - top));
          ctx.font = `700 ${size}px ${pal.font}`;
          ctx.fillStyle = pal.text;
          ctx.fillText(`${Math.round(r[k]! * 100)}%`, x, base - r[k]! * (base - top) - size * 0.8);
        }
        ctx.font = `500 ${size}px ${pal.font}`;
        ctx.fillStyle = pal.muted;
        ctx.fillText(label, x, base + size);
        ctx.fillText(`${ns[k]} ${ns[k] === 1 ? 'person' : 'people'}`, x, base + size * 2.3);
      });
      ctx.fillStyle = pal.muted;
      ctx.fillText('share of thieves', mid, h - size * 0.8);
    });
    ctx.strokeStyle = pal.line;
    ctx.beginPath();
    ctx.moveTo(w / 2, size * 2);
    ctx.lineTo(w / 2, h - size * 2);
    ctx.stroke();
  }
}

if (!customElements.get('nc-galls-notebook')) customElements.define('nc-galls-notebook', GallsNotebookElement);
