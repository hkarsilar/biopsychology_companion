import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { smooth, type XY } from '../shared/animal';
import { BrainVolume, WINDOW } from '../shared/brain/volume';
import { bend, frontView, pushed, sideView, SKULL, WATER, type Front, type Side, type Swell } from './pictures';
import { BLOCKS, clock, fresh, pass, pressure, state, swell, type Block, type Csf } from './model';

/**
 * <nc-csf-plumbing>: the fluid of the brain. Block a passage, watch what swells, and place a shunt.
 *
 * Attributes: preset, block (monro | aqueduct | exits | uptake), present, lab-href.
 */

export const CSF_PRESETS: Record<string, { block?: Block; hours?: number; shunt?: boolean }> = {
  start: {},
  aqueduct: { block: 'aqueduct' },
  monro: { block: 'monro' },
  exits: { block: 'exits' },
  uptake: { block: 'uptake' },
  shunt: { block: 'aqueduct', hours: 7, shunt: true },
};

const B = `rgb(${WATER.join(',')})`;
/** The way of the fluid in the picture from the side, as (y, z) in mm. */
const WAYS: { flow: (c: Csf) => number; pts: XY[]; n: number }[] = [
  { flow: (c) => c.flow.monroR + c.flow.monroL, n: 6, pts: [[-38, 12], [-22, 21], [-4, 21], [4, 13], [0, 5], [-9, 1]] },
  { flow: (c) => c.flow.aqueduct, n: 5, pts: [[-9, 1], [-22, 0], [-31, -7], [-37, -17], [-43, -28]] },
  { flow: (c) => c.flow.exits * 0.6, n: 14, pts: [[-43, -28], [-47, -40], [-51, -52]] },
  { flow: (c) => c.flow.exits * 0.3, n: 14, pts: [[-31, -68], [-21, -57], [-11, -41]] },
  { flow: (c) => c.flow.exits * 0.1, n: 5, pts: [[-43, -28], [-47, -42], [-51, -56], [-55, -78]] },
];
/** Two ways run on in the thin layer around the brain, from one direction to another (degrees from the middle). */
const ROUND: Record<number, [number, number]> = { 2: [-124, -262], 3: [-52, 86] };
const DOORS: Record<Block, XY> = { monro: [4, 10], aqueduct: [-35, -14], exits: [-49, -45], uptake: [-15, 75] };

export class CsfPlumbingElement extends SimElement {
  private c: Csf = fresh();
  private side: Side | null = null;
  private front: Front | null = null;
  private ways: XY[][] = [];
  private speed = 60;
  private drift = [0, 0, 0, 0, 0];
  private shuntDrift = 0;

  protected build(): void {
    this.html(`
      <style>
        .two { display: grid; grid-template-columns: 1.16fr 1fr; gap: 0.8rem; }
        .c-side { aspect-ratio: 206 / 176; cursor: pointer; } .c-front { aspect-ratio: 178 / 176; }
        figcaption { margin: 0 0 0.3rem; }
        .doors { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin-bottom: 0.8rem; }
        .doors span { font-size: 0.9em; color: var(--text-muted); }
        .doors button { min-height: 2.2rem; padding: 0.2rem 0.75rem; font-weight: 500; }
        .doors button[aria-pressed='true'] { background: color-mix(in srgb, var(--bad) 22%, transparent); border-color: var(--bad); font-weight: 700; }
        .meters { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 0.8rem 1.5rem; margin: var(--sim-gap) 0; }
        .m-name { display: flex; justify-content: space-between; font-size: 0.88em; color: var(--text-muted); }
        .m-name output { font-family: var(--font-mono); color: var(--text); }
        .gauge { position: relative; height: 1rem; border-radius: 99px; margin-top: 0.3rem; background: linear-gradient(90deg, var(--good) 0 25%, var(--warn) 32% 42%, var(--bad) 66%); }
        .gauge i { position: absolute; top: -0.25rem; width: 0.5rem; height: 1.5rem; margin-left: -0.25rem; background: var(--text); border: 2px solid var(--surface); border-radius: 4px; }
        .box { display: flex; height: 1rem; border-radius: 99px; overflow: hidden; margin-top: 0.3rem; background: var(--surface-3); }
        .box i { display: block; } .box .in { background: ${B}; } .box .out { background: color-mix(in srgb, ${B} 45%, var(--surface)); }
        .say { min-height: 5.2em; margin: 0; }
        .say[data-l='2'], .say[data-l='3'] { border-left-color: var(--bad); } .say[data-l='1'] { border-left-color: var(--warn); }
        .wait { padding: 3rem 1rem; text-align: center; color: var(--text-muted); }
        @container (max-width: 620px) { .two { grid-template-columns: 1fr; } }
      </style>
      <div class="sim" part="sim">
        ${head('The plumbing of the brain', 'Half a litre of new fluid every day', transport({ speeds: [[60, '1 hour per second'], [20, '20 minutes per second'], [180, '3 hours per second']] }))}
        <div class="doors" role="group" aria-label="Block a passage"><span>Block:</span>${BLOCKS.map((b) => `<button type="button" data-b="${b.id}" aria-pressed="false" title="${b.name}">${b.short}</button>`).join('')}</div>
        <p class="wait">Loading the brain…</p>
        <div class="two" hidden>
          <figure><figcaption>From the side, cut in the middle. The nose is on the left.</figcaption><canvas class="c-side" role="img" aria-label="The brain cut in the middle, with ventricles and flowing fluid"></canvas></figure>
          <figure><figcaption>A coronal cut through the middle, seen from behind</figcaption><canvas class="c-front" role="img" aria-label="A coronal cut with the two lateral ventricles and the third ventricle"></canvas></figure>
        </div>
        <div class="meters">
          <div><div class="m-name"><span>Pressure in the skull</span><output class="p"></output></div><div class="gauge"><i></i></div></div>
          <div><div class="m-name"><span>Fluid inside + around the brain</span><output class="v"></output></div><div class="box"><i class="in"></i><i class="out"></i></div></div>
        </div>
        <p class="caption say" aria-live="polite"></p>
        ${toggle('shunt', 'Place a shunt', 'A thin tube with a valve, from the right lateral ventricle to the belly')}
        ${footer([['space', 'play or pause'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.on('.speed', 'change', (e) => (this.speed = Number((e.target as HTMLSelectElement).value)));
    this.root.querySelectorAll<HTMLButtonElement>('.doors button').forEach((b) => b.addEventListener('click', () => this.flip(b.dataset.b as Block)));
    this.on('.shunt', 'change', (e) => {
      this.c.shunt = (e.target as HTMLInputElement).checked;
      if (this.c.over) this.reset();
      else if (!this.playing) this.play();
      this.sync();
    });
    this.on('.c-side', 'click', (e) => {
      const m = e as MouseEvent;
      const r = this.$('.c-side').getBoundingClientRect();
      const y = 90 - ((m.clientX - r.left) / r.width) * 206;
      const z = 94 - ((m.clientY - r.top) / r.height) * 176;
      const near = (Object.entries(DOORS) as [Block, XY][]).map(([id, p]) => [Math.hypot(p[0] - y, p[1] - z), id] as [number, Block]).sort((a, b) => a[0] - b[0])[0];
      if (near[0] < 11) this.flip(near[1]);
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-side') as HTMLCanvasElement, this.$('.c-front') as HTMLCanvasElement], `Brain fluid after ${clock(this.c.time)}`, 'csf.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ block: [...this.c.blocked][0] ?? null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const b = this.getAttribute('block') as Block;
    if (b in DOORS) this.flip(b);
    if (this.reducedMotion) this.pause();
    void this.fetch();
  }

  private async fetch() {
    try {
      const vol = await BrainVolume.load();
      this.side = sideView(vol);
      this.front = frontView(vol);
      this.ways = WAYS.map((w, i) => {
        const pts = [...w.pts];
        if (ROUND[i]) {
          const [a, b] = ROUND[i];
          const n = Math.round(Math.abs(b - a) / 8);
          for (let k = 0; k <= n; k++) pts.push(this.side!.around(a + ((b - a) * k) / n));
        }
        return smooth(pts, 6);
      });
      this.$('.wait').hidden = true;
      this.$('.two').hidden = false;
      this.render();
    } catch {
      this.$('.wait').textContent = 'The brain could not be loaded. Check your connection and reload the page.';
    }
  }

  applyPreset(name: string): void {
    const p = CSF_PRESETS[name] ?? CSF_PRESETS.start;
    this.c = fresh();
    if (p.block) this.c.blocked.add(p.block);
    if (p.hours) pass(this.c, p.hours * 60);
    this.c.shunt = !!p.shunt;
    this.play();
    this.sync();
  }
  reset(): void {
    this.applyPreset('start');
  }
  stepOnce(): void {}

  private flip(b: Block) {
    if (this.c.over) this.c = fresh();
    if (this.c.blocked.has(b)) this.c.blocked.delete(b);
    else this.c.blocked.add(b);
    if (!this.playing) this.play();
    this.sync();
  }

  protected tick(dt: number): void {
    pass(this.c, dt * this.speed);
    if (!this.reducedMotion) {
      WAYS.forEach((w, i) => (this.drift[i] += dt * 0.22 * Math.min(2.2, Math.max(-1, w.flow(this.c) / [0.26, 0.29, 0.21, 0.105, 0.035][i])) / (i > 1 && i < 4 ? 4 : w.pts.length / 5)));
      this.shuntDrift += dt * Math.min(1.5, this.c.flow.shunt * 1.6);
    }
    this.sync(false);
    if (this.c.over) this.pause();
  }

  private sync(draw = true) {
    const c = this.c;
    this.root.querySelectorAll<HTMLElement>('.doors button').forEach((b) => b.setAttribute('aria-pressed', String(c.blocked.has(b.dataset.b as Block))));
    this.setChecked('shunt', c.shunt);
    const p = pressure(c);
    this.text('.p', `${Math.round(p)} mmHg`);
    (this.$('.gauge i') as HTMLElement).style.left = `${clamp(p / 60, 0, 1) * 100}%`;
    const inside = c.v.right + c.v.left + c.v.third + c.v.fourth;
    this.text('.v', `${Math.round(inside)} + ${Math.round(c.v.outside)} ml`);
    (this.$('.box .in') as HTMLElement).style.width = `${(inside / 250) * 100}%`;
    (this.$('.box .out') as HTMLElement).style.width = `${(c.v.outside / 250) * 100}%`;
    const s = state(c);
    const say = this.$('.say');
    say.dataset.l = String(s.level);
    const b = [...c.blocked];
    const where: Record<Block, string> = {
      monro: 'Fluid is caught in the right lateral ventricle. Only this one swells, and it pushes the middle of the brain to the other side.',
      aqueduct: 'The narrowest place is shut. Everything before it swells: both lateral ventricles and the third. The fourth stays as it was.',
      exits: 'Nothing leaves the ventricles, so all four swell.',
      uptake: 'The fluid flows, but the blood does not take it up. The whole system fills, inside and outside the brain, and the pressure rises at once.',
    };
    const text = !b.length
      ? c.v.right > 14
        ? 'The way is open again, and the ventricles slowly shrink.'
        : 'New fluid is made in the ventricles, flows through the aqueduct, runs around the brain and goes into the blood. About three to four times a day, everything is new.'
      : (b.length > 1 ? 'Several passages are blocked. ' : where[b[0]]) + (c.shunt ? ' The shunt drains the fluid.' : '');
    const html = `<strong>After ${clock(c.time)}: ${s.name.toLowerCase()}.</strong> ${s.signs} ${text}`;
    if (say.innerHTML !== html) say.innerHTML = html;
    if (draw) this.render();
  }

  protected render(): void {
    if (!this.side || !this.front || this.$('.two').hidden) return;
    this.drawSide();
    this.drawFront();
  }

  private ring(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, y: number, w: number, h: number, by: number) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 2 * Math.PI;
      ctx.drawImage(img, x + Math.cos(a) * by, y + Math.sin(a) * by, w, h);
    }
    ctx.drawImage(img, x, y, w, h);
  }

  private drawSide() {
    const cv = this.$('.c-side') as HTMLCanvasElement;
    if (!cv.offsetWidth || !this.side) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', bad: '--bad', font: '--font-body', surface: '--surface' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const s = w / 206;
    const X = (y: number) => (90 - y) * s;
    const Y = (z: number) => (94 - z) * s;
    const [l, r, b, t] = WINDOW.sagittal;
    const at: [number, number, number, number] = [X(l), Y(t), Math.abs(r - l) * s, (t - b) * s];
    const c = this.c;
    this.ring(ctx, this.side.bone, ...at, 9 * s);
    this.ring(ctx, this.side.water, ...at, 4.4 * s);
    const [cx, cy] = [X(-10), Y(10)];
    const grow = 1 + 0.035 * clamp(1 - c.v.outside / 125, 0, 1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(grow, grow);
    ctx.translate(-cx, -cy);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.side.tissue, ...at);
    ctx.restore();
    const room = (id: 'lateral' | 'third' | 'fourth', k: number, alpha: number) => {
      const { mask, at: [my, mz] } = this.side!.rooms[id];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(X(my), Y(mz));
      ctx.scale(k, k);
      ctx.translate(-X(my), -Y(mz));
      ctx.drawImage(mask, ...at);
      ctx.restore();
    };
    room('lateral', Math.min(1.45, Math.pow((swell(c, 'right') + swell(c, 'left')) / 2, 0.4)), 0.42);
    room('third', Math.min(1.5, swell(c, 'third')), 0.95);
    room('fourth', Math.min(1.6, swell(c, 'fourth')), 0.95);
    // Narrow channel, drawn a little wider than it is
    ctx.strokeStyle = B;
    ctx.lineWidth = 2.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    smooth([[-22, -1], [-31, -7], [-36, -16], [-41, -24]], 6).forEach(([y, z], i) => (i ? ctx.lineTo(X(y), Y(z)) : ctx.moveTo(X(y), Y(z))));
    ctx.stroke();

    // Choroid plexus: where the fluid is made
    ctx.strokeStyle = '#d8344a';
    ctx.lineWidth = 1.7 * s;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const [y, z] = [-34 + 32 * u, 14 + 6 * Math.sin(u * Math.PI) + 1.2 * Math.sin(u * 40)];
      if (i) ctx.lineTo(X(y), Y(z));
      else ctx.moveTo(X(y), Y(z));
    }
    ctx.stroke();
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo(X(-46), Y(-33));
    ctx.lineTo(X(-50), Y(-35));
    ctx.stroke();

    // Uptake: little buds at the top
    ctx.fillStyle = '#7f94c9';
    for (const a of [100, 95, 85, 80]) {
      const [y, z] = this.side.around(a, 5.4);
      ctx.beginPath();
      ctx.arc(X(y), Y(z), 2.4 * s, 0, 7);
      ctx.fill();
    }

    // Moving drops
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1d4f8f';
    WAYS.forEach((way, i) => {
      if (Math.abs(way.flow(c)) < 0.004) return;
      const path = this.ways[i];
      for (let k = 0; k < way.n; k++) {
        const u = (((this.drift[i] + k / way.n) % 1) + 1) % 1;
        const f = u * (path.length - 1);
        const j = Math.min(path.length - 2, Math.floor(f));
        const [y, z] = [0, 1].map((d) => path[j][d] + (path[j + 1][d] - path[j][d]) * (f - j));
        ctx.lineWidth = 0.5 * s;
        ctx.globalAlpha = clamp(Math.min(u, 1 - u) * 14, 0, 1);
        ctx.beginPath();
        ctx.arc(X(y), Y(z), 1.25 * s, 0, 7);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });

    // Doors
    const size = clamp(s * 5.4, 10, 14);
    ctx.font = `600 ${size}px ${pal.font}`;
    ctx.lineJoin = 'round';
    for (const { id } of BLOCKS) {
      const [y, z] = DOORS[id];
      const shut = c.blocked.has(id);
      ctx.beginPath();
      ctx.arc(X(y), Y(z), (shut ? 4.6 : 4) * s, 0, 7);
      ctx.fillStyle = shut ? '#d43a4b' : withAlpha('#ffffff', 0.12);
      ctx.fill();
      ctx.strokeStyle = shut ? '#ffffff' : '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (shut) {
        ctx.beginPath();
        ctx.moveTo(X(y) - 2.2 * s, Y(z));
        ctx.lineTo(X(y) + 2.2 * s, Y(z));
        ctx.lineWidth = 1.5 * s;
        ctx.stroke();
      }
    }
    if (w > 430) {
      const label = (text: string, y: number, z: number, ty: number, tz: number, align: CanvasTextAlign) => {
        ctx.strokeStyle = withAlpha(pal.muted, 0.9);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(X(y), Y(z));
        ctx.lineTo(X(ty), Y(tz));
        ctx.stroke();
        ctx.textAlign = align;
        ctx.strokeStyle = pal.bg;
        ctx.lineWidth = 4;
        const dx = align === 'left' ? 4 : align === 'right' ? -4 : 0;
        ctx.strokeText(text, X(ty) + dx, Y(tz) + size * 0.35);
        ctx.fillStyle = pal.text;
        ctx.fillText(text, X(ty) + dx, Y(tz) + size * 0.35);
      };
      label('made here', -6, 19, 60, -48, 'right');
      label('aqueduct', -35, -14, 22, -58, 'right');
      label('exits', -49, -45, -12, -70, 'right');
      label('uptake into the blood', -18, 78, -48, 88, 'left');
    }
    if (c.shunt) this.tube(ctx, [[-52, 12], [-82, 40], [-98, 54], [-111, 40], [-113, -4], [-106, -40], [-88, -66], [-84, -90]], X, Y, s);
  }

  private tube(ctx: CanvasRenderingContext2D, pts: XY[], X: (x: number) => number, Y: (y: number) => number, s: number) {
    const path = smooth(pts, 10);
    for (const [color, width] of [['#1f2a3c', 4], ['#e9f0f7', 2.8]] as [string, number][]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * s;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.beginPath();
      path.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
    }
    if (this.c.flow.shunt < 0.01) return;
    ctx.fillStyle = B;
    for (let k = 0; k < 9; k++) {
      const u = (this.shuntDrift * 0.4 + k / 9) % 1;
      const [x, y] = path[Math.floor(u * (path.length - 1))];
      ctx.beginPath();
      ctx.arc(X(x), Y(y), 1.1 * s, 0, 7);
      ctx.fill();
    }
  }

  private drawFront() {
    const cv = this.$('.c-front') as HTMLCanvasElement;
    if (!cv.offsetWidth || !this.front) return;
    const { w, h } = fitCanvas(cv);
    const ctx = cv.getContext('2d')!;
    const pal = readPalette(this, { bg: '--bg', text: '--text-muted', font: '--font-body' });
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const s = w / 178;
    const X = (x: number) => w / 2 + x * s;
    const Y = (z: number) => (94 - z) * s;
    const c = this.c;
    const wide = (r: 'right' | 'left' | 'third') => Math.pow(c.v[r] / { right: 9.5, left: 9.5, third: 3 }[r], 0.62);
    const list: Swell[] = [
      { x: 8.6, z: 20, r: 5, k: Math.max(0.6, wide('right')) },
      { x: -8.6, z: 20, r: 5, k: Math.max(0.6, wide('left')) },
      { x: 0, z: 0, r: 4, k: Math.max(0.7, wide('third')) },
    ];
    const fill = 1 + 0.045 * clamp(1 - c.v.outside / 125, 0, 1);
    const oval = (more: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(X(SKULL.x), Y(SKULL.z), (SKULL.a + more) * s, (SKULL.b + more) * s, 0, 0, 7);
      ctx.fill();
    };
    oval(8.5, 'rgb(226,214,188)');
    oval(2.6, B);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(X(SKULL.x), Y(SKULL.z), (SKULL.a + 2.6) * s, (SKULL.b + 2.6) * s, 0, 0, 7);
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    const [l, r, b, t] = WINDOW.coronal;
    ctx.drawImage(bend(this.front, list, fill), X(l), Y(t), (r - l) * s, (t - b) * s);
    ctx.restore();
    if (c.shunt) {
      const [sx, sz] = pushed(9, 24, list, fill);
      this.tube(ctx, [[sx, sz], [34, 62], [50, 80], [74, 66], [84, 30], [83, -20], [74, -84]], X, Y, s);
    }
    ctx.font = `600 ${clamp(s * 5.6, 10, 14)}px ${pal.font}`;
    ctx.fillStyle = pal.text;
    ctx.textAlign = 'left';
    ctx.fillText('left', 6, h - 8);
    ctx.textAlign = 'right';
    ctx.fillText('right', w - 6, h - 8);
  }
}

if (!customElements.get('nc-csf-plumbing')) customElements.define('nc-csf-plumbing', CsfPlumbingElement);
