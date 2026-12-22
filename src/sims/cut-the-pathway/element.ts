import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { chart, handleAt, pathway, PH, PW, ringAngle, type Look } from './draw';
import { inBlindSpot, inField, nameOf, sees, SITES, stopped, toPupils, type Side, type Site } from './model';
import { missing, SH, street, SW } from './scene';

/**
 * <nc-cut-the-pathway>: follow a light from the visual field to the cortex, cut something, and look at what is left.
 *
 * Attributes: preset (start | nerve | chiasm | tract | temporal | parietal | cortex), cuts, x, y, lab-href.
 */
interface Preset {
  cuts?: Site[];
  light?: [number, number];
}
export const PATHWAY_PRESETS: Record<string, Preset> = {
  start: { light: [-40, 8] },
  nerve: { cuts: ['nerveR'], light: [40, 10] },
  chiasm: { cuts: ['chiasm'], light: [-75, -5] },
  tract: { cuts: ['tractR'], light: [-25, 12] },
  temporal: { cuts: ['meyerL'], light: [24, 21] },
  parietal: { cuts: ['parietalR'], light: [-29, -25] },
  cortex: { cuts: ['v1R'], light: [-30, 10] },
};
type Open = 'both' | 'L' | 'R';
/** Resolution of the mask over the street: 2 for each degree */
const MW = 360;
const MH = 240;

export function look(el: Element): Look {
  const p = readPalette(el, { bg: '--bg', text: '--text', muted: '--text-muted', line: '--border-strong', surface: '--surface', bad: '--bad' });
  return { ...p, dark: document.documentElement.getAttribute('data-theme') !== 'light' };
}

export class CutThePathwayElement extends SimElement {
  private cuts = new Set<Site>();
  private light: [number, number] = [-40, 8];
  private openEyes: Open = 'both';
  private hover: Site | null = null;
  private t = 0;
  private small = 0;
  private drag: 'ring' | 'street' | null = null;
  private street: HTMLCanvasElement | null = null;
  private mask = new Float32Array(MW * MH).fill(1);
  private goal = new Float32Array(MW * MH).fill(1);
  private maskPic: HTMLCanvasElement | null = null;
  private layer: HTMLCanvasElement | null = null;
  private settled = false;
  private maskFor = '';
  private drawn = '';

  protected build(): void {
    this.html(`
      <style>
        .cols { display: grid; grid-template-columns: minmax(0, 1.22fr) minmax(0, 1fr); gap: 1rem; margin-top: 0.8rem; align-items: start; } .c-path { aspect-ratio: ${PW} / ${PH}; cursor: pointer; touch-action: pan-y; } .c-street { aspect-ratio: ${SW} / ${SH}; cursor: crosshair; touch-action: pan-y; } .charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; margin-top: 0.7rem; } .charts canvas { aspect-ratio: 184 / 124; }
        h4 { margin: 0.7rem 0 0.35rem; font-size: 0.95em; } .sites { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.4rem; } .sites button { white-space: normal; font-size: 0.82em; line-height: 1.2; min-height: 2.7rem; padding: 0.3rem 0.6rem; border-radius: 10px; grid-column: var(--n); grid-row: var(--m); } .sites button[data-id='chiasm'] { grid-row: 1 / span 2; } .say { min-height: 8.4em; margin: 0.8rem 0 0; } .say b { font-size: 1.08em; } .bar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.5rem; align-items: center; }
        @container (max-width: 760px) { .cols { grid-template-columns: minmax(0, 1fr); } .sites { grid-template-columns: repeat(2, minmax(0, 1fr)); } .sites button { grid-column: var(--m); grid-row: var(--n); } .sites button[data-id='chiasm'] { grid-row: 2; grid-column: 1 / -1; } }
      </style>
      <div class="sim" part="sim">
        ${head('Cut the pathway', 'From the street to the cortex, seen from above.', '<div class="transport"><button class="heal" type="button">Heal everything</button><button class="reset" type="button" aria-label="Start again" title="Start again">↺</button></div>')}
        <div class="cols">
          <figure><canvas class="c-path" tabindex="0" role="application"></canvas><figcaption>Drag the light along the ring. Click a circle to cut there, and click again to heal it.</figcaption></figure>
          <div>
            <div class="bar">${seg('eyes', 'Which eyes are open?', [['both', 'Both eyes open'], ['L', 'Only the left'], ['R', 'Only the right']])}</div>
            <figure style="margin-top:0.6rem"><canvas class="c-street" tabindex="0" role="application"></canvas><figcaption>What this person sees, looking straight ahead. Drag the light here too.</figcaption></figure>
            <div class="caption say" aria-live="polite"></div>
            <h4>What the eye doctor writes down</h4>
            <div class="charts" style="margin-top:0"><figure><canvas class="c-L" role="img"></canvas><figcaption>Left eye alone</figcaption></figure><figure><canvas class="c-R" role="img"></canvas><figcaption>Right eye alone</figcaption></figure></div>
          </div>
        </div>
        <h4>Cut here</h4><div class="sites">${SITES.map(({ id, name }, i) => `<button type="button" data-id="${id}" aria-pressed="false" style="--n:${id === 'chiasm' ? 2 : i < 2 ? 1 : Math.floor((i + 3) / 2)};--m:${id.endsWith('L') ? 1 : 2}">${name}</button>`).join('')}</div>
        ${footer([['←→↑↓', 'move the light'], ['E', 'change eyes'], ['H', 'heal'], ['R', 'start again']])}
      </div>`);
    this.wireTransport({
      e: () => ((this.openEyes = this.openEyes === 'both' ? 'L' : this.openEyes === 'L' ? 'R' : 'both'), this.sync()),
      h: () => (this.cuts.clear(), this.sync()),
    });
    this.onRadio('eyes', (v) => ((this.openEyes = v as Open), this.sync()));
    this.on('.heal', 'click', () => (this.cuts.clear(), this.sync()));
    this.root.querySelectorAll<HTMLButtonElement>('.sites button').forEach((b) => b.addEventListener('click', () => this.flip(b.dataset.id as Site)));
    this.on('.png', 'click', () => this.savePng([this.$('.c-path'), this.$('.c-street')] as HTMLCanvasElement[], nameOf(this.cuts).plain, 'visual-pathway.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ cuts: [...this.cuts].join('-'), x: Math.round(this.light[0]), y: Math.round(this.light[1]) }));
    this.wirePointers();
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const cuts = this.getAttribute('cuts');
    if (cuts) this.cuts = new Set(cuts.split('-').filter((s) => SITES.some((q) => q.id === s)) as Site[]);
    this.light = [this.numAttr('x', -90, 90, this.light[0]), this.numAttr('y', -65, 55, this.light[1])];
    this.sync(true);
    if (!this.reducedMotion) this.play();
  }

  private wirePointers() {
    const path = this.$('.c-path') as HTMLCanvasElement;
    const view = this.$('.c-street') as HTMLCanvasElement;
    const world = (e: PointerEvent): [number, number] => {
      const r = path.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * PW, ((e.clientY - r.top) / r.width) * PW];
    };
    const toStreet = (e: PointerEvent) => {
      const r = view.getBoundingClientRect();
      this.move(((e.clientX - r.left) / r.width) * 180 - 90, 55 - ((e.clientY - r.top) / r.height) * 120);
    };
    path.addEventListener('pointerdown', (e) => {
      const [x, y] = world(e);
      const site = handleAt(x, y);
      if (site) return this.flip(site);
      const a = ringAngle(x, y);
      if (a === null) return;
      this.drag = 'ring';
      path.setPointerCapture(e.pointerId);
      this.move(a, this.light[1]);
    });
    path.addEventListener('pointermove', (e) => {
      const [x, y] = world(e);
      if (this.drag === 'ring') {
        const a = ringAngle(x, Math.min(y, 210));
        if (a !== null) this.move(a, this.light[1]);
        return;
      }
      const site = handleAt(x, y);
      if (site !== this.hover) {
        this.hover = site;
        this.drawn = '';
        this.render();
      }
    });
    view.addEventListener('pointerdown', (e) => {
      this.drag = 'street';
      view.setPointerCapture(e.pointerId);
      toStreet(e);
    });
    view.addEventListener('pointermove', (e) => this.drag === 'street' && toStreet(e));
    for (const cv of [path, view]) {
      for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => (this.drag = null));
      cv.addEventListener('keydown', (e) => {
        const d = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key];
        if (!d) return;
        e.preventDefault();
        this.move(this.light[0] + d[0], this.light[1] + d[1]);
      });
    }
  }
  private move(x: number, y: number) {
    this.light = [clamp(x, -90, 90), clamp(y, -65, 55)];
    this.sync();
  }
  private flip(id: Site) {
    if (this.cuts.has(id)) this.cuts.delete(id);
    else this.cuts.add(id);
    this.sync();
  }
  applyPreset(name: string): void {
    const p = PATHWAY_PRESETS[name] ?? PATHWAY_PRESETS.start;
    this.cuts = new Set(p.cuts ?? []);
    this.light = p.light ?? [-40, 8];
    this.openEyes = 'both';
    this.sync();
  }
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }
  stepOnce(): void {}

  private get open(): Side[] {
    return this.openEyes === 'both' ? ['L', 'R'] : [this.openEyes];
  }

  private sync(now = false) {
    this.setRadio('eyes', this.openEyes);
    this.root.querySelectorAll<HTMLButtonElement>('.sites button').forEach((b) => b.setAttribute('aria-pressed', String(this.cuts.has(b.dataset.id as Site))));
    const key = `${this.openEyes}${[...this.cuts].sort()}`;
    if (key !== this.maskFor) {
      this.maskFor = key;
      const { open } = this;
      for (let j = 0; j < MH; j++) for (let i = 0; i < MW; i++) this.goal[j * MW + i] = open.some((e) => sees(e, i / 2 - 89.75, 54.75 - j / 2, this.cuts)) ? 1 : 0;
      this.settled = false;
    }
    if (now || this.reducedMotion || !this.playing) this.fade(1);
    this.words();
    this.drawn = '';
    this.render();
  }
  private fade(by: number) {
    if (this.settled) return;
    let far = false;
    for (let i = 0; i < this.mask.length; i++) {
      const d = this.goal[i] - this.mask[i];
      if (Math.abs(d) <= by) this.mask[i] = this.goal[i];
      else {
        this.mask[i] += Math.sign(d) * by;
        far = true;
      }
    }
    this.settled = !far;
    this.drawn = '';
  }
  private words() {
    const { cuts, open } = this;
    const [x, y] = this.light;
    const n = nameOf(cuts);
    const gone = missing(cuts, open);
    const lit = open.filter((e) => inField(e, x, y));
    const hit = open.filter((e) => sees(e, x, y, cuts));
    const pupil = open.some((e) => toPupils(e, x, y, cuts));
    const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
    const side = { L: 'left', R: 'right' };
    let s = `<b>${n.plain}.</b> ${cuts.size ? `The word for it: <em>${n.word}</em>.` : ''} `;
    if (cuts.size === 1 && cuts.has('chiasm') && this.openEyes === 'both') s += 'With both eyes open, each eye helps the other across the nose, and only the far sides are lost. Close one eye. ';
    if (gone.length === 6) s += 'Nothing in the street is seen. ';
    else if (gone.length) s += `Not seen now: ${list(gone)}. `;
    s += '<br>The light: ';
    if (!lit.length) s += open.length === 1 && Math.abs(x) > 50 ? 'the nose is in the way.' : 'too far out for these eyes.';
    else if (hit.length) {
      const h = x < 0 ? 'right' : 'left';
      s += `it is on the <strong>${x < 0 ? 'left' : 'right'}</strong>, and it arrives in the <strong>${h}</strong> half of the brain, ${hit.length === 2 ? 'from both eyes' : `from the ${side[hit[0]]} eye${open.length === 2 ? (lit.length === 1 ? ' only, because the nose hides it from the other one' : ' only') : ''}`}.`;
    } else if (lit.every((e) => inBlindSpot(e, x, y))) s += 'it lies in the blind spot.';
    else {
      const at = stopped(lit[0], x, y, cuts);
      s += `it is <strong>not seen</strong>. The eye catches it, but the signal stops at the ${at ? SITES.find((q) => q.id === at)!.name.toLowerCase() : 'cut'}.${pupil ? ' And still, the pupils get small: their branch leaves before the cut.' : ''}`;
    }
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    const where = `The light is ${Math.abs(Math.round(x))} degrees to the ${x < 0 ? 'left' : 'right'} and ${Math.abs(Math.round(y))} degrees ${y < 0 ? 'down' : 'up'}.`;
    this.$('.c-path').setAttribute('aria-label', `The eyes, the nerves and the brain from above. ${cuts.size ? `Cut: ${list([...cuts].map((q) => SITES.find((v) => v.id === q)!.name))}.` : 'Nothing is cut.'} ${where} Arrow keys move the light.`);
    this.$('.c-street').setAttribute('aria-label', `The street. ${n.plain}. ${gone.length ? `Not seen: ${list(gone)}.` : 'Everything is seen.'} ${where} Arrow keys move the light.`);
    for (const e of ['L', 'R'] as Side[]) this.$(`.c-${e}`).setAttribute('aria-label', `Field of the ${side[e]} eye alone. ${n.plain}.`);
  }

  protected tick(dt: number): void {
    this.t += dt;
    this.fade(dt * 3.5);
    const want = this.open.some((e) => toPupils(e, this.light[0], this.light[1], this.cuts)) ? 1 : 0;
    this.small += clamp(want - this.small, -dt * 2.5, dt * 2.5);
  }
  protected render(): void {
    const path = this.$('.c-path') as HTMLCanvasElement;
    if (!path.offsetWidth) return;
    const l = look(this);
    const { w } = fitCanvas(path);
    const c = path.getContext('2d')!;
    c.clearRect(0, 0, w, (w * PH) / PW + 2);
    pathway(c, w, l, { cuts: this.cuts, light: this.light, open: this.open, t: this.playing ? this.t : null, pupils: this.playing ? this.small : 0, handles: true, hover: this.hover, labels: true });

    const view = this.$('.c-street') as HTMLCanvasElement;
    const key = `${view.offsetWidth}|${l.dark}|${this.light}`;
    if (this.drawn === key) return;
    this.drawn = key;
    for (const e of ['L', 'R'] as Side[]) {
      const cv = this.$(`.c-${e}`) as HTMLCanvasElement;
      const f = fitCanvas(cv);
      const g = cv.getContext('2d')!;
      g.clearRect(0, 0, f.w, f.h);
      chart(g, f.w, f.h, l, e, this.cuts, inField(e, this.light[0], this.light[1]) ? this.light : null);
    }
    this.paintStreet(view, l);
  }
  private paintStreet(view: HTMLCanvasElement, l: Look) {
    this.street ??= street();
    this.maskPic ??= Object.assign(document.createElement('canvas'), { width: MW, height: MH });
    this.layer ??= Object.assign(document.createElement('canvas'), { width: SW, height: SH });
    const mc = this.maskPic.getContext('2d')!;
    const im = mc.createImageData(MW, MH);
    for (let i = 0; i < this.mask.length; i++) im.data[i * 4 + 3] = this.mask[i] * 255;
    mc.putImageData(im, 0, 0);
    const a = this.layer.getContext('2d')!;
    a.globalCompositeOperation = 'source-over';
    a.clearRect(0, 0, SW, SH);
    a.drawImage(this.street, 0, 0);
    a.globalCompositeOperation = 'destination-in';
    a.imageSmoothingEnabled = true;
    a.imageSmoothingQuality = 'high';
    a.drawImage(this.maskPic, 0, 0, SW, SH);
    const { w, h } = fitCanvas(view);
    const c = view.getContext('2d')!;
    c.clearRect(0, 0, w, h);
    // Nothing, not black: the paper shows through
    c.save();
    c.strokeStyle = withAlpha(l.text, 0.09);
    c.lineWidth = 1.5;
    c.beginPath();
    for (let x = -h; x < w; x += 11) {
      c.moveTo(x, h);
      c.lineTo(x + h, 0);
    }
    c.stroke();
    c.restore();
    c.drawImage(this.layer, 0, 0, w, h);
    const [x, y] = [((this.light[0] + 90) / 180) * w, ((55 - this.light[1]) / 120) * h];
    const seen = this.open.some((e) => sees(e, this.light[0], this.light[1], this.cuts));
    if (seen) {
      const g = c.createRadialGradient(x, y, 0, x, y, 17);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, 'rgba(255, 225, 100, 0.95)');
      g.addColorStop(1, 'rgba(255, 225, 100, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, 17, 0, 7);
      c.fill();
    } else {
      c.strokeStyle = l.muted;
      c.lineWidth = 1.5;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.arc(x, y, 9, 0, 7);
      c.stroke();
      c.setLineDash([]);
    }
    // Where the person looks
    const [fx, fy] = [w / 2, (h * 55) / 120];
    for (const [col, lw] of [['#10131c', 3.5], ['#ffffff', 1.5]] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      c.moveTo(fx - 6, fy);
      c.lineTo(fx + 6, fy);
      c.moveTo(fx, fy - 6);
      c.lineTo(fx, fy + 6);
      c.stroke();
    }
  }
}

if (!customElements.get('nc-cut-the-pathway')) customElements.define('nc-cut-the-pathway', CutThePathwayElement);
