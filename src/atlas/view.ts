import { onLightDom, type LinkItem } from './links';
import { head } from '../sims/shared/kit';
import { readPalette } from '../sims/shared/canvas';
import { infoOf, WHITE } from '../sims/shared/brain/regions';
import { BrainVolume, RANGE, type Plane } from '../sims/shared/brain/volume';
import type { Vec } from '../sims/shared/gl';
import { address } from '../sims/brain-slicer/model';
import { AXIS, centreOf, drawCut, idAt, PLANES, pointAt } from './cuts';
import { atlasInfo, lookAt } from './places';
import { AtlasStage, FOCUS, IN, OUT, STAGE_CSS, type Scene } from './stage';

/**
 * <nc-atlas-view part="amygdala" base="/atlas/">: one part of the brain in three dimensions, with arrows to
 * everything it is connected to, and three cuts through it. The list of connections is ordinary HTML inside the
 * element: every item has data-id (the other part) and data-dir (in or out).
 */
const CUT: Record<Plane, { name: string; low: string; high: string; color: string }> = {
  sagittal: { name: 'Sagittal', low: 'left', high: 'right', color: '--good' },
  coronal: { name: 'Coronal', low: 'back', high: 'front', color: '--excite' },
  horizontal: { name: 'Horizontal', low: 'down', high: 'up', color: '--ion-k' },
};

export class AtlasViewElement extends AtlasStage {
  private id0 = '';
  private base = '';
  private links: LinkItem[] = [];
  private hot: LinkItem | null = null;
  private arrows = true;
  private vol: BrainVolume | null = null;
  private at: Vec = [0, 0, 0];
  private home: Vec = [0, 0, 0];
  /** The cross appears in the 3D picture as soon as you use the cuts */
  private crossed = false;

  protected build(): void {
    this.id0 = this.getAttribute('part')!;
    this.base = this.getAttribute('base') ?? '';
    const me = atlasInfo(this.id0);
    const [turn, tilt] = lookAt(this.id0);
    this.view = [turn, tilt];
    this.html(`
      <style>
        ${STAGE_CSS}
        .main { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); gap: 1.1rem; }
        .side { min-width: 0; }
        .side .toggle { margin: 0 0 0.6rem; }
        .cuts { display: grid; grid-template-columns: minmax(0, 1.19fr) minmax(0, 0.975fr) minmax(0, 0.82fr); gap: 0.8rem; margin-top: 0.8rem; }
        .cuts figure { min-width: 0; }
        .cuts figcaption { margin: 0 0 0.25rem; font-size: 0.88em; color: var(--text); font-weight: 600; }
        .cuts figcaption i { display: inline-block; width: 0.75em; height: 0.75em; border-radius: 3px; margin-right: 0.4em; background: var(--c); vertical-align: -0.04em; }
        .cuts canvas { cursor: crosshair; }
        .cuts input { accent-color: var(--c); margin-top: 0.2rem; }
        .ends { display: flex; justify-content: space-between; font-size: 0.78em; color: var(--text-muted); }
        h3 { font-family: var(--font-display); font-size: 1.1em; margin: 1.3rem 0 0; }
        .hint { margin: 0.15rem 0 0; color: var(--text-muted); font-size: 0.92em; }
        .here { margin: 0.8rem 0 0; min-height: 4.6em; }
        .here b { font-family: var(--font-display); font-size: 1.08em; }
        .here a { color: var(--accent); font-weight: 600; }
        .here small { display: block; color: var(--text-muted); font-size: 0.85em; margin-top: 0.15rem; }
        .none { color: var(--text-muted); }
        @container (max-width: 720px) {
          .main { grid-template-columns: 1fr; }
          .cuts { grid-template-columns: minmax(0, 1.19fr) minmax(0, 1fr); }
          .cuts figure:first-child { grid-column: 1 / -1; }
        }
      </style>
      <div class="sim" part="sim">
        ${head(me.name, 'The blue part. Drag to turn the brain, click on another part to see what it is')}
        <div class="main">
          <div>${this.stageHtml(`${me.name} in the brain.`)}${this.underHtml()}</div>
          <div class="side"><label class="toggle arrows"><input type="checkbox" class="show" checked /><span>Show the connections</span></label><slot></slot></div>
        </div>
        <h3>Cut through it</h3>
        <p class="hint">The three cuts meet in one point. Click anywhere to move there, or pull the sliders.</p>
        <div class="cuts">
          ${PLANES.map(
            (p) => `<figure style="--c: var(${CUT[p].color})"><figcaption><i></i>${CUT[p].name}</figcaption>
              <canvas class="c-${p}" role="img" aria-label="${CUT[p].name} cut. Blue: ${me.name}"></canvas>
              <input type="range" class="r-${p}" min="${RANGE[p][0]}" max="${RANGE[p][1]}" step="1" aria-label="${CUT[p].name} cut: move from ${CUT[p].low} to ${CUT[p].high}" />
              <div class="ends"><span>← ${CUT[p].low}</span><span>${CUT[p].high} →</span></div></figure>`,
          ).join('')}
        </div>
        <div class="here caption" aria-live="polite">Loading…</div>
        <div class="row"><button type="button" class="back">Back to the blue part</button></div>
      </div>`);
    this.links = onLightDom(this, (item) => {
      this.hot = item;
      this.wake();
    });
    if (!this.links.length) {
      this.$('.arrows').hidden = true;
      this.arrows = false;
    }
    this.on('.show', 'change', (e) => {
      this.arrows = (e.target as HTMLInputElement).checked;
      this.wake();
    });
    for (const p of PLANES) {
      this.onRange(`r-${p}`, (v) => {
        this.at[AXIS[p]] = v;
        this.crossed = true;
        this.arrive();
      });
      const cv = this.$(`.c-${p}`) as HTMLCanvasElement;
      const go = (e: PointerEvent) => {
        if (!this.vol) return;
        this.at = pointAt(cv, p, this.at, e.clientX, e.clientY);
        this.crossed = true;
        this.arrive();
      };
      cv.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId);
        go(e);
      });
      cv.addEventListener('pointermove', (e) => {
        if (e.buttons && e.pointerType === 'mouse') go(e);
      });
    }
    this.on('.back', 'click', () => this.reset());
    void this.cutsReady();
    void this.startStage();
  }

  private async cutsReady() {
    try {
      this.vol = await BrainVolume.load();
      this.home = centreOf(this.vol, this.id0);
      this.at = [...this.home];
      this.arrive();
      this.setAttribute('cuts', '');
    } catch {
      this.$('.here').textContent = 'The cuts could not be loaded. Check your connection and reload the page.';
    }
  }

  reset(): void {
    this.at = [...this.home];
    this.crossed = false;
    const [turn, tilt] = lookAt(this.id0);
    this.wish = null;
    this.zoom = 1;
    this.turnTo(turn, tilt);
    this.arrive();
  }
  stepOnce(): void {}

  protected picked(id: string | null): void {
    if (!id || !this.vol) return;
    // Take the cross there: the cuts and the text follow
    this.at = centreOf(this.vol, id);
    this.crossed = true;
    this.arrive(id);
  }

  private arrive(said?: string) {
    if (!this.vol) return;
    for (const p of PLANES) (this.$(`.r-${p}`) as HTMLInputElement).value = String(this.at[AXIS[p]]);
    const id = said ?? idAt(this.vol, this.at);
    const me = id === this.id0;
    let t: string;
    if (!id) t = '<b>Outside the tissue.</b> Here is only fluid, or nothing at all.';
    else if (id === 'white') t = `<b>White matter.</b> ${infoOf(WHITE)!.job}`;
    else {
      const i = atlasInfo(id);
      t = `<b>${i.name}.</b> ${i.job}${me ? '' : ` <a href="${this.base}${id}/">Open its page</a>`}`;
    }
    this.$('.here').innerHTML = `${t}<small>From the middle of the brain: ${address(this.at)}</small>`;
    this.$('.back').hidden = me && !this.crossed;
    this.cuts();
    this.wake();
  }
  private cuts() {
    if (!this.vol) return;
    const pal = readPalette(this, { sagittal: '--good', coronal: '--excite', horizontal: '--ion-k', text: '--text-muted', bg: '--bg', font: '--font-body' });
    for (const p of PLANES) {
      const cv = this.$(`.c-${p}`) as HTMLCanvasElement;
      if (cv.offsetWidth) drawCut(cv, this.vol, p, this.at, this.id0, pal);
    }
  }
  private cutsFor = '';
  protected render(): void {
    // The cuts change only when the page does: another width or theme
    const key = `${this.clientWidth}/${document.documentElement.dataset.theme}/${!!this.vol}`;
    if (key !== this.cutsFor) {
      this.cutsFor = key;
      this.cuts();
    }
    super.render();
  }

  protected scene(): Scene {
    const lit = new Map<string, string>([[this.id0, FOCUS]]);
    const names = [{ id: this.id0, text: atlasInfo(this.id0).name }];
    const solid = !!lookAt(this.id0)[2] && !this.arrows;
    if (!this.arrows) return { lit, names, arrows: [], solid, cross: this.crossed ? this.at : undefined };
    for (const l of this.links) {
      if (this.hot && this.hot.id !== l.id) continue;
      if (!lit.has(l.id)) {
        lit.set(l.id, l.dir === 'in' ? IN : OUT);
        names.push({ id: l.id, text: atlasInfo(l.id).name });
      }
    }
    const arrows = this.links.map((l) => ({
      from: l.dir === 'in' ? l.id : this.id0,
      to: l.dir === 'in' ? this.id0 : l.id,
      color: l.dir === 'in' ? IN : OUT,
      strong: this.hot === l,
      faint: !!this.hot && this.hot !== l,
    }));
    return { lit, names, arrows, solid, cross: this.crossed ? this.at : undefined };
  }
}
if (!customElements.get('nc-atlas-view')) customElements.define('nc-atlas-view', AtlasViewElement);
