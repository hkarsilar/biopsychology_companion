import { SimElement } from '../shared/sim-element';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { footer, head, seg, transport } from '../shared/kit';
import { fly, frog, lily, nerves, pond, stage, type FrogPal } from './draw';
import {
  BACK, FROG, HATCH, HIND, HIT, Hunger, LEGS, LENSES, MAX_AGE, PASS, Population, activity, flyAt, outcome, stageAt, tongueAt,
  type Ancestry, type Lens, type LensId, type Outcome, type World,
} from './model';

/**
 * <nc-frog>: a frog catches a fly, and the student asks why, in five different ways. Each kind of
 * explanation opens its own view on its own time scale, with one thing to change that can break the catch.
 *
 * Attributes: preset, lens (molecules | cells | purpose | growth | evolution), present, lab-href.
 */

interface FrogPreset {
  lens: LensId | null;
  change?: boolean;
}

export const FROG_PRESETS: Record<string, FrogPreset> = {
  watch: { lens: null },
  molecules: { lens: 'molecules' },
  'no-calcium': { lens: 'molecules', change: true },
  cells: { lens: 'cells' },
  'still-fly': { lens: 'cells', change: true },
  purpose: { lens: 'purpose' },
  full: { lens: 'purpose', change: true },
  growth: { lens: 'growth' },
  tadpole: { lens: 'growth', change: true },
  evolution: { lens: 'evolution' },
  stinging: { lens: 'evolution', change: true },
};

const TICKS: [number, string][] = [
  [-3, '1 ms'],
  [0, '1 s'],
  [3.556, '1 hour'],
  [7.5, '1 year'],
  [13.5, '1 million years'],
];
const RIB = [-3.7, 15];
const rib = (log: number) => `${(((log - RIB[0]) / (RIB[1] - RIB[0])) * 100).toFixed(1)}%`;

const FROG_AT: [number, number, number] = [4.3, 4.7, 1.32];
const SEAT: [number, number] = [9.9, 5.55];
const REACH: [number, number] = [9.3, 2.75];

export class FrogElement extends SimElement {
  private lens: LensId | null = null;
  private seen = new Set<LensId>();
  private calcium = true;
  private moving = true;
  private age = 20;
  private world: Ancestry = 'food';
  private hunger = new Hunger();
  private pop = new Population();
  private evolving = 0;
  /** Seconds into the current pass of the fly */
  private t = 0;
  private clock = 0;
  private fate!: Outcome;
  private fed = false;
  private caughtCount = 0;
  private past: { e: number; ate: boolean }[] = [];
  private pastTimer = 0;
  private spikes: number[][] = [];
  private scene!: HTMLCanvasElement;
  private view!: HTMLCanvasElement;

  static get observedAttributes() {
    return ['present'];
  }
  attributeChangedCallback() {
    if (this.scene) this.render();
  }

  protected build(): void {
    this.html(`
      <style>
        .cols { display: grid; gap: var(--sim-gap); }
        @container (min-width: 800px) { .cols { grid-template-columns: 1fr 1.7fr; align-items: start; } }
        .cols > * { min-width: 0; }
        .q { font: 700 1.05em var(--font-display); margin: 0 0 0.5rem; }
        .lenses { display: grid; gap: 0.4rem; list-style: none; margin: 0; padding: 0; }
        .lenses button { width: 100%; display: grid; grid-template-columns: 1fr auto; gap: 0.1rem 0.6rem; text-align: left; justify-content: stretch; border-radius: var(--radius); padding: 0.45rem 0.75rem; white-space: normal; }
        .lenses .time { font: 400 0.76em var(--font-mono); color: var(--text-muted); align-self: center; text-align: right; }
        .lenses button[aria-pressed='true'] .time { color: var(--text); }
        .lenses .why { grid-column: 1 / -1; font-weight: 400; font-size: 0.9em; line-height: 1.4; }
        .lenses .why:empty { display: none; }
        .tally { margin: 0.6rem 0 0; font-size: 0.92em; color: var(--text-muted); }
        .tally.all { color: var(--good); font-weight: 600; }
        .stagecol { display: grid; gap: var(--sim-gap); }
        .ribbon { position: relative; height: 3.1em; margin: 0 0.5rem; font: 400 0.76em var(--font-mono); color: var(--text-muted); }
        .ribbon .axis { position: absolute; left: 0; right: 0; top: 0.7em; height: 2px; background: var(--border-strong); }
        .ribbon .band { position: absolute; top: 0.2em; height: 1em; border-radius: 1em; background: var(--border-strong); opacity: 0.55; transition: background 0.3s; }
        .ribbon .band.on { background: var(--accent); opacity: 1; }
        .ribbon .tick { position: absolute; top: 1.5em; transform: translateX(-50%); white-space: nowrap; }
        .ribbon .tick:last-child { transform: translateX(-82%); }
        .ribbon .tick:last-child::before { left: 82%; }
        .ribbon .tick::before { content: ''; position: absolute; left: 50%; top: -0.75em; height: 0.55em; width: 1px; background: var(--border-strong); }
        @container (max-width: 560px) { canvas.view { aspect-ratio: 16 / 9 !important; } }
        .blind { margin: 0; font-size: 0.95em; }
        .blind b { font-weight: 700; }
        .verdict { min-height: 2.9em; margin: 0; }
        .panel { border: 1px solid var(--border); border-radius: var(--radius); padding: 0.7rem 0.85rem; display: grid; gap: 0.6rem; }
        .panel h4 { margin: 0; font: 700 1.02em var(--font-display); }
        .panel .row { margin: 0; }
        .panel .slider { margin: 0; }
      </style>
      <div class="sim" part="sim">
        ${head('The frog and the fly', 'One catch, five kinds of answer', transport({ step: 'Step', reset: 'Start again' }))}
        <div class="cols">
          <div>
            <p class="q" id="frog-q">Why did the frog catch the fly?</p>
            <ol class="lenses" aria-labelledby="frog-q">
              ${LENSES.map((l) => `<li><button type="button" data-lens="${l.id}" aria-pressed="false"><span>${l.name}</span><span class="time">${l.time}</span><span class="why"></span></button></li>`).join('')}
            </ol>
            <p class="tally" aria-live="polite"></p>
          </div>
          <div class="stagecol">
            <figure><canvas class="scene" style="aspect-ratio: 2 / 1" role="img"></canvas></figure>
            <p class="caption verdict" style="margin: 0"></p>
            <div class="ribbon" aria-hidden="true">
              <div class="axis"></div>
              ${LENSES.map((l) => `<div class="band" data-band="${l.id}" style="left:${rib(l.span[0])};width:calc(${rib(l.span[1])} - ${rib(l.span[0])})"></div>`).join('')}
              ${TICKS.map(([x, s]) => `<span class="tick" style="left:${rib(x)}">${s}</span>`).join('')}
            </div>
            <div class="panel" hidden>
              <h4 class="p-title"></h4>
              <figure><canvas class="view" style="aspect-ratio: 16 / 6" role="img"></canvas></figure>
              <div class="ctl" data-for="molecules">${seg('calcium', 'Calcium in the tongue muscle', [['yes', 'With calcium'], ['no', 'Without calcium']])}</div>
              <div class="ctl" data-for="cells">${seg('moving', 'What the fly does', [['yes', 'The fly moves'], ['no', 'The fly sits still']])}</div>
              <div class="ctl row" data-for="purpose"><button class="feed" type="button">Give the frog a big meal</button><span class="note tight p-energy"></span></div>
              <div class="ctl slider" data-for="growth"><label for="frog-age">Age of the animal</label><input id="frog-age" class="age" type="range" min="0" max="${MAX_AGE}" step="1" /><output class="o-age" for="frog-age"></output></div>
              <div class="ctl row" data-for="evolution">${seg('world', 'The world of the ancestors', [['food', 'Small moving things are food'], ['sting', 'Small moving things sting']])}<button class="gens" type="button">Next 10 generations</button></div>
              <p class="blind"></p>
            </div>
          </div>
        </div>
        ${footer([
          ['Space', 'play or pause'],
          ['S', 'step'],
          ['1', 'to'],
          ['5', 'choose a kind of answer'],
        ])}
      </div>`);
    this.scene = this.$('.scene') as HTMLCanvasElement;
    this.view = this.$('.view') as HTMLCanvasElement;
    const r = rng(11);
    // Spike times for four stations: [start, end, rate]
    this.spikes = [
      [2.0, 3.3, 24],
      [2.45, 3.2, 26],
      [2.8, 3.4, 34],
    ].map(([a, b, rate]) => {
      const out: number[] = [];
      for (let t = a + 0.02; t < b; t += (0.5 + r()) / rate) out.push(t);
      return out;
    });
    const p = FROG_PRESETS[this.getAttribute('preset') ?? ''] ?? FROG_PRESETS.watch;
    const l = this.getAttribute('lens') as LensId;
    this.load(LENSES.some((x) => x.id === l) ? { lens: l } : p);
    this.wire();
    if (!this.reducedMotion) this.play();
    else this.t = 3.1;
    this.sync();
  }

  /** Apply a named preset, e.g. from a "Try this" button in a lesson. */
  applyPreset(name: string): void {
    const p = FROG_PRESETS[name];
    if (!p) return;
    this.load(p);
    this.sync();
    if (!this.reducedMotion) this.play();
    this.render();
  }

  private load(p: FrogPreset) {
    this.calcium = true;
    this.moving = true;
    this.age = 20;
    this.world = 'food';
    this.hunger = new Hunger();
    this.past = [];
    this.pop = new Population();
    for (let i = 0; i < 40; i++) this.pop.next('food');
    this.evolving = 0;
    this.t = 0;
    this.lens = p.lens;
    if (p.lens) this.seen.add(p.lens);
    if (p.change) {
      if (p.lens === 'molecules') this.calcium = false;
      if (p.lens === 'cells') this.moving = false;
      if (p.lens === 'purpose') this.hunger.eat(1);
      if (p.lens === 'growth') this.age = 5;
      if (p.lens === 'evolution') this.newWorld('sting');
    }
    this.begin();
  }

  /** Start a new line of ancestors from a mixed population and let it run for 40 generations. */
  private newWorld(w: Ancestry) {
    this.world = w;
    this.pop = new Population();
    this.evolving = 40;
    if (this.reducedMotion) this.finishEvolving();
  }

  private finishEvolving() {
    while (this.evolving > 0) {
      this.pop.next(this.world);
      this.evolving--;
    }
  }

  private state(): World {
    return { lens: this.lens, calcium: this.calcium, moving: this.moving, hungry: this.hunger.hungry, age: this.age, tendency: this.pop.mean };
  }

  /** A new fly comes in; what will happen to it is settled now. */
  private begin() {
    this.fate = outcome(this.state());
    this.fed = false;
  }

  // ---------- Contract ----------

  protected tick(dt: number): void {
    this.clock += dt;
    const before = this.t;
    this.t += dt;
    // While the fly has not been decided on, a change by the student still counts.
    if (before < 2) this.fate = outcome(this.state());
    if (this.lens === 'purpose') {
      this.hunger.live(dt);
      this.pastTimer += dt;
      if (this.pastTimer > 0.2) {
        this.pastTimer = 0;
        this.past.push({ e: this.hunger.energy, ate: false });
        if (this.past.length > 240) this.past.shift();
      }
      if (this.fate.tongue && !this.fed && this.t > BACK) {
        this.fed = true;
        this.hunger.eat();
        this.past.push({ e: this.hunger.energy, ate: true });
        this.syncState();
      }
    }
    if (this.evolving > 0) {
      const n = Math.max(1, Math.round(dt * 14));
      for (let i = 0; i < n && this.evolving > 0; i++) {
        this.pop.next(this.world);
        this.evolving--;
      }
      this.syncState();
    }
    if (before < BACK && this.t >= BACK) {
      if (this.fate.tongue) this.caughtCount++;
      this.syncState();
    }
    if (this.t >= PASS) {
      this.t = 0;
      this.begin();
      this.syncState();
    }
  }

  stepOnce(): void {
    // Small steps around the strike, larger ones elsewhere
    this.tick(this.t > 1.9 && this.t < 3.9 ? 0.08 : 0.3);
  }

  reset(): void {
    this.seen.clear();
    this.caughtCount = 0;
    this.load({ lens: null });
    this.sync();
  }

  // ---------- Controls ----------

  private choose(id: LensId | null) {
    if (this.lens === id) id = null;
    this.load({ lens: id });
    this.sync();
    if (!this.playing) this.t = 3.1;
    const l = LENSES.find((x) => x.id === id);
    if (l) this.announce(`${l.name}. ${l.because}`, true);
    this.render();
  }

  private wire() {
    const keys: Record<string, () => void> = {};
    LENSES.forEach((l, i) => (keys[String(i + 1)] = () => this.choose(l.id)));
    this.wireTransport(keys);
    this.root.querySelectorAll<HTMLButtonElement>('[data-lens]').forEach((b) => b.addEventListener('click', () => this.choose(b.dataset.lens as LensId)));
    const change = (fn: () => void) => {
      fn();
      this.t = this.playing ? 0 : 3.1;
      this.begin();
      this.sync();
      this.render();
      this.announce(this.fate.verdict, true);
    };
    this.onRadio('calcium', (v) => change(() => (this.calcium = v === 'yes')));
    this.onRadio('moving', (v) => change(() => (this.moving = v === 'yes')));
    this.onRadio('world', (v) => change(() => this.newWorld(v as Ancestry)));
    this.on('.feed', 'click', () => change(() => this.hunger.eat(1)));
    this.on('.gens', 'click', () => change(() => {
      this.evolving = 10;
      this.finishEvolving();
    }));
    this.onRange('age', (v) => change(() => (this.age = v)));
    this.on('.png', 'click', () => this.savePng(this.lens ? [this.scene, this.view] : [this.scene], 'Why did the frog catch the fly?', 'frog-and-fly.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ lens: this.lens }));
  }

  private get lensInfo(): Lens | undefined {
    return LENSES.find((l) => l.id === this.lens);
  }

  private sync() {
    const l = this.lensInfo;
    LENSES.forEach((x) => {
      const b = this.$(`[data-lens="${x.id}"]`);
      b.setAttribute('aria-pressed', String(x.id === this.lens));
      this.text(`[data-lens="${x.id}"] .why`, this.seen.has(x.id) ? x.because : '');
      this.$(`[data-band="${x.id}"]`).classList.toggle('on', x.id === this.lens);
    });
    const n = this.seen.size;
    this.$('.tally').classList.toggle('all', n === 5);
    this.text(
      '.tally',
      n === 0 ? 'Watch the frog first. Then choose a kind of answer.' : n < 5 ? `${n} of 5 answers found. Try the others: does any of them make another one wrong?` : 'Five answers, all of them true, and none of them makes another one wrong.',
    );
    this.$('.panel').hidden = !l;
    if (l) {
      this.text('.p-title', { molecules: 'Inside the tongue muscle', cells: 'From eye to tongue', purpose: 'The energy in its body', growth: 'The life of one frog', evolution: 'Eighty frogs in every generation' }[l.id]);
      this.$('.blind').innerHTML = `<b>What this answer leaves open:</b> ${l.blind}`;
      this.root.querySelectorAll<HTMLElement>('.ctl').forEach((c) => (c.hidden = c.dataset.for !== l.id));
      this.setRadio('calcium', this.calcium ? 'yes' : 'no');
      this.setRadio('moving', this.moving ? 'yes' : 'no');
      this.setRadio('world', this.world);
      const names = { egg: 'egg', tadpole: 'tadpole', 'hind-legs': 'tadpole with hind legs', froglet: 'froglet with a tail', frog: 'young frog' };
      this.setRange('age', this.age, `${this.age} weeks: ${names[stageAt(this.age)]}`);
      (this.$('.age') as HTMLInputElement).setAttribute('aria-valuetext', `${this.age} weeks, ${names[stageAt(this.age)]}`);
    }
    this.syncState();
  }

  private syncState() {
    const o = this.fate;
    const done = this.t >= BACK;
    const start = this.lens ? '' : 'A fly comes past. ';
    this.text('.verdict', !o.tongue ? o.verdict : done ? 'Caught. The frog swallows the fly, and pushes it down with its eyes.' : `${start}The real strike takes less than a tenth of a second. Here it is slowed down about five times.`);
    if (this.lens === 'purpose') this.text('.p-energy', this.hunger.hungry ? 'The frog is hungry.' : 'The frog is not hungry.');
    this.scene.setAttribute('aria-label', `A frog on a lily pad and a fly. ${o.verdict}`);
    this.view.setAttribute('aria-label', this.describe());
  }

  private describe(): string {
    const o = this.fate;
    switch (this.lens) {
      case 'molecules':
        return this.calcium ? 'Two kinds of protein filaments. When calcium arrives, myosin heads pull the actin filaments inwards and the muscle gets shorter.' : 'Two kinds of protein filaments. No calcium arrives, the myosin heads cannot hold on, and the muscle stays long.';
      case 'cells':
        return o.eye ? 'Spikes over time in three groups of cells: first the eye, then the brain, then the motor neurons of the tongue.' : 'Three groups of cells over time. Apart from a few stray spikes they are silent.';
      case 'purpose':
        return `A graph of the energy in the body. It falls slowly and jumps up with every fly. Now ${Math.round(this.hunger.energy * 100)} percent.`;
      case 'growth':
        return `Five stages in a row, from egg to frog. The animal is now ${this.age} weeks old.`;
      case 'evolution':
        return `The tendency of eighty frogs to snap at small moving things, after ${this.pop.generation} generations. The average is ${Math.round(this.pop.mean * 100)} percent.`;
      default:
        return '';
    }
  }

  // ---------- Drawing ----------

  protected render(): void {
    if (!this.scene) return;
    const p = readPalette(this, { bg: '--bg', surface: '--surface-3', line: '--border-strong', text: '--text', muted: '--text-muted', accent: '--accent', warn: '--warn', excite: '--excite', inhibit: '--inhibit', good: '--good', bad: '--bad', membrane: '--membrane' }) as FrogPal;
    this.drawScene(p);
    if (this.lens) this.drawView(p);
  }

  private drawScene(p: FrogPal) {
    const { w, h } = fitCanvas(this.scene);
    const ctx = this.scene.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.scale(w / 16, w / 16);
    pond(ctx, this.clock, p);
    const o = this.fate;
    const t = this.t;
    const young = this.lens === 'growth' && this.age < FROG;
    const f = flyAt(t, this.lens !== 'cells' || this.moving, o.tongue, SEAT, REACH);
    lily(ctx, 4.4, 6.05, 2.7);
    lily(ctx, 10.4, 5.95, 1.35);
    if (young) {
      const st = stageAt(this.age);
      const swim = st === 'egg' ? 0 : Math.sin(this.clock * 0.5) * 1.2;
      stage(ctx, 7.4 + swim, 6.95, 1.15, st, this.clock, p);
    } else {
      const tongue = tongueAt(t, o);
      const [x, y, s] = FROG_AT;
      const size = this.lens === 'growth' ? 0.72 + 0.28 * Math.min(1, (this.age - FROG) / 6) : 1;
      const act = activity(t, o);
      const breathe = 0.02 * Math.sin(this.clock * 2.2);
      frog(ctx, x, y + (1 - size) * 1.25 + breathe, s * size, {
        mouth: o.tongue && t > 2.92 && t < BACK + 0.12 ? Math.min(1, (t - 2.92) / 0.1) * Math.min(1, (BACK + 0.12 - t) / 0.12) : 0,
        tongue,
        target: [REACH[0], REACH[1]],
        gulp: o.tongue ? Math.max(0, Math.sin(((t - 4.05) / 0.9) * Math.PI)) * (t > 4.05 && t < 4.95 ? 1 : 0) : 0,
        look: f.visible ? [f.x, f.y] : [x + 6, y - 1],
      });
      if (this.lens === 'cells') nerves(ctx, x, y + breathe, s, act, p);
      if (this.lens === 'molecules') {
        // Where in the frog we are looking
        const [mx, my] = [x + 0.98 * s, y - 0.24 * s];
        ctx.strokeStyle = p.warn;
        ctx.lineWidth = 0.07;
        ctx.setLineDash([0.2, 0.12]);
        ctx.beginPath();
        ctx.arc(mx, my, 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // The fly rides home on the tongue
      if (o.tongue && t >= HIT && t < BACK) {
        const [bx, by] = [x + 1.25 * s, y + 0.05 * s];
        fly(ctx, bx + (REACH[0] - bx) * tongue, by + (REACH[1] - by) * tongue, 0.36, this.clock, false, p);
      }
    }
    if (f.visible) fly(ctx, f.x, f.y, 0.36, this.clock, this.lens !== 'cells' || this.moving, p);
    ctx.restore();
  }

  private drawView(p: FrogPal) {
    const { w, h } = fitCanvas(this.view);
    const ctx = this.view.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const css = getComputedStyle(this);
    const px = Math.max(11, Math.min(15, w * 0.021));
    const label = (s: string, x: number, y: number, o: { align?: CanvasTextAlign; colour?: string; bold?: boolean } = {}) => {
      ctx.font = `${o.bold ? 700 : 400} ${px}px ${css.getPropertyValue('--font-body')}`;
      ctx.textAlign = o.align ?? 'left';
      ctx.fillStyle = o.colour ?? p.muted;
      ctx.fillText(s, x, y);
      ctx.textAlign = 'left';
    };
    switch (this.lens) {
      case 'molecules':
        return this.drawMuscle(ctx, w, h, px, label, p);
      case 'cells':
        return this.drawSpikes(ctx, w, h, px, label, p);
      case 'purpose':
        return this.drawEnergy(ctx, w, h, px, label, p);
      case 'growth':
        return this.drawGrowth(ctx, w, h, px, label, p);
      case 'evolution':
        return this.drawEvolution(ctx, w, h, px, label, p);
    }
  }

  /** One unit of a muscle fibre: thick myosin between thin actin filaments that slide inwards. */
  private drawMuscle(ctx: CanvasRenderingContext2D, w: number, h: number, px: number, label: Label, p: FrogPal) {
    const o = this.fate;
    const act = activity(this.t, { ...o, tongue: true }).muscle;
    const pull = o.tongue ? act : 0;
    const cx = w / 2;
    const cy = h * 0.52;
    const half = w * (0.4 - 0.085 * pull);
    const rows = [-0.24, 0, 0.24].map((r) => cy + r * h);
    ctx.lineCap = 'round';
    // Z lines
    ctx.strokeStyle = p.muted;
    ctx.lineWidth = Math.max(3, w * 0.008);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) ctx.lineTo(cx + s * half + (i % 2 ? 4 : -4), cy - h * 0.34 + (h * 0.68 * i) / 8);
      ctx.stroke();
    }
    // Actin
    const len = w * 0.27;
    ctx.strokeStyle = p.good;
    ctx.lineWidth = Math.max(2.5, h * 0.022);
    const gap = h * 0.12;
    for (const y of [rows[0] - gap * 0.9, rows[0] + gap, rows[1] + gap, rows[2] + gap * 0.9]) {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * half, y);
        ctx.lineTo(cx + s * (half - len), y);
        ctx.stroke();
      }
    }
    // Myosin with heads that hold on and swing
    const thick = w * 0.22;
    for (const y of rows) {
      ctx.strokeStyle = p.excite;
      ctx.lineWidth = Math.max(5, h * 0.045);
      ctx.beginPath();
      ctx.moveTo(cx - thick, y);
      ctx.lineTo(cx + thick, y);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, h * 0.012);
      for (let i = 0; i < 6; i++) {
        for (const s of [-1, 1]) {
          for (const v of [-1, 1]) {
            const x = cx + s * (thick * (0.3 + 0.13 * i));
            const swing = pull > 0.03 ? Math.sin(this.t * 26 + i) * 0.5 - 0.35 : 0.45;
            const reach = pull > 0.03 ? gap * 0.78 : gap * 0.45;
            const hx = x + s * swing * h * 0.045;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(hx, y + v * reach);
            ctx.stroke();
            ctx.fillStyle = p.excite;
            ctx.beginPath();
            ctx.arc(hx, y + v * reach, Math.max(2, h * 0.014), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    // Calcium
    const r = rng(9);
    const flood = Math.min(1, Math.max(0, (this.t - 2.8) / 0.25)) * (this.t < 3.6 ? 1 : Math.max(0, 1 - (this.t - 3.6) / 0.4));
    if (this.calcium && flood > 0) {
      const ca = css2(this, '--ion-ca');
      for (let i = 0; i < 34; i++) {
        const x = cx + (r() * 2 - 1) * half * 0.92;
        const y0 = r() < 0.5 ? h * 0.06 : h * 0.98;
        const y1 = cy + (r() * 2 - 1) * h * 0.32;
        const y = y0 + (y1 - y0) * flood + Math.sin(this.clock * 6 + i) * 2;
        ctx.fillStyle = withAlpha(ca, 0.95);
        const s = Math.max(2.5, h * 0.018);
        ctx.beginPath();
        ctx.moveTo(x, y - s);
        ctx.lineTo(x + s, y);
        ctx.lineTo(x, y + s);
        ctx.lineTo(x - s, y);
        ctx.fill();
      }
    }
    label('actin', cx - half + 10, h * 0.13, { colour: p.good, bold: true });
    label('myosin', cx, h * 0.13, { colour: p.excite, bold: true, align: 'center' });
    label(this.calcium ? 'calcium ◆' : 'no calcium', cx + half - 10, h * 0.13, { colour: this.calcium ? css2(this, '--ion-ca') : p.bad, bold: true, align: 'right' });
    label(`length of the muscle: ${Math.round(100 - 22 * pull)}%`, cx, h - px * 0.7, { align: 'center', colour: p.text });
  }

  private drawSpikes(ctx: CanvasRenderingContext2D, w: number, h: number, px: number, label: Label, p: FrogPal) {
    const o = this.fate;
    const rows = [
      { name: 'Eye', what: 'cells for small moving things', on: o.eye },
      { name: 'Brain', what: 'tectum: where is it?', on: o.brain },
      { name: 'Brainstem', what: 'motor neurons of the tongue', on: o.motor },
    ];
    const x0 = 14;
    const x1 = w - 14;
    const [t0, t1] = [1.2, 4];
    const X = (t: number) => x0 + ((x1 - x0) * (t - t0)) / (t1 - t0);
    const rowH = (h - px * 1.8) / 3;
    const stray = rng(4);
    rows.forEach((r, i) => {
      const top = i * rowH + px * 1.5;
      label(r.name, x0, top, { colour: p.text, bold: true });
      const nameW = ctx.measureText(r.name).width;
      label(r.what, x0 + nameW + 8, top);
      const base = top + rowH * 0.62;
      ctx.strokeStyle = p.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, base);
      ctx.lineTo(x1, base);
      ctx.stroke();
      ctx.strokeStyle = r.on ? p.excite : p.muted;
      ctx.lineWidth = Math.max(1.5, w * 0.003);
      const times = r.on ? this.spikes[i] : [1.5 + stray() * 0.8, 2.6 + stray() * 0.9];
      for (const t of times) {
        if (t > this.t) continue;
        ctx.beginPath();
        ctx.moveTo(X(t), base);
        ctx.lineTo(X(t), base - rowH * 0.42);
        ctx.stroke();
      }
    });
    if (this.t > t0 && this.t < t1) {
      ctx.strokeStyle = withAlpha(p.accent, 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(this.t), px * 1.7);
      ctx.lineTo(X(this.t), h - px * 1.4);
      ctx.stroke();
    }
    label('time →', x1, h - px * 0.5, { align: 'right' });
    if (o.tongue) {
      const a = X(3);
      ctx.fillStyle = withAlpha(p.good, 0.25);
      if (this.t > 3) ctx.fillRect(a, h - px * 1.35, X(Math.min(this.t, BACK)) - a, px * 1.1);
      if (this.t > 3.2) label('tongue out', a + 4, h - px * 0.5, { colour: p.text });
    }
  }

  private drawEnergy(ctx: CanvasRenderingContext2D, w: number, h: number, px: number, label: Label, p: FrogPal) {
    const x0 = 14;
    const x1 = w - 14;
    const y0 = h - px * 1.2;
    const y1 = px * 1.2;
    const Y = (e: number) => y0 + (y1 - y0) * e;
    ctx.fillStyle = withAlpha(p.excite, 0.1);
    ctx.fillRect(x0, Y(0.5), x1 - x0, y0 - Y(0.5));
    ctx.fillStyle = withAlpha(p.good, 0.1);
    ctx.fillRect(x0, y1, x1 - x0, Y(0.8) - y1);
    label('full: flies may pass', x0 + 8, y1 + px * 1.3, { colour: p.good });
    label('hungry: look for food', x0 + 8, y0 - px * 0.7, { colour: p.excite });
    const N = 240;
    const step = (x1 - x0 - 24) / N;
    const pts = [...this.past, { e: this.hunger.energy, ate: false }];
    const start = x0 + Math.max(0, N - pts.length) * 0;
    ctx.strokeStyle = p.text;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((q, i) => ctx.lineTo(start + i * step, Y(q.e)));
    ctx.stroke();
    pts.forEach((q, i) => {
      if (q.ate) fly(ctx, start + i * step, Y(q.e) - px * 0.9, px * 0.5, 0, false, p);
    });
    const e = pts[pts.length - 1];
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(start + (pts.length - 1) * step, Y(e.e), 6, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawGrowth(ctx: CanvasRenderingContext2D, w: number, h: number, px: number, label: Label, p: FrogPal) {
    const stops: [number, 'egg' | 'tadpole' | 'hind-legs' | 'froglet' | 'frog', string][] = [
      [0, 'egg', 'egg'],
      [HATCH, 'tadpole', 'eats plants'],
      [HIND, 'hind-legs', 'legs grow'],
      [LEGS, 'froglet', 'tail shrinks'],
      [FROG, 'frog', 'tongue, eats flies'],
    ];
    const now = stageAt(this.age);
    const colW = w / 5;
    stops.forEach(([from, id, text], i) => {
      const cx = colW * (i + 0.5);
      const on = id === now;
      if (on) {
        ctx.fillStyle = withAlpha(p.accent, 0.18);
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(colW * i + 5, 6, colW - 10, h - 12, 10);
        ctx.fill();
        ctx.stroke();
      }
      ctx.save();
      ctx.globalAlpha = on ? 1 : 0.6;
      const s = Math.min(colW * 0.42, h * 0.32);
      ctx.translate(cx, h * 0.45);
      ctx.scale(s, s);
      stage(ctx, id === 'egg' ? 0 : id === 'frog' ? 0 : 0.2, id === 'frog' ? 0.05 : 0, id === 'frog' ? 0.95 : 0.8, id, on ? this.clock : 0, p);
      ctx.restore();
      label(`week ${from}`, cx, px * 1.7, { align: 'center', colour: on ? p.text : p.muted });
      const lines = text.split(', ');
      lines.forEach((s2, k) => label(s2, cx, h - px * (0.95 + 1.2 * (lines.length - 1 - k)), { align: 'center', colour: on ? p.text : p.muted, bold: on }));
    });
  }

  private drawEvolution(ctx: CanvasRenderingContext2D, w: number, h: number, px: number, label: Label, p: FrogPal) {
    // Left: every frog is a dot. Right: the average over the generations.
    const split = w * 0.56;
    const base = h - px * 2.6;
    const x0 = 16;
    const x1 = split - 16;
    const bins = 22;
    const count = new Array(bins).fill(0);
    const bw = (x1 - x0) / bins;
    const binOf = (t: number) => Math.min(bins - 1, Math.floor(t * bins));
    const tallest = Math.max(...Array.from({ length: bins }, (_, b) => this.pop.traits.filter((t) => binOf(t) === b).length));
    const dot = Math.min(bw * 0.45, (base - px * 2.4) / (2 * Math.max(14, tallest)));
    ctx.fillStyle = withAlpha(p.accent, 0.95);
    for (const t of [...this.pop.traits].sort((a, b) => a - b)) {
      const b = binOf(t);
      const k = count[b]++;
      ctx.beginPath();
      ctx.arc(x0 + (b + 0.5) * bw, base - dot - k * dot * 2, dot * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = p.line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, base);
    ctx.lineTo(x1, base);
    ctx.stroke();
    label('never snaps', x0, base + px * 1.4);
    label('always snaps', x1, base + px * 1.4, { align: 'right' });
    label('one dot = one frog', x0, px * 1.5);
    // History
    const gx0 = split + 14;
    const gx1 = w - 16;
    const top = px * 2.4;
    const hist = this.pop.history;
    const span = Math.max(40, hist.length - 1);
    label(`generation ${this.pop.generation}`, gx1, px * 1.5, { align: 'right', colour: p.text, bold: true });
    ctx.strokeStyle = p.line;
    ctx.beginPath();
    ctx.moveTo(gx0, top);
    ctx.lineTo(gx0, base);
    ctx.lineTo(gx1, base);
    ctx.stroke();
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    hist.forEach((m, i) => ctx.lineTo(gx0 + ((gx1 - gx0) * i) / span, base + (top - base) * m));
    ctx.stroke();
    label(w < 520 ? 'average' : 'average, over the generations', gx1, base + px * 1.4, { align: 'right' });
  }
}

type Label = (s: string, x: number, y: number, o?: { align?: CanvasTextAlign; colour?: string; bold?: boolean }) => void;

function css2(el: Element, name: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim();
}

if (!customElements.get('nc-frog')) customElements.define('nc-frog', FrogElement);
