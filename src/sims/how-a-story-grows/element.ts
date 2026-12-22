import { SimElement } from '../shared/sim-element';
import { footer, head } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BINS, CLAIMS, gap, placeOf, type Bin, type Claim } from './model';

/**
 * <nc-how-a-story-grows>: sort eight sentences about Phineas Gage by their source, and see the distance between the event and the paper.
 *
 * Attributes: preset (start | done), lab-href.
 */
export const STORY_PRESETS = { start: 0, done: CLAIMS.length };
const [W, H] = [700, 300];
const BASE = 214;
const COLOR: Record<Bin, string> = { seen: '#2fb58a', later: '#e69f00', none: '#d55e8a' };

export class HowAStoryGrowsElement extends SimElement {
  private at = 0;
  private answers: (Bin | null)[] = [];
  private grow = 1;
  /** Which sentence the picture shows in full */
  private look = 0;
  /** All are sorted, and no sentence has been pressed yet */
  private summary = false;

  protected build(): void {
    this.html(`
      <style>
        .c-line { aspect-ratio: ${W} / ${H}; border-radius: 12px; } .claim { font-size: 1.15em; font-weight: 600; margin: 0.9rem 0 0.2rem; } .count { color: var(--text-muted); font-size: 0.88em; margin: 0; } .bins { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; margin: 0.7rem 0; } .bins button { min-height: 3rem; } .bins i, li i { display: inline-block; width: 0.75em; height: 0.75em; border-radius: 50%; margin-right: 0.45em; flex: none; } .say { min-height: 5.6em; } ol { list-style: none; margin: 0.8rem 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(12.5rem, 1fr)); gap: 0.35rem; } li button { width: 100%; justify-content: flex-start; font-size: 0.88em; font-weight: 500; min-height: 2.1rem; padding: 0.15rem 0.7rem; text-align: left; } .next { margin-top: 0.2rem; }
        @container (max-width: 520px) { .bins { grid-template-columns: 1fr; } .bins button { min-height: 2.5rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('How a story grows', 'Eight sentences about Phineas Gage. How do we know?', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <canvas class="c-line" role="img"></canvas>
        <p class="count"></p>
        <p class="claim" aria-live="polite"></p>
        <div class="bins">${BINS.map(([b, l], i) => `<button type="button" data-b="${b}"><i style="background:${COLOR[b]}"></i>${i + 1}. ${l}</button>`).join('')}</div>
        <div class="caption say" aria-live="polite"></div>
        <button type="button" class="next primary">Next sentence</button>
        <ol></ol>
        ${footer([['1 2 3', 'choose'], ['N', 'next'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ '1': () => this.choose('seen'), '2': () => this.choose('later'), '3': () => this.choose('none'), n: () => this.next() });
    this.root.querySelectorAll<HTMLButtonElement>('.bins button').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.b as Bin)));
    this.on('.next', 'click', () => this.next());
    this.on('ol', 'click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-c]');
      if (!b) return;
      this.look = Number(b.dataset.c);
      this.summary = false;
      this.show();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-line') as HTMLCanvasElement], 'How a story grows: Phineas Gage', 'how-a-story-grows.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.at >= CLAIMS.length ? 'done' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    const n = STORY_PRESETS[name as keyof typeof STORY_PRESETS] ?? 0;
    this.answers = CLAIMS.map((c, i) => (i < n ? c.bin : null));
    this.at = n;
    this.look = Math.min(n, CLAIMS.length - 1);
    this.summary = n >= CLAIMS.length;
    this.grow = 1;
    this.pause();
    this.sync();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}
  private choose(b: Bin) {
    if (this.at >= CLAIMS.length || this.answers[this.at]) return;
    this.answers[this.at] = b;
    this.look = this.at;
    this.show();
  }
  private next() {
    if (this.at >= CLAIMS.length || !this.answers[this.at]) return;
    this.at++;
    this.look = Math.min(this.at, CLAIMS.length - 1);
    this.summary = this.at >= CLAIMS.length;
    this.sync();
  }
  private show() {
    this.grow = this.reducedMotion ? 1 : 0;
    this.sync();
    if (!this.reducedMotion) this.play();
  }
  protected tick(dt: number): void {
    this.grow = Math.min(1, this.grow + dt * 1.6);
    this.render();
    if (this.grow >= 1) this.pause();
  }

  private words(): string {
    const c = CLAIMS[this.look];
    const a = this.answers[this.look];
    if (this.summary) {
      const right = this.answers.filter((q, i) => q === CLAIMS[i].bin).length;
      return `<strong>${right} of ${CLAIMS.length}.</strong> Look at the line: everything that we know first-hand about his character fits on half a page, and it was printed twenty years late. The two pink sentences are the ones that people remember best. Press a sentence below to see its source again.`;
    }
    if (!a) return 'Choose one of the three. The line above will show when it happened, and when somebody wrote it down.';
    const g = gap(c);
    return `<strong>${a === c.bin ? 'Yes.' : `No: ${BINS.find((q) => q[0] === c.bin)![1].toLowerCase()}.`}</strong> ${c.explain}${g !== null && g > 2 ? ` Between the event and the paper: ${g} years.` : ''}`;
  }
  private sync() {
    const done = this.at >= CLAIMS.length;
    const c = CLAIMS[this.look];
    this.text('.count', done ? 'All eight sorted' : `Sentence ${this.at + 1} of ${CLAIMS.length}`);
    this.text('.claim', this.summary ? 'What do we really know?' : `“${c.text}”`);
    const open = !done && !this.answers[this.at];
    this.root.querySelectorAll<HTMLButtonElement>('.bins button').forEach((b) => (b.disabled = !open));
    const nx = this.$('.next') as HTMLButtonElement;
    nx.style.display = done ? 'none' : '';
    nx.disabled = open;
    nx.textContent = this.at === CLAIMS.length - 1 ? 'See the whole line' : 'Next sentence';
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const list = CLAIMS.map((q, i) => (this.answers[i] ? `<li><button type="button" data-c="${i}" aria-label="${q.short}: ${BINS.find((b) => b[0] === q.bin)![1].toLowerCase()}. Show the source."><i style="background:${COLOR[q.bin]}"></i>${q.short}</button></li>` : '')).join('');
    if (this.$('ol').innerHTML !== list) this.$('ol').innerHTML = list;
    const said = CLAIMS.filter((_, i) => this.answers[i]).map((q) => `${q.short}, ${gap(q) === null ? 'no source' : `${gap(q)} years between the event and the record`}`);
    this.$('.c-line').setAttribute('aria-label', `Time line from 1848 to today. The accident was in 1848, Gage died in 1860, his doctor’s long report came in 1868. ${said.join('; ')}`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-line') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border-strong', surf: '--surface-2' });
    const z = w / W;
    c.save();
    c.scale(z, z);
    c.clearRect(0, 0, W, H);
    const px = (y: number) => 14 + placeOf(y) * (W - 28);
    const fs = Math.max(13.5, 11 / z);
    // His life after the accident
    c.fillStyle = pal.surf;
    c.fillRect(px(1848.7), BASE - 8, px(1860.4) - px(1848.7), 16);
    c.strokeStyle = pal.muted;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(14, BASE);
    c.lineTo(W - 14, BASE);
    c.stroke();
    c.fillStyle = pal.muted;
    c.font = `${fs}px system-ui, sans-serif`;
    const marks: [number, string, string][] = [[1848.7, '1848', 'accident'], [1860.4, '1860', 'death'], [1868, '1868', 'report'], [1920, '1920', ''], [2009, '2009', 'photo']];
    for (const [y, a, b] of marks) {
      const x = px(y);
      c.beginPath();
      c.moveTo(x, BASE - 9);
      c.lineTo(x, BASE + 9);
      c.stroke();
      c.textAlign = 'center';
      const xx = Math.max(x, 14 + c.measureText('accident').width / 2);
      c.fillStyle = pal.text;
      c.fillText(a, xx, BASE + 14 + fs);
      c.fillStyle = pal.muted;
      c.fillText(b, xx, BASE + 18 + fs * 2);
    }
    const arcs = CLAIMS.map((q, i) => ({ q, i })).filter(({ i }) => this.answers[i]);
    for (const { q, i } of arcs.sort((a, b) => Number(a.i === this.look) - Number(b.i === this.look))) this.arc(c, q, i, px, i === this.look && !this.summary, pal, fs);
    c.restore();
  }
  private arc(c: CanvasRenderingContext2D, q: Claim, i: number, px: (y: number) => number, on: boolean, pal: { text: string; muted: string; bg: string }, fs: number) {
    const col = COLOR[q.bin];
    const f = on ? this.grow : 1;
    c.globalAlpha = 1;
    c.strokeStyle = on ? col : withAlpha(col, 0.55);
    c.fillStyle = col;
    c.lineWidth = on ? 4 : 2.5;
    const g = gap(q);
    let label: [number, number];
    const x1 = px(q.recorded) + (q.id === 'fits' ? 6 : q.id === 'chile' ? -6 : 0);
    if (g === null) {
      // Turns up from nowhere
      const y = 60 + (i % 3) * 34;
      c.setLineDash([3, 6]);
      c.beginPath();
      c.moveTo(x1, BASE);
      c.lineTo(x1, BASE + (y - BASE) * f);
      c.stroke();
      c.setLineDash([]);
      c.font = `700 ${fs * 1.7}px system-ui, sans-serif`;
      c.textAlign = 'center';
      if (f > 0.9) c.fillText('?', x1, y - 4);
      label = [x1, y - fs * 1.7 - 2];
    } else {
      const x0 = px(q.happened!);
      const high = g < 3 ? 26 + (i % 4) * 12 : 60 + (x1 - x0) * 0.3;
      c.beginPath();
      if (g < 3) {
        c.moveTo(x0, BASE);
        c.lineTo(x0, BASE - high * f);
        c.stroke();
        c.beginPath();
        c.arc(x0, BASE - high * f, on ? 7 : 5, 0, 7);
        c.fill();
        label = [x0, BASE - high - 13];
      } else {
        const n = 40;
        for (let k = 0; k <= n * f; k++) {
          const t = k / n;
          const [x, y] = [x0 + (x1 - x0) * t, BASE - 4 * high * t * (1 - t)];
          if (k) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
        c.beginPath();
        c.arc(x0, BASE, 5, 0, 7);
        c.fill();
        if (f >= 1) {
          c.beginPath();
          c.arc(x1, BASE, on ? 7 : 5, 0, 7);
          c.fill();
        }
        label = [(x0 + x1) / 2, BASE - high - 8];
      }
    }
    if (!on || f < 0.9) return;
    c.font = `600 ${fs * 1.05}px system-ui, sans-serif`;
    const t = g !== null && g > 2 ? `${q.short}: ${g} years` : q.short;
    const tw = c.measureText(t).width;
    const x = Math.min(W - 10 - tw / 2, Math.max(10 + tw / 2, label[0]));
    c.fillStyle = withAlpha(pal.bg, 0.85);
    c.fillRect(x - tw / 2 - 4, label[1] - fs, tw + 8, fs * 1.4);
    c.fillStyle = pal.text;
    c.textAlign = 'center';
    c.fillText(t, x, label[1]);
  }
}

if (!customElements.get('nc-how-a-story-grows')) customElements.define('nc-how-a-story-grows', HowAStoryGrowsElement);
