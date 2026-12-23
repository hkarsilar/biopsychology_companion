import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg } from '../shared/kit';
import { fitCanvas } from '../shared/canvas';
import { answers, BAG, field, PICTURE, THINGS, TIP, TIPS, under, type Ask, type Damage, type Thing } from './model';

/**
 * <nc-in-the-bag>: find out what is in a dark bag, only with your fingertips. And with a damaged S1 or S2.
 *
 * Attributes: preset (start | finger | area-1 | area-2 | area-3b | s2), lab-href.
 */
export const BAG_PRESETS: Record<string, { damage: Damage; hand: 'one' | 'five' }> = {
  start: { damage: 'none', hand: 'five' },
  finger: { damage: 'none', hand: 'one' },
  'area-3b': { damage: 'a3b', hand: 'five' },
  'area-1': { damage: 'a1', hand: 'five' },
  'area-2': { damage: 'a2', hand: 'five' },
  s2: { damage: 's2', hand: 'five' },
};
const [C, R] = [200, 132];
/** Two waves of threads */
const CLOTH = Float32Array.from({ length: C * R }, (_, k) => 30 + 5 * Math.sin((k % C) * 1.7) + 5 * Math.sin(Math.floor(k / C) * 1.9));
const HURT: Record<Damage, string> = {
  none: '<strong>Something is in the bag.</strong> Move your hand over it. Where you have been, you know what is there.',
  a3b: '<strong>Area 3b is damaged.</strong> This is where the messages from the skin arrive. The hand can still move, but it has nothing to tell.',
  a1: '<strong>Area 1 is damaged.</strong> You still notice shapes. Now try to find out if it is rough or smooth.',
  a2: '<strong>Area 2 is damaged.</strong> You notice that something is there, and even how rough it is. But which shape does it have, and which size?',
  s2: '<strong>S2 is damaged on both sides.</strong> Each fingertip works. But nobody puts the pieces together, and the last one is gone when the next one comes.',
};
const ASKS: [Ask, string][] = [
  ['rub', 'Rub it'],
  ['squeeze', 'Squeeze it'],
  ['hold', 'Hold it still'],
  ['lift', 'Lift it'],
];

export class InTheBagElement extends SimElement {
  private damage: Damage = 'none';
  private hand: 'one' | 'five' = 'five';
  private it: Thing = THINGS[0];
  private queue: Thing[] = [];
  private high: Float32Array = new Float32Array(C * R);
  private dull: Float32Array = new Float32Array(C * R);
  private felt = new Float32Array(C * R);
  private at: [number, number] = [-38, 22];
  private way = 0;
  private said = '';
  private open: 'no' | 'found' | 'looked' = 'no';
  private wrong = new Set<string>();
  private found = 0;
  private pic: HTMLCanvasElement | null = null;
  private img: ImageData | null = null;
  private shade: { key: string; cv: HTMLCanvasElement } | null = null;

  protected build(): void {
    this.html(`
      <style>
        .c-bag { aspect-ratio: ${BAG.w} / ${BAG.h}; border-radius: 12px; cursor: none; touch-action: none; } .two { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 0.9rem; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 0.7rem; align-items: center; margin-bottom: 0.7rem; } .say { min-height: 6em; } .now { color: var(--text-muted); font-size: 0.92em; min-height: 1.5em; margin: 0.4rem 0 0; } .acts { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; } .things { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem; } .things .no { text-decoration: line-through; } .things .yes { border-color: var(--good); } h4 { margin: 0 0 0.4rem; font-size: 0.95em; } .tally { color: var(--text-muted); font-size: 0.92em; }
        @container (max-width: 680px) { .two { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('What is in the bag?', 'You may feel it, but not look.', '<div class="transport"><button class="reset" type="button" aria-label="Another thing" title="Another thing">↺</button></div>')}
        <div class="bar">${seg('damage', 'What is damaged?', [['none', 'Healthy'], ['a3b', 'Area 3b'], ['a1', 'Area 1'], ['a2', 'Area 2'], ['s2', 'S2']])}</div>
        <div class="bar">${seg('hand', 'How do you feel it?', [['five', 'Five fingers'], ['one', 'One finger']])}<span class="tally"></span></div>
        <div class="two"><div><canvas class="c-bag" tabindex="0" role="application" aria-label="A dark bag. Move the hand with the arrow keys."></canvas><p class="now"></p></div><div class="side">
          <div class="caption say" aria-live="polite"></div>
          <div class="acts">${ASKS.map(([a, l]) => `<button type="button" data-ask="${a}">${l}</button>`).join('')}</div>
          <h4>What is it?</h4><div class="things">${THINGS.map((t) => `<button type="button" data-thing="${t.id}">${t.name}</button>`).join('')}</div>
          <div class="acts" style="margin:0.6rem 0 0"><button type="button" class="look">Look into the bag</button><button type="button" class="next">Next thing</button></div>
        </div></div>
        ${footer([['← ↑ → ↓', 'move the hand'], ['R', 'another thing']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('damage', (v) => this.enter({ damage: v as Damage, hand: this.hand }));
    this.onRadio('hand', (v) => {
      this.hand = v as 'one';
      this.sync();
    });
    const bag = this.$('.c-bag');
    const follow = (e: PointerEvent) => {
      const r = bag.getBoundingClientRect();
      this.move(((e.clientX - r.left) / r.width - 0.5) * BAG.w, ((e.clientY - r.top) / r.height - 0.5) * BAG.h - (e.pointerType === 'touch' ? 6 : 0));
    };
    bag.addEventListener('pointermove', (e) => follow(e as PointerEvent));
    bag.addEventListener('pointerdown', (e) => {
      try {
        bag.setPointerCapture((e as PointerEvent).pointerId);
      } catch {
        /* not every browser allows it here */
      }
      follow(e as PointerEvent);
    });
    bag.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[(e as KeyboardEvent).key];
      if (!d) return;
      e.preventDefault();
      const n = (e as KeyboardEvent).shiftKey ? 1.5 : 4;
      this.move(this.at[0] + d[0] * n, this.at[1] + d[1] * n);
      this.announce(this.$('.now').textContent ?? '', false, 700);
    });
    this.root.querySelectorAll<HTMLElement>('[data-ask]').forEach((b) =>
      b.addEventListener('click', () => {
        this.said = `<strong>${b.textContent}:</strong> ${answers(this.it, b.dataset.ask as Ask, this.damage)}`;
        this.sync();
      }),
    );
    this.root.querySelectorAll<HTMLElement>('[data-thing]').forEach((b) => b.addEventListener('click', () => this.guess(b.dataset.thing!)));
    this.on('.look', 'click', () => {
      this.open = 'looked';
      this.sync();
    });
    this.on('.next', 'click', () => this.reset());
    this.on('.png', 'click', () => this.savePng([bag as HTMLCanvasElement], 'What is in the bag?', 'in-the-bag.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: Object.keys(BAG_PRESETS).find((k) => BAG_PRESETS[k].damage === this.damage && BAG_PRESETS[k].hand === this.hand) ?? 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.enter(BAG_PRESETS[name] ?? BAG_PRESETS.start);
  }
  private enter(p: { damage: Damage; hand: 'one' | 'five' }) {
    this.damage = p.damage;
    this.hand = p.hand;
    this.reset();
  }
  reset(): void {
    if (!this.queue.length) this.queue = [...THINGS].sort(() => Math.random() - 0.5);
    this.it = this.queue.pop()!;
    this.high = field(this.it, (Math.random() - 0.5) * 0.5, C, R);
    const b = PICTURE[this.damage].blur;
    this.dull = b > 1 ? smear(smear(this.high, b), b) : this.high;
    this.felt.fill(0);
    this.at = [-38, 22];
    this.way = 0;
    this.said = '';
    this.open = 'no';
    this.wrong.clear();
    this.sync();
  }
  stepOnce(): void {}
  protected tick(): void {}

  private move(x: number, y: number) {
    x = clamp(x, -BAG.w / 2, BAG.w / 2);
    y = clamp(y, -BAG.h / 2, BAG.h / 2);
    const [x0, y0] = this.at;
    const d = Math.hypot(x - x0, y - y0);
    if (this.open === 'no') {
      this.way += d;
      if (!PICTURE[this.damage].stays) this.felt.fill(0);
      // A fast hand leaves no gaps
      const n = PICTURE[this.damage].stays ? Math.max(1, Math.ceil(d / 2.5)) : 1;
      for (let k = 1; k <= n; k++) this.press(x0 + ((x - x0) * k) / n, y0 + ((y - y0) * k) / n);
    }
    this.at = [x, y];
    this.now();
    this.render();
  }
  private press(x: number, y: number) {
    const r = (TIP / BAG.w) * C;
    for (const [dx, dy] of TIPS[this.hand]) {
      const cx = ((x + dx) / BAG.w + 0.5) * C;
      const cy = ((y + dy) / BAG.h + 0.5) * R;
      for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(R - 1, cy + r); j++)
        for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(C - 1, cx + r); i++) {
          const q = Math.hypot(i - cx, j - cy) / r;
          if (q < 1) this.felt[j * C + i] = Math.max(this.felt[j * C + i], Math.min(1, (1 - q) * 3.5));
        }
    }
  }
  private now() {
    if (this.open !== 'no') return this.text('.now', this.open === 'found' ? `Your hand has travelled ${(this.way / 10).toFixed(0)} cm.` : '');
    const u = under(this.high, C, R, TIPS[this.hand], ...this.at);
    const d = this.damage;
    const t =
      d === 'a3b'
        ? 'Under your fingers: you cannot say.'
        : u.share < 0.01
          ? 'Under your fingers: only cloth.'
          : d === 'a2'
            ? 'Under your fingers: something, but no clear edge.'
            : u.edge
              ? 'Under your fingers: an edge.'
              : 'Under your fingers: something, without an edge.';
    this.text('.now', t);
  }
  private guess(id: string) {
    if (this.open !== 'no') return;
    this.said = '';
    if (id === this.it.id) {
      this.open = 'found';
      this.found++;
    } else this.wrong.add(id);
    this.sync();
  }

  private words(): string {
    const n = this.it.name.toLowerCase();
    if (this.open === 'found') return `<strong>Yes, ${n}.</strong> ${this.damage === 'none' ? 'In life, you would have needed about two seconds. Take the next one, and then damage something.' : this.damage === 's2' ? 'You found it by thinking, like a detective: one clue after the other. Normally, S2 does this without asking you.' : 'With some logic, one can get far. But it is work, and with a whole hand and a healthy S1 it is none.'}`;
    if (this.open === 'looked') return `<strong>${n === 'scissors' ? 'They were' : 'It was'} ${n}.</strong> One look is enough, because the way of vision is not damaged. Such patients are not confused, and they know what ${n} ${n === 'scissors' ? 'are' : 'is'}. Only their hand does not tell them.`;
    if (this.said) return this.said;
    if (this.wrong.size) return `<strong>No, something else.</strong> Follow the edge, or try one of the four movements below.`;
    return HURT[this.damage];
  }
  private sync() {
    this.setRadio('damage', this.damage);
    this.setRadio('hand', this.hand);
    this.text('.tally', this.found ? `${this.found} found` : '');
    const shut = this.open === 'no';
    this.root.querySelectorAll<HTMLButtonElement>('[data-thing]').forEach((b) => {
      const id = b.dataset.thing!;
      b.className = this.wrong.has(id) ? 'no' : !shut && id === this.it.id ? 'yes' : '';
      b.disabled = this.wrong.has(id) || (!shut && id !== this.it.id);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-ask]').forEach((b) => (b.disabled = !shut));
    (this.$('.look') as HTMLButtonElement).disabled = !shut;
    this.$('.next').classList.toggle('primary', !shut);
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.now();
    this.render();
  }

  /** Fingers and wrist as one pale shadow. Drawn once for each size. */
  private arm(z: number): HTMLCanvasElement {
    const key = `${this.hand} ${z.toFixed(2)}`;
    if (this.shade?.key === key) return this.shade.cv;
    const cv = Object.assign(document.createElement('canvas'), { width: Math.ceil(80 * z), height: Math.ceil(90 * z) });
    const o = cv.getContext('2d')!;
    o.scale(z, z);
    o.translate(40, 20);
    o.lineCap = 'round';
    o.lineJoin = 'round';
    o.strokeStyle = 'rgba(216, 165, 134, 0.17)';
    o.lineWidth = TIP * 2;
    const knuckle: [number, number][] = this.hand === 'five' ? [[-9, 32], [-6, 20], [1, 18], [8, 19], [14, 22]] : [[1, 28]];
    const limbs = new Path2D();
    TIPS[this.hand].forEach(([tx, ty], i) => {
      limbs.moveTo(tx, ty);
      limbs.lineTo(knuckle[i][0], knuckle[i][1]);
      limbs.lineTo(4, 42);
      limbs.lineTo(6, 90);
    });
    o.stroke(limbs);
    this.shade = { key, cv };
    return cv;
  }

  protected render(): void {
    const cv = this.$('.c-bag') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const shut = this.open === 'no';
    const pic = (this.pic ??= Object.assign(document.createElement('canvas'), { width: C, height: R }));
    const pc = pic.getContext('2d')!;
    const img = (this.img ??= pc.createImageData(C, R));
    const out = img.data;
    const hi = shut ? this.dull : this.high;
    const seen = PICTURE[this.damage].seen;
    const [r1, g1, b1] = shut ? [255, 199, 120] : [214, 214, 226];
    for (let j = 0, k = 0; j < R; j++)
      for (let i = 0; i < C; i++, k++) {
        const f = shut ? this.felt[k] * seen : 1;
        let r = CLOTH[k] * 1.05;
        let g = CLOTH[k] * 0.95;
        let b = CLOTH[k] * 1.35;
        if (f > 0) {
          const t = hi[k];
          let light = 0.42;
          if (t >= 0.05) {
            const sx = hi[i < C - 1 ? k + 1 : k] - hi[i > 0 ? k - 1 : k];
            const sy = hi[j < R - 1 ? k + C : k] - hi[j > 0 ? k - C : k];
            light = 0.62 - (sx + sy) * 0.5;
            light = light < 0 ? 0 : light > 1.15 ? 1.15 : light;
          }
          const m = f * (0.16 + 0.84 * (t > 0.77 ? 1 : t * 1.3));
          r += (r1 * light - r) * m;
          g += (g1 * light - g) * m;
          b += (b1 * light - b) * m;
        }
        const q = k * 4;
        out[q] = r;
        out[q + 1] = g;
        out[q + 2] = b;
        out[q + 3] = 255;
      }
    pc.putImageData(img, 0, 0);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(pic, 0, 0, w, h);
    if (!shut) return;
    // The hand, seen through the cloth
    const z = w / BAG.w;
    const [x, y] = this.at;
    c.save();
    c.scale(z, z);
    c.translate(BAG.w / 2 + x, BAG.h / 2 + y);
    c.drawImage(this.arm(z), -40, -20, 80, 90);
    c.lineWidth = 1.6 / z;
    c.strokeStyle = 'rgba(255, 225, 200, 0.9)';
    for (const [tx, ty] of TIPS[this.hand]) {
      c.beginPath();
      c.arc(tx, ty, TIP, 0, 7);
      c.stroke();
    }
    c.restore();
  }
}
/** Box blur in both directions */
function smear(f: Float32Array, n: number): Float32Array {
  const pass = (src: Float32Array, step: number, len: number, lines: number, next: number) => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++)
      for (let i = 0; i < len; i++) {
        let s = 0;
        for (let d = -n; d <= n; d++) if (i + d >= 0 && i + d < len) s += src[l * next + (i + d) * step];
        out[l * next + i * step] = s / (2 * n + 1);
      }
    return out;
  };
  return pass(pass(f, 1, C, R, C), C, R, C, 1);
}

if (!customElements.get('nc-in-the-bag')) customElements.define('nc-in-the-bag', InTheBagElement);
