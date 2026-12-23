import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { AT_REST, drawFace, somebody, type Face, type Muscles } from '../shared/face';
import { between, boxes, clearest, deck, EMOTIONS, FACES, MAP, place, type Emotion } from './model';

/**
 * <nc-the-face-between>: pull the muscles of a face, or stop halfway between two emotions. Six boxes and one map read the same face.
 *
 * Attributes: preset (start | fear | mix | cousins | judge), lab-href.
 */
type Mode = 'muscles' | 'mix' | 'judge';
interface Setup {
  mode: Mode;
  m: Muscles;
  a: Emotion;
  b: Emotion;
  t: number;
}
const base: Setup = { mode: 'muscles', m: AT_REST, a: 'happiness', b: 'surprise', t: 0.5 };
export const BETWEEN_PRESETS: Record<string, Setup> = {
  start: base,
  fear: { ...base, m: FACES.fear },
  mix: { ...base, mode: 'mix', t: 0 },
  cousins: { ...base, mode: 'mix', a: 'anger', b: 'fear', t: 0 },
  judge: { ...base, mode: 'judge', a: 'happiness', b: 'anger' },
};
const PULL: [keyof Muscles, string, number][] = [
  ['inner', 'Inner brows up', 0],
  ['outer', 'Outer brows up', 0],
  ['lower', 'Brows down and together', 0],
  ['wide', 'Eyes wide open', 0],
  ['cheeks', 'Cheeks up', 0],
  ['wrinkle', 'Nose wrinkled', 0],
  ['corners', 'Corners of the mouth', -1],
  ['stretch', 'Lips pulled sideways', 0],
  ['open', 'Mouth open', 0],
];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const COLOR: Record<Emotion, string> = { happiness: '#e69f00', surprise: '#56b4e9', fear: '#9b7be0', sadness: '#4b7fd1', disgust: '#5aa648', anger: '#e0525f' };

export class TheFaceBetweenElement extends SimElement {
  private s: Setup = { ...base };
  private who: Face = somebody(rng(21), 0.6);
  private seed = 21;
  private cards: number[] = [];
  private said: { t: number; a: boolean }[] = [];
  private flash = 0;

  protected build(): void {
    const pick = (cls: string, label: string) => `<label class="pick">${label} <select class="${cls}">${EMOTIONS.map((e) => `<option value="${e}">${cap(e)}</option>`).join('')}</select></label>`;
    this.html(`
      <style>
        .set { margin-bottom: 0.8rem; } .main { display: grid; grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr); gap: 0.9rem; align-items: start; } .c-face { aspect-ratio: 0.94; border-radius: 12px; } .c-map { aspect-ratio: 1.8; border-radius: 12px; } .six { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0.5rem 0; } .six button { min-height: 2.1rem; padding: 0.15rem 0.7rem; font-size: 0.9em; font-weight: 500; }
        .pull { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0 1rem; } .pull .slider { margin: 0.1rem 0; font-size: 0.92em; } .pick { display: inline-flex; gap: 0.4rem; align-items: center; margin: 0 0.8rem 0.5rem 0; } .b { display: grid; grid-template-columns: 6em 1fr 2.8em; gap: 0.5rem; align-items: center; font-size: 0.9em; margin: 0.55rem 0; } .b output { text-align: right; } .track { height: 0.85rem; border-radius: 8px; background: var(--surface-2); border: 1px solid var(--border-strong); overflow: hidden; } .track i { display: block; height: 100%; } h4 { margin: 0.2rem 0 0.35rem; font-size: 0.92em; }
        .ab { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin: 0.6rem 0; } .ab button { min-height: 3.2rem; font-size: 1.05em; } .read { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; margin-top: 0.9rem; align-items: start; } .say { min-height: 4.6em; margin: 0.8rem 0 0; }
        @container (max-width: 680px) { .main, .read { grid-template-columns: minmax(0, 1fr); } .c-face { max-width: 20rem; margin: 0 auto; } }
      </style>
      <div class="sim" part="sim">
        ${head('The face in between', 'Nine groups of muscles, and what others see in them.', '<div class="transport"><button class="other" type="button">Another person</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="set">${seg('mode', 'What do you want to do?', [['muscles', 'Pull the muscles'], ['mix', 'Mix two faces'], ['judge', 'Test yourself']])}</div>
        <div class="main">
          <canvas class="c-face" role="img"></canvas>
          <div>
            <div class="p-muscles"><h4>Six faces to start from</h4><div class="six">${EMOTIONS.map((e) => `<button type="button" data-e="${e}">${cap(e)}</button>`).join('')}<button type="button" data-e="rest">Calm</button></div>
              <div class="pull">${PULL.map(([k, l, lo]) => slider(`m-${k}`, l, lo * 100, 100, 5)).join('')}</div></div>
            <div class="p-pair">${pick('from-a', 'From')}${pick('to-b', 'to')}</div>
            <div class="p-mix">${slider('mix', 'How far?', 0, 100, 5)}</div>
            <div class="p-judge"><p class="count"></p><div class="ab"><button type="button" class="say-a"></button><button type="button" class="say-b"></button></div></div>
            <div class="caption say" aria-live="polite"></div>
          </div>
        </div>
        <div class="read">
          <div><h4>Six boxes: “Choose one of these words”</h4><div class="bars"></div></div>
          <div><h4 class="map-title">One map: how pleasant, how excited?</h4><canvas class="c-map" role="img"></canvas></div>
        </div>
        ${footer([['A B', 'your answer in the test'], ['N', 'another person'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ n: () => this.other(), a: () => this.answer(true), b: () => this.answer(false) });
    this.onRadio('mode', (v) => this.change({ mode: v as Mode }));
    this.on('.other', 'click', () => this.other());
    this.on('.six', 'click', (e) => {
      const k = (e.target as HTMLElement).closest<HTMLButtonElement>('button')?.dataset.e;
      if (k) this.change({ m: k === 'rest' ? AT_REST : FACES[k as Emotion] });
    });
    for (const [k] of PULL) this.onRange(`m-${k}`, (v) => this.change({ m: { ...this.s.m, [k]: v / 100 } }));
    for (const k of ['a', 'b'] as const)
      this.on(k === 'a' ? '.from-a' : '.to-b', 'change', (e) => {
        const v = (e.target as HTMLSelectElement).value as Emotion;
        const o = k === 'a' ? 'b' : 'a';
        // The two must be different
        this.change({ [k]: v, ...(this.s[o] === v ? { [o]: this.s[k] } : {}) });
      });
    this.onRange('mix', (v) => this.change({ t: v / 100 }, false));
    this.on('.say-a', 'click', () => this.answer(true));
    this.on('.say-b', 'click', () => this.answer(false));
    this.on('.png', 'click', () => this.savePng([this.$('.c-face') as HTMLCanvasElement, this.$('.c-map') as HTMLCanvasElement], 'The face in between', 'the-face-between.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.s.mode === 'judge' ? 'judge' : this.s.mode === 'mix' ? (this.s.a === 'anger' ? 'cousins' : 'mix') : 'start' }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  applyPreset(name: string): void {
    this.s = { ...(BETWEEN_PRESETS[name] ?? base) };
    this.begin();
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.s.mode === 'judge' ? 'judge' : this.s.mode === 'mix' ? 'mix' : 'start');
  }
  stepOnce(): void {}
  protected tick(dt: number): void {
    this.flash -= dt;
    if (this.flash <= 0) {
      this.pause();
      this.sync();
    }
  }
  private change(p: Partial<Setup>, again = true) {
    this.s = { ...this.s, ...p };
    if (again) this.begin();
    this.sync();
  }
  private begin() {
    this.cards = deck(rng((this.seed += 5) * 9176));
    this.said = [];
    this.flash = 0;
  }
  private other() {
    this.seed += 7;
    this.who = somebody(rng(this.seed * 613), 0.6);
    this.sync();
  }
  private get over(): boolean {
    return this.said.length >= this.cards.length;
  }
  private answer(a: boolean) {
    if (this.s.mode !== 'judge' || this.over || this.flash > 0) return;
    this.said.push({ t: this.cards[this.said.length], a });
    // A short break without a face, so that you do not see the change
    if (!this.reducedMotion && !this.over) {
      this.flash = 0.35;
      this.play();
    }
    this.sync();
  }
  private get muscles(): Muscles {
    const { mode, m, a, b, t } = this.s;
    if (mode === 'muscles') return m;
    if (mode === 'mix') return between(FACES[a], FACES[b], t);
    return between(FACES[a], FACES[b], this.over ? 0.5 : this.cards[this.said.length]);
  }

  private words(): string {
    const { mode, a, b, t } = this.s;
    const m = this.muscles;
    const k = clearest(m);
    if (mode === 'judge') {
      if (!this.over) return `Each face is a mixture of ${a} and ${b}, from 0 to 100 percent. Do not think for long.`;
      const flat = (lo: number, hi: number) => {
        const q = this.said.filter((x) => x.t >= lo && x.t <= hi);
        return q.filter((x) => x.a).length / q.length;
      };
      const step = flat(0, 0.3) - flat(0.7, 1);
      return step > 0.8 ? `<strong>Your curve has a step.</strong> The faces changed evenly, 10 percent at a time. But on one side of the middle you nearly always saw ${a}, and on the other side ${b}. The mind puts faces into boxes.` : '<strong>Your curve has no clear step.</strong> Many people get one here. Perhaps this pair is hard to tell apart, which also says something. Try another pair.';
    }
    if (mode === 'mix') {
      if (t === 0 || t === 1) return `<strong>${cap(t ? b : a)}, in its purest form.</strong> Move the slider slowly to the other end. Watch the bars, and watch the dot on the map.`;
      const d = Math.hypot(MAP[a][0] - MAP[b][0], MAP[a][1] - MAP[b][1]);
      if (d < 0.3) return `<strong>In the boxes, the word jumps. On the map, the dot hardly moves.</strong> For the map, ${a} and ${b} are nearly the same: unpleasant and excited. But you attack in one of them and run away in the other. Here the map loses something.`;
      return '<strong>The bars jump somewhere in the middle, and the dot moves smoothly.</strong> The face is the same for both. Only the question is different.';
    }
    if (k === 'none') return '<strong>A calm face.</strong> Pull at one of the muscles, or start from one of the six faces and change one thing.';
    const q = boxes(m)[k];
    if (q < 0.6) return `<strong>Not a clear case.</strong> Some would say ${k}, others something else. Most faces in daily life are like this.`;
    return `<strong>Most people here would choose the word “${k}”.</strong> ${
      { happiness: 'Smile only with the mouth and leave the cheeks down: does it still look real?', surprise: 'Now pull the lips sideways and lower the brows a little. What does it become?', fear: 'In some places far away from Europe, this face was read as a threat: “He is about to attack.”', sadness: 'The inner ends of the brows do most of the work. Few people can move them on purpose.', disgust: 'It closes the nose and pushes the tongue out. A useful movement if something has gone bad.', anger: 'Open the eyes a little more or less. How much does it change?' }[k]
    }`;
  }
  private sync() {
    const { mode, a, b, t, m } = this.s;
    this.setRadio('mode', mode);
    const show = (sel: string, on: boolean) => ((this.$(sel) as HTMLElement).style.display = on ? '' : 'none');
    show('.p-muscles', mode === 'muscles');
    show('.p-pair', mode !== 'muscles');
    show('.p-mix', mode === 'mix');
    show('.p-judge', mode === 'judge');
    for (const [k, , lo] of PULL) this.setRange(`m-${k}`, Math.round(m[k] * 100), lo && m[k] < 0 ? `${Math.round(-m[k] * 100)} down` : lo && m[k] > 0 ? `${Math.round(m[k] * 100)} up` : String(Math.round(m[k] * 100)));
    (this.$('.from-a') as HTMLSelectElement).value = a;
    (this.$('.to-b') as HTMLSelectElement).value = b;
    this.setRange('mix', Math.round(t * 100), `${Math.round(t * 100)}% ${b}`);
    for (const [cls, e] of [['.say-a', a], ['.say-b', b]] as const) {
      const btn = this.$(cls) as HTMLButtonElement;
      btn.textContent = cap(e);
      btn.disabled = mode === 'judge' && this.over;
    }
    this.text('.count', this.over ? 'Finished. Choose another pair, or start again.' : `Face ${this.said.length + 1} of ${this.cards.length}. Which one is it more?`);
    const mu = this.muscles;
    const bx = boxes(mu);
    const blind = mode === 'judge' && !this.over;
    this.$('.bars').innerHTML = EMOTIONS.map((e) => `<div class="b"><span>${cap(e)}</span><span class="track"><i style="width:${blind ? 0 : Math.round(bx[e] * 100)}%;background:${COLOR[e]}"></i></span><output>${blind ? '?' : `${Math.round(bx[e] * 100)}%`}</output></div>`).join('');
    this.text('.map-title', mode === 'judge' ? 'Your answers' : 'One map: how pleasant, how excited?');
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    const pulled = PULL.filter(([k]) => Math.abs(mu[k]) > 0.15).map(([k, l]) => `${l.toLowerCase()}${k === 'corners' ? (mu[k] > 0 ? ' up' : ' down') : ''}`);
    this.$('.c-face').setAttribute('aria-label', blind ? 'A face between the two emotions' : `A face. ${pulled.length ? cap(pulled.join(', ')) : 'All muscles at rest'}.`);
    const [px, py] = place(mu);
    this.$('.c-map').setAttribute('aria-label', mode === 'judge' ? `Your answers: ${this.said.length} of ${this.cards.length} given.${this.over ? ` ${[...this.said].sort((p, q) => p.t - q.t).map((q) => `${Math.round(q.t * 100)} percent ${b}: ${q.a ? a : b}`).join(', ')}` : ''}` : `Map of feelings. This face is ${px > 0.15 ? 'pleasant' : px < -0.15 ? 'unpleasant' : 'neither pleasant nor unpleasant'} and ${py > 0.25 ? 'excited' : py < -0.25 ? 'tired' : 'neither excited nor tired'}.`);
    this.render();
  }

  protected render(): void {
    const face = this.$('.c-face') as HTMLCanvasElement;
    if (!face.offsetWidth) return;
    {
      const { w, h } = fitCanvas(face);
      const c = face.getContext('2d')!;
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#dfe6ea');
      g.addColorStop(1, '#c3ced6');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      if (this.flash > 0) {
        c.fillStyle = '#8b97a1';
        c.font = '600 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('+', w / 2, h / 2);
      } else drawFace(c, w / 2, h * 0.47, Math.min(w, h) * 0.36, { ...this.who, muscles: this.muscles });
    }
    const map = this.$('.c-map') as HTMLCanvasElement;
    const { w, h } = fitCanvas(map);
    const c = map.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', accent: '--accent' });
    c.clearRect(0, 0, w, h);
    if (this.s.mode === 'judge') this.curve(c, w, h, pal);
    else this.map(c, w, h, pal);
  }
  private map(c: CanvasRenderingContext2D, w: number, h: number, pal: Record<'text' | 'muted' | 'accent' | 'bg', string>) {
    const [cx, cy, rx, ry] = [w / 2, h / 2, w * 0.34, h * 0.37];
    c.strokeStyle = withAlpha(pal.muted, 0.5);
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(cx, cy, rx * 1.12, ry * 1.12, 0, 0, 7);
    c.moveTo(cx - rx * 1.12, cy);
    c.lineTo(cx + rx * 1.12, cy);
    c.moveTo(cx, cy - ry * 1.12);
    c.lineTo(cx, cy + ry * 1.12);
    c.stroke();
    c.font = '12.5px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.textAlign = 'center';
    c.fillText('excited', cx, 13);
    c.fillText('tired', cx, h - 4);
    c.textAlign = 'left';
    c.fillText('unpleasant', 5, cy + 16);
    c.textAlign = 'right';
    c.fillText('pleasant', w - 5, cy + 16);
    c.font = '600 13px system-ui, sans-serif';
    for (const e of EMOTIONS) {
      const [x, y] = [cx + MAP[e][0] * rx, cy - MAP[e][1] * ry];
      c.fillStyle = COLOR[e];
      c.beginPath();
      c.arc(x, y, 4.5, 0, 7);
      c.fill();
      c.fillStyle = pal.text;
      const right = e === 'surprise' || e === 'happiness';
      c.textAlign = right ? 'left' : 'right';
      c.fillText(e, x + (right ? 8 : -8), y + (e === 'fear' ? 0 : e === 'anger' ? 9 : 4));
    }
    const [px, py] = place(this.muscles);
    const [x, y] = [cx + px * rx, cy - py * ry];
    c.fillStyle = pal.accent;
    c.strokeStyle = pal.bg;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(x, y, 9, 0, 7);
    c.fill();
    c.stroke();
  }
  private curve(c: CanvasRenderingContext2D, w: number, h: number, pal: Record<'text' | 'muted' | 'accent' | 'bg', string>) {
    const { a, b } = this.s;
    const [x0, y0, x1, y1] = [44, 30, w - 18, h - 42];
    const at = (t: number, v: number): [number, number] => [x0 + t * (x1 - x0), y1 - v * (y1 - y0)];
    c.strokeStyle = withAlpha(pal.muted, 0.6);
    c.lineWidth = 1.5;
    c.strokeRect(x0, y0, x1 - x0, y1 - y0);
    c.font = '12.5px system-ui, sans-serif';
    c.fillStyle = pal.muted;
    c.textAlign = 'left';
    c.fillText(`You said “${a}”`, x0, y0 - 10);
    c.fillText(`only ${a}`, x0, h - 22);
    c.textAlign = 'right';
    c.fillText(`only ${b}`, x1, h - 22);
    c.textAlign = 'center';
    c.fillText('what the face was made of', (x0 + x1) / 2, h - 5);
    c.textAlign = 'right';
    c.fillText('yes', x0 - 6, y0 + 6);
    c.fillText('no', x0 - 6, y1);
    if (!this.over) {
      c.textAlign = 'center';
      c.fillText('Comes after the last face', (x0 + x1) / 2, (y0 + y1) / 2);
      return;
    }
    // Straight line: what one would expect if the answer followed the mixture
    c.setLineDash([5, 5]);
    c.beginPath();
    c.moveTo(...at(0, 1));
    c.lineTo(...at(1, 0));
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = pal.accent;
    c.lineWidth = 3;
    c.beginPath();
    for (let i = 0; i <= 50; i++) {
      const t = i / 50;
      let [s, n] = [0, 0];
      for (const q of this.said) {
        const g = Math.exp(-(((q.t - t) / 0.1) ** 2));
        s += g * Number(q.a);
        n += g;
      }
      const p = at(t, s / n);
      if (i) c.lineTo(...p);
      else c.moveTo(...p);
    }
    c.stroke();
    const seen = new Map<string, number>();
    for (const q of this.said) {
      const k = `${q.t} ${q.a}`;
      const n = seen.get(k) ?? 0;
      seen.set(k, n + 1);
      const [x, y] = at(q.t, q.a ? 1 : 0);
      c.fillStyle = COLOR[q.a ? a : b];
      c.beginPath();
      c.arc(x + n * 7, y, 5.5, 0, 7);
      c.fill();
    }
  }
}

if (!customElements.get('nc-the-face-between')) customElements.define('nc-the-face-between', TheFaceBetweenElement);
