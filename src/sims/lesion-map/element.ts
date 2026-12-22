import { SimElement } from '../shared/sim-element';
import { footer, head, seg, toggle } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { BrainPicture } from '../shared/brain/picture';
import { PLAIN } from '../shared/brain/palette';
import { area, LIMIT, mapOf, mmBetween, peak, Ward, type Grid, type Patient, type Way } from './model';

/**
 * <nc-lesion-map>: collect stroke patients until their lesions tell where a hidden function sits.
 *
 * Attributes: preset, n (patients), way (overlap | compare), place (0 to 5), present, lab-href.
 */

export const MAP_PRESETS: Record<string, { n?: number; way?: Way; place?: number; pull?: number }> = {
  start: {},
  ten: { n: 10 },
  many: { n: 200 },
  trap: { n: 300, way: 'overlap', place: 5, pull: 2 },
  fair: { n: 300, way: 'compare', place: 5, pull: 2 },
};
/** Hidden places, in mm: x is always the left side */
const PLACES: { at: [number, number]; what: string }[] = [
  { at: [-60, 36], what: 'telling left from right' },
  { at: [44, 26], what: 'planning a dinner for six' },
  { at: [-6, 44], what: 'tapping a rhythm' },
  { at: [-30, -12], what: 'naming tools' },
  { at: [58, 2], what: 'waiting your turn' },
  { at: [-40, 50], what: 'throwing darts' },
];

export class LesionMapElement extends SimElement {
  private pic: BrainPicture | null = null;
  private g: Grid | null = null;
  private ward: Ward | null = null;
  private place = 0;
  private seed = Math.floor(Math.random() * 1e6);
  private list: Patient[] = [];
  private way: Way = 'compare';
  private guess = -1;
  private shown = false;
  private map: Float32Array | null = null;
  private want: { n: number } | null = null;
  private todo = 0;
  private pull = 1;

  protected build(): void {
    this.html(`
      <style>
        .bar { display: flex; flex-wrap: wrap; gap: 0.6rem 1.4rem; align-items: end; margin-bottom: 0.7rem; } .bar span.l { display: block; font-size: 0.85em; color: var(--text-muted); margin-bottom: 0.2rem; }
        .main { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); gap: 0.9rem; align-items: start; }
        .c-map { aspect-ratio: 1.25; cursor: crosshair; } .c-scores { aspect-ratio: 0.72; }
        .add { flex-wrap: wrap; margin: 0.7rem 0 0; } .say { min-height: 6em; margin-top: 0.7rem; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 640px) { .main { grid-template-columns: 1fr; } .c-scores { aspect-ratio: 1.6; } }
      </style>
      <div class="sim" part="sim">
        ${head('Where does it live?', 'Every patient brings a stroke and a test score. Put them together and find the place.', '<button class="reset" type="button" aria-label="New hidden place" title="New hidden place">↺</button>')}
        <div class="bar"><div><span class="l">What do you draw on the map?</span>${seg('way', 'What do you draw on the map', [['overlap', 'Lesions of patients who fail'], ['compare', 'Fail against pass']])}</div>${toggle('truth', 'Show the hidden place')}</div>
        <p class="wait">Loading the brain…</p>
        <div class="main" hidden>
          <figure><canvas class="c-map" tabindex="0" role="application" aria-label="The left side of the brain with the lesion map. Click where you think the function is."></canvas><figcaption class="cap"></figcaption></figure>
          <figure><canvas class="c-scores" role="img" aria-label="The scores of all patients"></canvas><figcaption>One dot per patient. Below the line, the patient fails.</figcaption></figure>
        </div>
        <div class="row add"><button type="button" class="a1 primary">Next patient</button><button type="button" class="a10">10 more</button><button type="button" class="a50">50 more</button></div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['N', 'next patient'], ['R', 'new hidden place']])}
      </div>`);
    this.on('.reset', 'click', () => this.reset());
    this.onRadio('way', (v) => {
      this.way = v as Way;
      this.sync();
    });
    this.on('.truth', 'change', (e) => {
      this.shown = (e.target as HTMLInputElement).checked;
      this.sync();
    });
    for (const n of [1, 10, 50]) this.on(`.a${n}`, 'click', () => this.more(n));
    const cv = this.$('.c-map') as HTMLCanvasElement;
    cv.addEventListener('pointerdown', (e) => {
      const g = this.g;
      if (!g || this.list.length < 3) return;
      const r = cv.getBoundingClientRect();
      const b = this.box(r.width, r.height);
      const x = Math.floor(((e.clientX - r.left - b.x) / b.w) * g.w);
      const y = Math.floor(((e.clientY - r.top - b.y) / b.h) * g.h);
      if (x < 0 || y < 0 || x >= g.w || y >= g.h || !g.land[y * g.w + x]) return;
      this.guess = y * g.w + x;
      this.sync();
    });
    this.addEventListener('keydown', (e) => {
      if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && !e.altKey) this.more(1);
    });
    this.on('.png', 'click', () => this.savePng([cv, this.$('.c-scores') as HTMLCanvasElement], 'Where does it live?', 'lesion-map.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ n: this.list.length, way: this.way, place: this.place }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('n') || this.hasAttribute('way') || this.hasAttribute('place')) {
      this.way = this.getAttribute('way') === 'overlap' ? 'overlap' : 'compare';
      this.begin(this.numAttr('place', 0, PLACES.length - 1, this.place), this.numAttr('n', 0, 400, 0));
    }
    void BrainPicture.load('lateral').then(
      (p) => {
        this.pic = p;
        const w = 96;
        const h = Math.round(w / p.aspect);
        const land = new Uint8Array(w * h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const q = Math.floor(((y + 0.5) / h) * p.h) * p.w + Math.floor(((x + 0.5) / w) * p.w);
            // Only the cortex: codes below 64
            if (p.codes[q] && p.codes[q] < 64) land[y * w + x] = p.arteries[q];
          }
        this.g = { w, h, land, mm: 192 / w };
        this.$('.wait').hidden = true;
        this.$('.main').hidden = false;
        this.begin(this.place, this.want?.n ?? 0);
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = MAP_PRESETS[name] ?? MAP_PRESETS.start;
    this.way = p.way ?? 'compare';
    this.pull = p.pull ?? 1;
    // The same patients in both, so that only the map changes
    if (p.pull) this.seed = 45;
    this.shown = false;
    this.begin(p.place ?? Math.floor(Math.random() * PLACES.length), p.n ?? 0);
  }
  reset(): void {
    this.shown = false;
    this.pull = 1;
    this.begin((this.place + 1 + Math.floor(Math.random() * (PLACES.length - 1))) % PLACES.length, 0);
  }
  stepOnce(): void {
    this.more(1);
  }

  private cellAt(y: number, z: number): number {
    const [u, v] = this.pic!.place([-60, y, z]);
    const g = this.g!;
    return Math.min(g.h - 1, Math.floor(v * g.h)) * g.w + Math.min(g.w - 1, Math.floor(u * g.w));
  }
  private begin(place: number, n: number) {
    this.pause();
    this.place = place;
    this.list = [];
    this.guess = -1;
    this.todo = 0;
    this.want = { n };
    if (!this.g) return;
    this.ward = new Ward(this.g, this.cellAt(...PLACES[place].at), this.cellAt(8, 0), ++this.seed, this.pull);
    if (n) this.more(n);
    this.sync();
  }
  private more(n: number) {
    if (!this.ward) return;
    if (this.reducedMotion || n === 1) {
      for (let i = 0; i < n; i++) this.list.push(this.ward.next());
      this.sync();
    } else {
      this.todo = Math.min(400, this.todo + n);
      this.play();
    }
  }
  protected tick(): void {
    const k = Math.max(1, Math.ceil(this.todo / 25));
    for (let i = 0; i < k && this.todo > 0; i++, this.todo--) this.list.push(this.ward!.next());
    if (this.todo <= 0) this.pause();
    this.sync();
  }

  private sync() {
    const g = this.g;
    this.setRadio('way', this.way);
    this.setChecked('truth', this.shown);
    if (!g || !this.ward) return;
    this.map = mapOf(g, this.list, this.way);
    const n = this.list.length;
    const bad = this.list.filter((p) => p.score < LIMIT).length;
    const last = this.list[n - 1];
    const what = PLACES[this.place].what;
    const cap = this.way === 'overlap' ? `Yellow: many of the ${bad} patients who fail have a lesion here.` : 'Yellow: patients with a lesion here do much worse than all the others. At least three patients on both sides.';
    this.text('.cap', n && n < 10 ? 'Red: the lesion of a patient who fails. Blue: of one who passes. The latest one is the brightest.' : n ? cap : 'The left side of the brain, forehead on the left.');
    let s: string;
    const miss = this.guess < 0 ? 0 : Math.round(mmBetween(g, this.guess, this.ward.target));
    if (this.guess >= 0) {
      s =
        miss <= 12
          ? `<strong>Found, with ${n} patients.</strong> Your guess is ${miss} mm from the middle of the place for ${what}. Press ↺ for a new one, and try with fewer patients.`
          : `<strong>${miss} mm away.</strong> ${this.shown ? '' : 'Add more patients, or change what you draw on the map, and click again.'} ${this.way === 'overlap' ? 'Remember that this map shows where strokes are common as well.' : ''}`;
    } else if (!n) s = `<strong>Somewhere on this side sits the ability for ${what}.</strong> Nobody knows where. Call the first patient.`;
    else if (this.playing) s = `${n} patients…`;
    else if (n < 10) s = `<strong>Patient ${n}: ${last.score} of 100 points for ${what}${last.score < LIMIT ? '. This patient fails' : ''}.</strong> One lesion is much larger than the place that you are looking for. So one patient proves little.`;
    else if (this.shown) {
      const off = Math.round(mmBetween(g, peak(g, this.map), this.ward.target));
      s = `<strong>${n} patients, ${bad} of them fail.</strong> The strongest point of the map is ${off} mm from the middle of the real place. ${this.way === 'overlap' ? 'This map cannot tell “needed for the task” from “often hit by a stroke”.' : ''}`;
    } else s = `<strong>${n} patients, ${bad} of them fail.</strong> Where is the place for ${what}? Click on the map.`;
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  private box(w: number, h: number) {
    const a = this.pic?.aspect ?? 1.2;
    const bw = Math.min(w, h * a) * 0.97;
    return { x: (w - bw) / 2, y: (h - bw / a) / 2, w: bw, h: bw / a };
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', accent: '--accent', font: '--font-body' });
    const g = this.g;
    if (!g || !this.pic || this.$('.main').hidden) return;
    const cv = this.$('.c-map') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const b = this.box(w, h);
    this.pic.paint(PLAIN, () => null, 'plain');
    this.pic.draw(ctx, b.x, b.y, b.w);
    const m = this.map;
    const n = this.list.length;
    const few = n > 0 && n < 10;
    if (m && !few) {
      let top = 0;
      for (const v of m) top = Math.max(top, v);
      const full = this.way === 'overlap' ? Math.max(3, top) : Math.max(3.5, top);
      const c = document.createElement('canvas');
      [c.width, c.height] = [g.w, g.h];
      const x = c.getContext('2d')!;
      const im = x.createImageData(g.w, g.h);
      for (let q = 0; q < m.length; q++) {
        const k = Math.min(1, m[q] / full);
        if (k < 0.12) continue;
        const [r, gr, bl] = heat(k);
        im.data.set([r, gr, bl, 90 + 150 * k], q * 4);
      }
      x.putImageData(im, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(c, b.x, b.y, b.w, b.h);
    }
    const cell = b.w / g.w;
    const X = (q: number) => b.x + ((q % g.w) + 0.5) * cell;
    const Y = (q: number) => b.y + (Math.floor(q / g.w) + 0.5) * cell;
    // The first patients one by one
    if (few) {
      const c = document.createElement('canvas');
      [c.width, c.height] = [g.w, g.h];
      const x = c.getContext('2d')!;
      this.list.forEach((p, i) => {
        x.fillStyle = withAlpha(p.score < LIMIT ? '#ff6b5e' : '#6fb7ff', i === n - 1 ? 0.8 : 0.25);
        for (const q of p.cells) x.fillRect(q % g.w, Math.floor(q / g.w), 1, 1);
      });
      ctx.drawImage(c, b.x, b.y, b.w, b.h);
    }
    if (this.shown || (this.guess >= 0 && mmBetween(g, this.guess, this.ward!.target) <= 12)) {
      const t = this.ward!.target;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(X(t), Y(t), (Math.sqrt(area(g, t).length / Math.PI) + 0.5) * cell, 0, 7);
      ctx.stroke();
      ctx.strokeStyle = '#1b2233';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (this.guess >= 0) {
      const [x, y] = [X(this.guess), Y(this.guess)];
      for (const [c, lw] of [['#1b2233', 6], ['#ffffff', 2.5]] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(x - 9, y);
        ctx.lineTo(x + 9, y);
        ctx.moveTo(x, y - 9);
        ctx.lineTo(x, y + 9);
        ctx.stroke();
      }
    }
    this.scores(pal);
  }
  private scores(pal: Record<string, string>) {
    const cv = this.$('.c-scores') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const [l, r, t, b] = [30, 8, 24, 12];
    const Y = (v: number) => h - b - (v / 100) * (h - t - b);
    ctx.font = `500 11px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    for (const v of [0, 50, 100]) ctx.fillText(String(v), l - 5, Y(v));
    ctx.textAlign = 'left';
    ctx.fillText('points', 6, 11);
    ctx.strokeStyle = pal.muted;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(l, Y(LIMIT));
    ctx.lineTo(w - r, Y(LIMIT));
    ctx.stroke();
    ctx.setLineDash([]);
    const show = this.list.slice(-160);
    show.forEach((p, i) => {
      const x = l + 8 + ((w - l - r - 16) * (show.length < 20 ? (i + 0.5) / 20 : (i + 0.5) / show.length));
      ctx.fillStyle = p.score < LIMIT ? '#e5594b' : '#4b96dd';
      ctx.beginPath();
      ctx.arc(x, Y(p.score), show.length < 40 ? 4 : 2.6, 0, 7);
      ctx.fill();
    });
  }
}
/** Dark violet over red to yellow */
function heat(k: number): [number, number, number] {
  const S: [number, number, number][] = [[70, 20, 110], [170, 35, 95], [235, 95, 45], [255, 214, 60]];
  const x = k * 3;
  const i = Math.min(2, Math.floor(x));
  return S[i].map((v, j) => v + (S[i + 1][j] - v) * (x - i)) as [number, number, number];
}

if (!customElements.get('nc-lesion-map')) customElements.define('nc-lesion-map', LesionMapElement);
