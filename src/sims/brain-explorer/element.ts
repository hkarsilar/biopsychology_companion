import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle } from '../shared/kit';
import { fitCanvas, readPalette } from '../shared/canvas';
import { BrainAtlas, moved, type Hit, type Look } from '../shared/brain/atlas';
import { BrainPicture } from '../shared/brain/picture';
import { DIVISION_COLOR, LOBE_COLOR, PART_COLOR, PLAIN, WHITE_MATTER } from '../shared/brain/palette';
import { infoOf, REGIONS, WHITE } from '../shared/brain/regions';
import { url } from '../../lib/url';
import { belongs, CHOICES, divisionOf, GROUPS, QUESTS } from './groups';
import type { Vec } from '../shared/gl';

/**
 * <nc-brain-explorer>: the model brain in three dimensions. Turn it, look through it, take it apart, and find things in it.
 *
 * Attributes: preset, parts (ids, separated by commas), look (solid | glass | half), colour (parts | divisions), apart (0 to 100), present, lab-href.
 */

type LookName = 'solid' | 'glass' | 'half';
type Colour = 'parts' | 'divisions';
interface Setup {
  look: LookName;
  colour: Colour;
  apart: number;
  parts: string[];
  view: [number, number];
  quiz?: boolean;
}
const D = GROUPS[0].items.map((c) => c.id);
export const EXPLORER_PRESETS: Record<string, Partial<Setup>> = {
  start: {},
  glass: { look: 'glass', parts: ['hippocampus', 'amygdala', 'thalamus'], view: [70, 12] },
  half: { look: 'half', colour: 'divisions', view: [90, 0] },
  divisions: { colour: 'divisions', apart: 85, parts: D, view: [52, 4] },
  fluid: { look: 'glass', parts: ['lateral-ventricle', 'third-ventricle', 'aqueduct', 'fourth-ventricle'], view: [70, 8] },
  basal: { look: 'glass', parts: ['caudate', 'putamen', 'pallidum', 'accumbens', 'substantia-nigra'], view: [55, 14] },
  limbic: { look: 'glass', parts: ['hippocampus', 'fornix', 'amygdala', 'hypothalamus'], view: [65, 10] },
  brainstem: { look: 'glass', parts: ['midbrain', 'colliculi', 'pons', 'medulla', 'cerebellum', 'spinal-cord'], view: [115, 4] },
  lobes: { parts: ['lobe:frontal', 'lobe:parietal', 'lobe:temporal', 'lobe:occipital'], view: [90, 8] },
  quiz: { quiz: true, look: 'glass', view: [70, 10] },
};
const VIEWS: [string, string, number, number][] = [
  ['left', 'Left', 90, 0],
  ['front', 'Front', 0, 0],
  ['right', 'Right', -90, 0],
  ['back', 'Back', 180, 0],
  ['top', 'Top', 180, 89.9],
  ['below', 'Below', 0, -89.9],
];
const DIM = '#b9a79f';
/** The part that carries the name of its division */
const FACE: Record<string, string> = { telencephalon: 'cortex', diencephalon: 'thalamus', mesencephalon: 'midbrain', metencephalon: 'pons', myelencephalon: 'medulla', 'spinal cord': 'spinal-cord' };

export class BrainExplorerElement extends SimElement {
  private o: Setup = { look: 'solid', colour: 'parts', apart: 0, parts: [], view: [62, 14] };
  private atlas: BrainAtlas | null = null;
  private middle: BrainPicture | null = null;
  private now: { turn: number; tilt: number; far: number; apart: number; alpha: number[] } = { turn: 40, tilt: 14, far: 420, apart: 0, alpha: [] };
  private zoom = 1;
  private spin = false;
  private last: { id: string; name: string; job: string } | null = null;
  private hover: string | null = null;
  private quest = 0;
  private tries = 0;
  private solved = 0;
  private verdict = '';
  private shownAnswer = false;

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; align-items: end; margin-bottom: 0.8rem; }
        .bar > div > span { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .from button, .zoom button { min-height: 2.2rem; min-width: 2.2rem; padding: 0.2rem 0.7rem; font-weight: 500; }
        .from { display: flex; flex-wrap: wrap; gap: 0.3rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 0.9rem; }
        .stage { position: relative; }
        .stage canvas { aspect-ratio: 1.12; }
        .c-3d { cursor: grab; touch-action: pan-y; } .c-3d:active { cursor: grabbing; } .c-3d:focus-visible { outline: 3px solid var(--focus); }
        .c-tags { position: absolute; inset: 0; pointer-events: none; background: none; border-color: transparent; }
        .zoom { position: absolute; right: 0.6rem; bottom: 0.6rem; display: flex; gap: 0.3rem; }
        .card { min-height: 6.4em; margin: 0 0 0.7rem; }
        .card a { color: var(--accent); font-weight: 600; }
        .card b { display: block; font-family: var(--font-display); font-size: 1.1em; }
        .list { max-height: 27rem; overflow: auto; padding-right: 0.3rem; }
        .list h4 { margin: 0.7rem 0 0.3rem; font-size: 0.82em; font-weight: 600; color: var(--text-muted); } .list h4:first-child { margin-top: 0; }
        .chips { display: flex; flex-wrap: wrap; gap: 0.3rem; }
        .chips button { min-height: 1.95rem; padding: 0.1rem 0.6rem; font-size: 0.88em; font-weight: 500; }
        .chips i { width: 0.7em; height: 0.7em; border-radius: 50%; }
        .under { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.4rem 1.5rem; align-items: end; margin-top: 0.4rem; }
        .quiz-row { display: flex; gap: 0.5rem; flex-wrap: wrap; align-items: center; margin-top: 0.5rem; }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 700px) { .main { grid-template-columns: 1fr; } .main > div:last-child { display: contents; } .main > div:first-child { order: 2; } .card { order: 1; margin: 0; } .list { order: 3; max-height: 15rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Brain explorer', 'Drag to turn. Click on a part to see what it is.', `<div class="transport">${toggle('spin', 'Spin')}<button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>`)}
        <div class="bar">
          <div><span>Look from</span><div class="from">${VIEWS.map(([id, n]) => `<button type="button" data-v="${id}">${n}</button>`).join('')}</div></div>
          <div><span>Cortex</span>${seg('look', 'Cortex', [['solid', 'Solid'], ['glass', 'Glass'], ['half', 'Cut in half']])}</div>
          <div><span>Colours</span>${seg('colour', 'Colours', [['parts', 'Parts'], ['divisions', 'Divisions']])}</div>
        </div>
        <p class="wait">Loading the brain…</p>
        <div class="main" hidden>
          <div>
            <div class="stage"><canvas class="c-3d" tabindex="0" role="img" aria-label="Brain in three dimensions. Turn it with the arrow keys."></canvas><canvas class="c-tags" aria-hidden="true"></canvas>
              <div class="zoom"><button type="button" class="out" aria-label="Smaller">−</button><button type="button" class="in" aria-label="Larger">+</button></div></div>
            <div class="under">${slider('apart', 'Take it apart', 0, 100, 1)}${toggle('quiz', 'Quiz me', 'Find a part by clicking on it')}</div>
          </div>
          <div>
            <div class="caption card" aria-live="polite"></div>
            <div class="list" tabindex="0" role="region" aria-label="Parts to choose"></div>
          </div>
        </div>
        ${footer([['← → ↑ ↓', 'turn'], ['+ −', 'zoom'], ['R', 'start again']])}
      </div>`);
    this.$('.list').innerHTML =
      GROUPS.map((g) => `<h4>${g.name}</h4><div class="chips">${g.items.map((c) => `<button type="button" data-p="${c.id}" aria-pressed="false"><i style="background:${dot(c.id)}"></i>${c.name}</button>`).join('')}</div>`).join('') +
      '<div class="quiz-row"><button type="button" class="none">Choose nothing</button></div>';
    this.on('.spin', 'change', (e) => {
      this.spin = (e.target as HTMLInputElement).checked;
      this.wake();
    });
    this.on('.reset', 'click', () => this.reset());
    this.root.querySelectorAll<HTMLButtonElement>('.from button').forEach((b) =>
      b.addEventListener('click', () => {
        const [, , a, t] = VIEWS.find((v) => v[0] === b.dataset.v)!;
        this.o.view = [a, t];
        this.stopSpin();
        this.wake();
      }),
    );
    for (const k of ['look', 'colour'] as const)
      this.root.querySelectorAll<HTMLInputElement>(`input[name=${k}]`).forEach((i) =>
        i.addEventListener('change', () => {
          this.o = { ...this.o, [k]: i.value } as Setup;
          this.sync();
        }),
      );
    this.on('.apart', 'input', (e) => {
      this.o.apart = Number((e.target as HTMLInputElement).value);
      this.sync();
    });
    this.root.querySelectorAll<HTMLButtonElement>('.chips button').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.p!)));
    this.on('.none', 'click', () => {
      this.o.parts = [];
      this.last = null;
      this.sync();
    });
    this.on('.quiz', 'change', (e) => {
      this.o.quiz = (e.target as HTMLInputElement).checked;
      if (this.o.quiz) this.begin();
      this.sync();
    });
    this.on('.in', 'click', () => this.scale(0.85));
    this.on('.out', 'click', () => this.scale(1 / 0.85));
    this.pointer();
    this.on('.png', 'click', () => this.savePng([this.$('.c-3d') as HTMLCanvasElement], 'NeuroCapybara model brain', 'brain.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ parts: this.o.parts.join(',') || null, look: this.o.look, colour: this.o.colour, apart: String(this.o.apart) }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const parts = this.getAttribute('parts');
    if (parts) this.o.parts = parts.split(',').filter((p) => CHOICES.has(p));
    const look = this.getAttribute('look');
    if (look === 'solid' || look === 'glass' || look === 'half') this.o.look = look;
    const colour = this.getAttribute('colour');
    if (colour === 'parts' || colour === 'divisions') this.o.colour = colour;
    const apart = Number(this.getAttribute('apart'));
    if (apart > 0) this.o.apart = clamp(apart, 0, 100);
    this.sync();
    void this.fetch();
  }

  private async fetch() {
    const wait = this.$('.wait');
    if (!BrainAtlas.supported()) {
      wait.innerHTML = 'This browser cannot draw in three dimensions (WebGL2 is missing or switched off). The brain slicer of lesson 4.2 shows the same brain without it.';
      return;
    }
    try {
      this.$('.main').hidden = false;
      this.atlas = await BrainAtlas.load(this.$('.c-3d') as HTMLCanvasElement);
      wait.hidden = true;
      this.now.alpha = this.atlas.meshes.map(() => 1);
      if (this.reducedMotion) [this.now.turn, this.now.tilt] = this.o.view;
      this.sync();
    } catch {
      this.$('.main').hidden = true;
      wait.textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    this.o = { look: 'solid', colour: 'parts', apart: 0, parts: [], view: [62, 14], quiz: false, ...(EXPLORER_PRESETS[name] ?? {}) };
    this.o.parts = [...this.o.parts];
    this.zoom = 1;
    this.last = null;
    this.stopSpin();
    if (this.o.quiz) this.begin();
    this.sync();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}

  private stopSpin() {
    this.spin = false;
    this.setChecked('spin', false);
  }
  private scale(k: number) {
    this.zoom = clamp(this.zoom * k, 0.45, 1.5);
    this.wake();
  }
  private wake() {
    if (this.atlas && !this.playing) this.play();
  }

  private pointer() {
    const cv = this.$('.c-3d') as HTMLCanvasElement;
    let from: { x: number; y: number; far: number } | null = null;
    cv.addEventListener('pointerdown', (e) => {
      from = { x: e.clientX, y: e.clientY, far: 0 };
      if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (from) {
        const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
        from = { x: e.clientX, y: e.clientY, far: from.far + Math.abs(dx) + Math.abs(dy) };
        if (from.far > 4) {
          this.stopSpin();
          this.now.turn += dx * 0.45;
          this.now.tilt = clamp(this.now.tilt + (e.pointerType === 'mouse' ? dy * 0.45 : 0), -89.9, 89.9);
          this.o.view = [this.now.turn, this.now.tilt];
          this.render();
        }
      } else if (e.pointerType === 'mouse' && this.atlas && !this.o.quiz) {
        const h = this.at(e);
        const name = h ? this.nameOf(h) : null;
        if (name !== this.hover) {
          this.hover = name;
          cv.title = name ?? '';
          this.tags();
        }
      }
    });
    const up = (e: PointerEvent) => {
      if (from && from.far <= 4 && e.type === 'pointerup') this.tap(e);
      from = null;
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => {
      if (this.hover) {
        this.hover = null;
        this.tags();
      }
    });
    cv.addEventListener('keydown', (e) => {
      const way: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };
      if (way[e.key]) {
        this.stopSpin();
        this.o.view = [this.o.view[0] + way[e.key][0], clamp(this.o.view[1] + way[e.key][1], -89.9, 89.9)];
        this.wake();
      } else if (e.key === '+' || e.key === '=') this.scale(0.85);
      else if (e.key === '-') this.scale(1 / 0.85);
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
  }
  private at(e: PointerEvent): Hit | null {
    const r = this.$('.c-3d').getBoundingClientRect();
    return this.atlas!.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }
  private nameOf(h: Hit): string {
    return infoOf(h.code)?.name ?? 'Cortex';
  }

  private tap(e: PointerEvent) {
    if (!this.atlas) return;
    const h = this.at(e);
    if (this.o.quiz) return this.answer(h);
    if (!h) return;
    const i = infoOf(h.code);
    if (!i || h.code === WHITE) return;
    const id = i.id;
    this.last = { id, name: i.name, job: i.job + (h.id === 'cortex' ? ` It belongs to the ${REGIONS[h.code - 1].lobe} lobe.` : '') };
    this.o.parts = this.o.parts.length === 1 && this.o.parts[0] === id ? [] : [id];
    if (!this.o.parts.length) this.last = null;
    this.sync();
  }
  private choose(id: string) {
    if (this.o.quiz) return;
    const has = this.o.parts.includes(id);
    // Lobes, divisions and parts do not mix well, so another kind starts a new choice.
    const kind = (x: string) => (x.includes(':') ? x.split(':')[0] : 'part');
    const rest = this.o.parts.filter((p) => p !== id && kind(p) === kind(id) && CHOICES.has(p));
    this.o.parts = has ? rest : [...rest, id];
    const c = CHOICES.get(has ? (rest[rest.length - 1] ?? '') : id);
    this.last = c ? { id: c.id, name: c.name, job: c.job } : null;
    if (!has && kind(id) === 'part' && this.o.look === 'solid' && !['cerebellum', 'pons', 'medulla', 'spinal-cord'].includes(id)) this.o.look = 'glass';
    if (!has && kind(id) === 'lobe' && this.o.look === 'glass') this.o.look = 'solid';
    if (!has && kind(id) === 'division') this.o.colour = 'divisions';
    else if (!has) this.o.colour = 'parts';
    this.sync();
  }

  // Quiz
  private begin() {
    this.quest = 0;
    this.solved = 0;
    this.next(0);
  }
  private next(i: number) {
    this.quest = i % QUESTS.length;
    this.tries = 0;
    this.verdict = '';
    this.shownAnswer = false;
    this.o.parts = [];
    this.o.colour = 'parts';
    const lobe = QUESTS[this.quest].startsWith('lobe:') || QUESTS[this.quest] === 'cerebellum';
    if (this.o.look !== 'half') this.o.look = lobe ? 'solid' : 'glass';
  }
  private answer(h: Hit | null) {
    if (this.shownAnswer || !h) return;
    const want = QUESTS[this.quest];
    const right = belongs(want, h.id, h.id === 'cortex' ? h.code : null) || (want === 'pons' && h.id === 'pontine-nuclei') || (want === 'cerebellum' && h.id === 'dentate') || (want === 'medulla' && h.id === 'olive') || (want === 'midbrain' && ['colliculi', 'red-nucleus', 'substantia-nigra', 'periaqueductal-grey'].includes(h.id));
    const c = CHOICES.get(want)!;
    this.tries++;
    if (right) {
      if (this.tries === 1) this.solved++;
      this.verdict = `<b>Yes, ${lower(c.name)}!</b>${c.job}`;
      this.shownAnswer = true;
      this.o.parts = [want];
    } else {
      const it = h.id === 'cortex' && h.code !== WHITE ? `the ${REGIONS[h.code - 1]?.lobe ?? ''} lobe` : lower(this.nameOf(h));
      if (this.tries > 2) {
        this.verdict = `<b>No, that is ${it}.</b>The part you are looking for lights up now. ${c.job}`;
        this.shownAnswer = true;
        this.o.parts = [want];
      } else this.verdict = `<b>No, that is ${it}.</b>Turn the brain and try again.`;
    }
    this.sync();
  }

  private card() {
    const el = this.$('.card');
    let t: string;
    if (this.o.quiz) {
      const c = CHOICES.get(QUESTS[this.quest])!;
      t = `${this.verdict || `<b>Click on ${lower(c.name)}.</b>Question ${this.quest + 1} of ${QUESTS.length}.`}<div class="quiz-row">${this.shownAnswer ? `<button type="button" class="next primary">${this.quest + 1 < QUESTS.length ? 'Next question' : 'Start again'}</button>` : ''}<span>Right at the first try: ${this.solved}</span></div>`;
    } else if (this.last) t = `<b>${this.last.name}</b>${this.last.job}${this.last.id.includes(':') ? '' : ` <a href="${url(`/atlas/${this.last.id}/`)}">Open it in the atlas</a>`}`;
    else if (this.o.parts.length) t = `<b>${this.o.parts.length} parts chosen</b>${this.o.parts.map((p) => CHOICES.get(p)?.name).join(', ')}. Click on one of them.`;
    else t = '<b>Turn me</b>Click on the brain, or choose from the list. Names appear when you point at a part.';
    if (el.dataset.t === t) return;
    el.dataset.t = t;
    el.innerHTML = t;
    el.querySelector('.next')?.addEventListener('click', () => {
      const again = this.quest + 1 >= QUESTS.length;
      if (again) this.solved = 0;
      this.next(again ? 0 : this.quest + 1);
      this.sync();
    });
  }

  private sync() {
    const { look, colour, apart, parts, quiz } = this.o;
    this.setRadio('look', look);
    this.setRadio('colour', colour);
    (this.$('.apart') as HTMLInputElement).value = String(apart);
    this.text('.o-apart', `${apart}%`);
    this.setChecked('quiz', !!quiz);
    if (look === 'half' && !this.middle)
      void BrainPicture.load('medial').then((p) => {
        this.middle = p;
        this.render();
      });
    this.root.querySelectorAll<HTMLButtonElement>('.chips button').forEach((b) => {
      b.setAttribute('aria-pressed', String(parts.includes(b.dataset.p!)));
      b.disabled = !!quiz;
    });
    this.card();
    if (this.reducedMotion) {
      this.settle(1);
      this.render();
    } else this.wake();
    if (!this.playing) this.render();
  }

  /** Move everything a step towards where it should be. Returns whether something still moves. */
  private settle(k: number): boolean {
    const n = this.now;
    const goal = { turn: this.o.view[0], tilt: this.o.view[1], far: (400 + 210 * (this.o.apart / 100)) * this.zoom, apart: this.o.apart / 100 };
    if (k === 1) Object.assign(n, goal);
    let left = 0;
    // Turn the short way round
    const d = ((goal.turn - n.turn + 540) % 360) - 180;
    n.turn += d * k;
    left += Math.abs(d);
    for (const key of ['tilt', 'far', 'apart'] as const) {
      const e = goal[key] - n[key];
      n[key] += e * k;
      left += Math.abs(e) * (key === 'apart' ? 100 : 1);
    }
    const want = this.alphas();
    want.forEach((a, i) => {
      const e = a - (n.alpha[i] ?? a);
      n.alpha[i] = Math.abs(e) < 0.02 ? a : (n.alpha[i] ?? a) + e * k;
      left += Math.abs(e) * 10;
    });
    return left > 0.3;
  }

  private chosen(meshId: string): boolean {
    return this.o.parts.some((p) => (p.startsWith('lobe:') || REGIONS.some((r) => r.id === p) ? meshId === 'cortex' : belongs(p, meshId, null)));
  }
  private alphas(): number[] {
    const { look, parts, quiz } = this.o;
    const onSurface = parts.length > 0 && parts.every((p) => p.startsWith('lobe:') || REGIONS.some((r) => r.id === p));
    return this.atlas!.meshes.map((m) => {
      const me = this.chosen(m.id);
      if (look === 'glass') {
        if (m.id === 'cortex') return onSurface ? 1 : 0.34;
        if (parts.length && !onSurface) return me ? 1 : m.id === 'cerebellum' ? 0.3 : 0.1;
        return m.id === 'cerebellum' && !quiz ? 0.55 : /ventricle|aqueduct/.test(m.id) ? 0.3 : 1;
      }
      if (look === 'half') return m.side === 'both' && m.id !== 'corpus-callosum' && this.now.apart < 0.02 && this.o.apart === 0 ? 0 : 1;
      if (parts.length && !onSurface && this.o.apart > 25) return me ? 1 : 0.16;
      return 1;
    });
  }

  protected tick(dt: number): void {
    if (!this.atlas) return;
    if (this.spin) {
      this.now.turn -= dt * 24;
      this.o.view = [this.now.turn, this.o.view[1]];
    }
    const busy = this.settle(1 - Math.exp(-dt * 7));
    if (!busy && !this.spin) {
      this.settle(1);
      this.pause();
      this.render();
    }
  }

  protected render(): void {
    const { atlas } = this;
    if (!atlas || this.$('.main').hidden || !this.$('.c-3d').clientWidth) return;
    const pal = readPalette(this, { bg: '--bg' });
    atlas.background = pal.bg;
    atlas.fit();
    const { look, colour, parts } = this.o;
    atlas.half = look === 'half';
    atlas.flat = this.now.apart < 0.02;
    atlas.turn = this.now.turn;
    atlas.tilt = this.now.tilt;
    atlas.far = this.now.far;
    atlas.at = [0, -18, 2 + 4 * this.now.apart];
    const some = parts.some((p) => p.startsWith('lobe:') || REGIONS.some((r) => r.id === p));
    const deep = parts.length > 0 && !some;
    atlas.paintCortex(`${colour}|${some ? parts.join() : ''}|${deep && look === 'solid'}`, (code) => {
      if (code === WHITE || !code) return WHITE_MATTER;
      if (colour === 'divisions') return DIVISION_COLOR.telencephalon;
      const r = REGIONS[code - 1];
      if (some) return parts.some((p) => belongs(p, 'cortex', code)) ? LOBE_COLOR[r.lobe] : DIM;
      return look === 'glass' || deep ? PLAIN : LOBE_COLOR[r.lobe];
    });
    if (atlas.half && this.middle) {
      const key = `${colour}|${parts.join()}`;
      this.middle.paint(PLAIN, (code) => {
        const i = infoOf(code);
        if (!i || code < 64) return null;
        if (parts.length && !parts.some((p) => belongs(p, i.id, null))) return DIM;
        return colour === 'divisions' ? DIVISION_COLOR[divisionOf(i.id)] : (PART_COLOR[i.id] ?? null);
      }, key);
      atlas.setCut(this.middle, key);
    }
    const looks: Look[] = atlas.meshes.map((m, i) => ({
      alpha: this.now.alpha[i] ?? 1,
      color: colour === 'divisions' ? DIVISION_COLOR[divisionOf(m.id)] : (PART_COLOR[m.id] ?? PLAIN),
      move: moved(m, this.now.apart),
      glow: deep && this.chosen(m.id) && parts.length < 4 ? 0.35 : 0,
    }));
    atlas.draw(looks);
    this.tags();
  }

  /** Names next to the chosen parts */
  private tags() {
    const { atlas } = this;
    const cv = this.$('.c-tags') as HTMLCanvasElement;
    if (!atlas || !cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const pal = readPalette(this, { bg: '--bg', text: '--text', font: '--font-body' });
    const list: { text: string; x: number; y: number }[] = [];
    if (!this.o.quiz || this.shownAnswer)
      for (const p of this.o.parts) {
        const name = CHOICES.get(p)?.name ?? REGIONS.find((r) => r.id === p)?.name;
        if (!name) continue;
        const spots: Vec[] = [];
        for (const m of atlas.meshes) {
          if (atlas.half && m.side === 'left') continue;
          const off = moved(m, this.now.apart);
          if (m.id === 'cortex' && m.codes && (p.startsWith('lobe:') || REGIONS.some((r) => r.id === p))) {
            const s: Vec = [0, 0, 0];
            let n = 0;
            for (let i = 0; i < m.codes.length; i += 3)
              if (belongs(p, 'cortex', m.codes[i])) {
                for (let k = 0; k < 3; k++) s[k] += m.pos[i * 3 + k] + m.nor[i * 3 + k] * 2;
                n++;
              }
            if (n) spots.push([s[0] / n + off[0], s[1] / n + off[1], s[2] / n + off[2]]);
          } else if (p.startsWith('division:') ? FACE[p.slice(9)] === m.id : belongs(p, m.id, null)) spots.push([m.at[0] + off[0], m.at[1] + off[1], m.at[2] + off[2]]);
        }
        // The copy that is closer to you gets the name.
        const seen = spots.map((s) => atlas.where(s)).sort((a, b) => a[2] - b[2])[0];
        if (seen) list.push({ text: name, x: seen[0] * w, y: seen[1] * h });
      }
    if (this.hover && !list.some((l) => l.text === this.hover)) {
      ctx.font = `600 14px ${pal.font}`;
      label(ctx, this.hover, 12, h - 16, pal.text, pal.bg, 'left');
    }
    ctx.font = `600 ${w < 420 ? 12 : 14}px ${pal.font}`;
    for (const right of [true, false]) {
      const side = list.filter((l) => (l.x >= w / 2) === right).sort((a, b) => a.y - b.y);
      const gap = 20;
      const ys = side.map((l) => l.y);
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + gap);
      const over = (ys[ys.length - 1] ?? 0) - (h - 12);
      if (over > 0) for (let i = ys.length - 1, lim = h - 12; i >= 0; i--, lim -= gap) ys[i] = Math.min(ys[i], lim);
      side.forEach((l, i) => {
        const tw = ctx.measureText(l.text).width;
        const tx = right ? Math.min(w - tw - 8, Math.max(l.x + 34, w * 0.74)) : Math.max(tw + 8, Math.min(l.x - 34, w * 0.26));
        ctx.strokeStyle = pal.text;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(tx + (right ? -5 : 5), ys[i]);
        ctx.stroke();
        ctx.fillStyle = pal.text;
        ctx.beginPath();
        ctx.arc(l.x, l.y, 2.6, 0, 7);
        ctx.fill();
        label(ctx, l.text, tx, ys[i] + 5, pal.text, pal.bg, right ? 'left' : 'right');
      });
    }
  }
}

const lower = (name: string) => `the ${name[0].toLowerCase()}${name.slice(1)}`;
function dot(id: string): string {
  if (id.startsWith('lobe:')) return LOBE_COLOR[id.slice(5) as keyof typeof LOBE_COLOR];
  if (id.startsWith('division:')) return DIVISION_COLOR[id.slice(9) as keyof typeof DIVISION_COLOR];
  return PART_COLOR[id] ?? PLAIN;
}
function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, bg: string, align: CanvasTextAlign) {
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = bg;
  ctx.lineWidth = 5;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

if (!customElements.get('nc-brain-explorer')) customElements.define('nc-brain-explorer', BrainExplorerElement);
