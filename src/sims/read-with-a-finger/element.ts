import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, transport } from '../shared/kit';
import { fitCanvas, readPalette, roundRect } from '../shared/canvas';
import { answer, BRAILLE, CELL, emboss, WORDS, type Fibre, type Script, type Sheet } from './model';

/**
 * <nc-read-with-a-finger>: a hidden word rolls under one touch fibre, and its spikes draw a picture. Can you read it?
 *
 * Attributes: preset (start | meissner | pacini | small | braille), lab-href.
 */
export const READ_PRESETS: Record<string, { script: Script; fibre: Fibre; tall: number }> = {
  start: { script: 'letters', fibre: 'merkel', tall: 8 },
  meissner: { script: 'letters', fibre: 'meissner', tall: 8 },
  pacini: { script: 'letters', fibre: 'pacini', tall: 8 },
  small: { script: 'letters', fibre: 'merkel', tall: 3 },
  braille: { script: 'braille', fibre: 'merkel', tall: 5 },
};
const COLOR: Record<Fibre, string> = { merkel: '#6fb1e8', meissner: '#f0a63c', pacini: '#e77fb0' };
const NAME: Record<Fibre, string> = { merkel: 'Merkel', meissner: 'Meissner', pacini: 'Pacinian' };
const INK: Record<Fibre, string> = { merkel: '#1f5f96', meissner: '#8a5200', pacini: '#94346a' };
/** Rows for each second */
const PACE = 11;

export class ReadWithAFingerElement extends SimElement {
  private script: Script = 'letters';
  private fibre: Fibre = 'merkel';
  private tall = 8;
  private word = 'BOAT';
  private options: string[] = [];
  private guessed: string | null = null;
  private paper: Sheet = { w: 1, h: 1, z: new Float32Array(1) };
  private rate: Sheet = { w: 1, h: 1, z: new Float32Array(1) };
  private pic: HTMLCanvasElement | null = null;
  private dots: number[] = [];
  private row = 0;
  private rows = 1;
  private spikes = 0;
  private board = new Map<string, { right: number; all: number }>();

  protected build(): void {
    const cell = (ch: string) => `<li><b>${ch}</b><span class="dots" aria-hidden="true">${[1, 4, 2, 5, 3, 6].map((n) => `<i class="${BRAILLE[ch].includes(n) ? 'up' : ''}"></i>`).join('')}</span><span class="visually-hidden">dots ${BRAILLE[ch].join(', ')}</span></li>`;
    this.html(`
      <style>
        .c-page { width: 100%; aspect-ratio: 3.9; border-radius: 12px; } .bar { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; margin: 0.6rem 0; align-items: center; } .words { gap: 0.5rem; } .words button.no { text-decoration: line-through; } .words button.yes { border-color: var(--good); } .say { min-height: 5em; margin: 0.6rem 0; } .abc { display: flex; flex-wrap: wrap; gap: 0.4rem 1rem; list-style: none; margin: 0.6rem 0; padding: 0; } .abc li { display: flex; align-items: center; gap: 0.4rem; } .dots { display: grid; grid-template-columns: 7px 7px; gap: 3px; padding: 4px; border: 1px solid var(--border); border-radius: 5px; } .dots i { width: 7px; height: 7px; border-radius: 50%; background: var(--surface-2); } .dots i.up { background: var(--text); } .score { margin: 0; color: var(--text-muted); font-size: 0.92em; }
        @container (max-width: 720px) { .c-page { aspect-ratio: 1.15; } }
      </style>
      <div class="sim" part="sim">
        ${head('Read with one fibre', 'A hidden word rolls under a fingertip. Every spike leaves a dot.', transport({ reset: 'Another word' }))}
        <div class="bar">${seg('script', 'Writing', [['letters', 'Raised letters'], ['braille', 'Braille']])}${seg('fibre', 'Fibre', [['merkel', 'Merkel'], ['meissner', 'Meissner'], ['pacini', 'Pacinian']])}</div>
        ${slider('tall', 'Height of a letter', 2, 12, 0.5)}
        <canvas class="c-page" role="img"></canvas>
        <div class="bar words" role="group" aria-label="Which word is it?"></div>
        <div class="caption say" aria-live="polite"></div>
        <ul class="abc">${Object.keys(BRAILLE).map(cell).join('')}</ul>
        <p class="score"></p>
        ${footer([['Space', 'start or pause'], ['R', 'another word']])}
      </div>`);
    this.wireTransport({});
    this.onRadio('script', (v) => this.enter({ script: v as Script, fibre: this.fibre, tall: v === 'braille' && this.tall > 6 ? 5 : this.tall }));
    // Another fibre reads the same word again, as long as it is not known yet
    this.onRadio('fibre', (v) => {
      this.fibre = v as Fibre;
      if (this.guessed) this.deal();
      this.roll();
    });
    this.onRange('tall', (v) => {
      this.tall = v;
      if (this.guessed) this.deal();
      this.roll(false);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-page') as HTMLCanvasElement], `What one ${NAME[this.fibre]} fibre says`, 'read-with-a-finger.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.script === 'braille' ? 'braille' : this.fibre !== 'merkel' ? this.fibre : this.tall < 5 ? 'small' : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.enter(READ_PRESETS[name] ?? READ_PRESETS.start);
  }
  reset(): void {
    this.deal();
    this.roll();
  }
  stepOnce(): void {
    this.advance(1 / PACE);
  }
  toggle(): void {
    if (this.row >= this.rows) {
      if (this.guessed) this.deal();
      this.roll();
      return;
    }
    super.toggle();
  }
  private enter(p: { script: Script; fibre: Fibre; tall: number }) {
    this.script = p.script;
    this.fibre = p.fibre;
    this.tall = p.tall;
    this.deal();
    this.roll(false);
  }
  private deal() {
    const rest = WORDS.filter((w) => w !== this.word).sort(() => Math.random() - 0.5);
    this.word = rest[0];
    this.options = rest.slice(0, 4).sort();
    this.guessed = null;
  }
  /** Put the paper on the drum again and start from the top. */
  private roll(go = true) {
    this.paper = emboss(this.word, this.script, this.tall);
    this.rate = answer(this.paper, this.fibre);
    this.pic = null;
    this.dots = [];
    this.spikes = 0;
    this.row = 0;
    this.rows = Math.min(72, Math.round((this.paper.h * CELL) / 0.2));
    if (go) this.play();
    else this.pause();
    this.sync();
  }
  protected tick(dt: number): void {
    this.advance(dt);
  }
  private advance(dt: number) {
    const from = Math.floor(this.row);
    this.row = Math.min(this.rows, this.row + dt * PACE);
    const { w, h, z } = this.rate;
    for (let r = from; r < Math.floor(this.row); r++) {
      const y = (r + 0.5) / this.rows;
      const line = Math.min(h - 1, Math.floor(y * h)) * w;
      for (let x = 0; x < w; x++)
        if (Math.random() < 0.62 * z[line + x] + 0.004) {
          this.dots.push((x + 0.5) / w, y);
          this.spikes++;
        }
    }
    if (this.row >= this.rows) {
      this.pause();
      this.sync();
    }
  }
  private guess(w: string) {
    if (this.guessed) return;
    this.guessed = w;
    const key = `${this.script === 'braille' ? 'Braille' : 'Letters'}, ${NAME[this.fibre]}`;
    const b = this.board.get(key) ?? { right: 0, all: 0 };
    this.board.set(key, { right: b.right + (w === this.word ? 1 : 0), all: b.all + 1 });
    this.row = this.rows;
    this.pause();
    this.sync();
    (this.root.querySelector('.words .primary') as HTMLElement | null)?.focus({ preventScroll: true });
  }
  protected onPlayState(): void {
    super.onPlayState();
    if (this.options.length) this.sync();
  }

  private words(): string {
    const done = this.row >= this.rows;
    if (this.guessed) {
      const ok = this.guessed === this.word;
      const why = {
        merkel: this.tall < 4 ? 'With letters as small as this, even Merkel fibres reach their limit.' : 'Merkel fibres have small fields with a ring of inhibition, and this keeps the lines sharp.',
        meissner: 'Meissner fibres have wider fields without a clear ring around them, so the lines run together.',
        pacini: 'A Pacinian corpuscle hears the edges, but from everywhere at the same time. All one can say is that something passed by.',
      }[this.fibre];
      return `<strong>${ok ? 'Correct' : 'No'}, it was ${this.word}.</strong> ${why}${done && ok && this.fibre === 'pacini' ? ' (Was this luck? There are four words to choose from.)' : ''}`;
    }
    if (done) return `<strong>This is all that one ${NAME[this.fibre]} fibre has to say.</strong> Which word was it?${this.script === 'braille' ? ' The alphabet is below.' : ''}`;
    if (this.playing) return '<strong>One line, then a little lower, then the next one.</strong> You can answer as soon as you know it.';
    return this.script === 'braille' ? '<strong>Braille, with letters that are only a few millimetres high.</strong> Press Play. The alphabet is below.' : `<strong>The paper is covered. You see only what one ${NAME[this.fibre]} fibre reports.</strong> Press Play.`;
  }
  private sync() {
    this.setRadio('script', this.script);
    this.setRadio('fibre', this.fibre);
    this.setRange('tall', this.tall, `${this.tall.toFixed(1)} mm`);
    this.$('.abc').style.display = this.script === 'braille' ? '' : 'none';
    const box = this.$('.words');
    box.replaceChildren(
      ...this.options.map((w) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = w;
        b.disabled = !!this.guessed && w !== this.guessed && w !== this.word;
        if (this.guessed) b.className = w === this.word ? 'yes' : w === this.guessed ? 'no' : '';
        b.addEventListener('click', () => this.guess(w));
        return b;
      }),
    );
    if (this.guessed) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'primary';
      b.textContent = 'Another word';
      b.addEventListener('click', () => this.reset());
      box.append(b);
    }
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.text('.score', this.board.size ? `Read correctly: ${[...this.board].map(([k, v]) => `${k} ${v.right} of ${v.all}`).join('; ')}.` : '');
    this.$('.c-page').setAttribute('aria-label', `${this.guessed ? `The paper says ${this.word}.` : 'The paper is covered.'} Below, a picture made of ${this.spikes} spikes of one ${NAME[this.fibre]} fibre.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-page') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    const pal = readPalette(this, { text: '--text', muted: '--text-muted', border: '--border' });
    c.clearRect(0, 0, w, h);
    const fs = Math.max(11.5, Math.min(14.5, w / 58));
    // Two strips with the same shape: the paper, and the spikes. Next to each other if there is room.
    const gap = fs * 2;
    const ratio = this.paper.w / this.paper.h;
    const beside = w > 1.9 * h;
    const [roomW, roomH] = beside ? [(w - 22) / 2, h - gap - 4] : [w - 4, (h - 2 * gap - 4) / 2];
    const tall = Math.min(roomH, roomW / ratio);
    const wide = tall * ratio;
    const x1 = beside ? 2 : (w - wide) / 2;
    const x2 = beside ? 20 + roomW : x1;
    const y1 = gap;
    const y2 = beside ? gap : gap * 2 + tall;
    c.font = `500 ${fs}px system-ui, sans-serif`;
    c.fillStyle = pal.text;
    c.fillText(this.guessed ? 'The paper' : 'The paper (covered)', x1 + 4, y1 - fs * 0.6);
    c.fillText(`The spikes of one ${NAME[this.fibre]} fibre`, x2 + 4, y2 - fs * 0.6);
    c.save();
    roundRect(c, x1, y1, wide, tall, 8);
    c.clip();
    if (this.guessed) {
      if (!this.pic) this.pic = this.paint();
      c.imageSmoothingEnabled = true;
      c.drawImage(this.pic, x1, y1, wide, tall);
    } else {
      c.fillStyle = '#8b7f6d';
      c.fillRect(x1, y1, wide, tall);
      c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      c.lineWidth = 6;
      for (let q = -tall; q < wide; q += 22) {
        c.beginPath();
        c.moveTo(x1 + q, y1 + tall);
        c.lineTo(x1 + q + tall, y1);
        c.stroke();
      }
    }
    c.restore();
    c.fillStyle = '#fbf8f1';
    roundRect(c, x2, y2, wide, tall, 8);
    c.fill();
    c.fillStyle = INK[this.fibre];
    const dw = Math.max(1.3, (wide / this.paper.w) * 0.8);
    const dh = Math.max(1.3, (tall / this.rows) * 0.8);
    for (let i = 0; i < this.dots.length; i += 2) c.fillRect(x2 + this.dots[i] * wide - dw / 2, y2 + this.dots[i + 1] * tall - dh / 2, dw, dh);
    // The line that is under the finger now, with the fingertip
    if (this.row < this.rows) {
      const y = y1 + (this.row / this.rows) * tall;
      c.strokeStyle = COLOR[this.fibre];
      c.lineWidth = 2;
      for (const [x0, base] of [[x1, y], [x2, y + y2 - y1]]) {
        c.beginPath();
        c.moveTo(x0, base);
        c.lineTo(x0 + wide, base);
        c.stroke();
      }
      const fx = x1 + wide * (this.playing && !this.reducedMotion ? (this.row * 0.5) % 1 : 0.06);
      const r = Math.max(9, (5 / (this.paper.h * CELL)) * tall * 0.75);
      c.save();
      roundRect(c, x1, y1, wide, tall, 8);
      c.clip();
      c.fillStyle = 'rgba(228, 182, 151, 0.92)';
      c.strokeStyle = '#8a5a3c';
      c.lineWidth = 1.6;
      roundRect(c, fx - r, y - r * 1.15, 2 * r, tall * 2, r);
      c.fill();
      c.stroke();
      c.fillStyle = '#1d2433';
      c.beginPath();
      c.arc(fx, y, 3, 0, 7);
      c.fill();
      c.restore();
    }
  }
  /** The relief with light from the upper left */
  private paint(): HTMLCanvasElement {
    const { w, h, z } = this.paper;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const c = out.getContext('2d')!;
    const im = c.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const s = z[i] - (x > 0 && y > 0 ? z[i - w - 1] : z[i]);
        const v = 214 + 34 * z[i] + 90 * s;
        im.data.set([v, v * 0.97, v * 0.9, 255], i * 4);
      }
    c.putImageData(im, 0, 0);
    return out;
  }
}

if (!customElements.get('nc-read-with-a-finger')) customElements.define('nc-read-with-a-finger', ReadWithAFingerElement);
