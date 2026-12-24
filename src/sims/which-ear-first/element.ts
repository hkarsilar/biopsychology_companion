import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { cues, heard, ild, itd, say, shadow, tidy } from './model';

/**
 * <nc-which-ear-first>: a head seen from above, a sound somewhere round it, and the two
 * numbers the brain has to work with.
 *
 * Attributes: preset, deg, hz, pinna, lab-href.
 */

interface State {
  deg: number;
  hz: number;
  pinna: boolean;
}

export const EAR_PRESETS: Record<string, State> = {
  start: { deg: 30, hz: 500, pinna: false },
  low: { deg: 60, hz: 300, pinna: false },
  high: { deg: 60, hz: 6000, pinna: false },
  middle: { deg: 60, hz: 1400, pinna: false },
  behind: { deg: 150, hz: 500, pinna: false },
  pinna: { deg: 150, hz: 500, pinna: true },
};

const LO = 100;
const HI = 12000;
const COLOUR = { left: '#9a7fd0', right: '#6aa9e0', ghost: '#e0a05a' };
const toSlider = (hz: number) => Math.round((Math.log10(hz / LO) / Math.log10(HI / LO)) * 200);
const fromSlider = (v: number) => Math.round(LO * (HI / LO) ** (v / 200));
const niceHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(hz % 1000 === 0 ? 0 : 1)} kHz` : `${hz} Hz`);
const where = (deg: number) => {
  const a = tidy(deg);
  if (Math.abs(a) < 4) return 'straight ahead';
  if (Math.abs(a) > 176) return 'behind';
  return `${Math.abs(a)}° ${a > 0 ? 'right' : 'left'}${Math.abs(a) > 90 ? ', behind' : ''}`;
};

export class WhichEarFirstElement extends SimElement {
  private s: State = { ...EAR_PRESETS.start! };
  private phase = 0;

  protected build(): void {
    this.html(/* html */ `
      <style>
        .c-head { aspect-ratio: 2; }
        .c-ears { aspect-ratio: 3.4; margin-top: 0.5rem; }
        .say { min-height: 5.4em; margin-top: 0.6rem; }
        .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin-top: 0.5rem; }
        .num { font-family: var(--font-mono); border: 1px solid var(--border); border-radius: var(--radius); padding: 0.45rem 0.6rem; background: var(--surface-2); }
        .num b { display: block; font-size: 1.25em; font-weight: 600; }
        .num span { color: var(--text-muted); font-size: var(--step--1); }
        @container (max-width: 620px) { .c-head { aspect-ratio: 1.15; } .c-ears { aspect-ratio: 2.1; } }
      </style>
      <div class="sim" part="sim">
        ${head('Which ear first?', 'A sound off to one side reaches the near ear sooner, and louder. Those two numbers are all the brain gets.', transport({ reset: 'Back to the start' }))}
        <figure><canvas class="c-head" role="img" aria-label="A head seen from above with a sound somewhere around it"></canvas></figure>
        <div class="pair">
          <div class="num"><span>Reaches the right ear</span><b class="v-itd"></b></div>
          <div class="num"><span>and the right ear hears it</span><b class="v-ild"></b></div>
        </div>
        <figure><canvas class="c-ears" role="img" aria-label="The wave arriving at each ear, drawn against time"></canvas><figcaption>The same sound at the two ears, over two and a half milliseconds.</figcaption></figure>
        <div class="controls">
          <div>${slider('deg', 'Where the sound is', -180, 180, 5)}</div>
          <div>${slider('hz', 'Frequency', 0, 200, 1)}</div>
        </div>
        <div class="controls">
          <div>${seg('place', 'Put the sound', [
            ['ahead', 'Ahead'],
            ['side', 'Beside'],
            ['behind', 'Behind'],
          ])}</div>
          <div>${toggle('pinna', 'Let the folds of the ear help', 'They colour a sound from behind differently, which tells front from back')}</div>
        </div>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'back to the start']])}
      </div>`);
    this.wireTransport();
    this.onRange('deg', (v) => this.set({ deg: v }));
    this.onRange('hz', (v) => this.set({ hz: fromSlider(v) }));
    this.on('.pinna', 'change', (e) => this.set({ pinna: (e.target as HTMLInputElement).checked }));
    this.onRadio('place', (v) => this.set({ deg: v === 'ahead' ? 0 : v === 'side' ? 90 : 150 }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('deg')) this.set({ deg: Math.round(this.numAttr('deg', -180, 180, this.s.deg) / 5) * 5 });
    if (this.hasAttribute('hz')) this.set({ hz: this.numAttr('hz', LO, HI, this.s.hz) });
    if (this.hasAttribute('pinna')) this.set({ pinna: this.getAttribute('pinna') !== 'false' });
    this.play();
  }

  applyPreset(name: string): void {
    this.s = { ...(EAR_PRESETS[name] ?? EAR_PRESETS.start!) };
    this.sync();
  }

  reset(): void {
    this.applyPreset('start');
  }

  stepOnce(): void {
    this.phase = (this.phase + 0.12) % 1;
    this.render();
  }

  protected tick(dt: number): void {
    this.phase = (this.phase + dt * (this.reducedMotion ? 0 : 0.35)) % 1;
  }

  private set(p: Partial<State>): void {
    Object.assign(this.s, p);
    this.sync();
  }

  private sync(): void {
    const a = tidy(this.s.deg);
    this.setRange('deg', a, where(a));
    this.setRange('hz', toSlider(this.s.hz), niceHz(this.s.hz));
    this.setChecked('pinna', this.s.pinna);
    this.setRadio('place', Math.abs(a) < 5 ? 'ahead' : Math.abs(Math.abs(a) - 90) < 5 ? 'side' : Math.abs(a) > 145 ? 'behind' : '');
    const t = itd(a);
    const l = ild(a, this.s.hz);
    this.text('.v-itd', Math.abs(t) < 1 ? 'at the same moment' : `${Math.abs(t).toFixed(0)} µs ${t > 0 ? 'sooner' : 'later'}`);
    this.text('.v-ild', Math.abs(l) < 0.05 ? 'at the same level' : `${Math.abs(l).toFixed(1)} dB ${l > 0 ? 'louder' : 'quieter'}`);
    this.text('.say', say(a, this.s.hz, this.s.pinna));
    this.announce(say(a, this.s.hz, this.s.pinna));
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong' });
    this.drawHead(pal);
    this.drawEars(pal);
  }

  /** The head from above, nose up, with the sound on a ring around it. */
  private drawHead(pal: Record<string, string>): void {
    const canvas = this.$('.c-head') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2 + 4;
    const ring = Math.min(w / 2 - 96, (h - 40) / 2);
    const rHead = ring * 0.46;
    const font = (size: number) => `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    ctx.strokeStyle = withAlpha(pal.muted, 0.3);
    ctx.setLineDash([3, 5]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = withAlpha(pal.muted, 0.16);
    ctx.strokeStyle = withAlpha(pal.text, 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rHead, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - rHead * 0.22, cy - rHead * 0.97);
    ctx.lineTo(cx, cy - rHead * 1.3);
    ctx.lineTo(cx + rHead * 0.22, cy - rHead * 0.97);
    ctx.stroke();

    const t = itd(this.s.deg);
    const nearer = Math.abs(t) < 20 ? 'both' : t > 0 ? 'right' : 'left';
    for (const [sign, side] of [[-1, 'left'], [1, 'right']] as Array<[number, 'left' | 'right']>) {
      ctx.fillStyle = nearer === 'both' ? withAlpha(pal.text, 0.45) : nearer === side ? COLOUR[side] : withAlpha(pal.text, 0.3);
      ctx.beginPath();
      ctx.ellipse(cx + sign * rHead, cy, 4, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const at = (deg: number): [number, number] => {
      const r = ((tidy(deg) - 90) * Math.PI) / 180;
      return [cx + ring * Math.cos(r), cy + ring * Math.sin(r)];
    };
    const guesses = heard(this.s.deg, this.s.pinna);
    if (guesses.length > 1) {
      const [mx, my] = at(guesses[1]!);
      ctx.fillStyle = withAlpha(COLOUR.ghost, 0.28);
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(COLOUR.ghost, 0.7);
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(mx, my, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = withAlpha(pal.text, 0.7);
      ctx.font = font(11);
      ctx.textAlign = mx > cx ? 'right' : 'left';
      ctx.fillText('fits just as well', mx + (mx > cx ? -14 : 14), my + 4);
    }

    const [sx, sy] = at(this.s.deg);
    ctx.strokeStyle = withAlpha(COLOUR.right, 0.5);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const f = (this.phase + i / 3) % 1;
      ctx.globalAlpha = 1 - f;
      ctx.beginPath();
      ctx.arc(sx, sy, 11 + f * 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLOUR.right;
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = withAlpha(pal.muted, 0.95);
    ctx.font = font(12);
    ctx.textAlign = 'center';
    ctx.fillText('in front', cx, 16);
    ctx.fillText('behind', cx, h - 8);
    ctx.textAlign = 'left';
    ctx.fillText('left ear', 6, cy + 4);
    ctx.textAlign = 'right';
    ctx.fillText('right ear', w - 6, cy + 4);
  }

  /** What arrives at each ear, with the gap between the two arrivals marked. */
  private drawEars(pal: Record<string, string>): void {
    const canvas = this.$('.c-ears') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const font = (size: number) => `${size}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const left = 80;
    const span = Math.max(40, w - left - 12);
    const windowUs = 2500;
    const t = itd(this.s.deg);
    const l = ild(this.s.deg, this.s.hz);
    const gain = (dB: number) => Math.min(1, 10 ** (dB / 20));
    const rows: Array<['left' | 'right', number, number]> = [
      ['left', t / 2, gain(-l / 2)],
      ['right', -t / 2, gain(l / 2)],
    ];
    for (const [side, shift, amp] of rows) {
      const y = side === 'left' ? h * 0.32 : h * 0.72;
      const tall = h * 0.2;
      ctx.strokeStyle = withAlpha(pal.muted, 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(left + span, y);
      ctx.stroke();
      ctx.strokeStyle = COLOUR[side];
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= span; x++) {
        const us = (x / span) * windowUs - shift;
        const v = Math.sin((2 * Math.PI * this.s.hz * us) / 1e6 + this.phase * Math.PI * 2);
        const py = y - v * tall * amp;
        if (x === 0) ctx.moveTo(left + x, py);
        else ctx.lineTo(left + x, py);
      }
      ctx.stroke();
      ctx.fillStyle = withAlpha(pal.text, 0.8);
      ctx.font = font(12);
      ctx.textAlign = 'right';
      ctx.fillText(`${side} ear`, left - 8, y + 4);
    }

    if (Math.abs(t) > 20) {
      const x0 = left + ((windowUs / 2 - Math.abs(t) / 2) / windowUs) * span;
      const x1 = left + ((windowUs / 2 + Math.abs(t) / 2) / windowUs) * span;
      ctx.strokeStyle = withAlpha(pal.text, 0.45);
      ctx.setLineDash([2, 3]);
      for (const x of [x0, x1]) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.16);
        ctx.lineTo(x, h * 0.9);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = withAlpha(pal.text, 0.85);
      ctx.font = font(11);
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.abs(t).toFixed(0)} µs apart`, (x0 + x1) / 2, h * 0.13);
    }

    const c = cues(this.s.hz);
    ctx.fillStyle = withAlpha(pal.muted, 0.95);
    ctx.font = font(11);
    ctx.textAlign = 'right';
    ctx.fillText(`${niceHz(this.s.hz)}: ${c.timing ? 'timing works' : 'timing ambiguous'}, ${shadow(this.s.hz) > 4 ? 'shadow strong' : 'barely a shadow'}`, w - 8, h - 8);
  }
}

if (!customElements.get('nc-which-ear-first')) customElements.define('nc-which-ear-first', WhichEarFirstElement);
