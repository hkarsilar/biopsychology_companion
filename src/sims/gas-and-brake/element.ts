import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { drawBody, drawNervous, pose, smooth, type XY } from '../shared/animal';
import { apply, body, lungs, ORGANS, pupil, SITUATIONS, step, variability, type Body, type Drug, type EventId } from './model';

/**
 * <nc-gas-and-brake>: the autonomic nervous system of a capybara, with two pedals.
 *
 * Attributes: preset (start or one of the situations, atropine, propranolol, bare), present, lab-href.
 */

export const GAS_PRESETS: Record<string, { at: EventId; from?: EventId; drugs?: Drug[] }> = {
  start: { at: 'rest' },
  jaguar: { at: 'jaguar', from: 'rest' },
  gone: { at: 'gone', from: 'jaguar' },
  breathe: { at: 'breathe', from: 'jaguar' },
  lunch: { at: 'lunch' },
  sleep: { at: 'sleep' },
  exam: { at: 'exam' },
  bare: { at: 'rest', drugs: ['atropine', 'propranolol'] },
};
const SPAN = 40;
const P = pose(0);

/** Where the organs lie in the animal. */
const SPOT: Record<string, XY> = {
  eye: [P.eye[0], P.eye[1]],
  saliva: [0.86, 0.84],
  lungs: [0.02, 0.86],
  heart: [0.16, 0.62],
  liver: [-0.17, 0.62],
  gut: [-0.62, 0.62],
  adrenal: [-0.5, 0.95],
  bladder: [-1.12, 0.66],
  hair: [-0.75, 1.17],
};
/** Exits of the gas from the middle of the cord, and of the brake from the brainstem and the tail end. */
const GAS_LINES: Record<string, XY[]> = {
  eye: [[0.02, 1.05], [0.3, 0.92], [0.62, 0.93], SPOT.eye],
  saliva: [[0.02, 1.05], [0.3, 0.88], [0.62, 0.84], SPOT.saliva],
  lungs: [[-0.08, 1.06], [-0.05, 0.98], SPOT.lungs],
  heart: [[-0.02, 1.05], [0.12, 0.88], SPOT.heart],
  liver: [[-0.32, 1.08], [-0.25, 0.88], SPOT.liver],
  gut: [[-0.5, 1.08], [-0.66, 0.86], SPOT.gut],
  adrenal: [[-0.42, 1.08], SPOT.adrenal],
  bladder: [[-0.72, 1.05], [-0.95, 0.88], SPOT.bladder],
  hair: [[-0.6, 1.08], SPOT.hair],
};
const BRAKE_LINES: Record<string, XY[]> = {
  eye: [[0.6, 1.04], [0.75, 1.16], SPOT.eye],
  saliva: [[0.58, 1.02], [0.72, 0.94], SPOT.saliva],
  lungs: [[0.55, 1.01], [0.4, 0.78], SPOT.lungs],
  heart: [[0.55, 1.01], [0.42, 0.7], SPOT.heart],
  liver: [[0.55, 1.01], [0.4, 0.66], [0.1, 0.48], SPOT.liver],
  gut: [[0.55, 1.01], [0.4, 0.62], [-0.05, 0.42], [-0.4, 0.44], SPOT.gut],
  bladder: [[-0.82, 1.03], [-1.15, 0.92], SPOT.bladder],
};

export class GasAndBrakeElement extends SimElement {
  private b: Body = body();
  private at: EventId | 'own' = 'rest';
  private past: { t: number; rate: number; air: number }[] = [];
  private pick = '';
  private speed = 1;
  private flow = 0;
  private cat = 0;
  private shown = 0;

  protected build(): void {
    this.html(`
      <style>
        .body { aspect-ratio: 16 / 9.4; cursor: pointer; background: linear-gradient(var(--bg-glow), var(--bg)); }
        .trace { aspect-ratio: 6 / 1; min-height: 6.5rem; margin-top: 0.7rem; }
        .say { min-height: 6em; margin: var(--sim-gap) 0 0; }
        .pedals { display: grid; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); gap: 0 1.5rem; }
        .gas { accent-color: var(--excite) !important; } .brake { accent-color: var(--inhibit) !important; }
        table { width: 100%; border-collapse: collapse; margin-top: var(--sim-gap); font-size: 0.92em; }
        th { text-align: left; font-weight: 600; font-size: 0.86em; color: var(--text-muted); padding: 0.3rem 0.5rem; }
        td { padding: 0.3rem 0.5rem; border-top: 1px solid var(--border); vertical-align: middle; }
        tr[data-on] td { background: var(--accent-soft); }
        td button { background: none; border: 0; padding: 0; min-height: 1.9rem; text-align: left; justify-content: flex-start; border-radius: 4px; text-decoration: underline dotted; text-underline-offset: 3px; white-space: normal; }
        .meter { display: block; position: relative; height: 0.5rem; min-width: 5rem; border-radius: 99px; background: linear-gradient(90deg, var(--inhibit), var(--surface-3) 50%, var(--excite)); }
        .meter i { position: absolute; top: -0.2rem; width: 0.9rem; height: 0.9rem; margin-left: -0.45rem; border-radius: 50%; background: var(--text); border: 2px solid var(--surface); }
        .now { font-family: var(--font-mono); font-size: 0.86em; }
        @container (max-width: 620px) { .wide { display: none; } td, th { padding: 0.3rem 0.25rem; } .body { aspect-ratio: 5 / 4; } }
      </style>
      <div class="sim" part="sim">
        ${head('Gas and brake', 'One body, two pedals: the autonomic nervous system', transport({ speeds: [[1, 'real time'], [3, '3 × faster']] }))}
        ${seg('at', 'What happens', SITUATIONS.map((s) => [s.id, s.name]))}
        <canvas class="body" style="margin-top: 0.8rem" role="img" aria-label="A capybara with its inner organs and the nerves of the autonomic nervous system"></canvas>
        <canvas class="trace" role="img" aria-label="Heart rate during the last 40 seconds"></canvas>
        <div class="readouts"><span><b>Heart</b><span class="r-heart"></span></span><span><b>Variability</b><span class="r-var"></span></span><span><b>Adrenaline</b><span class="r-adr"></span></span></div>
        <p class="caption say" aria-live="polite"></p>
        <div class="pedals">
          ${slider('gas', 'Gas: sympathetic nervous system', 0, 100, 1)}
          ${slider('brake', 'Brake: parasympathetic nervous system', 0, 100, 1)}
          ${toggle('propranolol', 'Propranolol', 'A beta blocker: the heart no longer feels the gas')}
          ${toggle('atropine', 'Atropine', 'Blocks the brake in all organs')}
        </div>
        <table>
          <thead><tr><th>Organ</th><th class="wide">With gas</th><th class="wide">With brake</th><th>Brake or gas?</th><th>Now</th></tr></thead>
          <tbody>${ORGANS.map((o) => `<tr data-o="${o.id}"><td><button type="button">${o.name}</button></td><td class="wide">${o.gas}</td><td class="wide">${o.brake}</td><td><span class="meter" aria-hidden="true"><i></i></span></td><td class="now"></td></tr>`).join('')}</tbody>
        </table>
        ${footer([['space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.onRadio('at', (v) => this.go(v as EventId));
    for (const k of ['gas', 'brake'] as const)
      this.onRange(k, (v) => {
        this.at = 'own';
        this.b.goal[k] = v / 100;
        this.b.slow = 1.5;
        this.b.breathGoal = 13 + 12 * this.b.goal.gas;
        if (!this.playing) this.play();
        this.sync();
      });
    for (const d of ['propranolol', 'atropine'] as Drug[])
      this.on(`.${d}`, 'change', (e) => {
        if ((e.target as HTMLInputElement).checked) this.b.drugs.add(d);
        else this.b.drugs.delete(d);
        if (!this.playing) this.play();
        this.sync();
      });
    this.root.querySelectorAll<HTMLElement>('tr[data-o] button').forEach((x) =>
      x.addEventListener('click', () => {
        const id = x.closest('tr')!.dataset.o!;
        this.pick = this.pick === id ? '' : id;
        this.sync();
      }),
    );
    this.on('.body', 'click', (e) => {
      const m = e as MouseEvent;
      const r = this.$('.body').getBoundingClientRect();
      let best = 34;
      let id = '';
      for (const [k, p] of Object.entries(this.spots)) {
        const d = Math.hypot(m.clientX - r.left - p[0], m.clientY - r.top - p[1]);
        if (d < best) [best, id] = [d, k];
      }
      this.pick = id === this.pick ? '' : id;
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.body') as HTMLCanvasElement], 'Gas and brake: the autonomic nervous system', 'gas-and-brake.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.at === 'own' ? 'start' : this.at === 'rest' && this.b.drugs.size ? 'bare' : this.at }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.reducedMotion) this.pause();
  }

  applyPreset(name: string): void {
    const p = GAS_PRESETS[name] ?? GAS_PRESETS.start;
    const from = SITUATIONS.find((s) => s.id === (p.from ?? p.at))!;
    this.b = body(from, from.breath);
    (p.drugs ?? []).forEach((d) => this.b.drugs.add(d));
    this.past = [];
    this.pick = '';
    // Start with a full picture instead of an empty one.
    for (let i = 0; i < SPAN * 50; i++) this.advance(0.02);
    this.go(p.at);
    this.play();
  }

  private go(id: EventId) {
    this.at = id;
    apply(this.b, SITUATIONS.find((s) => s.id === id)!);
    if (!this.playing) this.play();
    this.sync();
  }

  private advance(dt: number) {
    step(this.b, dt);
    const last = this.past[this.past.length - 1];
    if (!last || this.b.time - last.t > 0.12) this.past.push({ t: this.b.time, rate: this.b.rate, air: lungs(this.b) });
    while (this.past.length && this.past[0].t < this.b.time - SPAN) this.past.shift();
  }

  protected tick(dt: number): void {
    const t = dt * this.speed;
    for (let left = t; left > 0; left -= 0.02) this.advance(Math.min(0.02, left));
    this.flow += t;
    const jag = this.at === 'jaguar' || this.at === 'breathe' ? 1 : 0;
    this.cat += (jag - this.cat) * Math.min(1, dt * 2);
    this.shown += dt;
    if (this.shown > 0.25) {
      this.shown = 0;
      this.numbers();
    }
  }
  stepOnce(): void {}
  reset(): void {
    this.applyPreset(this.getAttribute('preset') ?? 'start');
  }

  private numbers() {
    const b = this.b;
    this.text('.r-heart', `${Math.round(b.rate)} per minute`);
    const v = variability(b.beats);
    this.text('.r-var', v === null ? '…' : `${Math.round(v)} ms`);
    this.text('.r-adr', `${Math.round(b.adrenaline * 100)}%`);
    for (const o of ORGANS) {
      const tr = this.$(`tr[data-o="${o.id}"]`);
      (tr.querySelector('i') as HTMLElement).style.left = `${(o.level(b) * 100).toFixed(0)}%`;
      const td = tr.querySelector('.now')!;
      const w = o.now(b);
      if (td.textContent !== w) td.textContent = w;
    }
    if (this.at !== 'own') this.pedals();
  }
  private pedals() {
    this.setRange('gas', Math.round(this.b.goal.gas * 100), `${Math.round(this.b.goal.gas * 100)}%`);
    this.setRange('brake', Math.round(this.b.goal.brake * 100), `${Math.round(this.b.goal.brake * 100)}%`);
  }

  private sync() {
    this.setRadio('at', this.at);
    this.pedals();
    for (const d of ['propranolol', 'atropine'] as Drug[]) this.setChecked(d, this.b.drugs.has(d));
    this.root.querySelectorAll<HTMLElement>('tr[data-o]').forEach((tr) => tr.toggleAttribute('data-on', tr.dataset.o === this.pick));
    const o = ORGANS.find((x) => x.id === this.pick);
    const d = this.b.drugs;
    this.$('.say').innerHTML = o
      ? `<strong>${o.name}.</strong> Gas: ${o.gas}. Brake: ${o.brake}.`
      : d.size === 2
        ? '<strong>Both pedals are cut off from the heart.</strong> And it goes on beating, about 100 times per minute. The heart has its own pacemaker. The nerves only make it faster or slower.'
        : d.has('atropine')
          ? '<strong>Without the brake,</strong> even a resting heart is fast, and the variability is gone. The mouth gets dry and the pupils wide. Eye doctors use drops of this kind.'
          : d.has('propranolol')
            ? '<strong>Without the gas at the heart,</strong> the jaguar may come and the heart stays rather calm. Some musicians take beta blockers against stage fright. The fear itself is still there.'
            : this.at === 'own'
              ? '<strong>Your own feet on the pedals.</strong> Can you find two different ways to the same heart rate?'
              : SITUATIONS.find((s) => s.id === this.at)!.say;
    this.numbers();
    this.render();
  }

  private spots: Record<string, [number, number]> = {};

  protected render(): void {
    this.drawTrace();
    const cv = this.$('.body') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const pal = readPalette(this, { gas: '--excite', brake: '--inhibit', text: '--text', muted: '--text-muted', bg: '--bg', font: '--font-body', surface: '--surface' });
    const b = this.b;
    const s = Math.min(w / 2.95, h / 1.98);
    const X = (x: number) => w / 2 + (x + 0.05) * s;
    const Y = (y: number) => h - (y + 0.14) * s;
    const f = { X, Y, s };
    const moving = this.playing && !this.reducedMotion;

    // Two eyes in the dark
    if (this.cat > 0.02) {
      ctx.save();
      ctx.globalAlpha = this.cat;
      ctx.fillStyle = '#1b2418';
      ctx.beginPath();
      for (const [x, y, r] of [[-1.35, 1.3, 0.2], [-1.1, 1.42, 0.24], [-0.83, 1.32, 0.19], [-1.1, 1.22, 0.22]]) {
        ctx.moveTo(X(x) + r * s, Y(y));
        ctx.arc(X(x), Y(y), r * s, 0, 7);
      }
      ctx.fill();
      for (const dx of [-0.085, 0.085]) {
        ctx.fillStyle = '#f0c63c';
        ctx.beginPath();
        ctx.ellipse(X(-1.1 + dx), Y(1.42), 0.052 * s, 0.036 * s, dx * 2.4, 0, 7);
        ctx.fill();
        ctx.fillStyle = '#141414';
        ctx.beginPath();
        ctx.ellipse(X(-1.1 + dx), Y(1.42), 0.014 * s, 0.032 * s, 0, 0, 7);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.strokeStyle = withAlpha(pal.muted, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.05, Y(0));
    ctx.lineTo(w * 0.95, Y(0));
    ctx.stroke();

    // Hair along the back
    const up = clamp((b.gas - 0.35) / 0.55, 0, 1);
    const shiver = up > 0.8 && moving ? Math.sin(this.flow * 40) * 0.004 : 0;
    ctx.strokeStyle = '#70442f';
    ctx.lineWidth = Math.max(1.5, 0.012 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -1.28; x < 0.36; x += 0.055) {
      const r = x < -0.95 ? Math.sqrt(Math.max(0, 0.42 ** 2 - (x + 0.95) ** 2)) : x < -0.29 ? 0.42 + ((x + 0.95) / 0.66) * 0.03 : 0.45 - ((x + 0.29) / 0.54) * 0.12;
      const y = 0.74 + r - 0.01;
      const a = (1 - up) * 1.25;
      const len = 0.05 + 0.07 * up;
      ctx.moveTo(X(x + shiver), Y(y));
      ctx.lineTo(X(x + shiver - Math.sin(a) * len), Y(y + Math.cos(a) * len));
    }
    ctx.stroke();

    drawBody(ctx, P, 0, f);
    // A window into the body
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#fff3e6';
    ctx.beginPath();
    ctx.ellipse(X(-0.45), Y(0.73), 0.86 * s, 0.38 * s, 0, 0, 7);
    ctx.fill();
    ctx.restore();

    this.organs(ctx, f);
    drawNervous(ctx, P, f);

    // Nerves, with traffic on them
    const nerves = (lines: Record<string, XY[]>, level: number, color: string, speed: number, blocked: (id: string) => boolean) => {
      for (const [id, pts] of Object.entries(lines)) {
        const on = !this.pick || this.pick === id;
        const cut = blocked(id);
        const path = smooth(pts, 10);
        ctx.strokeStyle = withAlpha(color, (on ? 0.3 + 0.6 * level : 0.12) * (cut ? 0.4 : 1));
        ctx.lineWidth = 0.012 * s + 0.012 * s * level;
        ctx.setLineDash(cut ? [4, 5] : []);
        ctx.beginPath();
        path.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
        ctx.stroke();
        ctx.setLineDash([]);
        const end = path[path.length - 1];
        if (cut) {
          ctx.strokeStyle = pal.text;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          const q = 0.028 * s;
          ctx.moveTo(X(end[0]) - q, Y(end[1]) - q);
          ctx.lineTo(X(end[0]) + q, Y(end[1]) + q);
          ctx.moveTo(X(end[0]) + q, Y(end[1]) - q);
          ctx.lineTo(X(end[0]) - q, Y(end[1]) + q);
          ctx.stroke();
          continue;
        }
        if (!on) continue;
        ctx.fillStyle = color;
        const n = Math.round(level * 5);
        for (let k = 0; k < n; k++) {
          const u = ((this.reducedMotion ? 0 : this.flow * speed) + k / n + end[0]) % 1;
          const p = path[Math.floor((u < 0 ? u + 1 : u) * (path.length - 1))];
          ctx.beginPath();
          ctx.arc(X(p[0]), Y(p[1]), 0.016 * s, 0, 7);
          ctx.fill();
        }
      }
    };
    const drug = b.drugs;
    // The chain next to the cord, where the gas is spread over all organs
    ctx.strokeStyle = withAlpha(pal.gas, 0.35 + 0.6 * b.gas);
    ctx.lineWidth = 0.022 * s;
    ctx.beginPath();
    ctx.moveTo(X(-0.76), Y(1.055));
    ctx.lineTo(X(-0.3), Y(1.085));
    ctx.lineTo(X(0.05), Y(1.04));
    ctx.stroke();
    nerves(GAS_LINES, b.gas, pal.gas, 0.9, (id) => id === 'heart' && drug.has('propranolol'));
    nerves(BRAKE_LINES, b.brake, pal.brake, 0.7, () => drug.has('atropine'));

    // Big eye
    const [ex, ey, er] = [X(1.2), Y(1.52), 0.22 * s];
    ctx.strokeStyle = withAlpha(pal.muted, 0.7);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(P.eye[0]) + 3, Y(P.eye[1]) - 3);
    ctx.lineTo(ex - er * 0.7, ey + er * 0.7);
    ctx.stroke();
    ctx.fillStyle = '#f7f2ea';
    ctx.beginPath();
    ctx.arc(ex, ey, er, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.arc(ex, ey, er * 0.76, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#17100c';
    ctx.beginPath();
    ctx.arc(ex, ey, er * 0.76 * (pupil(b) / 9.2), 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffffffcc';
    ctx.beginPath();
    ctx.arc(ex - er * 0.24, ey - er * 0.26, er * 0.08, 0, 7);
    ctx.fill();

    // Labels
    const size = clamp(s * 0.058, 11, 16);
    ctx.font = `600 ${size}px ${pal.font}`;
    ctx.lineJoin = 'round';
    const label = (t: string, x: number, y: number, color: string, align: CanvasTextAlign = 'center') => {
      ctx.textAlign = align;
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 4;
      ctx.strokeText(t, X(x), Y(y));
      ctx.fillStyle = color;
      ctx.fillText(t, X(x), Y(y));
    };
    if (w > 480) {
      label('gas: from the middle of the cord', -0.3, 1.37, pal.gas);
      label('brake: from the brainstem …', 0.52, 1.44, pal.brake);
      label('… and from the tail end', -1.44, 1.2, pal.brake, 'left');
    }
    this.spots = {};
    for (const [id, p] of Object.entries(SPOT)) this.spots[id] = [X(p[0]), Y(p[1])];
    if (this.pick && this.spots[this.pick]) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(...this.spots[this.pick], 0.15 * s, 0, 7);
      ctx.stroke();
      const o = ORGANS.find((x) => x.id === this.pick)!;
      label(o.name, SPOT[this.pick][0], SPOT[this.pick][1] - 0.24, pal.text);
    }
  }

  private organs(ctx: CanvasRenderingContext2D, { X, Y, s }: { X: (x: number) => number; Y: (y: number) => number; s: number }) {
    const b = this.b;
    const still = this.reducedMotion;
    const blob = (x: number, y: number, rx: number, ry: number, color: string, edge: string, rot = 0) => {
      ctx.fillStyle = color;
      ctx.strokeStyle = edge;
      ctx.lineWidth = Math.max(1.2, 0.009 * s);
      ctx.beginPath();
      ctx.ellipse(X(x), Y(y), rx * s, ry * s, rot, 0, 7);
      ctx.fill();
      ctx.stroke();
    };
    const level = (id: string) => ORGANS.find((o) => o.id === id)!.level(b);
    // Windpipe and lungs
    const air = still ? 0.5 : lungs(b);
    ctx.strokeStyle = '#e9d9d4';
    ctx.lineWidth = (0.02 + 0.045 * level('lungs')) * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(X(1.0), Y(0.93));
    ctx.quadraticCurveTo(X(0.6), Y(0.92), X(0.15), Y(0.84));
    ctx.stroke();
    blob(0.02, 0.85, 0.21 + 0.02 * air, 0.105 + 0.022 * air, '#f0b3ac', '#a8605b', 0.1);
    // Liver
    blob(-0.17, 0.62, 0.15, 0.105, '#93433a', '#5e2620', -0.25);
    const sugar = clamp(b.sugar / 0.8, 0, 1);
    ctx.fillStyle = '#ffffff';
    for (let k = 0; k < Math.round(sugar * 6); k++) {
      const u = ((still ? 0 : this.flow * 0.35) + k / 6) % 1;
      const q = 0.022 * s;
      ctx.globalAlpha = 1 - u;
      ctx.fillRect(X(-0.17 + (k % 2 ? 1 : -1) * 0.1 * u) - q / 2, Y(0.62 + 0.17 * u) - q / 2, q, q);
    }
    ctx.globalAlpha = 1;
    // Gut: a coil with a wave running through it
    const busy = 1 - level('gut');
    const coil: XY[] = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90;
      const row = Math.floor(u * 4);
      const v = u * 4 - row;
      const dir = row % 2 ? -1 : 1;
      const wide = 0.19 - Math.abs(row - 1.5) * 0.025;
      coil.push([-0.68 + dir * wide * Math.cos(Math.PI * (1 - Math.min(1, v))) * 1, 0.75 - row * 0.085 - 0.085 * Math.max(0, (v - 0.75) * 4)]);
    }
    for (const [width, color] of [[0.075, '#9b5a52'], [0.056, '#e79b8b']] as [number, string][]) {
      ctx.strokeStyle = ctx.fillStyle = color;
      coil.forEach(([x, y], i) => {
        const squeeze = 1 + 0.3 * busy * Math.sin(i * 0.32 - (still ? 0 : this.flow * 6 * busy));
        ctx.beginPath();
        ctx.arc(X(x), Y(y), (width / 2) * squeeze * s, 0, 7);
        ctx.fill();
      });
    }
    blob(-0.4, 0.62, 0.1, 0.12 + 0.012 * busy * Math.sin(still ? 0 : this.flow * 3), '#dd8573', '#96503f', 0.4);
    // Kidney with the adrenal gland on top
    blob(-0.5, 0.89, 0.09, 0.055, '#a34b3e', '#5e2620');
    if (b.adrenaline > 0.03) {
      ctx.fillStyle = `rgba(255, 209, 102, ${0.5 * b.adrenaline})`;
      ctx.beginPath();
      ctx.arc(X(-0.5), Y(0.95), (0.06 + 0.07 * b.adrenaline) * s, 0, 7);
      ctx.fill();
    }
    blob(-0.5, 0.95, 0.05, 0.028, '#ffc94d', '#8a6420');
    // Bladder
    blob(-1.12, 0.65, 0.075, 0.08, '#f3dc83', '#9a7f2e');
    // Salivary gland and drops
    blob(0.86, 0.84, 0.055, 0.035, '#f2c6bb', '#96503f');
    const wet = 1 - level('saliva');
    ctx.fillStyle = '#7cc4ee';
    for (let k = 0; k < Math.round(wet * 4); k++) {
      const u = ((still ? 0.4 : this.flow * 0.4) + k / 4) % 1;
      ctx.globalAlpha = 1 - u;
      ctx.beginPath();
      ctx.arc(X(1.2 + 0.03 * k), Y(0.82 - 0.24 * u), 0.016 * s, 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Heart
    const kick = still ? 0 : Math.exp(-b.beat * 7) * (0.12 + 0.2 * b.gas);
    ctx.save();
    ctx.translate(X(0.16), Y(0.6));
    ctx.scale(s * 0.115 * (1 + kick), s * 0.115 * (1 + kick));
    ctx.beginPath();
    ctx.moveTo(0, 0.95);
    ctx.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.45);
    ctx.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.95);
    ctx.fillStyle = '#d8344a';
    ctx.strokeStyle = '#7c1525';
    ctx.lineWidth = 0.1;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawTrace() {
    const cv = this.$('.trace') as HTMLCanvasElement;
    if (!cv.offsetWidth) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const pal = readPalette(this, { line: '--trace', muted: '--text-muted', grid: '--grid', brake: '--inhibit', font: '--font-body', heart: '--bad' });
    const x = (t: number) => w - 8 - ((this.b.time - t) / SPAN) * (w - 48);
    const y = (r: number) => h - 20 - ((r - 40) / 160) * (h - 32);
    ctx.font = `11px ${pal.font}`;
    ctx.fillStyle = pal.muted;
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    ctx.textAlign = 'right';
    for (const r of [60, 100, 140, 180]) {
      ctx.beginPath();
      ctx.moveTo(38, y(r));
      ctx.lineTo(w - 8, y(r));
      ctx.stroke();
      ctx.fillText(String(r), 32, y(r) + 4);
    }
    // Breathing in the background
    ctx.fillStyle = withAlpha(pal.brake, 0.22);
    ctx.beginPath();
    ctx.moveTo(x(this.past[0]?.t ?? 0), h);
    for (const p of this.past) ctx.lineTo(x(p.t), h - 2 - p.air * h * 0.3);
    ctx.lineTo(x(this.b.time), h);
    ctx.fill();
    ctx.strokeStyle = pal.heart;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const t of this.b.beats) {
      if (x(t) < 40) continue;
      ctx.moveTo(x(t), h - 4);
      ctx.lineTo(x(t), h - 14);
    }
    ctx.stroke();
    ctx.strokeStyle = pal.line;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    this.past.forEach((p, i) => (i ? ctx.lineTo(x(p.t), y(p.rate)) : ctx.moveTo(x(p.t), y(p.rate))));
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.muted;
    ctx.fillText('beats per minute; red: every beat; blue: breathing', 44, 14);
  }
}

if (!customElements.get('nc-gas-and-brake')) customElements.define('nc-gas-and-brake', GasAndBrakeElement);
