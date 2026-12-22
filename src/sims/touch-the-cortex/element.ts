import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { BOX } from '../shared/brain/views';
import { codeOf } from '../shared/brain/regions';
import { LOBE_COLOR, PLAIN } from '../shared/brain/palette';
import { regionOf, idOf } from '../shared/brain/regions';
import { bodyAt, TASKS, touch, type Answer, type Body, type Side } from './responses';
import { drawPatient, drawSight, KIND_COLOR } from './patient';

/**
 * <nc-touch-the-cortex>: brain surgery on an awake patient. Touch the cortex with a weak current and ask what happened.
 *
 * Attributes: preset, view (lateral | medial | bottom), side (left | right), map, present, lab-href.
 */

type View3 = 'lateral' | 'medial' | 'bottom';
export const TOUCH_PRESETS: Record<string, { view?: View3; side?: Side; map?: boolean; lobes?: boolean; tasks?: boolean; at?: [number, number] }> = {
  start: { side: 'left' },
  strip: { side: 'right', map: true },
  see: { view: 'medial', side: 'left' },
  speech: { side: 'left', at: [0.33, 0.5] },
  silent: { side: 'right', at: [0.2, 0.36], lobes: true },
  faces: { view: 'bottom' },
  tasks: { tasks: true },
};
const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const NAMES: Record<Body, string> = { toes: 'toes', leg: 'leg', hip: 'hip', trunk: 'back', shoulder: 'shoulder', arm: 'arm', hand: 'hand', thumb: 'thumb', eye: 'eye', lips: 'lips', jaw: 'jaw', tongue: 'tongue' };
const SPAN = 2.6;

interface Tag {
  n: number;
  view: View3;
  side: Side;
  u: number;
  v: number;
  a: Answer;
}

export class TouchTheCortexElement extends SimElement {
  private view: View3 = 'lateral';
  private side: Side = 'left';
  private map = false;
  private lobes = false;
  private tasks = false;
  private task = 0;
  private solved: boolean[] = [];
  private hint = false;
  private pics: Partial<Record<View3, BrainPicture>> = {};
  private strips = new Map<string, { body: Body; u: number; v: number }[]>();
  private tags: Tag[] = [];
  private now: Tag | null = null;
  private t = 9;
  private count = 0;
  private aim: [number, number] | null = null;
  private box = { x: 0, y: 0, w: 1 };

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: end; margin-bottom: 0.8rem; }
        .bar > div > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 0.8rem; }
        .c-brain { aspect-ratio: 1.24; cursor: crosshair; } .c-brain:focus-visible { outline: 3px solid var(--focus); }
        .c-patient { aspect-ratio: 0.8; }
        .said { margin: 0.8rem 0 0; min-height: 6.6em; } .said q { font-size: 1.08em; font-weight: 600; } .said p { margin: 0 0 0.3rem; } .said p:last-child { margin: 0; }
        .count { font-size: 0.88em; color: var(--text-muted); margin: 0.35rem 0 0; min-height: 1.5em; } .count b { color: var(--text); }
        .task { margin: 0 0 0.8rem; border-left-color: var(--good); min-height: 0; }
        .task .row { margin-top: 0.4rem; }
        .log { margin: 0.8rem 0 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; font-size: 0.88em; }
        .log b { display: inline-block; min-width: 1.6em; text-align: center; background: #fdf8e4; color: #1b2233; border-radius: 3px; margin-right: 0.35em; }
        .opts { display: flex; flex-wrap: wrap; gap: 0.2rem 1.4rem; }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } .c-patient { aspect-ratio: 1.35; } }
      </style>
      <div class="sim" part="sim">
        ${head('Touch the cortex', 'The patient is awake, feels no pain, and counts aloud. Click on the brain.', '<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button>')}
        <div class="bar">
          <div><span>Look at it</span>${seg('view', 'View of the brain', [['lateral', 'From outside'], ['medial', 'From the midline'], ['bottom', 'From below']])}</div>
          <div class="h"><span>Hemisphere</span>${seg('side', 'Hemisphere', [['left', 'Left'], ['right', 'Right']])}</div>
        </div>
        <div class="caption task" hidden></div>
        <p class="wait">Loading the brain…</p>
        <div class="show" hidden>
          <div class="main">
            <figure><canvas class="c-brain" tabindex="0" role="application" aria-label="Brain surface. Move the electrode with the arrow keys and press Enter to touch."></canvas><figcaption class="cap"></figcaption></figure>
            <figure><canvas class="c-patient" role="img" aria-label="The patient, and what the patient sees"></canvas><p class="count"></p></figure>
          </div>
          <div class="caption said" aria-live="polite"></div>
          <ul class="log"></ul>
        </div>
        <div class="opts">${toggle('map', 'Show the body map', 'Which part of the body lies where')}${toggle('lobes', 'Colour the lobes')}${toggle('tasks', 'Give me tasks')}</div>
        ${footer([['← → ↑ ↓', 'move the electrode'], ['Enter', 'touch'], ['R', 'start again']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('view', (v) => {
      this.view = v as View3;
      this.aim = null;
      this.sync();
      void this.need();
    });
    this.onRadio('side', (v) => {
      this.side = v as Side;
      this.sync();
    });
    for (const k of ['map', 'lobes', 'tasks'] as const)
      this.on(`.${k}`, 'change', (e) => {
        this[k] = (e.target as HTMLInputElement).checked;
        this.sync();
      });
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    const uv = (e: MouseEvent): [number, number] => {
      const r = cv.getBoundingClientRect();
      const p = this.pics[this.view];
      return [(e.clientX - r.left - this.box.x) / this.box.w, p ? (e.clientY - r.top - this.box.y) / (this.box.w / p.aspect) : 0];
    };
    cv.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.aim = uv(e);
      if (!this.playing) this.render();
    });
    cv.addEventListener('click', (e) => {
      this.aim = uv(e);
      this.press();
    });
    cv.addEventListener('keydown', (e) => {
      const way: Record<string, [number, number]> = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] };
      if (way[e.key]) {
        const [u, v] = this.aim ?? [0.45, 0.35];
        this.aim = [Math.min(1, Math.max(0, u + way[e.key][0])), Math.min(1, Math.max(0, v + way[e.key][1]))];
        this.render();
      } else if (e.key === 'Enter') this.press();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-patient') as HTMLCanvasElement], 'Touch the cortex', 'cortex.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ view: this.view, side: this.side }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const v = this.getAttribute('view');
    if (v === 'lateral' || v === 'medial' || v === 'bottom') this.view = v;
    const s = this.getAttribute('side');
    if (s === 'left' || s === 'right') this.side = s;
    this.sync();
    void this.need();
  }

  private async need() {
    if (this.pics[this.view]) return this.render();
    const v = this.view;
    try {
      this.pics[v] = await BrainPicture.load(v);
      this.$('.wait').hidden = true;
      this.$('.show').hidden = false;
      this.sync();
    } catch {
      this.$('.wait').hidden = false;
      this.$('.wait').textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    const p = TOUCH_PRESETS[name] ?? TOUCH_PRESETS.start;
    this.view = p.view ?? 'lateral';
    this.side = p.side ?? 'left';
    this.map = !!p.map;
    this.lobes = !!p.lobes;
    this.tasks = !!p.tasks;
    this.tags = [];
    this.now = null;
    this.t = 9;
    this.task = 0;
    this.solved = [];
    this.hint = false;
    this.aim = p.at ? [this.side === 'left' ? p.at[0] : 1 - p.at[0], p.at[1]] : null;
    if (!this.reducedMotion) this.play();
    this.sync();
    void this.need();
  }
  reset(): void {
    this.applyPreset(this.tasks ? 'tasks' : 'start');
  }
  stepOnce(): void {}

  /** Is the picture mirrored to show this hemisphere? The files show the left from outside and the right from the midline. */
  private flip(): boolean {
    return this.view === 'lateral' ? this.side === 'right' : this.view === 'medial' ? this.side === 'left' : false;
  }

  private press() {
    const p = this.pics[this.view];
    if (!p || !this.aim) return;
    const [u, v] = this.aim;
    const pu = this.flip() ? 1 - u : u;
    const code = u < 0 || u > 1 || v < 0 || v > 1 ? 0 : p.codeAt(pu, v, 1);
    const side: Side = this.view === 'bottom' ? (u < 0.5 ? 'right' : 'left') : this.side;
    const [y, z] = this.view === 'bottom' ? [BOX.hi[1] - v * 192, -30] : [BOX.hi[1] - pu * 192, BOX.hi[2] - v * 160];
    const a = code ? touch(code, y, z, side, this.view) : null;
    if (!a) {
      this.now = null;
      this.$('.said').innerHTML = `<p>${code ? 'This is not cortex. The surgeon stays away from it.' : 'Nothing there. Touch the brain.'}</p>`;
      return;
    }
    this.now = { n: (this.tags[this.tags.length - 1]?.n ?? 0) + 1, view: this.view, side, u, v, a };
    this.tags = [...this.tags, this.now].slice(-12);
    this.t = 0;
    if (this.tasks && this.task < TASKS.length && TASKS[this.task].done(a)) {
      this.solved[this.task] = true;
    }
    if (!this.playing && !this.reducedMotion) this.play();
    this.sync();
    if (this.reducedMotion) {
      this.t = SPAN * 0.45;
      this.render();
    }
  }

  protected tick(dt: number): void {
    this.t += dt;
    const stopped = this.now && this.now.a.kind === 'stop' && this.t < SPAN;
    if (!stopped) this.count += dt * 1.1;
    const c = Math.floor(this.count) % 12;
    const words = [2, 1, 0].map((k) => NUMBERS[(c - k + 12) % 12]);
    const html = stopped ? `The patient counts: ${words.slice(0, 2).join(', ')}, <b>${words[2]}…</b>` : `The patient counts: ${words.slice(0, 2).join(', ')}, <b>${words[2]}</b>`;
    const el = this.$('.count');
    if (el.innerHTML !== html) el.innerHTML = html;
  }

  private sync() {
    this.setRadio('view', this.view);
    this.setRadio('side', this.side);
    this.$('.h').hidden = this.view === 'bottom';
    for (const k of ['map', 'lobes', 'tasks'] as const) this.setChecked(k, this[k]);
    this.text(
      '.cap',
      this.view === 'lateral'
        ? `The ${this.side} hemisphere from outside. The forehead is on the ${this.side}.`
        : this.view === 'medial'
          ? `The ${this.side} hemisphere from the midline. The forehead is on the ${this.side === 'left' ? 'right' : 'left'}.`
          : 'Both hemispheres from below. The forehead is at the top, and the right hemisphere is on the left.',
    );
    const said = this.now
      ? `<p><q>${this.now.a.say}</q></p><p><strong>${this.now.a.region}, ${this.now.side} side.</strong> ${this.now.a.why}</p>`
      : '<p>Choose a place and click. The patient tells you what happened, and a paper number stays on the brain.</p>';
    const el = this.$('.said');
    if (el.innerHTML !== said) el.innerHTML = said;
    this.$('.log').innerHTML = this.tags
      .slice(-6)
      .map((t) => `<li><b>${t.n}</b>${short(t.a)}</li>`)
      .join('');
    this.card();
    this.render();
  }

  private card() {
    const el = this.$('.task');
    el.hidden = !this.tasks;
    if (!this.tasks) return;
    const done = this.task >= TASKS.length;
    const t = TASKS[Math.min(this.task, TASKS.length - 1)];
    const ok = this.solved[this.task];
    el.innerHTML = done
      ? '<strong>All eight tasks done.</strong> The surgeon now knows what must not be cut out.'
      : `<strong>Task ${this.task + 1} of ${TASKS.length}: ${t.text}</strong>${this.hint && !ok ? ` ${t.hint}` : ''}${ok ? ' <strong>Done!</strong>' : ''}
        <div class="row">${ok ? `<button type="button" class="go primary">${this.task + 1 < TASKS.length ? 'Next task' : 'Finish'}</button>` : `<button type="button" class="help">Give me a hint</button>`}</div>`;
    el.querySelector('.go')?.addEventListener('click', () => {
      this.task++;
      this.hint = false;
      this.card();
    });
    el.querySelector('.help')?.addEventListener('click', () => {
      this.hint = true;
      this.card();
    });
  }

  /** Places of the labels of the body map in this picture */
  private strip(p: BrainPicture, id: 'motor' | 'somatosensory') {
    const key = p.view + id;
    if (!this.strips.has(key)) {
      const code = codeOf(id);
      const sum = new Map<Body, [number, number, number]>();
      for (let q = 0; q < p.codes.length; q++) {
        if (p.codes[q] !== code) continue;
        const [x, y] = [q % p.w, Math.floor(q / p.w)];
        const b = bodyAt(BOX.hi[2] - ((y + 0.5) / p.h) * 160, p.view === 'medial');
        const s = sum.get(b) ?? [0, 0, 0];
        sum.set(b, [s[0] + x, s[1] + y, s[2] + 1]);
      }
      this.strips.set(key, [...sum].filter(([, s]) => s[2] > 12).map(([body, s]) => ({ body, u: s[0] / s[2] / p.w, v: s[1] / s[2] / p.h })));
    }
    return this.strips.get(key)!;
  }

  protected render(): void {
    const p = this.pics[this.view];
    if (!p || this.$('.show').hidden) return;
    const cv = this.$('.c-brain') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const wide = Math.min(w, h * p.aspect) * 0.99;
    const [x0, y0] = [(w - wide) / 2, (h - wide / p.aspect) / 2];
    this.box = { x: x0, y: y0, w: wide };
    const flip = this.flip();
    const strips = this.map && this.view !== 'bottom';
    p.paint(PLAIN, (code) => {
      if (code > 62) return null;
      const id = idOf(code)!;
      if (strips && id === 'motor') return '#f3a06a';
      if (strips && id === 'somatosensory') return '#7fbdf0';
      return this.lobes ? LOBE_COLOR[regionOf(id)!.lobe] : null;
    }, `${strips}|${this.lobes}`);
    p.draw(ctx, x0, y0, wide, flip);
    const X = (u: number) => x0 + u * wide;
    const Y = (v: number) => y0 + (v * wide) / p.aspect;
    const size = Math.max(11, Math.min(14, w / 42));
    ctx.lineJoin = 'round';
    if (strips) {
      ctx.font = `600 ${size}px ${pal.font}`;
      ctx.textBaseline = 'middle';
      for (const id of ['motor', 'somatosensory'] as const) {
        const list = this.strip(p, id).sort((a, b) => a.v - b.v);
        // Motor names go towards the forehead, touch names towards the back of the head
        const dir = (id === 'motor' ? -1 : 1) * (flip ? -1 : 1);
        let last = -99;
        for (const s of list) {
          const [px, py] = [X(flip ? 1 - s.u : s.u), Y(s.v)];
          const ty = Math.max(py, last + size * 1.25);
          last = ty;
          const tx = px + dir * wide * (this.view === 'medial' ? 0.09 : 0.105);
          ctx.strokeStyle = withAlpha('#ffffff', 0.85);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(tx - dir * 3, ty);
          ctx.stroke();
          ctx.textAlign = dir < 0 ? 'right' : 'left';
          ctx.strokeStyle = '#1b2233';
          ctx.lineWidth = 4;
          ctx.strokeText(NAMES[s.body], tx, ty);
          ctx.fillStyle = id === 'motor' ? '#ffc9a3' : '#c4e2ff';
          ctx.fillText(NAMES[s.body], tx, ty);
        }
      }
    }
    // Paper numbers, as in the old operating theatres
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.tags) {
      if (t.view !== this.view || (this.view !== 'bottom' && t.side !== this.side)) continue;
      const [px, py] = [X(t.u), Y(t.v)];
      const on = t === this.now;
      ctx.fillStyle = '#fdf8e4';
      ctx.strokeStyle = on ? KIND_COLOR[t.a.kind] : '#4b4538';
      ctx.lineWidth = on ? 2.6 : 1;
      const half = size * 0.72;
      ctx.beginPath();
      ctx.rect(px - half, py - half, half * 2, half * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1b2233';
      ctx.font = `700 ${size * 0.92}px ${pal.font}`;
      ctx.fillText(String(t.n), px, py + 0.5);
      if (on && this.t < SPAN) {
        ctx.strokeStyle = KIND_COLOR[t.a.kind];
        for (let i = 0; i < 2; i++) {
          const k = (this.t * 1.6 + i / 2) % 1;
          ctx.globalAlpha = 1 - k;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, half + k * size * 2, 0, 7);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
    if (this.aim) {
      const [px, py] = [X(this.aim[0]), Y(this.aim[1])];
      ctx.strokeStyle = '#1b2233';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      const line = () => {
        ctx.beginPath();
        ctx.moveTo(px + 3, py - 4);
        ctx.quadraticCurveTo(px + w * 0.06, py - h * 0.12, px + w * 0.16, py - h * 0.17);
        ctx.stroke();
      };
      line();
      ctx.strokeStyle = '#e8ecf4';
      ctx.lineWidth = 3;
      line();
      ctx.fillStyle = '#ffd166';
      ctx.strokeStyle = '#1b2233';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, 7);
      ctx.fill();
      ctx.stroke();
    }

    const pc = this.$('.c-patient') as HTMLCanvasElement;
    const d = fitCanvas(pc);
    const c2 = pc.getContext('2d')!;
    c2.fillStyle = pal.bg;
    c2.fillRect(0, 0, d.w, d.h);
    const t = Math.min(1, this.t / SPAN);
    const a = this.now?.a ?? null;
    const r = Math.min(d.w * 0.2, d.h * 0.2);
    const sc = Math.min(d.h / 5.3, d.w / 4.9);
    drawPatient(c2, d.w * 0.42, d.h * 0.44, sc, a, t);
    drawSight(c2, d.w - r - 10, r + 10, r, a, t, pal.muted);
    c2.font = `500 11.5px ${pal.font}`;
    c2.fillStyle = pal.muted;
    c2.textAlign = 'right';
    c2.fillText('what the patient sees', d.w - 10, 2 * r + 26);
  }
}

function short(a: Answer): string {
  const where = a.part ? `${a.side} ${NAMES[a.part]}` : '';
  const s = a.part === 'lips' || a.part === 'toes' ? '' : 's';
  switch (a.kind) {
    case 'move':
      return `${where} move${s}`;
    case 'feel':
      return `${where} tingle${s}`;
    case 'see':
      return `flash on the ${a.side}`;
    case 'hear':
      return 'a buzzing';
    case 'stop':
      return 'speech stops';
    case 'word':
      return 'word not found';
    case 'will':
      return a.part ? `urge to move, ${where}` : 'the will to go on';
    case 'face':
      return 'face changes';
    case 'colour':
      return 'a colour';
    case 'motion':
      return 'picture drifts';
    case 'scene':
      return 'a scene';
    case 'taste':
      return 'a smell';
    default:
      return 'nothing';
  }
}

if (!customElements.get('nc-touch-the-cortex')) customElements.define('nc-touch-the-cortex', TouchTheCortexElement);
