import { SimElement } from '../shared/sim-element';
import { footer, head, seg, transport } from '../shared/kit';
import { fitCanvas, readPalette, rng, withAlpha } from '../shared/canvas';
import { ABOUT, build, caught, route, type Cell, type Kind, type Place } from './model';

/**
 * <nc-retina-tour>: four small pieces of retina. Photons fall in from the top; watch who catches them and who passes it on.
 *
 * Attributes: preset (start | fovea | blind | octopus), place, cell, lab-href.
 */

export const RETINA_PRESETS: Record<string, Place> = { start: 'edge', edge: 'edge', fovea: 'fovea', blind: 'blind', octopus: 'octopus' };
const PLACES: [Place, string][] = [['edge', 'Away from the middle'], ['fovea', 'The fovea'], ['blind', 'Where the nerve leaves'], ['octopus', 'An octopus']];
const SAY: Record<Place, string> = {
  edge: '<strong>Upside down.</strong> The light has to pass all the other cells before it meets a receptor. Then the message goes back up, against the light. Here, many rods share one ganglion cell.',
  fovea: '<strong>The best place.</strong> The other cells are pushed aside, so the light comes straight to the cones. And every cone has a ganglion cell of its own.',
  blind: '<strong>The way out.</strong> The axons lie on the wrong side, so they must go through the retina somewhere. There is no room for receptors in this place. Light falls on nothing: the blind spot.',
  octopus: '<strong>The other way round.</strong> The receptors of an octopus look at the light, and the axons leave at the back. No hole is needed. An octopus has no blind spot. (It also has no bipolar or ganglion cells here. That work is done in its brain.)',
};
const COL: Record<Kind, string> = { ganglion: '#c9a2ff', amacrine: '#7fd6c2', bipolar: '#7cc4ff', horizontal: '#ff9f80', cone: '#ffd166', rod: '#d9dbe8', pigment: '#6b4a3a' };

interface Photon {
  x: number;
  y: number;
  to: number;
}
interface Message {
  path: number[];
  t: number;
}

export class RetinaTourElement extends SimElement {
  private place: Place = 'edge';
  private cells: Cell[] = [];
  private pick: Kind | null = null;
  private photons: Photon[] = [];
  private messages: Message[] = [];
  private next = 0;
  private r = rng(5);
  private fallen = 0;
  private missed = 0;

  protected build(): void {
    const kinds = Object.keys(ABOUT) as Kind[];
    this.html(`
      <style>
        .c-main { aspect-ratio: 1.9; } .main { margin-top: 0.8rem; } .pick { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0.8rem 0; } .pick i { display: inline-block; width: 0.75em; height: 0.75em; border-radius: 50%; margin-right: 0.4em; border: 1px solid #0006; }
        .say { min-height: 5.4em; } @container (max-width: 560px) { .c-main { aspect-ratio: 1.15; } }
      </style>
      <div class="sim" part="sim">
        ${head('A piece of retina', 'A slice, half a millimetre thick. The light comes from above, from the lens.', transport({ step: 'One photon', reset: 'Start again' }))}
        ${seg('place', 'Which piece?', PLACES)}
        <figure class="main"><canvas class="c-main" role="img"></canvas><figcaption class="cap"></figcaption></figure>
        <div class="pick" role="group" aria-label="Show one kind of cell">${kinds.map((k) => `<button type="button" class="k-${k}"><i style="background:${COL[k]}"></i>${ABOUT[k].name}</button>`).join('')}</div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['Space', 'play or pause'], ['S', 'one photon'], ['R', 'start again']])}
      </div>`);
    this.wireTransport();
    this.onRadio('place', (v) => this.go(v as Place));
    for (const k of kinds) this.on(`.k-${k}`, 'click', () => ((this.pick = this.pick === k ? null : k), this.sync()));
    this.on('.png', 'click', () => this.savePng([this.$('.c-main') as HTMLCanvasElement], 'A piece of retina', 'retina.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ place: this.place, cell: this.pick }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    const p = this.getAttribute('place') as Place;
    if (p in SAY) this.go(p);
    const c = this.getAttribute('cell') as Kind;
    if (c in ABOUT) this.pick = c;
    this.sync();
  }

  private go(p: Place) {
    this.place = p;
    this.cells = build(p);
    this.photons = [];
    this.messages = [];
    this.fallen = this.missed = 0;
    this.r = rng(5);
    if (this.pick && !this.has(this.pick)) this.pick = null;
    this.sync();
  }
  private has(k: Kind): boolean {
    return k === 'pigment' || this.cells.some((c) => c.kind === k);
  }
  applyPreset(name: string): void {
    this.pick = null;
    this.go(RETINA_PRESETS[name] ?? 'edge');
    if (!this.reducedMotion && !this.playing && this.isConnected && name !== 'start') this.play();
  }
  reset(): void {
    this.pause();
    this.pick = null;
    this.go(RETINA_PRESETS[this.getAttribute('preset') ?? 'start'] ?? 'edge');
  }
  stepOnce(): void {
    this.drop();
    // Without the clock, show the whole way at once
    for (let i = 0; i < 400 && (this.photons.length || this.messages.some((m) => m.t < 1.6)); i++) this.move(0.03);
    this.sync();
  }
  private drop() {
    const x = 0.03 + this.r() * 0.94;
    this.photons.push({ x, y: 0, to: caught(this.cells, x) });
  }
  protected tick(dt: number): void {
    this.next -= dt;
    if (this.next < 0) {
      this.next = 0.7;
      this.drop();
    }
    this.move(dt);
  }
  private move(dt: number) {
    for (const p of this.photons) p.y += dt * 0.75;
    this.photons = this.photons.filter((p) => {
      const end = p.to >= 0 ? this.cells[p.to].y + 0.02 : 0.95;
      if (p.y < end) return true;
      this.fallen++;
      if (p.to >= 0) this.messages.push({ path: route(this.cells, p.to), t: 0 });
      else this.missed++;
      this.caption();
      return false;
    });
    for (const m of this.messages) m.t += dt * 1.1;
    this.messages = this.messages.filter((m) => m.t < m.path.length + 1.4);
  }

  private caption() {
    const n = this.fallen;
    this.text('.cap', n ? `${n} photon${n > 1 ? 's' : ''}, ${n - this.missed} caught by a receptor.` : 'Press Play and follow the light down and the message back up.');
  }
  private sync() {
    this.setRadio('place', this.place);
    for (const k of Object.keys(ABOUT) as Kind[]) {
      const b = this.$(`.k-${k}`) as HTMLButtonElement;
      b.setAttribute('aria-pressed', String(this.pick === k));
      b.disabled = !this.has(k);
    }
    const s = this.pick ? `<strong>${ABOUT[this.pick].name}.</strong> ${ABOUT[this.pick].text}` : SAY[this.place];
    const el = this.$('.say');
    if (el.innerHTML !== s) el.innerHTML = s;
    this.$('.c-main').setAttribute('aria-label', `A slice of retina: ${PLACES.find(([p]) => p === this.place)![1]}. ${el.textContent}`);
    this.caption();
    this.render();
  }

  protected render(): void {
    const cv = this.$('.c-main') as HTMLCanvasElement;
    if (!cv?.offsetWidth) return;
    const pal = readPalette(this, { bg: '--bg', text: '--text', muted: '--text-muted', font: '--font-body' });
    const { w, h } = fitCanvas(cv);
    const c = cv.getContext('2d')!;
    c.fillStyle = '#101a30';
    c.fillRect(0, 0, w, h);
    const X = (x: number) => x * w;
    const Y = (y: number) => y * h;
    const u = Math.min(w / 900, h / 440);
    const oct = this.place === 'octopus';
    const blind = this.place === 'blind';
    // Tissue: a pit in the fovea, a hole where the nerve leaves
    c.fillStyle = '#1b2947';
    c.beginPath();
    c.moveTo(0, Y(0.11));
    if (this.place === 'fovea') {
      c.bezierCurveTo(X(0.24), Y(0.06), X(0.3), Y(0.58), X(0.5), Y(0.58));
      c.bezierCurveTo(X(0.7), Y(0.58), X(0.76), Y(0.06), X(1), Y(0.11));
    } else c.lineTo(X(1), Y(0.11));
    c.lineTo(X(1), h);
    c.lineTo(0, h);
    c.fill();
    c.fillStyle = COL.pigment;
    const py = oct ? 0.52 : 0.925;
    if (!oct) {
      if (blind) {
        c.fillRect(0, Y(py), X(0.34), h);
        c.fillRect(X(0.66), Y(py), w, h);
      } else c.fillRect(0, Y(py), w, h);
      c.fillStyle = withAlpha('#2a1a14', 0.6);
      for (let i = 0; i < 90; i++) {
        const x = ((i * 37) % 90) / 90;
        if (!blind || x < 0.33 || x > 0.67) c.fillRect(X(x), Y(py) + ((i * 13) % 20) * u, 3 * u, 3 * u);
      }
    }
    const fade = (k: Kind) => this.pick !== null && this.pick !== k;
    const lit = new Map<number, number>();
    for (const m of this.messages) m.path.forEach((id, i) => {
      const g = Math.max(0, 1 - Math.abs(m.t - i - 0.2) * 1.1);
      lit.set(id, Math.max(lit.get(id) ?? 0, g));
    });
    const line = (x0: number, y0: number, x1: number, y1: number, col: string, wd: number) => {
      c.strokeStyle = col;
      c.lineWidth = wd * u;
      c.beginPath();
      c.moveTo(X(x0), Y(y0));
      const my = (y0 + y1) / 2;
      c.bezierCurveTo(X(x0), Y(my), X(x1), Y(my), X(x1), Y(y1));
      c.stroke();
    };
    // Connections
    this.cells.forEach((k) => {
      for (const j of k.from) {
        const s = this.cells[j];
        const top = s.kind === 'cone' || s.kind === 'rod' ? s.y - 0.12 : s.y - 0.02;
        line(s.x, top, k.x, k.y + 0.03, withAlpha(COL[s.kind], fade(s.kind) && fade(k.kind) ? 0.18 : 0.75), 2);
      }
    });
    // Axons of the ganglion cells
    const gs = this.cells.filter((k) => k.kind === 'ganglion');
    c.lineCap = 'round';
    gs.forEach((k, i) => {
      c.strokeStyle = withAlpha(COL.ganglion, fade('ganglion') ? 0.2 : 0.85);
      c.lineWidth = 2.6 * u;
      c.beginPath();
      c.moveTo(X(k.x), Y(k.y));
      const y = 0.135 - (i % 5) * 0.004;
      if (blind) {
        const s = k.x < 0.5 ? -1 : 1;
        for (let n = 0; n < 5; n++) {
          const x0 = n === 0 ? k.x : s < 0 ? 0 : 1;
          c.moveTo(X(x0), Y(n === 0 ? k.y : 0.115 + n * 0.013));
          c.bezierCurveTo(X(0.5 + s * 0.2), Y(0.1 + n * 0.015), X(0.5 + s * (0.03 + n * 0.018)), Y(0.16), X(0.5 + s * (0.02 + n * 0.016)), Y(0.5));
          c.lineTo(X(0.5 + s * (0.02 + n * 0.016)), h);
        }
      } else {
        const side = this.place === 'fovea' && k.x < 0.5 ? -1 : 1;
        c.quadraticCurveTo(X(k.x + side * 0.01), Y(y), X(k.x + side * 0.05), Y(y));
        c.lineTo(side < 0 ? Math.min(0, X(k.x - 0.05)) : Math.max(w, X(k.x + 0.05)), Y(y));
      }
      c.stroke();
    });
    if (oct) {
      this.cells.forEach((k, i) => {
        c.strokeStyle = withAlpha(COL.rod, 0.7);
        c.lineWidth = 2 * u;
        c.beginPath();
        c.moveTo(X(k.x), Y(0.5));
        c.bezierCurveTo(X(k.x), Y(0.72), X(k.x + 0.03), Y(0.76 + (i % 4) * 0.012), X(k.x + 0.09), Y(0.78 + (i % 4) * 0.012));
        c.lineTo(Math.max(w, X(k.x + 0.09)), Y(0.78 + (i % 4) * 0.012));
        c.stroke();
      });
      c.fillStyle = COL.pigment;
      c.fillRect(0, Y(0.485), w, Y(0.05));
    }
    // Cells
    const glow = (i: number, col: string) => {
      const g = lit.get(i) ?? 0;
      c.shadowColor = '#fff3b0';
      c.shadowBlur = g * 26 * u;
      return g > 0.15 ? '#fff3b0' : col;
    };
    this.cells.forEach((k, i) => {
      const x = X(k.x);
      const y = Y(k.y);
      const a = fade(k.kind) ? 0.22 : 1;
      const col = glow(i, withAlpha(COL[k.kind], a));
      c.fillStyle = col;
      c.strokeStyle = col;
      if (k.kind === 'rod' || k.kind === 'cone') {
        const slim = this.place === 'fovea' ? 0.62 : 1;
        const rw = (k.kind === 'rod' ? 7.5 : 11) * u * slim;
        const dir = oct ? -1 : 1;
        const H = h * 0.13;
        // Cell body, then the outer part with its discs, away from the light (towards it in an octopus)
        c.beginPath();
        c.ellipse(x, y - dir * h * 0.09, rw * 0.95, h * 0.032, 0, 0, 7);
        c.fill();
        c.fillRect(x - 1.5 * u, y - dir * h * 0.07 - (dir < 0 ? h * 0.05 : 0), 3 * u, h * 0.05);
        c.beginPath();
        if (k.kind === 'rod') c.roundRect(x - rw / 2 - 1, dir > 0 ? y - h * 0.03 : y - H + h * 0.03, rw + 2, H + h * 0.02, rw / 2);
        else {
          c.moveTo(x - rw * 0.75, y - h * 0.03);
          c.lineTo(x + rw * 0.75, y - h * 0.03);
          c.lineTo(x + rw * 0.2, y + H * (slim < 1 ? 1 : 0.7));
          c.lineTo(x - rw * 0.2, y + H * (slim < 1 ? 1 : 0.7));
          c.closePath();
        }
        c.fill();
        c.shadowBlur = 0;
        c.strokeStyle = 'rgba(10, 16, 34, 0.45)';
        c.lineWidth = 1;
        for (let d = 0; d < 6; d++) {
          const yy = dir > 0 ? y + d * h * 0.017 : y - H + h * 0.045 + d * h * 0.017;
          const ww = k.kind === 'rod' ? rw / 2 : rw * (0.55 - d * 0.07);
          c.beginPath();
          c.moveTo(x - ww, yy);
          c.lineTo(x + ww, yy);
          c.stroke();
        }
      } else if (k.kind === 'horizontal' || k.kind === 'amacrine') {
        c.lineWidth = 2.4 * u;
        const span = k.kind === 'horizontal' ? 0.21 : 0.09;
        c.beginPath();
        c.moveTo(X(k.x - span), y + h * 0.028);
        c.quadraticCurveTo(x, y - h * 0.02, X(k.x + span), y + h * 0.028);
        c.stroke();
        c.beginPath();
        c.ellipse(x, y, 13 * u, 7.5 * u, 0, 0, 7);
        c.fill();
      } else {
        c.beginPath();
        const s = k.kind === 'ganglion' ? 13 : 8.5;
        const small = this.place === 'fovea' ? 0.72 : 1;
        c.ellipse(x, y, s * u * small, s * u * small * (k.kind === 'bipolar' ? 1.35 : 1), 0, 0, 7);
        c.fill();
      }
      c.shadowBlur = 0;
    });
    // Light
    c.strokeStyle = '#ffe27a';
    c.lineWidth = 3 * u;
    for (const p of this.photons) {
      c.beginPath();
      for (let i = 0; i <= 14; i++) {
        const yy = Y(p.y) - i * 3.4 * u;
        const xx = X(p.x) + Math.sin(i * 1.1 + p.y * 40) * 4 * u;
        if (i) c.lineTo(xx, yy);
        else c.moveTo(xx, yy);
      }
      c.stroke();
    }
    c.font = `600 ${Math.max(11, 13 * u)}px ${pal.font}`;
    c.textBaseline = 'top';
    c.fillStyle = '#cdd6ea';
    c.textAlign = 'left';
    c.fillText('↓ light', 10, 8);
    c.textAlign = 'right';
    if (oct) c.fillText('to the brain →', w - 10, Y(0.88));
    else if (!blind) c.fillText('to the optic nerve →', w - 10, 8);
    else {
      c.textAlign = 'center';
      c.fillText('optic nerve ↓', X(0.5), 8);
    }
  }
}

if (!customElements.get('nc-retina-tour')) customElements.define('nc-retina-tour', RetinaTourElement);
