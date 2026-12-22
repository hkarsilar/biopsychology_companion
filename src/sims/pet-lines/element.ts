import { SimElement } from '../shared/sim-element';
import { footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng } from '../shared/canvas';
import { BrainVolume } from '../shared/brain/volume';
import { hot, HOT_BLACK } from '../shared/hot';
import { N } from '../shared/tomo';
import { mapOf, PEOPLE, Ring, TRACERS, WIDE, type Illness, type Tracer } from './model';

/**
 * <nc-pet-lines>: radioactive tracers send out pairs of rays. From many lines, a picture grows.
 *
 * Attributes: preset, person (1 to 3), tracer (sugar | dopamine | amyloid), n (lines), present, lab-href.
 */

export const PET_PRESETS: Record<string, { person: number; tracer: Tracer; n: number }> = {
  start: { person: 1, tracer: 'sugar', n: 0 },
  few: { person: 1, tracer: 'sugar', n: 300 },
  full: { person: 1, tracer: 'sugar', n: 2000000 },
  who: { person: 0, tracer: 'sugar', n: 0 },
  hand: { person: 2, tracer: 'dopamine', n: 2000000 },
};
const FULL = 2000000;
const ILL: [Illness, string][] = [['healthy', 'Healthy for this age'], ['parkinson', 'Parkinson’s disease'], ['alzheimer', 'Alzheimer’s disease']];
const TOP: Record<Tracer, number> = { sugar: 4.1, dopamine: 19, amyloid: 4.2 };

export class PetLinesElement extends SimElement {
  private vol: BrainVolume | null = null;
  private person = 1;
  private tracer: Tracer = 'sugar';
  private ring: Ring | null = null;
  private map: Float32Array | null = null;
  private img = new Float32Array(N * N);
  private pic = document.createElement('canvas');
  private shape = document.createElement('canvas');
  private want = 0;
  private time = 0;
  private fresh = 0;
  private flash: { x: number; y: number; a: number; t: number } | null = null;
  private answers: (Illness | null)[] = [null, null, null];

  protected build(): void {
    this.html(`
      <style>
        .bar { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 0.6rem 1.4rem; margin-bottom: 0.8rem; } .bar h4 { margin: 0; font-size: 0.95em; } .bar p { margin: 0.45rem 0 0; font-size: 0.92em; color: var(--text-muted); min-height: 2.9em; }
        .main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.9rem; align-items: start; } canvas { aspect-ratio: 1; }
        .guess { margin-top: 0.9rem; } .guess p { margin: 0; font-weight: 700; } .guess button.right { border-color: var(--good); background: color-mix(in srgb, var(--good) 15%, transparent); } .guess button.wrong { border-color: var(--bad); }
        .say { min-height: 6em; margin-top: 0.8rem; } .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 560px) { .main { grid-template-columns: minmax(0, 1fr); } }
      </style>
      <div class="sim" part="sim">
        ${head('Where did it come from?', 'A radioactive tracer sits somewhere in this head. Every decay leaves one line, and no more.', transport({ step: 'One decay', reset: 'Start again' }))}
        <p class="wait">Loading the brain…</p>
        <div class="all" hidden>
          <div class="bar">
            <div><h4>Who lies in the scanner?</h4>${seg('person', 'Who lies in the scanner', PEOPLE.map((p, i) => [String(i), p.name]))}<p class="story"></p></div>
            <div><h4>What do you inject?</h4>${seg('tracer', 'Tracer', (Object.keys(TRACERS) as Tracer[]).map((k) => [k, TRACERS[k].name]))}<p class="what"></p></div>
          </div>
          <div class="main">
            <figure><canvas class="c-ring" role="img" aria-label="A ring of detectors around the head. Each decay sends two rays in opposite directions, and two detectors light up."></canvas><figcaption>Two detectors light up at the same moment. The decay happened somewhere between them.</figcaption></figure>
            <figure><canvas class="c-pic" role="img" aria-label="The picture calculated from all lines so far"></canvas><figcaption class="cap"></figcaption></figure>
          </div>
          <div class="guess"><p>What does this person have?</p><div class="row">${ILL.map(([k, t]) => `<button type="button" data-a="${k}">${t}</button>`).join('')}</div></div>
          <div class="caption say" aria-live="polite"></div>
        </div>
        ${footer([['Space', 'scan'], ['S', 'one decay'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('person', (v) => this.setup(Number(v), this.tracer, 0));
    this.onRadio('tracer', (v) => this.setup(this.person, v as Tracer, 0));
    this.root.querySelectorAll<HTMLButtonElement>('.guess button').forEach((b) =>
      b.addEventListener('click', () => {
        this.answers[this.person] = b.dataset.a as Illness;
        this.sync();
      }),
    );
    this.on('.png', 'click', () => this.savePng([this.$('.c-ring') as HTMLCanvasElement, this.$('.c-pic') as HTMLCanvasElement], `${PEOPLE[this.person].name}, ${TRACERS[this.tracer].name.toLowerCase()}`, 'pet.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ person: this.person + 1, tracer: this.tracer, n: this.ring?.count ?? 0 }));
    for (const c of [this.pic, this.shape]) c.width = c.height = N;
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (['person', 'tracer', 'n'].some((k) => this.hasAttribute(k))) {
      const t = this.getAttribute('tracer') as Tracer;
      this.setup(Math.round(this.numAttr('person', 1, 3, this.person + 1)) - 1, t in TRACERS ? t : this.tracer, this.numAttr('n', 0, FULL, this.want));
    }
    void BrainVolume.load().then(
      (v) => {
        this.vol = v;
        this.$('.wait').hidden = true;
        this.$('.all').hidden = false;
        this.setup(this.person, this.tracer, this.want);
      },
      () => this.text('.wait', 'The brain could not be loaded. Check your connection and reload the page.'),
    );
  }

  applyPreset(name: string): void {
    const p = PET_PRESETS[name] ?? PET_PRESETS.start;
    this.setup(p.person, p.tracer, p.n);
  }
  reset(): void {
    this.answers[this.person] = null;
    this.setup(this.person, this.tracer, 0);
  }

  private setup(person: number, tracer: Tracer, n: number) {
    this.pause();
    this.person = person;
    this.tracer = tracer;
    this.want = n;
    this.time = 0;
    this.flash = null;
    if (this.vol) {
      this.map = mapOf(this.vol, tracer, PEOPLE[person].has);
      this.ring = new Ring(this.map, rng(77 + person * 5));
      if (n) this.ring.add(n);
      const ctx = this.shape.getContext('2d')!;
      const im = ctx.createImageData(N, N);
      for (let j = 0, q = 0; j < N; j++)
        for (let i = 0; i < N; i++, q++) {
          const k = WIDE / N;
          const x = (N / 2 - i - 0.5) * k;
          const y = (N / 2 - j - 0.5) * k - 16;
          const t = this.vol.toneAt(x, y, 8);
          im.data[q * 4] = 150;
          im.data[q * 4 + 1] = 162;
          im.data[q * 4 + 2] = 190;
          im.data[q * 4 + 3] = t > 30 ? 60 + t * 0.25 : 0;
        }
      ctx.putImageData(im, 0, 0);
      this.draw();
    }
    this.sync();
  }
  stepOnce(): void {
    if (!this.ring) return;
    this.ring.add(1);
    const h = this.ring.last[this.ring.last.length - 1];
    this.flash = { x: h.x, y: h.y, a: h.a, t: 0 };
    this.draw();
    this.sync();
  }
  play(): void {
    if (!this.ring) return;
    if (this.ring.count >= FULL) this.setup(this.person, this.tracer, 0);
    this.time = this.ring.count ? Math.log(this.ring.count + 1) / RATE : 0;
    this.flash = null;
    super.play();
    this.sync();
  }
  protected tick(dt: number): void {
    const r = this.ring;
    if (!r) return;
    this.time += dt;
    const goal = Math.min(FULL, Math.floor(Math.exp(this.time * RATE)));
    if (goal > r.count) {
      r.add(Math.min(goal - r.count, 90000));
      this.fresh += dt;
      if (this.fresh > 0.12 || r.count < 400) {
        this.fresh = 0;
        this.draw();
      }
    }
    if (r.count >= FULL) {
      this.draw();
      this.pause();
      this.sync();
    }
  }

  private draw() {
    const r = this.ring!;
    const ctx = this.pic.getContext('2d')!;
    const im = ctx.createImageData(N, N);
    r.picture(this.img);
    const top = Math.max(TOP[this.tracer], r.count < 3000 ? 0.9 * this.img.reduce((a, b) => Math.max(a, b), 0) : 0);
    for (let q = 0; q < this.img.length; q++) {
      const c = hot(this.img[q] / top);
      im.data[q * 4] = c[0];
      im.data[q * 4 + 1] = c[1];
      im.data[q * 4 + 2] = c[2];
      im.data[q * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }

  private sync() {
    const p = PEOPLE[this.person];
    const n = this.ring?.count ?? 0;
    this.setRadio('person', String(this.person));
    this.setRadio('tracer', this.tracer);
    this.text('.story', p.story);
    this.text('.what', TRACERS[this.tracer].what);
    const a = this.answers[this.person];
    this.root.querySelectorAll<HTMLElement>('.guess button').forEach((b) => {
      b.classList.toggle('right', b.dataset.a === a && a === p.has);
      b.classList.toggle('wrong', b.dataset.a === a && a !== p.has);
    });
    let s: string;
    if (a === p.has)
      s = {
        alzheimer: '<strong>Yes, Alzheimer’s disease.</strong> The sides and the back of the brain use less sugar, on both sides. The parts for seeing and moving look normal. And the amyloid tracer lights up the whole cortex, where it should be dark.',
        healthy: '<strong>Yes, healthy.</strong> All three tracers look as they should. Forgetting a name is not a disease.',
        parkinson: '<strong>Yes, Parkinson’s disease.</strong> The sugar picture is normal. But the dopamine tracer hardly finds any endings in the putamen. The right side is worse (left in the picture), and it is the left hand that trembles.',
      }[p.has];
    else if (a) s = '<strong>That does not fit.</strong> Try another tracer, and compare with the other people.';
    else if (this.playing) s = '<strong>Scanning.</strong> No single line says where it came from. But where many lines cross, there must be a lot of tracer.';
    else if (!n) s = 'The tracer has spread in the brain. Let one decay happen, then another. Then let the scanner run.';
    else if (n < 40) s = `<strong>${n === 1 ? 'One line' : `${n} lines`}.</strong> A positron meets an electron, and both disappear. Two rays fly off in opposite directions. The scanner only learns: somewhere on this line.`;
    else if (n < 3000) s = `<strong>${n.toLocaleString('en')} lines.</strong> Something appears. Would you already say what?`;
    else if (n < FULL) s = `<strong>${n.toLocaleString('en')} lines.</strong> Keep scanning, it becomes clearer.`;
    else
      s = {
        sugar: '<strong>Sugar.</strong> Bright: grey matter, where the synapses are. Dark: white matter and ventricles. Is it the same on all sides?',
        dopamine: '<strong>Dopamine.</strong> Two bright commas: the caudate nucleus and the putamen, left and right. Are they complete?',
        amyloid: '<strong>Amyloid.</strong> White matter always shines a little. The question is whether the cortex around it is dark, as it should be.',
      }[this.tracer];
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-ring') as HTMLCanvasElement;
    if (!this.ring || !cv.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', surface: '--surface-2', text: '--text', muted: '--text-muted', line: '--border-strong', font: '--font-body' });
    const RAY = document.documentElement.dataset.theme === 'light' ? '#c26a00' : '#ffc04d';
    const r = this.ring;
    {
      const { w, h } = fitCanvas(cv);
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = pal.bg;
      ctx.fillRect(0, 0, w, h);
      const [cx, cy] = [w / 2, h / 2];
      const s = w * 0.335;
      const R = w * 0.4;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(this.shape, cx - s, cy - s, 2 * s, 2 * s);
      const DET = 60;
      const lit = new Set<number>();
      const recent = this.playing ? r.last : r.last.slice(-8);
      recent.forEach((e, i) => {
        // The line: all points with x cos a + y sin a = p
        const t = (e.a * Math.PI) / 180;
        const p = (((e.d + 0.5) / N) * 2 - 1) * (s / R);
        const half = Math.sqrt(Math.max(0, 1 - p * p));
        const ends = [1, -1].map((g) => [p * Math.cos(t) - g * half * Math.sin(t), p * Math.sin(t) + g * half * Math.cos(t)]);
        const last = i === recent.length - 1;
        const prog = last && this.flash ? 1 : 1;
        ctx.strokeStyle = RAY;
        ctx.globalAlpha = last ? 1 : 0.15 + (0.5 * i) / recent.length;
        ctx.lineWidth = last ? 2.5 : 1.3;
        ctx.beginPath();
        ctx.moveTo(cx + ends[0][0] * R * prog, cy - ends[0][1] * R * prog);
        ctx.lineTo(cx + ends[1][0] * R * prog, cy - ends[1][1] * R * prog);
        ctx.stroke();
        ctx.globalAlpha = 1;
        for (const q of ends) if (last || this.playing) lit.add(Math.round((Math.atan2(q[1], q[0]) / (2 * Math.PI)) * DET + DET) % DET);
      });
      for (let q = 0; q < DET; q++) {
        const t = (q / DET) * 2 * Math.PI;
        ctx.save();
        ctx.translate(cx + Math.cos(t) * R * 1.07, cy - Math.sin(t) * R * 1.07);
        ctx.rotate(-t);
        ctx.fillStyle = lit.has(q) ? RAY : pal.surface;
        ctx.strokeStyle = pal.line;
        ctx.lineWidth = 1;
        const bw = ((2 * Math.PI * R * 1.07) / DET) * 0.82;
        ctx.fillRect(-R * 0.055, -bw / 2, R * 0.13, bw);
        ctx.strokeRect(-R * 0.055, -bw / 2, R * 0.13, bw);
        ctx.restore();
      }
      ctx.fillStyle = pal.muted;
      ctx.font = `600 12px ${pal.font}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText('right side of the person', 10, 14);
    }
    const p = this.$('.c-pic') as HTMLCanvasElement;
    const { w, h } = fitCanvas(p);
    const ctx = p.getContext('2d')!;
    ctx.fillStyle = HOT_BLACK;
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = 'high';
    const m = w * 0.03;
    ctx.drawImage(this.pic, 0, 0, N, N, -m, -m, w + 2 * m, h + 2 * m);
    ctx.fillStyle = '#f1ecff';
    ctx.font = `600 12px ${pal.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('little', 10, h - 14);
    const lw = 90;
    for (let q = 0; q < lw; q++) {
      const c = hot(q / (lw - 1));
      ctx.fillStyle = `rgb(${c.map(Math.round).join(',')})`;
      ctx.fillRect(44 + q, h - 20, 1.5, 11);
    }
    ctx.fillStyle = '#f1ecff';
    ctx.fillText('much tracer', 44 + lw + 8, h - 14);
    this.text('.cap', `The picture from ${r.count.toLocaleString('en')} line${r.count === 1 ? '' : 's'}`);
  }
}
/** Lines grow like e^(rate × seconds) */
const RATE = 1.45;

if (!customElements.get('nc-pet-lines')) customElements.define('nc-pet-lines', PetLinesElement);
