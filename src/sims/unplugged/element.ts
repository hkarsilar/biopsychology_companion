import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, rng, smoothstep } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { idOf } from '../shared/brain/regions';
import { PLAIN } from '../shared/brain/palette';
import type { View } from '../shared/brain/views';
import { against, answer, ASKS, placeOf, PLACES, possible, type Area, type Ask } from './model';
import { SH, square, SW } from './scene';

/**
 * <nc-unplugged>: a market square, seen with one area of the cortex switched off. Or the other way round: ask, and find the area.
 *
 * Attributes: preset (start | v1 | v4 | mt | loc | ffa | attend | find), area, lab-href.
 */
interface Preset {
  mode: 'off' | 'find';
  area: Area | null;
}
export const UNPLUGGED_PRESETS: Record<string, Preset> = {
  start: { mode: 'off', area: null },
  v1: { mode: 'off', area: 'v1' },
  v4: { mode: 'off', area: 'v4' },
  mt: { mode: 'off', area: 'mt' },
  loc: { mode: 'off', area: 'loc' },
  ffa: { mode: 'off', area: 'ffa' },
  attend: { mode: 'off', area: 'attend' },
  find: { mode: 'find', area: null },
};
const HOT = '#f2a431';
/** Which picture shows the place, which regions are coloured, and where the dot stands */
const SHOW: Record<Area, { view: View; regions: string[]; at: [number, number, number][]; mirror?: boolean }> = {
  v1: { view: 'medial', regions: ['v1'], at: [[3, -86, 4]] },
  v4: { view: 'bottom', regions: ['v4'], at: [[30, -78, -18], [-30, -78, -18]] },
  mt: { view: 'lateral', regions: ['mt'], at: [[56, -66, 4]], mirror: true },
  loc: { view: 'lateral', regions: [], at: [[48, -64, -14]], mirror: true },
  ffa: { view: 'bottom', regions: [], at: [[40, -50, -22]] },
  attend: { view: 'lateral', regions: ['inferior-parietal'], at: [[56, -50, 34]], mirror: true },
};
/** One picture for this many seconds, without the area for movement */
const HOLD = 1.5;
const TILE = 40;
/** Not black, because nobody sees black there */
const NOTHING = '#8f9299';

export class UnpluggedElement extends SimElement {
  private mode: Preset['mode'] = 'off';
  private area: Area | null = null;
  /** In the other mode: who sits there, what was asked, and what was tried */
  private patient: Area = 'v4';
  private order: Area[] = [];
  private heard: Ask[] = [];
  private tried: Area[] = [];
  private solved = false;
  private last: Ask | null = null;
  private drawn = '';
  private count = { done: 0, asked: 0 };
  private t = 2.6;
  private gaze = { x: SW * 0.5, y: 210 };
  /** Seconds since somebody said: look to the left */
  private cue = 99;
  private thumbs: HTMLCanvasElement[] = [];
  private world = Object.assign(document.createElement('canvas'), { width: SW, height: SH });
  private seed = Math.floor(Math.random() * 1e6);

  protected build(): void {
    this.html(`
      <style>
        .c-view { aspect-ratio: ${SW} / ${SH}; width: 100%; border-radius: 12px; touch-action: pan-y; cursor: crosshair; } .areas { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.45rem; margin: 0.7rem 0; } .areas button { display: flex; flex-direction: column; align-items: center; gap: 0.25rem; padding: 0.4rem 0.3rem; border-radius: 12px; font-size: 0.82em; line-height: 1.25; white-space: normal; text-align: center; min-height: 0; } .areas canvas { width: 100%; max-width: 8.5rem; aspect-ratio: 1.1; border: 0; background: none; }
        .areas button[data-state='no'] { text-decoration: line-through; color: var(--text-muted); } .bubbles { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.35rem 0.9rem; margin: 0.7rem 0; } .bubbles div { display: grid; gap: 0.2rem; align-content: start; } .bubbles button { text-align: left; white-space: normal; line-height: 1.3; font-size: 0.92em; } .ans { margin: 0 0 0.3rem 0.9rem; font-size: 0.95em; min-height: 1.5em; } .ans[data-ok='false'] { color: var(--text); font-weight: 600; } .ans[data-ok='true'] { color: var(--text-muted); }
        .bar { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.6rem 0; align-items: center; } .say { min-height: 5.4em; } .tally { color: var(--text-muted); font-size: 0.9em; }
        @container (max-width: 700px) { .areas { grid-template-columns: repeat(3, minmax(0, 1fr)); } .bubbles { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Take one area out', 'The same square, the same eyes, and one place in the cortex less.', transport())}
        <div class="bar">${seg('mode', 'What do you want to do?', [['off', 'Switch off an area'], ['find', 'Find the area']])}</div>
        <canvas class="c-view" tabindex="0" role="application"></canvas>
        <div class="bar"><button type="button" class="whole">Everything works</button><button type="button" class="cue">“Look to the left!”</button><button type="button" class="next">Next patient</button><span class="tally"></span></div>
        <div class="caption say" aria-live="polite"></div>
        <div class="areas" role="group" aria-label="Areas">${PLACES.map((p) => `<button type="button" data-id="${p.id}" aria-pressed="false"><canvas aria-hidden="true"></canvas><span>${p.name}</span></button>`).join('')}</div>
        <div class="bubbles">${ASKS.map((a) => `<div><button type="button" data-ask="${a.id}">${a.q}</button><p class="ans" data-for="${a.id}" aria-live="polite"></p></div>`).join('')}</div>
        ${footer([['1–6', 'choose an area'], ['← →', 'move your eyes, in the picture'], ['Space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.thumbs = [...this.root.querySelectorAll<HTMLCanvasElement>('.areas canvas')];
    this.wireTransport({ ...Object.fromEntries(PLACES.map((p, i) => [String(i + 1), () => this.pick(p.id)])) });
    this.onRadio('mode', (v) => this.enter(v as Preset['mode'], null));
    this.root.querySelectorAll<HTMLButtonElement>('.areas button').forEach((b) => b.addEventListener('click', () => this.pick(b.dataset.id as Area)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-ask]').forEach((b) => b.addEventListener('click', () => this.question(b.dataset.ask as Ask)));
    this.on('.whole', 'click', () => {
      this.area = null;
      this.heard = [];
      this.last = null;
      this.sync();
    });
    this.on('.cue', 'click', () => {
      this.cue = 0;
      this.sync();
      this.play();
    });
    this.on('.next', 'click', () => this.nextPatient());
    const cv = this.$('.c-view');
    cv.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      this.look((((e as PointerEvent).clientX - r.left) / r.width) * SW, (((e as PointerEvent).clientY - r.top) / r.height) * SH);
    });
    cv.addEventListener('keydown', (e) => {
      const k = (e as KeyboardEvent).key;
      const d = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -30], ArrowDown: [0, 30] }[k];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      this.look(this.gaze.x + d[0], this.gaze.y + d[1]);
    });
    this.on('.png', 'click', () => this.savePng([cv as HTMLCanvasElement], 'Take one area out', 'unplugged.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.mode === 'find' ? 'find' : (this.area ?? 'start') }));
    const a = PLACES.find((p) => p.id === this.getAttribute('area'))?.id;
    this.applyPreset(a ?? this.getAttribute('preset') ?? 'start');
    void Promise.all((['lateral', 'medial', 'bottom'] as View[]).map((v) => BrainPicture.load(v))).then(
      ([l, m, b]) => this.drawThumbs({ lateral: l, medial: m, bottom: b }),
      () => undefined,
    );
  }

  applyPreset(name: string): void {
    const p = UNPLUGGED_PRESETS[name] ?? UNPLUGGED_PRESETS.start;
    this.enter(p.mode, p.area);
    if (!this.reducedMotion) this.play();
  }
  reset(): void {
    this.t = 2.6;
    this.gaze = { x: SW * 0.5, y: 210 };
    this.count = { done: 0, asked: 0 };
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {
    this.t += 0.2;
    this.render();
  }
  private enter(mode: Preset['mode'], area: Area | null) {
    this.mode = mode;
    this.area = area;
    this.heard = [];
    this.last = null;
    this.cue = 99;
    if (mode === 'find') {
      this.order = [];
      this.nextPatient();
    } else this.sync();
  }
  private nextPatient() {
    if (!this.order.length) {
      const r = rng(this.seed++);
      this.order = PLACES.map((p) => p.id);
      for (let i = this.order.length - 1; i > 0; i--) {
        const j = Math.floor(r() * (i + 1));
        [this.order[i], this.order[j]] = [this.order[j], this.order[i]];
      }
    }
    this.patient = this.order.pop()!;
    this.heard = [];
    this.tried = [];
    this.last = null;
    this.solved = false;
    this.area = null;
    this.sync();
  }
  /** Whose answers are these? */
  private get who(): Area | null {
    return this.mode === 'find' ? this.patient : this.area;
  }
  private question(a: Ask) {
    if (!this.heard.includes(a)) this.heard.push(a);
    this.last = a;
    this.sync();
  }
  private pick(id: Area) {
    if (this.mode === 'find') {
      if (this.solved) return;
      if (id === this.patient) {
        this.solved = true;
        this.area = id;
        this.count = { done: this.count.done + 1, asked: this.count.asked + this.heard.length };
      } else if (!this.tried.includes(id)) this.tried.push(id);
      this.last = null;
    } else {
      this.area = this.area === id ? null : id;
      this.heard = [];
      this.last = null;
    }
    this.cue = 99;
    this.sync();
  }
  private look(x: number, y: number) {
    this.gaze = { x: clamp(x, 0, SW), y: clamp(y, 0, SH) };
    if (this.area === 'v1' && !this.playing) this.render();
  }
  protected tick(dt: number): void {
    this.t += dt;
    const was = this.cue;
    this.cue += dt;
    if (this.area === 'attend' && was < 5 && this.cue >= 5) this.sync();
  }

  private sync() {
    const find = this.mode === 'find';
    this.setRadio('mode', this.mode);
    this.$('.whole').hidden = find;
    this.$('.cue').hidden = this.area !== 'attend';
    this.$('.next').hidden = !find;
    this.$('.next').textContent = this.solved ? 'Next patient' : 'Another patient';
    this.$('.whole').setAttribute('aria-pressed', String(!find && !this.area));
    this.root.querySelectorAll<HTMLButtonElement>('.areas button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.id === this.area));
      b.dataset.state = find && this.tried.includes(b.dataset.id as Area) ? 'no' : '';
    });
    for (const a of ASKS) {
      const p = this.$(`.ans[data-for="${a.id}"]`);
      const x = this.heard.includes(a.id) ? answer(this.who, a.id) : null;
      p.textContent = x?.say ?? '';
      p.dataset.ok = String(x?.ok ?? true);
    }
    this.text('.tally', find && this.count.done ? `${this.count.done} found, with ${this.count.asked} questions` : '');
    let s: string;
    if (find && !this.solved) {
      const wrong = this.tried[this.tried.length - 1];
      const clash = wrong && against(this.patient, wrong, this.heard);
      if (wrong && this.last === null) s = clash ? `<strong>It cannot be this place.</strong> Look at the answer to “${ASKS.find((a) => a.id === clash)!.q}” ${answer(this.patient, clash).ok ? 'Without this area, it would have gone wrong.' : 'Without this area, there would be no problem with it.'}` : '<strong>It would fit to what you have heard so far, but it is not this place.</strong> Ask more before you decide.';
      else {
        const n = possible(this.patient, this.heard).length;
        s = `<strong>Somebody sits next to you, and one of the six areas does not work.</strong> You see the square, but you do not see what they see. Ask the questions below, and then choose the area.${this.heard.length ? ` ${n === 1 ? 'Your questions are enough for an answer now.' : `${n} of the six areas would still fit.`}` : ''}`;
      }
    } else if (this.area) {
      const p = placeOf(this.area);
      s = `<strong>${find ? 'Found. ' : ''}${p.called}.</strong> ${p.view}${find ? ` This is what it may look like. You needed ${this.heard.length} ${this.heard.length === 1 ? 'question' : 'questions'}.` : ''}${this.area === 'attend' && this.cue < 5 ? ' <strong>Now it is there. It will not last long.</strong>' : ''}`;
    } else s = '<strong>Everything works.</strong> A square, a tram, three friends, somebody pours tea. Switch off one area below, look around, and then ask the questions.';
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-view').setAttribute('aria-label', `A market square: a man with balloons on the left, a red tram, three people at a table, a key, tea, a fruit stall on the right. ${this.area ? `Seen without ${placeOf(this.area).name}.` : 'Everything is visible.'} The arrow keys move your eyes.`);
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-view') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const a = this.area;
    const t = a === 'mt' ? Math.floor(this.t / HOLD) * HOLD : a === 'loc' ? Math.floor(this.t * 8) / 8 : this.t;
    const key = `${a}|${t}|${cv.offsetWidth}|${devicePixelRatio}`;
    if ((a === 'mt' || a === 'loc') && key === this.drawn) return;
    this.drawn = key;
    const { w } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.save();
    c.scale(w / SW, w / SW);
    if (a === 'loc') {
      square(this.world.getContext('2d')!, t, false);
      this.pieces(c);
    } else square(c, t, a === 'ffa');
    if (a === 'v4') {
      c.globalCompositeOperation = 'saturation';
      c.fillStyle = '#808080';
      c.fillRect(0, 0, SW, SH);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = '#c9c4b4';
      c.fillRect(0, 0, SW, SH);
      c.globalCompositeOperation = 'source-over';
    }
    const fade = (x0: number, x1: number, k: number) => {
      const g = c.createLinearGradient(x0, 0, x1, 0);
      const q = Math.round(k * 255).toString(16).padStart(2, '0');
      g.addColorStop(0, NOTHING + q);
      g.addColorStop(1, `${NOTHING}00`);
      c.fillStyle = g;
      c.fillRect(0, 0, x1, SH);
    };
    if (a === 'v1') {
      fade(this.gaze.x - 16, this.gaze.x - 2, 1);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 3.4;
      const { x, y } = this.gaze;
      const cross = () => {
        c.beginPath();
        c.moveTo(x - 9, y);
        c.lineTo(x + 9, y);
        c.moveTo(x, y - 9);
        c.lineTo(x, y + 9);
        c.stroke();
      };
      cross();
      c.strokeStyle = '#10131c';
      c.lineWidth = 1.4;
      cross();
    }
    if (a === 'attend') fade(SW * 0.24, SW * 0.6, 0.97 * smoothstep(2.2, 5, this.cue));
    c.restore();
  }
  /** All pieces are there, and none of them is where it belongs */
  private pieces(c: CanvasRenderingContext2D) {
    const r = rng(12);
    c.fillStyle = '#a79d90';
    c.fillRect(0, 0, SW, SH);
    for (let y = 0; y < SH; y += TILE)
      for (let x = 0; x < SW; x += TILE) {
        const m = TILE * 0.62;
        c.save();
        c.translate(x + TILE / 2 + (r() - 0.5) * 42, y + TILE / 2 + (r() - 0.5) * 42);
        c.rotate((r() - 0.5) * 2.2);
        c.drawImage(this.world, clamp(x + TILE / 2 - m, 0, SW - 2 * m), clamp(y + TILE / 2 - m, 0, SH - 2 * m), 2 * m, 2 * m, -m, -m, 2 * m, 2 * m);
        c.restore();
      }
  }
  private drawThumbs(pics: Partial<Record<View, BrainPicture>>) {
    PLACES.forEach((p, i) => {
      const cv = this.thumbs[i];
      const s = SHOW[p.id];
      const pic = pics[s.view];
      if (!pic) return;
      const [W, H] = [264, 240];
      cv.width = W;
      cv.height = H;
      const c = cv.getContext('2d')!;
      pic.paint(PLAIN, (code) => (s.regions.includes(idOf(code) ?? '') ? HOT : null), p.id);
      const w = Math.min(W - 8, (H - 8) * pic.aspect);
      const [x, y] = [(W - w) / 2, (H - w / pic.aspect) / 2];
      c.save();
      if (s.mirror) {
        c.translate(W, 0);
        c.scale(-1, 1);
      }
      pic.draw(c, x, y, w);
      for (const at of s.at) {
        const [u, v] = pic.place(at);
        const [px, py] = [x + u * w, y + v * (w / pic.aspect)];
        c.beginPath();
        c.arc(px, py, 13, 0, 7);
        c.fillStyle = 'rgba(242, 164, 49, 0.9)';
        c.fill();
        c.lineWidth = 3.5;
        c.strokeStyle = '#10131c';
        c.stroke();
      }
      c.restore();
    });
  }
}

if (!customElements.get('nc-unplugged')) customElements.define('nc-unplugged', UnpluggedElement);
