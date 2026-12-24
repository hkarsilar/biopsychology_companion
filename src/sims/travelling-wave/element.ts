import { SimElement } from '../shared/sim-element';
import { clamp, footer, head, slider, toggle, transport } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { Partials, unlockAudio } from '../shared/audio';
import { setSetting, soundOn } from '../shared/settings';
import { alive, answer, envelopeOf, HEARING, LENGTH_MM, loudestPlace, niceHz, placeOf, say, waveOf, type Damage, type Tone } from './model';

/**
 * <nc-travelling-wave>: the cochlea unrolled, with the wave peaking where the frequency says.
 *
 * Attributes: preset, hz, second, damage, present, lab-href.
 */

interface State {
  hz: number;
  /** The second tone, or 0 for none */
  second: number;
  damage: Damage | null;
}

export const WAVE_PRESETS: Record<string, State> = {
  start: { hz: 1000, second: 0, damage: null },
  low: { hz: 200, second: 0, damage: null },
  high: { hz: 8000, second: 0, damage: null },
  two: { hz: 400, second: 4000, damage: null },
  close: { hz: 1000, second: 1200, damage: null },
  noise: { hz: 4000, second: 400, damage: { hz: 4000, width: 0.055 } },
};

const COLOUR = { one: '#6aa9e0', two: '#e0a05a' };
const toSlider = (hz: number) => Math.round((Math.log10(hz / HEARING.lo) / Math.log10(HEARING.hi / HEARING.lo)) * 200);
const fromSlider = (v: number) => Math.round(HEARING.lo * (HEARING.hi / HEARING.lo) ** (v / 200));

export class TravellingWaveElement extends SimElement {
  private s: State = { ...WAVE_PRESETS.start! };
  private turns = 0;
  private tone = new Partials();

  private get tones(): Tone[] {
    return [{ hz: this.s.hz, level: 1 }, ...(this.s.second > 0 ? [{ hz: this.s.second, level: 0.8 }] : [])];
  }

  protected build(): void {
    this.html(/* html */ `
      <style>
        .c-cochlea { aspect-ratio: 2.4; }
        .c-nerve { aspect-ratio: 7; margin-top: 0.5rem; }
        .say { min-height: 4.2em; margin-top: 0.6rem; }
        .sound-note { font-size: 0.9em; color: var(--text-muted); margin: 0.4rem 0 0; }
        @container (max-width: 620px) { .c-cochlea { aspect-ratio: 1.5; } .c-nerve { aspect-ratio: 4.5; } }
      </style>
      <div class="sim" part="sim">
        ${head('The cochlea, unrolled', 'A wave runs in at the base and dies just past the place that belongs to its frequency.', transport({ reset: 'Back to one tone' }))}
        <figure><canvas class="c-cochlea" role="img" aria-label="The basilar membrane from base to apex, with the travelling wave of the tones that are sounding"></canvas></figure>
        <figure><canvas class="c-nerve" role="img" aria-label="How strongly the nerve fibres along the membrane answer"></canvas><figcaption>What the nerve sends on: one fibre for each place.</figcaption></figure>
        <div class="controls">
          <div>${slider('hz', 'The tone', 0, 200, 1)}</div>
          <div>${slider('second', 'A second tone', 0, 200, 1)}</div>
        </div>
        <div class="controls">
          <div>${toggle('damage', 'Noise damage at 4 kHz', 'A patch of dead hair cells, as a few loud years leaves')}</div>
          <div class="row">
            <button class="hear" type="button">Play the tones</button>
            <label class="toggle"><input type="checkbox" class="sound" /><span>Sound</span></label>
          </div>
        </div>
        <p class="sound-note" hidden>Turn sound on to hear the tones. The picture works without it.</p>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'back to one tone']])}
      </div>`);
    this.wireTransport();
    this.onRange('hz', (v) => this.set({ hz: fromSlider(v) }));
    this.onRange('second', (v) => this.set({ second: v === 0 ? 0 : fromSlider(v) }));
    this.on('.damage', 'change', (e) => this.set({ damage: (e.target as HTMLInputElement).checked ? { hz: 4000, width: 0.055 } : null }));
    this.on('.hear', 'click', () => this.hear());
    this.on('.sound', 'change', (e) => {
      const on = (e.target as HTMLInputElement).checked;
      if (on) unlockAudio();
      setSetting('sound', on);
      if (!on) this.tone.stop();
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-cochlea') as HTMLCanvasElement], `${niceHz(this.s.hz)}${this.s.second ? ` and ${niceHz(this.s.second)}` : ''}`, 'cochlea.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ hz: this.s.hz, second: this.s.second || null, damage: this.s.damage ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'start');
    if (this.hasAttribute('hz')) this.set({ hz: this.numAttr('hz', HEARING.lo, HEARING.hi, this.s.hz) });
    if (this.hasAttribute('second')) this.set({ second: this.numAttr('second', 0, HEARING.hi, this.s.second) });
    if (this.getAttribute('damage') === '1') this.set({ damage: { hz: 4000, width: 0.055 } });
    this.play();
  }

  applyPreset(name: string): void {
    const p = WAVE_PRESETS[name] ?? WAVE_PRESETS.start!;
    this.s = { ...p, damage: p.damage ? { ...p.damage } : null };
    this.sync();
  }

  reset(): void {
    this.applyPreset('start');
  }

  stepOnce(): void {
    this.turns += 0.08;
    this.render();
  }

  protected tick(dt: number): void {
    // Slowed far below the real frequency, or there would be nothing to see
    this.turns += dt * (this.reducedMotion ? 0 : 1.1);
  }

  disconnectedCallback(): void {
    this.tone.stop();
    super.disconnectedCallback();
  }

  private set(p: Partial<State>): void {
    Object.assign(this.s, p);
    this.sync();
  }

  private hear(): void {
    if (this.tone.playing) {
      this.tone.stop();
      this.sync();
      return;
    }
    if (!soundOn()) {
      this.setChecked('sound', true);
      setSetting('sound', true);
    }
    unlockAudio();
    this.tone.start(2, 0.2);
    this.sendTones();
    this.sync();
  }

  /** The two oscillators are set by hand, because these are two tones and not a harmonic series. */
  private sendTones(): void {
    if (!this.tone.playing) return;
    const [a, b] = this.tones;
    this.tone.setEach([a?.hz ?? 440, b?.hz ?? 880], [a ? 1 : 0, b ? b.level : 0]);
  }

  private sync(): void {
    this.setRange('hz', toSlider(this.s.hz), niceHz(this.s.hz));
    this.setRange('second', this.s.second ? toSlider(this.s.second) : 0, this.s.second ? niceHz(this.s.second) : 'none');
    this.setChecked('damage', this.s.damage !== null);
    this.setChecked('sound', soundOn());
    this.text('.hear', this.tone.playing ? 'Stop the tones' : 'Play the tones');
    (this.$('.sound-note') as HTMLElement).hidden = soundOn();
    this.text('.say', say(this.tones, this.s.damage));
    if (this.tone.playing) this.sendTones();
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong', accent: '--accent', mono: '--font-mono' });
    this.drawCochlea(pal);
    this.drawNerve(pal);
  }

  /** The membrane, drawn base on the left and apex on the right, with the wave on it. */
  private drawCochlea(pal: Record<string, string>): void {
    const canvas = this.$('.c-cochlea') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = { l: 16, r: 16, t: 26, b: 42 };
    const mid = (h - pad.b + pad.t) / 2;
    const half = (h - pad.t - pad.b) / 2;
    const X = (x: number) => pad.l + (1 - x) * (w - pad.l - pad.r);

    // The membrane itself: narrow and stiff at the base, wide and floppy at the apex
    ctx.fillStyle = withAlpha(pal.muted, 0.14);
    ctx.beginPath();
    ctx.moveTo(X(1), mid - half * 0.16);
    ctx.lineTo(X(0), mid - half * 0.98);
    ctx.lineTo(X(0), mid + half * 0.98);
    ctx.lineTo(X(1), mid + half * 0.16);
    ctx.closePath();
    ctx.fill();

    // The dead patch
    if (this.s.damage) {
      const x0 = X(placeOf(this.s.damage.hz) + this.s.damage.width);
      const x1 = X(placeOf(this.s.damage.hz) - this.s.damage.width);
      ctx.fillStyle = withAlpha('#d9534f', 0.18);
      ctx.fillRect(Math.min(x0, x1), pad.t, Math.abs(x1 - x0), h - pad.t - pad.b);
      ctx.fillStyle = '#d9534f';
      ctx.font = `11px ${pal.mono}`;
      ctx.textAlign = 'center';
      ctx.fillText('dead hair cells', (x0 + x1) / 2, h - pad.b - 6);
    }

    // The wave, and its envelope above and below
    const steps = Math.max(180, Math.round(w));
    const top = Math.max(1, ...Array.from({ length: steps }, (_, i) => envelopeOf(this.tones, i / steps)));
    const draw = (f: (x: number) => number, colour: string, width: number, dash: number[] = []) => {
      ctx.save();
      ctx.setLineDash(dash);
      ctx.strokeStyle = colour;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = i / steps;
        const y = mid - (f(x) / top) * half * 0.9;
        if (i === 0) ctx.moveTo(X(x), y);
        else ctx.lineTo(X(x), y);
      }
      ctx.stroke();
      ctx.restore();
    };
    draw((x) => envelopeOf(this.tones, x), withAlpha(pal.text, 0.35), 1.2, [4, 4]);
    draw((x) => -envelopeOf(this.tones, x), withAlpha(pal.text, 0.35), 1.2, [4, 4]);
    draw((x) => waveOf(this.tones, x, this.turns), COLOUR.one, 2);

    // Where each tone peaks
    ctx.font = `11px ${pal.mono}`;
    ctx.textAlign = 'center';
    this.tones.forEach((t, i) => {
      const x = X(placeOf(t.hz));
      ctx.strokeStyle = i === 0 ? COLOUR.one : COLOUR.two;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, h - pad.b);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = i === 0 ? COLOUR.one : COLOUR.two;
      ctx.fillText(niceHz(t.hz), x, pad.t - 8);
    });

    // The scale underneath
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'center';
    for (const hz of [100, 500, 2000, 8000, 16000]) ctx.fillText(niceHz(hz), X(placeOf(hz)), h - pad.b + 16);
    ctx.textAlign = 'left';
    ctx.fillText('base: high tones, stiff and narrow', pad.l, h - 8);
    ctx.textAlign = 'right';
    ctx.fillText('apex: low tones, floppy and wide', w - pad.r, h - 8);
  }

  /** What the nerve fibres send on, place by place. */
  private drawNerve(pal: Record<string, string>): void {
    const canvas = this.$('.c-nerve') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = { l: 16, r: 16, t: 8, b: 8 };
    const n = 46;
    const bw = (w - pad.l - pad.r) / n;
    const loud = loudestPlace(this.tones, this.s.damage);
    for (let i = 0; i < n; i++) {
      const x = 1 - (i + 0.5) / n;
      const size = clamp(answer(this.tones, x, this.s.damage), 0, 1.6);
      const bh = (h - pad.t - pad.b) * clamp(size / 1.2, 0.02, 1);
      ctx.fillStyle = withAlpha(alive(x, this.s.damage) < 0.5 ? '#d9534f' : COLOUR.one, 0.25 + 0.7 * clamp(size, 0, 1));
      ctx.fillRect(pad.l + i * bw, h - pad.b - bh, Math.max(1, bw - 2), bh);
    }
    ctx.fillStyle = pal.muted;
    ctx.font = `11px ${pal.mono}`;
    ctx.textAlign = 'right';
    ctx.fillText(loud.size > 0.05 ? `the nerve calls it ${niceHz(loud.hz)}` : 'nothing getting through', w - pad.r, pad.t + 10);
    ctx.textAlign = 'left';
    ctx.fillText(`${LENGTH_MM} mm of membrane`, pad.l, pad.t + 10);
  }
}

if (!customElements.get('nc-travelling-wave')) customElements.define('nc-travelling-wave', TravellingWaveElement);
