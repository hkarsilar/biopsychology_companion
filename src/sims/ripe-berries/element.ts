import { fmt, SimElement } from '../shared/sim-element';
import { footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { capyHead } from '../shared/capy-head';
import { css, EYES, seenBy, type Eyes, type V3 } from '../shared/colour';
import { BERRIES, bush, cues, picks, plate, RIPE, type Berry, type Dot, type Leaf } from './model';

/**
 * <nc-ripe-berries>: pick the ripe berries with three, or with only two, kinds of cones. And a plate of dots.
 *
 * Attributes: preset (bush | without-m | without-s | plate | plate-m), eyes, scene, lab-href.
 */
type Scene = 'bush' | 'plate';
export const BERRY_PRESETS: Record<string, { scene: Scene; eyes: Eyes }> = {
  bush: { scene: 'bush', eyes: 'all' },
  'without-l': { scene: 'bush', eyes: 'noL' },
  'without-m': { scene: 'bush', eyes: 'noM' },
  'without-s': { scene: 'bush', eyes: 'noS' },
  plate: { scene: 'plate', eyes: 'all' },
  'plate-m': { scene: 'plate', eyes: 'noM' },
};
const NAMES: Record<Eyes, string> = { all: 'three kinds of cones', noL: 'no L cones (protanopia)', noM: 'no M cones (deuteranopia)', noS: 'no S cones (tritanopia)' };
type Shape = 'capybara' | 'fish' | 'star' | 'cup';
const SHAPES: [Shape | 'nothing', string][] = [['capybara', 'The head of a capybara'], ['fish', 'A fish'], ['star', 'A star'], ['cup', 'A cup'], ['nothing', 'Only dots']];

export class RipeBerriesElement extends SimElement {
  private scene: Scene = 'bush';
  private eyes: Eyes = 'all';
  private seed = 3;
  private berries: Berry[] = [];
  private leaves: Leaf[] = [];
  private picked: number[] = [];
  private start = 0;
  private secs = 0;
  private bot: number[] = [];
  private botPicked = false;
  private wait = 0;
  private cursor = -1;
  private best: Partial<Record<Eyes, { right: number; secs: number | null }>> = {};
  private shape: Shape = 'capybara';
  private dots: Dot[] = [];
  private answer: Shape | 'nothing' | null = null;

  protected build(): void {
    this.html(`
      <style>
        .lay { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); gap: 0.9rem 1.2rem; margin-top: 0.8rem; } .c-main { aspect-ratio: 1.6; touch-action: manipulation; cursor: pointer; } .c-cues { aspect-ratio: 1.45; } .say { min-height: 6.8em; margin: 0.8rem 0; }
        table { border-collapse: collapse; width: 100%; font-size: 0.9em; } th, td { text-align: left; padding: 0.3rem 0.4rem; border-bottom: 1px solid var(--border); vertical-align: top; } td + td { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; } tr.now td { font-weight: 700; } h4 { margin: 0 0 0.3rem; font-size: 0.95em; }
        .acts { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.7rem 0; } .what { display: grid; gap: 0.4rem; } .what button { justify-content: flex-start; white-space: normal; text-align: left; } .what .right { border-color: var(--ok, #7fd68a); }
        @container (max-width: 720px) { .lay { grid-template-columns: minmax(0, 1fr); } .c-main { aspect-ratio: 1.15; } }
      </style>
      <div class="sim" part="sim">
        ${head('Which berries are ripe?', 'Hungry animals needed an answer long before there were painters.', '<div class="transport"><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        ${seg('scene', 'What to look at', [['bush', 'A bush with berries'], ['plate', 'A plate of dots']])}
        ${seg('eyes', 'Whose eyes?', EYES)}
        <div class="lay">
          <figure><canvas class="c-main" tabindex="0" role="application"></canvas><div class="acts"><button type="button" class="bot">Let a capybara pick</button><button type="button" class="new">A new bush</button></div></figure>
          <div>
            <div class="score"><h4>Ripe ones among twelve picks</h4><table><tbody></tbody></table></div>
            <div class="quiz"><h4>What do you see?</h4><div class="what">${SHAPES.map(([k, l]) => `<button type="button" data-k="${k}">${l}</button>`).join('')}</div></div>
            <figure class="cu" style="margin-top:0.9rem"><canvas class="c-cues" role="img"></canvas><figcaption>All that these eyes know about each berry (large) and each leaf (small).</figcaption></figure>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Arrows', 'go from berry to berry'], ['Enter', 'pick'], ['N', 'something new']])}
      </div>`);
    this.wireTransport({ n: () => this.fresh() });
    this.onRadio('scene', (v) => ((this.scene = v as Scene), this.fresh(false)));
    this.onRadio('eyes', (v) => ((this.eyes = v as Eyes), this.scene === 'bush' ? this.fresh() : ((this.answer = null), this.sync())));
    this.on('.new', 'click', () => this.fresh());
    this.on('.bot', 'click', () => {
      this.picked = [];
      const r = rng(this.seed * 31 + 7);
      r();
      // It takes the nearest berry next, not the reddest
      const left = picks(this.berries, this.eyes, r);
      this.bot = [];
      let at = { x: 0, y: 0.5 };
      while (left.length) {
        left.sort((a, b) => Math.hypot(this.berries[b].x - at.x, this.berries[b].y - at.y) - Math.hypot(this.berries[a].x - at.x, this.berries[a].y - at.y));
        const i = left.pop()!;
        this.bot.push(i);
        at = this.berries[i];
      }
      this.botPicked = true;
      if (this.reducedMotion) while (this.bot.length) this.pick(this.bot.shift()!);
      else this.play();
      this.sync();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.what button').forEach((b) => b.addEventListener('click', () => ((this.answer = b.dataset.k as Shape), this.sync())));
    const cv = this.$('.c-main') as HTMLCanvasElement;
    cv.addEventListener('pointerdown', (e) => {
      if (this.scene !== 'bush') return;
      const b = cv.getBoundingClientRect();
      const [ox, oy, k] = this.frame(b.width, b.height);
      const x = (e.clientX - b.left - ox) / k;
      const y = (e.clientY - b.top - oy) / k;
      const i = this.berries.reduce((m, q, j) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(this.berries[m].x - x, this.berries[m].y - y) ? j : m), 0);
      this.cursor = -1;
      if (Math.hypot(this.berries[i].x - x, this.berries[i].y - y) < 0.06) this.pick(i, true);
    });
    cv.addEventListener('keydown', (e) => {
      if (this.scene !== 'bush') return;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (e.key === 'Enter' && this.cursor >= 0) return this.pick(this.cursor, true);
      if (!d) return;
      e.preventDefault();
      const at = this.berries[this.cursor] ?? { x: 0.8, y: 0.5 };
      let next = -1;
      let near = 9;
      this.berries.forEach((b, i) => {
        if (i === this.cursor) return;
        const f = (b.x - at.x) * d[0] + (b.y - at.y) * d[1];
        const s = Math.abs((b.x - at.x) * d[1]) + Math.abs((b.y - at.y) * d[0]);
        if (f > 0.01 && f + 2 * s < near) {
          near = f + 2 * s;
          next = i;
        }
      });
      if (next >= 0) this.cursor = next;
      this.announce(`Berry ${this.cursor + 1}${this.picked.includes(this.cursor) ? ', picked' : ''}`, true);
      this.render();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-main') as HTMLCanvasElement], `Seen with ${NAMES[this.eyes]}`, 'berries.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ scene: this.scene, eyes: this.eyes }));
    this.applyPreset(this.getAttribute('preset') ?? 'bush');
    const s = this.getAttribute('scene');
    if (s === 'bush' || s === 'plate') this.scene = s;
    const e = this.getAttribute('eyes') as Eyes;
    if (EYES.some(([k]) => k === e)) this.eyes = e;
    this.fresh(false);
  }
  applyPreset(name: string): void {
    const p = BERRY_PRESETS[name] ?? BERRY_PRESETS.bush;
    this.scene = p.scene;
    this.eyes = p.eyes;
    this.fresh(false);
  }
  reset(): void {
    this.best = {};
    this.applyPreset(this.getAttribute('preset') ?? 'bush');
  }
  stepOnce(): void {}

  private fresh(next = true) {
    if (next) this.seed++;
    const r = rng(this.seed * 101 + 13);
    r();
    this.pause();
    this.picked = [];
    this.bot = [];
    this.botPicked = false;
    this.cursor = -1;
    this.answer = null;
    if (this.scene === 'bush') Object.assign(this, bush(r));
    else {
      this.shape = SHAPES[this.seed % 4][0] as Shape;
      this.dots = plate(silhouette(this.shape), r);
    }
    this.sync();
  }
  private pick(i: number, byHand = false) {
    if (this.picked.length >= RIPE || this.picked.includes(i) || (byHand && this.bot.length)) return;
    if (!this.picked.length) this.start = performance.now();
    this.picked.push(i);
    if (this.picked.length === RIPE) {
      this.secs = (performance.now() - this.start) / 1000;
      this.best[this.eyes] = { right: this.right(), secs: this.botPicked ? null : this.secs };
      this.announce(`${this.right()} of ${RIPE} are ripe.`, true);
    }
    this.sync();
  }
  private right = () => this.picked.filter((i) => this.berries[i].ripe).length;
  protected tick(dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.32;
    if (this.bot.length) this.pick(this.bot.shift()!);
    else this.pause();
  }

  private sync() {
    const isBush = this.scene === 'bush';
    this.setRadio('scene', this.scene);
    this.setRadio('eyes', this.eyes);
    this.$('.score').hidden = this.$('.cu').hidden = this.$('.bot').hidden = !isBush;
    this.$('.quiz').hidden = isBush;
    this.text('.new', isBush ? 'A new bush' : 'A new plate');
    this.$('tbody').innerHTML = EYES.map(([k, l]) => {
      const b = this.best[k];
      return `<tr${k === this.eyes ? ' class="now"' : ''}><td>${l}</td><td>${b ? `${b.right} of ${RIPE}${b.secs === null ? '' : `<br>${fmt(b.secs, 0)} s`}` : '·'}</td></tr>`;
    }).join('');
    this.root.querySelectorAll<HTMLButtonElement>('.what button').forEach((b) => b.classList.toggle('right', this.answer !== null && b.dataset.k === this.shape));
    const s = isBush ? this.bushStory() : this.plateStory();
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-main').setAttribute('aria-label', isBush ? `A bush with ${BERRIES} berries, seen with ${NAMES[this.eyes]}. ${this.picked.length} of ${RIPE} are picked. Arrow keys go from berry to berry, Enter picks one.` : `A plate of many dots in different colours, seen with ${NAMES[this.eyes]}. Something is hidden in it.`);
    this.$('.c-cues').setAttribute('aria-label', this.eyes === 'noL' || this.eyes === 'noM' ? 'Ripe berries, unripe berries and leaves lie on top of each other. Only their brightness is different.' : 'The ripe berries lie far to the right of all leaves and unripe berries.');
    this.render();
  }
  private bushStory(): string {
    const n = this.picked.length;
    const poor = this.eyes === 'noL' || this.eyes === 'noM';
    if (n < RIPE) return n ? `<strong>${n} of ${RIPE}.</strong> Go on. You will see which ones are ripe when the basket is full.` : poor ? '<strong>Now with two kinds of cones.</strong> There are still twelve ripe berries. Pick twelve, or let the capybara try. A capybara has only two kinds of cones anyway.' : `<strong>Twelve of these berries are ripe.</strong> Pick them as fast as you can. Then try it with the eyes of somebody else.`;
    const k = this.right();
    const who = this.botPicked ? 'The capybara' : 'You';
    if (k >= 11) return `<strong>${k} of ${RIPE}.</strong> ${who} found them at once. In the little graph, the ripe ones stand far away from everything else. ${this.eyes === 'noS' ? 'S cones are not needed for this. What would be difficult for this person?' : 'For this difference, the brain compares L cones with M cones.'}`;
    return `<strong>${k} of ${RIPE}, and the others would have hurt.</strong> By pure chance it would be about ${Math.round((RIPE * RIPE) / BERRIES)}. ${poor ? 'Without a second kind of cone for long wavelengths, there is nothing to compare. Look at the graph: ripe, unripe and leaves are all in one line.' : 'Look once more: a circle is a ripe one, a cross is not.'}`;
  }
  private plateStory(): string {
    if (!this.answer) return this.eyes === 'all' ? '<strong>Something is hidden among the dots.</strong> Bright and dark dots are mixed at random, so brightness does not help. Only the hue does.' : `<strong>The same plate, seen with ${NAMES[this.eyes]}.</strong> What is left of it?`;
    const name = SHAPES.find(([k]) => k === this.shape)![1].toLowerCase();
    if (this.eyes !== 'all') return `<strong>It was ${name}.</strong> ${this.eyes === 'noS' ? 'For this person, the plate is easy. The dots differ along the red–green channel, and that one still works.' : 'With these eyes, the plate has no message at all. That is how such tests work: they are written in a difference that one kind of cone cannot make.'}`;
    if (this.answer === this.shape) return `<strong>Yes, ${name}.</strong> Now look at the same plate without M cones.`;
    return `<strong>Most people see ${name}.</strong> ${this.answer === 'nothing' ? 'If you really see only dots, you may be one of the many people with another set of cones. About one man in twelve is, and most of them have known it since school.' : 'Take another plate.'} This page is not a test: every screen shows colours a little differently. An optician can tell you in five minutes.`;
  }

  // ---------------------------------------------------------------- pictures

  private frame(w: number, h: number): [number, number, number] {
    const k = Math.min(w / 1.6, h / 1);
    return [(w - 1.6 * k) / 2, (h - k) / 2, k];
  }
  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const col = (v: V3) => css(seenBy(v, this.eyes));
    if (this.scene === 'plate') {
      c.fillStyle = '#e9e6df';
      c.fillRect(0, 0, w, h);
      const k = Math.min(w, h) * 0.48;
      for (const d of this.dots) {
        c.fillStyle = col(d.colour);
        c.beginPath();
        c.arc(w / 2 + d.x * k, h / 2 + d.y * k, d.r * k, 0, 7);
        c.fill();
      }
      return;
    }
    const [ox, oy, k] = this.frame(w, h);
    c.fillStyle = col([0.72, 0.8, 0.86]);
    c.fillRect(0, 0, w, h);
    c.fillStyle = col([0.03, 0.05, 0.02]);
    c.beginPath();
    c.ellipse(ox + 0.8 * k, oy + 0.5 * k, 0.75 * k, 0.45 * k, 0, 0, 7);
    c.fill();
    for (const l of this.leaves) {
      c.save();
      c.translate(ox + l.x * k, oy + l.y * k);
      c.rotate(l.turn);
      c.scale(l.size * k, l.size * k);
      c.fillStyle = col(l.colour);
      c.beginPath();
      c.moveTo(-0.5, 0);
      c.quadraticCurveTo(0, -0.42, 0.55, 0);
      c.quadraticCurveTo(0, 0.42, -0.5, 0);
      c.fill();
      c.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      c.lineWidth = 0.035;
      c.beginPath();
      c.moveTo(-0.5, 0);
      c.lineTo(0.5, 0);
      c.stroke();
      c.restore();
    }
    const full = this.picked.length === RIPE;
    this.berries.forEach((b, i) => {
      const x = ox + b.x * k;
      const y = oy + b.y * k;
      const r = b.r * k;
      c.fillStyle = col(b.colour);
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      c.lineWidth = 1.2;
      c.stroke();
      c.fillStyle = 'rgba(255, 255, 255, 0.45)';
      c.beginPath();
      c.arc(x - r * 0.35, y - r * 0.38, r * 0.2, 0, 7);
      c.fill();
      if (this.picked.includes(i)) {
        c.lineWidth = 3;
        c.strokeStyle = '#ffffff';
        c.beginPath();
        c.arc(x, y, r + 4, 0, 7);
        c.stroke();
        if (full && !b.ripe) {
          c.strokeStyle = '#ffffff';
          c.beginPath();
          c.moveTo(x - r, y - r);
          c.lineTo(x + r, y + r);
          c.moveTo(x + r, y - r);
          c.lineTo(x - r, y + r);
          c.stroke();
        }
      } else if (full && b.ripe) {
        c.lineWidth = 2;
        c.strokeStyle = '#ffffff';
        c.setLineDash([4, 4]);
        c.beginPath();
        c.arc(x, y, r + 4, 0, 7);
        c.stroke();
        c.setLineDash([]);
      }
      if (i === this.cursor) {
        c.lineWidth = 3;
        c.strokeStyle = '#ffd166';
        c.strokeRect(x - r - 8, y - r - 8, 2 * r + 16, 2 * r + 16);
      }
    });
    this.drawCues(this.$('.c-cues') as HTMLCanvasElement);
  }
  private drawCues(cv: HTMLCanvasElement) {
    if (!cv.offsetWidth) return;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    const X = (a: number) => 26 + ((a + 0.16) / 0.38) * (w - 36);
    const Y = (l: number) => h - 24 - ((l - 0.25) / 0.55) * (h - 34);
    c.strokeStyle = pal.border;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(X(0), 6);
    c.lineTo(X(0), h - 22);
    c.moveTo(22, h - 22);
    c.lineTo(w - 6, h - 22);
    c.stroke();
    const dot = (v: V3, r: number, line: boolean) => {
      const q = cues(v, this.eyes);
      c.fillStyle = css(seenBy(v, this.eyes));
      c.beginPath();
      c.arc(X(q.red), Y(q.light), r, 0, 7);
      c.fill();
      if (line) {
        c.strokeStyle = pal.text;
        c.lineWidth = 1;
        c.stroke();
      }
    };
    this.leaves.forEach((l, i) => i % 3 || dot(l.colour, 2.2, false));
    this.berries.forEach((b) => dot(b.colour, 5, true));
    c.fillStyle = pal.muted;
    c.font = `500 12px ${pal.font}`;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillText('greener', 26, h - 10);
    c.textAlign = 'right';
    c.fillText('redder', w - 8, h - 10);
    c.save();
    c.translate(10, h / 2);
    c.rotate(-Math.PI / 2);
    c.textAlign = 'center';
    c.fillText('lighter', 0, 0);
    c.restore();
  }
}

/** Is a point of the plate (−1 … 1) inside the hidden shape? */
function silhouette(s: Shape): (x: number, y: number) => boolean {
  const n = 200;
  const cv = Object.assign(document.createElement('canvas'), { width: n, height: n });
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = c.strokeStyle = '#000';
  c.lineWidth = 15;
  if (s === 'capybara') capyHead(c, 96, 104, 150, 'calm');
  else if (s === 'fish') {
    c.beginPath();
    c.ellipse(86, 100, 58, 36, 0, 0, 7);
    c.moveTo(130, 100);
    c.lineTo(178, 62);
    c.lineTo(178, 138);
    c.fill();
  } else if (s === 'star') {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 32 : 78;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      c.lineTo(100 + r * Math.cos(a), 104 + r * Math.sin(a));
    }
    c.fill();
  } else {
    c.fillRect(44, 58, 86, 88);
    c.beginPath();
    c.arc(132, 98, 26, -Math.PI / 2, Math.PI / 2);
    c.stroke();
  }
  const d = c.getImageData(0, 0, n, n).data;
  return (x, y) => d[(Math.min(n - 1, Math.max(0, Math.round((y + 1) * 100))) * n + Math.min(n - 1, Math.max(0, Math.round((x + 1) * 100)))) * 4 + 3] > 100;
}

if (!customElements.get('nc-ripe-berries')) customElements.define('nc-ripe-berries', RipeBerriesElement);
