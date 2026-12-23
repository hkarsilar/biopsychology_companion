import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, slider, toggle } from '../shared/kit';
import { readPalette } from '../shared/canvas';
import { BrainAtlas, type Look } from '../shared/brain/atlas';
import type { Mesh3 } from '../shared/brain/meshes';
import { headMesh } from '../shared/brain/head';
import { PLAIN } from '../shared/brain/palette';
import { rgb } from '../shared/brain/picture';
import { regionOf, idOf, infoOf, codeOf } from '../shared/brain/regions';
import { BrainVolume } from '../shared/brain/volume';
import { away, ENTRY, exitOf, LENGTH, notes, RADIUS, rod, Target, type Aim, type Report } from './model';

/**
 * <nc-gages-rod>: Phineas Gage's iron rod. The way in is known; you choose the way out and see what lies between.
 *
 * Attributes: preset (start | left | both | legs | words), lab-href.
 */
interface Setup {
  aim: Aim;
  /** 0: the rod is still below the cheek, 100: it is gone */
  along: number;
  view: [number, number];
  shell: boolean;
}
const base: Setup = { aim: { x: -8, y: 36 }, along: 24, view: [38, 10], shell: true };
export const ROD_PRESETS: Record<string, Setup> = {
  start: base,
  left: { aim: { x: -12, y: 36 }, along: 100, view: [30, 30], shell: true },
  both: { aim: { x: 14, y: 38 }, along: 100, view: [30, 30], shell: true },
  legs: { aim: { x: -6, y: -10 }, along: 24, view: [60, 12], shell: true },
  words: { aim: { x: -44, y: 16 }, along: 24, view: [60, 12], shell: true },
};
const VIEWS: [string, number, number][] = [
  ['Front', 0, 2],
  ['His left side', 90, 2],
  ['Above', 0, 89.9],
  ['Half from the side', 38, 10],
];
const SKIN = '#d9b39a';
const IRON = '#8d97a8';

export class GagesRodElement extends SimElement {
  private s: Setup = { ...base };
  private now: [number, number] = [38, 10];
  private flying = false;
  private atlas: BrainAtlas | null = null;
  private target: Target | null = null;
  private report: Report | null = null;
  private iron: Mesh3 | null = null;
  private shellMesh: Mesh3 | null = null;
  private ironKey = '';
  private pointed = '';

  protected build(): void {
    this.html(`
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 0.9rem; } .c-3d { aspect-ratio: 0.98; cursor: grab; touch-action: pan-y; } .c-3d:active { cursor: grabbing; } .c-3d:focus-visible { outline: 3px solid var(--focus); }
        .from { display: flex; flex-wrap: wrap; gap: 0.3rem; margin: 0.5rem 0; } .from button { min-height: 2.1rem; padding: 0.15rem 0.65rem; font-size: 0.9em; font-weight: 500; }
        .bars { display: grid; gap: 0.35rem; margin: 0.8rem 0; } .m { display: grid; grid-template-columns: 9.4em 1fr 3em; gap: 0.5rem; align-items: center; font-size: 0.92em; } .m output { text-align: right; } .track { height: 0.9rem; border-radius: 8px; background: var(--surface-2); border: 1px solid var(--border-strong); overflow: hidden; } .track i { display: block; height: 100%; background: #e0463c; }
        h4 { margin: 0.8rem 0 0.3rem; font-size: 0.92em; } ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; font-size: 0.92em; } li { display: grid; grid-template-columns: 1.5rem 1fr; } li b { font-size: 1.05em; line-height: 1.3; } li.ok b { color: var(--good, #3ecf8e); } li.no b { color: var(--bad, #ff6b6b); } li small { color: var(--text-muted); }
        .say { min-height: 6.5em; margin-top: 0; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 700px) { .main { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('The way of the rod', 'The way in is known. Choose the way out, and see what lies between.', `<div class="transport"><button class="fly primary" type="button">Slow motion</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>`)}
        <p class="wait">Loading the brain…</p>
        <div class="main" hidden>
          <div>
            <canvas class="c-3d" tabindex="0" role="application" aria-label="Head with a brain in three dimensions. Turn it with the arrow keys."></canvas>
            <div class="from">${VIEWS.map(([n], i) => `<button type="button" data-v="${i}">${n}</button>`).join('')}</div>
            ${slider('along', 'Move the rod along its way', 0, 100, 1)}
            ${toggle('shell', 'Show the head')}
          </div>
          <div>
            <div class="caption say" aria-live="polite"></div>
            ${slider('ax', 'Way out: to his left or right', -50, 26, 2)}
            ${slider('ay', 'Way out: further back or forwards', -24, 58, 2)}
            <h4>How much of each part lies in the way?</h4>
            <div class="bars"></div>
            <h4>Does this way fit with the notes of 1848?</h4>
            <ul class="fits"></ul>
          </div>
        </div>
        ${footer([['← → ↑ ↓', 'turn'], ['F', 'slow motion'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({ f: () => this.fly() });
    this.on('.fly', 'click', () => this.fly());
    this.onRange('along', (v) => this.change({ along: v }));
    this.onRange('ax', (v) => this.change({ aim: { ...this.s.aim, x: v } }));
    this.onRange('ay', (v) => this.change({ aim: { ...this.s.aim, y: v } }));
    this.on('.shell', 'change', (e) => this.change({ shell: (e.target as HTMLInputElement).checked }));
    this.root.querySelectorAll<HTMLButtonElement>('.from button').forEach((b) =>
      b.addEventListener('click', () => {
        const [, a, t] = VIEWS[Number(b.dataset.v)];
        this.s.view = [a, t];
        this.wake();
      }),
    );
    this.pointer();
    this.on('.png', 'click', () => this.savePng([this.$('.c-3d') as HTMLCanvasElement], 'The way of the rod', 'gages-rod.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ x: this.s.aim.x, y: this.s.aim.y }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('x')) this.s.aim = { x: this.numAttr('x', -50, 26, -8), y: this.numAttr('y', -24, 58, 36) };
    void this.fetch();
  }
  private async fetch() {
    const wait = this.$('.wait');
    if (!BrainAtlas.supported()) {
      wait.textContent = 'This browser cannot draw in three dimensions (WebGL2 is missing or switched off).';
      return;
    }
    try {
      this.$('.main').hidden = false;
      const r = rod(this.s.aim, 0);
      const n = r.pos.length / 3;
      this.iron = { id: 'whole', code: 0, side: 'both', ...r, open: new Float32Array(n).fill(1), at: [0, 0, 0] };
      this.shellMesh = headMesh(5, 'whole');
      const [atlas, vol] = await Promise.all([BrainAtlas.load(this.$('.c-3d') as HTMLCanvasElement, [this.iron, this.shellMesh]), BrainVolume.load()]);
      this.atlas = atlas;
      this.target = new Target(vol);
      atlas.at = [0, -6, -12];
      atlas.far = 640;
      wait.hidden = true;
      this.now = [...this.s.view];
      this.sync();
    } catch {
      this.$('.main').hidden = true;
      wait.textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    const p = ROD_PRESETS[name] ?? base;
    this.flying = false;
    this.s = { ...p, aim: { ...p.aim }, view: [...p.view] };
    this.wake();
    this.sync();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}
  private change(p: Partial<Setup>) {
    this.flying = false;
    this.s = { ...this.s, ...p };
    this.sync();
  }
  private fly() {
    this.s.along = this.reducedMotion ? 100 : 0;
    this.flying = !this.reducedMotion;
    this.sync();
    this.wake();
  }
  private wake() {
    if (this.reducedMotion) {
      this.now = [...this.s.view];
      this.render();
    } else if (this.atlas && !this.playing) this.play();
  }
  protected tick(dt: number): void {
    const [a, b] = this.s.view;
    const d = ((((a - this.now[0]) % 360) + 540) % 360) - 180;
    const e = b - this.now[1];
    const k = 1 - Math.exp(-dt * 7);
    this.now = [this.now[0] + d * k, this.now[1] + e * k];
    if (this.flying) {
      this.s.along = Math.min(100, this.s.along + dt * 26);
      if (this.s.along >= 100) this.flying = false;
      this.setRange('along', Math.round(this.s.along), this.where());
      if (!this.flying) this.sync();
    }
    this.render();
    if (!this.flying && Math.abs(d) + Math.abs(e) < 0.15) {
      this.now = [...this.s.view];
      this.pause();
    }
  }
  private pointer() {
    const cv = this.$('.c-3d') as HTMLCanvasElement;
    let from: { x: number; y: number } | null = null;
    cv.addEventListener('pointerdown', (e) => {
      from = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!from) return;
      const [dx, dy] = [e.clientX - from.x, e.clientY - from.y];
      from = { x: e.clientX, y: e.clientY };
      this.now = [this.now[0] + dx * 0.45, clamp(this.now[1] + (e.pointerType === 'mouse' ? dy * 0.45 : 0), -60, 89.9)];
      this.s.view = [...this.now];
      this.render();
    });
    for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (from = null));
    cv.addEventListener('keydown', (e) => {
      const way: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] };
      const w = way[e.key];
      if (!w) return;
      this.s.view = [this.s.view[0] + w[0], clamp(this.s.view[1] + w[1], -60, 89.9)];
      this.wake();
      e.preventDefault();
      e.stopPropagation();
    });
  }

  /** mm between the tip of the rod and the way in */
  private get tip(): number {
    return -70 + (this.s.along / 100) * (LENGTH + 340);
  }
  private where(): string {
    const { along } = this.s;
    return along >= 99 ? 'gone' : this.tip < 0 ? 'below the cheek' : this.tip > LENGTH + 150 ? 'above the head' : 'in the head';
  }
  private words(): string {
    const { aim } = this.s;
    const r = this.report;
    if (!r) return '';
    const n = notes(aim, r);
    const bad = n.filter((q) => !q.fits);
    const pc = (v: number) => `${Math.round(v * 100)}%`;
    if (bad.length) {
      const w = bad[0];
      if (w.id === 'walk') return '<strong>This way cannot be right.</strong> It destroys motor areas, or the basal ganglia deep below them. He would have been paralysed on his right side. But he walked up the stairs of the inn, with one arm around a helper.';
      if (w.id === 'speak') return '<strong>This way cannot be right.</strong> It goes through Broca’s area. But he told the doctor what had happened, in clear sentences.';
      return '<strong>The brain would allow it, but the bone does not.</strong> The skull is in a museum in Boston, and the hole in it is somewhere else.';
    }
    const both = r.right > 0.05;
    const one = r.right < 0.02;
    if (both) return `<strong>It all fits, and both frontal lobes are hit.</strong> A famous paper of 1994 drew the way like this: ${pc(r.left)} of the left frontal lobe and ${pc(r.right)} of the right. Now move the way out 2 cm to his left.`;
    if (one) return `<strong>It all fits, and the right frontal lobe is ${r.right > 0.004 ? 'hardly' : 'not'} touched.</strong> Two later studies, of 2004 and 2012, used X-ray scans of the skull and came to this. In our model, ${pc(r.brain)} of the whole brain lies in the way.`;
    return `<strong>It all fits. The right side is only scratched (${pc(r.right)}).</strong> Two centimetres further to his right would make it a different story: try it. Nobody has seen the brain itself.`;
  }
  private sync() {
    const { aim, shell, along } = this.s;
    this.setRange('ax', aim.x, aim.x === 0 ? 'midline' : `${Math.abs(aim.x) / 10} cm ${aim.x < 0 ? 'left' : 'right'}`);
    this.setRange('ay', aim.y, `${aim.y / 10} cm`);
    this.setRange('along', Math.round(along), this.where());
    this.setChecked('shell', shell);
    if (this.target) {
      this.report = this.target.shoot(aim);
      const r = this.report;
      const bar = (name: string, v: number) => `<div class="m"><span>${name}</span><span class="track"><i style="width:${(v * 100).toFixed(0)}%"></i></span><output>${Math.round(v * 100)}%</output></div>`;
      const small = (t: string) => t[0].toLowerCase() + t.slice(1);
      const list = r.hits.filter((h) => h.share > 0.045 && h.id !== 'corpus-callosum' && h.id !== 'olfactory-bulb').slice(0, 4);
      this.$('.bars').innerHTML = bar('Left frontal lobe', r.left) + bar('Right frontal lobe', r.right) + list.map((h) => bar(`${h.side}: ${small(infoOf(codeOf(h.id))!.name.replace(' cortex', '').replace(' area', ''))}`, h.share)).join('');
      this.$('.fits').innerHTML = notes(aim, r)
        .map((q) => `<li class="${q.fits ? 'ok' : 'no'}"><b aria-hidden="true">${q.fits ? '✓' : '✗'}</b><span>${q.text}. <small>${q.fits ? 'Fits: ' + q.why + '.' : 'Does not fit.'}</small></span></li>`)
        .join('');
    }
    const el = this.$('.say');
    const s = this.words();
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const a = this.atlas;
    if (!a || !this.iron) return;
    const { aim, shell } = this.s;
    a.fit();
    a.background = readPalette(this, { bg: '--sim-canvas, --bg' }).bg || '#0e1320';
    if (!/^#[0-9a-f]{6}$/i.test(a.background)) a.background = '#0e1320';
    [a.turn, a.tilt] = this.now;
    const key = `${aim.x} ${aim.y} ${this.s.along.toFixed(2)}`;
    if (key !== this.ironKey) {
      this.ironKey = key;
      Object.assign(this.iron, rod(aim, this.tip));
      a.reshape(this.iron);
    }
    const out = exitOf(aim);
    const through = this.tip > 150;
    a.tunnel = through ? { from: ENTRY, to: out, radius: RADIUS } : null;
    const k = `${aim.x} ${aim.y}`;
    if (k !== this.pointed) {
      this.pointed = k;
      const [plain, lobe, red] = [rgb(PLAIN), rgb('#8fc3ec'), [214, 48, 40]];
      a.paintPoints(k, (x, y, z, code) => {
        const front = regionOf(idOf(code) ?? '')?.lobe === 'frontal';
        const c = front ? lobe : plain;
        const d = away([x, y, z], ENTRY, out);
        const f = clamp((RADIUS + 5 - d) / 5, 0, 1);
        return [0, 1, 2].map((i) => Math.round(c[i] + (red[i] - c[i]) * f)) as [number, number, number];
      });
    }
    const looks: Look[] = a.meshes.map((m) => {
      if (m === this.iron) return { alpha: this.s.along >= 99.5 ? 0 : 1, color: IRON };
      if (m === this.shellMesh) return { alpha: shell ? 0.34 : 0, color: SKIN, layer: 1, glow: 0.75 };
      return { alpha: 1, color: m.id === 'cerebellum' ? '#cfa39a' : m.id === 'corpus-callosum' ? '#f1e6d6' : '#dcb4a6' };
    });
    a.draw(looks);
  }
}

if (!customElements.get('nc-gages-rod')) customElements.define('nc-gages-rod', GagesRodElement);
