import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette } from '../shared/canvas';
import { bodyLevel, breathing, damaged, H, inCord, inGrey, INJURIES, injure, levelName, levelOf, LEVELS, lossOf, lostAt, SENSES, toX, toY, tractAt, TRACTS, W, type Loss, type Sense, type Side, type TractId } from './model';

/**
 * <nc-cut-the-cord>: paint damage on a cross section of the spinal cord and see what the body loses.
 *
 * Attributes: preset, level (C1 to S5), injury (none | half | all | centre | back | front), present, lab-href.
 */

export const CORD_PRESETS: Record<string, { level: string; injury: string }> = {
  start: { level: 'T8', injury: 'none' },
  half: { level: 'T8', injury: 'half' },
  all: { level: 'T10', injury: 'all' },
  high: { level: 'C2', injury: 'all' },
  neck: { level: 'C6', injury: 'all' },
  centre: { level: 'C6', injury: 'centre' },
  back: { level: 'T4', injury: 'back' },
  front: { level: 'T4', injury: 'front' },
};
const KIND: [string, string][] = [['none', 'Healthy'], ['half', 'Left half'], ['all', 'All of it'], ['centre', 'Centre'], ['back', 'Back'], ['front', 'Front']];
const COLOR: Record<Sense, string> = { move: '#e59a4d', touch: '#5aa9e6', pain: '#e06b5d' };
const NAME: Record<Sense, string> = { move: 'Movement', touch: 'Fine touch', pain: 'Pain, warm, cold' };
const TRACT_COLOR: Record<TractId, string> = { gracile: '#3f8fd0', cuneate: '#7cbcec', motor: '#e59a4d', pain: '#e06b5d', frontHorn: '#c9a27e', backHorn: '#a9adbd', crossing: '#d8938a' };
/** The body as a picture of level numbers */
const BW = 184;
const BH = 400;
const SPREAD = 0.46;
let body: Uint8Array | null = null;
function bodyMap(): Uint8Array {
  if (!body) {
    body = new Uint8Array(BW * BH).fill(255);
    for (let j = 0; j < BH; j++)
      for (let i = 0; i < BW; i++) {
        const l = bodyLevel(((i + 0.5) / BW - 0.5) * SPREAD, (j + 0.5) / BH);
        if (l !== null) body[j * BW + i] = l;
      }
  }
  return body;
}

export class CutTheCordElement extends SimElement {
  private level = 16;
  private mask = injure('none');
  private loss: Loss = lossOf(this.mask);
  private kind = 'none';
  private brush: 'cut' | 'heal' = 'cut';
  private over: string | null = null;
  private spot: { side: Side; level: number } | null = null;
  private stamp = 0;
  private figures: Partial<Record<Sense, { key: string; cv: HTMLCanvasElement }>> = {};

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.4rem; align-items: end; margin-bottom: 0.7rem; } .bar span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.12fr); gap: 0.9rem; align-items: start; }
        .c-cord { aspect-ratio: 1.24; touch-action: none; cursor: crosshair; } .c-body { aspect-ratio: 1.27; cursor: help; }
        .under { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: center; margin-top: 0.6rem; }
        .where { min-height: 3em; margin: 0.4rem 0 0; font-size: 0.92em; color: var(--text-muted); }
        .say { min-height: 6em; margin: 0.8rem 0 0; } .lvl { margin-top: 0.7rem; }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('Cut the cord', 'Paint damage on the cross section. The three figures show what the body loses.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar"><div><span>What is injured?</span>${seg('kind', 'What is injured', KIND)}</div></div>
        <div class="main">
          <div>
            <figure><canvas class="c-cord" role="img" aria-label="Cross section of the spinal cord. The back of the body is at the top."></canvas><figcaption>The cord cut across, seen from above. The back is at the top, the patient’s right is on the left.</figcaption></figure>
            <div class="under">${seg('brush', 'Brush', [['cut', 'Damage'], ['heal', 'Heal']])}<button type="button" class="wipe">Heal all</button></div>
            <p class="where tract"></p>
            <div class="lvl">${slider('level', 'Level of the injury', 1, LEVELS, 1)}</div>
          </div>
          <div>
            <figure><canvas class="c-body" role="img" aria-label="Three figures of the body, seen from the front: movement, fine touch, and pain"></canvas><figcaption>The body from the front. Coloured skin works, dark skin has lost this ability. The line marks the level of the injury.</figcaption></figure>
            <p class="where place"></p>
          </div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['← →', 'move the injury up or down'], ['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('kind', (v) => this.make(v));
    this.onRadio('brush', (v) => (this.brush = v as 'cut' | 'heal'));
    this.on('.wipe', 'click', () => this.make('none'));
    this.onRange('level', (v) => {
      this.level = v;
      this.sync();
    });
    const cv = this.$('.c-cord') as HTMLCanvasElement;
    let down = false;
    const at = (e: PointerEvent): [number, number] => {
      const r = cv.getBoundingClientRect();
      const s = this.scale(r.width, r.height);
      return [(e.clientX - r.left - r.width / 2) / s, (e.clientY - r.top - r.height / 2) / s];
    };
    cv.addEventListener('pointerdown', (e) => {
      down = true;
      cv.setPointerCapture(e.pointerId);
      this.paint(...at(e));
    });
    cv.addEventListener('pointermove', (e) => {
      const [x, y] = at(e);
      if (down) this.paint(x, y);
      const t = tractAt(x, y);
      const key = t && `${t}|${x < 0 ? 'right' : 'left'}`;
      if (key !== this.over) {
        this.over = key;
        this.tract();
        this.render();
      }
    });
    for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => (down = false));
    const bd = this.$('.c-body') as HTMLCanvasElement;
    const feel = (e: PointerEvent) => {
      const r = bd.getBoundingClientRect();
      const g = this.place(r.width, r.height);
      const n = Math.max(0, Math.min(2, Math.floor((e.clientX - r.left) / (r.width / 3))));
      const x = ((e.clientX - r.left - (n + 0.5) * (r.width / 3)) / g.w) * SPREAD;
      const y = (e.clientY - r.top - g.y) / g.h;
      const l = bodyLevel(x, y);
      this.spot = l === null ? null : { side: x < 0 ? 'right' : 'left', level: l };
      this.touch();
    };
    bd.addEventListener('pointermove', feel);
    bd.addEventListener('pointerdown', feel);
    this.on('.png', 'click', () => this.savePng([cv, bd], 'Cut the cord', 'spinal-cord.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ level: levelName(this.level), injury: this.kind || null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const l = levelOf(this.getAttribute('level') ?? '');
    if (l >= 1 && l <= LEVELS) this.level = l;
    const i = this.getAttribute('injury');
    if (i && i in INJURIES) this.make(i);
    this.sync();
  }

  applyPreset(name: string): void {
    const p = CORD_PRESETS[name] ?? CORD_PRESETS.start;
    this.level = levelOf(p.level);
    this.brush = 'cut';
    this.make(p.injury);
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}
  protected tick(): void {}

  private make(kind: string) {
    this.kind = kind;
    this.mask = injure(kind);
    this.sync();
  }
  private paint(x: number, y: number) {
    const v = this.brush === 'cut' ? 1 : 0;
    let changed = false;
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const [a, b] = [toX(i), toY(j)];
        if (Math.hypot(a - x, b - y) < 0.12 && this.mask[j * W + i] !== v) {
          this.mask[j * W + i] = v;
          changed = true;
        }
      }
    if (!changed) return;
    this.kind = '';
    this.sync();
  }
  private scale(w: number, h: number): number {
    return Math.min(w / 2.12, h / 1.72);
  }
  private place(w: number, h: number) {
    const high = Math.min(h - 34, ((w / 3) * 0.98 * BH) / BW);
    return { h: high, w: (high * BW) / BH, y: 28 };
  }

  private sync() {
    this.stamp++;
    this.loss = lossOf(this.mask);
    if (this.kind) this.setRadio('kind', this.kind);
    else this.root.querySelectorAll<HTMLInputElement>('input[name=kind]').forEach((i) => (i.checked = false));
    this.setRadio('brush', this.brush);
    const n = this.level;
    const region = n <= 8 ? 'neck' : n <= 20 ? 'chest' : n <= 25 ? 'lower back' : 'tail';
    this.setRange('level', n, `${levelName(n)} (${region})`);
    this.$('.say').innerHTML = this.story().replace(/\s+/g, ' ');
    this.tract();
    this.touch();
    this.render();
  }
  private tract() {
    const el = this.$('.tract');
    if (!this.over) {
      el.textContent = 'Point at a coloured area to see its name. Draw to damage it.';
      return;
    }
    const [id, side] = this.over.split('|') as [TractId, Side];
    const t = TRACTS.find((x) => x.id === id)!;
    el.innerHTML = `<strong>${t.name}, ${side}.</strong> ${t.job[0].toUpperCase()}${t.job.slice(1)}. ${Math.round(this.loss[id][side] * 100)}% destroyed.`;
  }
  private touch() {
    const el = this.$('.place');
    if (!this.spot) {
      el.textContent = 'Point at a figure to test a place of the body.';
      return;
    }
    const { level, side } = this.spot;
    if (level === 0) {
      el.innerHTML = '<strong>Face.</strong> It uses cranial nerves, not the spinal cord. Everything works.';
      return;
    }
    const r = lostAt(level, side, this.level, this.loss);
    el.innerHTML = `<strong>${levelName(level)}, ${side} side.</strong> ${SENSES.map((s) => `${NAME[s]}: ${r[s] > 0.6 ? 'gone' : r[s] > 0.15 ? 'weak' : 'works'}`).join('. ')}.`;
  }

  /** What happened, in words */
  private story(): string {
    const what = new Map<string, string[]>();
    for (const [name, l] of [['arm', 7], ['leg', 24]] as const)
      for (const side of ['right', 'left'] as const) {
        const r = lostAt(l, side, this.level, this.loss);
        const gone = SENSES.filter((s) => r[s] > 0.6).map((s) => ({ move: 'no movement', touch: 'no fine touch', pain: 'no pain and temperature' })[s]);
        if (!gone.length) continue;
        const text = gone.length === 3 ? 'no movement and no feeling' : gone.join(', ');
        what.set(text, [...(what.get(text) ?? []), `${side} ${name}`]);
      }
    const whole: Record<string, string> = { 'right arm,left arm': 'both arms', 'right leg,left leg': 'both legs', 'right arm,left arm,right leg,left leg': 'arms and legs' };
    const bits = [...what].map(([text, who]) => `${whole[who.join()] ?? who.join(' and ')}: ${text}`);
    const air = breathing(this.level, this.loss);
    const b = air === 'gone' ? ' <strong>Breathing has stopped</strong>, because the orders for the diaphragm leave the cord at C3 to C5. Without a machine, this person dies.' : air === 'weak' ? ' Breathing is weak.' : '';
    const s3 = lostAt(28, 'left', this.level, this.loss).move > 0.6 && lostAt(28, 'right', this.level, this.loss).move > 0.6;
    const name: Record<string, [string, string]> = {
      none: ['Nothing is damaged.', ''],
      half: ['Half a cut: Brown-Séquard syndrome.', 'Movement and touch are lost on the side of the injury, pain and temperature on the other side.'],
      all: ['A complete cut.', 'Below it, nothing goes up and nothing comes down. Reflexes below the cut still work, because they do not need the brain.'],
      centre: ['Only the centre.', 'This is where pain axons cross. The patient burns both hands or shoulders without noticing, but still feels a feather there. Far below, all is well.'],
      back: ['The dorsal columns are gone.', 'The patient feels pain, but not a feather, and does not know where the feet are without looking at them.'],
      front: ['Everything but the back.', 'This happens after a blocked artery at the front of the cord. No movement and no pain, but fine touch survives.'],
      '': ['Your own injury.', ''],
    };
    return `<strong>${name[this.kind][0]}</strong> ${name[this.kind][1]} ${bits.length ? bits.map((x, i) => (i ? x : x[0].toUpperCase() + x.slice(1))).join('; ') + '.' : this.kind === 'none' ? 'Choose an injury or draw one.' : 'Arms and legs do what they should.'}${b}${s3 ? ' Bladder and bowel are out of control.' : ''}`;
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    this.section(pal);
    this.bodies(pal);
  }

  private section(pal: Record<string, string>) {
    const cv = this.$('.c-cord') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const s = this.scale(w, h);
    const px = Math.max(1, Math.round((w * 1.5) / 3));
    // Draw into a small picture and enlarge it: smooth edges for free
    const py = Math.round((px * h) / w);
    const im = new ImageData(px, py);
    const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
    const cols = Object.fromEntries(TRACTS.map((t) => [t.id, rgb(TRACT_COLOR[t.id])]));
    const [white, grey] = [rgb('#f1ebe0'), rgb('#b9a699')];
    for (let j = 0; j < py; j++)
      for (let i = 0; i < px; i++) {
        const x = (((i + 0.5) / px) * w - w / 2) / s;
        const y = (((j + 0.5) / py) * h - h / 2) / s;
        if (!inCord(x, y)) continue;
        const t = tractAt(x, y);
        let c = inGrey(x, y) ? grey : white;
        if (t) {
          const k = `${t}|${x < 0 ? 'right' : 'left'}` === this.over ? 0.95 : 0.62;
          c = c.map((v, q) => v + (cols[t][q] - v) * k);
        }
        if (damaged(this.mask, x, y)) {
          const stripe = (i + j) % 7 < 3 ? 0.18 : 0.32;
          c = c.map((v) => v * stripe + 12);
        }
        im.data.set([c[0], c[1], c[2], 255], (j * px + i) * 4);
      }
    const tmp = document.createElement('canvas');
    tmp.width = px;
    tmp.height = py;
    tmp.getContext('2d')!.putImageData(im, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tmp, 0, 0, w, h);
    const size = Math.max(10.5, Math.min(13, w / 36));
    ctx.font = `600 ${size}px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('back', w / 2, h / 2 - s * 0.76 - size * 0.8);
    ctx.fillText('front', w / 2, h / 2 + s * 0.76 + size * 0.8);
    ctx.textAlign = 'left';
    ctx.fillText('right', 6, h / 2 - s * 0.7);
    ctx.textAlign = 'right';
    ctx.fillText('left', w - 6, h / 2 - s * 0.7);
    const tag = (text: string, x: number, y: number) => {
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.strokeText(text, w / 2 + x * s, h / 2 + y * s);
      ctx.fillStyle = '#1b2233';
      ctx.fillText(text, w / 2 + x * s, h / 2 + y * s);
    };
    tag('touch', 0, -0.42);
    tag('move', 0.66, -0.2);
    tag('move', -0.66, -0.2);
    tag('pain', 0.67, 0.25);
    tag('pain', -0.67, 0.25);
  }

  private bodies(pal: Record<string, string>) {
    const cv = this.$('.c-body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const g = this.place(w, h);
    const size = Math.max(10.5, Math.min(13.5, w / 36));
    SENSES.forEach((s, n) => {
      const cx = ((n + 0.5) * w) / 3;
      ctx.font = `600 ${size}px ${pal.font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.text;
      ctx.fillText(NAME[s], cx, 13);
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.figure(s), cx - g.w / 2, g.y, g.w, g.h);
      // Where the injury lies along the back
      const y = g.y + g.h * spineY(this.level);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx - g.w * 0.47, y);
      ctx.lineTo(cx + g.w * 0.47, y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (n === 0) {
        ctx.font = `700 ${size * 0.92}px ${pal.font}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = pal.accent;
        ctx.fillText(levelName(this.level), Math.max(3, cx - g.w * 0.5), y - size * 0.8);
      }
    });
    ctx.font = `500 ${size * 0.88}px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'left';
    ctx.fillText('right', 4, h - 8);
    ctx.textAlign = 'right';
    ctx.fillText('left', w / 3 - 2, h - 8);
  }

  private figure(sense: Sense): HTMLCanvasElement {
    const key = `${this.stamp}|${this.level}`;
    let f = this.figures[sense];
    if (f?.key === key) return f.cv;
    f ??= { key, cv: Object.assign(document.createElement('canvas'), { width: BW, height: BH }) };
    f.key = key;
    this.figures[sense] = f;
    const map = bodyMap();
    const im = new ImageData(BW, BH);
    const on = [1, 3, 5].map((k) => parseInt(COLOR[sense].slice(k, k + 2), 16));
    const off = [58, 64, 80];
    const table = new Map<number, number>();
    for (let l = 0; l <= LEVELS; l++) for (const side of ['right', 'left'] as const) table.set(l * 2 + (side === 'left' ? 1 : 0), lostAt(l, side, this.level, this.loss)[sense]);
    for (let j = 0; j < BH; j++)
      for (let i = 0; i < BW; i++) {
        const q = j * BW + i;
        if (map[q] === 255) continue;
        const k = table.get(map[q] * 2 + (i >= BW / 2 ? 1 : 0))!;
        const edge = map[q + 1] !== map[q] || map[q + BW] !== map[q] || map[q - 1] === 255 || map[q - BW] === 255 ? 0.78 : 1;
        for (let c = 0; c < 3; c++) im.data[q * 4 + c] = (on[c] + (off[c] - on[c]) * k) * edge;
        im.data[q * 4 + 3] = 255;
      }
    f.cv.getContext('2d')!.putImageData(im, 0, 0);
    return f.cv;
  }
}
/** Height of a cord level on the figure, 0 to 1. The cord is shorter than the spine and ends in the lower back. */
function spineY(l: number): number {
  return l <= 8 ? 0.122 + (l / 8) * 0.068 : l <= 20 ? 0.19 + ((l - 8) / 12) * 0.18 : 0.37 + ((l - 20) / 10) * 0.045;
}

if (!customElements.get('nc-cut-the-cord')) customElements.define('nc-cut-the-cord', CutTheCordElement);
