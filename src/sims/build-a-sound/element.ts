import { SimElement } from '../shared/sim-element';
import { footer, head, seg, slider } from '../shared/kit';
import { fitCanvas, readPalette, withAlpha } from '../shared/canvas';
import { Partials, unlockAudio } from '../shared/audio';
import { setSetting, soundOn } from '../shared/settings';
import { F0, HARMONICS, heard, peak, present, PRESETS, rms, samples, say, scramble, zeroPhases, type Amps, type Sound } from './model';

/**
 * <nc-build-a-sound>: add sine waves until you have a sound, and find out what the ear keeps.
 *
 * Attributes: preset, f0, phase, present, lab-href.
 */

export class BuildASoundElement extends SimElement {
  private s: Sound = { amps: [...PRESETS.pure!.amps], phases: zeroPhases(), f0: F0.start };
  private scrambled = false;
  private tone = new Partials();

  protected build(): void {
    this.html(/* html */ `
      <style>
        .main { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr); gap: 0.9rem; align-items: start; }
        .c-wave { aspect-ratio: 2.1; } .c-spectrum { aspect-ratio: 1.7; }
        .bars { display: grid; grid-template-columns: repeat(${HARMONICS}, 1fr); gap: 0.3rem; margin: 0.7rem auto 0; max-width: 30rem; }
        .bars label { display: grid; justify-items: center; gap: 0.25rem; font-size: 0.8em; color: var(--text-muted); font-family: var(--font-mono); }
        .bars input { writing-mode: vertical-lr; direction: rtl; height: 5.5rem; accent-color: var(--accent); }
        .say { min-height: 3.6em; margin-top: 0.6rem; }
        .sound-note { font-size: 0.9em; color: var(--text-muted); margin: 0.4rem 0 0; }
        @container (max-width: 620px) { .main { grid-template-columns: minmax(0, 1fr); } .c-wave { aspect-ratio: 1.6; } .bars input { height: 4.5rem; } }
      </style>
      <div class="sim" part="sim">
        ${head('Build a sound', 'Eight sine waves, and everything a steady sound can be.', '<button class="reset" type="button" aria-label="Back to one sine" title="Back to one sine">↺</button>')}
        <div class="main">
          <figure><canvas class="c-wave" role="img" aria-label="The pressure wave over thirty milliseconds"></canvas><figcaption>The wave that reaches your ear, over 30 ms.</figcaption></figure>
          <figure><canvas class="c-spectrum" role="img" aria-label="How much of each harmonic there is"></canvas><figcaption>How much of each harmonic there is.</figcaption></figure>
        </div>
        <div class="bars" role="group" aria-label="The amplitude of each harmonic">
          ${Array.from({ length: HARMONICS }, (_, i) => `<label>${i + 1}<input class="h${i}" type="range" min="0" max="100" step="1" aria-label="Harmonic ${i + 1}" /></label>`).join('')}
        </div>
        <div class="controls">
          <div>${slider('f0', 'Fundamental frequency', F0.lo, F0.hi, 5)}</div>
          <div>${seg('kind', 'A sound to start from', [
            ['pure', 'One sine'],
            ['saw', 'Sawtooth'],
            ['square', 'Odd only'],
            ['vowel', 'Vowel'],
            ['missing', 'No fundamental'],
          ])}</div>
        </div>
        <div class="controls">
          <div class="row">
            <button class="hear primary" type="button">Play the sound</button>
            <button class="shift" type="button" aria-pressed="false">Scramble the phases</button>
          </div>
          <div><label class="toggle"><input type="checkbox" class="sound" /><span>Sound<small>Nothing plays until this is on</small></span></label></div>
        </div>
        <p class="sound-note" hidden>Turn sound on to hear it. Everything else works without it.</p>
        <div class="caption say" aria-live="polite"></div>
        ${footer([['R', 'back to one sine']])}
      </div>`);
    this.wireTransport();
    this.onRange('f0', (v) => this.set({ f0: v }));
    for (let i = 0; i < HARMONICS; i++) this.onRange(`h${i}`, (v) => this.setAmp(i, v / 100));
    this.onRadio('kind', (v) => this.applyPreset(v));
    this.on('.hear', 'click', () => this.hear());
    this.on('.shift', 'click', () => this.shift());
    this.on('.sound', 'change', (e) => {
      const on = (e.target as HTMLInputElement).checked;
      if (on) unlockAudio();
      setSetting('sound', on);
      if (!on) this.tone.stop();
      this.sync();
    });
    this.on('.png', 'click', () => this.savePng([this.$('.c-wave') as HTMLCanvasElement, this.$('.c-spectrum') as HTMLCanvasElement], `${Math.round(this.s.f0)} Hz, ${present(this.s.amps).length} harmonics`, 'sound.png'));
    this.on('.link', 'click', () => void this.copyLinkWith({ preset: this.current(), f0: this.s.f0, phase: this.scrambled ? 1 : null }));
    this.applyPreset(this.getAttribute('preset') ?? 'pure');
    if (this.hasAttribute('f0')) this.set({ f0: this.numAttr('f0', F0.lo, F0.hi, this.s.f0) });
    if (this.getAttribute('phase') === '1') this.shift();
  }

  /** Which preset the sliders are still sitting on, if any. */
  private current(): string {
    const same = (a: Amps, b: Amps) => a.every((x, i) => Math.abs(x - (b[i] ?? 0)) < 0.02);
    return Object.entries(PRESETS).find(([, p]) => same(p.amps, this.s.amps))?.[0] ?? 'pure';
  }

  applyPreset(name: string): void {
    const p = PRESETS[name] ?? PRESETS.pure!;
    this.s = { amps: [...p.amps], phases: p.scrambled ? scramble(5) : zeroPhases(), f0: p.f0 ?? this.s.f0 };
    this.scrambled = !!p.scrambled;
    this.sync();
  }

  reset(): void {
    this.applyPreset('pure');
  }

  stepOnce(): void {}
  protected tick(): void {}

  disconnectedCallback(): void {
    this.tone.stop();
    super.disconnectedCallback();
  }

  private set(p: Partial<Sound>): void {
    Object.assign(this.s, p);
    this.sync();
  }

  private setAmp(i: number, v: number): void {
    this.s.amps = this.s.amps.map((a, j) => (i === j ? v : a));
    this.sync();
  }

  private shift(): void {
    this.scrambled = !this.scrambled;
    this.s.phases = this.scrambled ? scramble(Math.floor(Math.random() * 10000) + 1) : zeroPhases();
    this.sync();
    this.announce(this.scrambled ? 'The phases are scrambled. The wave has changed shape, and the sound has not.' : 'The phases are lined up again.', true);
  }

  /** Start or stop the sound. */
  private hear(): void {
    if (this.tone.playing) {
      this.tone.stop();
      this.sync();
      return;
    }
    if (!soundOn()) {
      this.setChecked('sound', true);
      unlockAudio();
      setSetting('sound', true);
    }
    unlockAudio();
    this.tone.start(HARMONICS);
    this.tone.set(this.s.f0, this.s.amps);
    this.sync();
  }

  private sync(): void {
    this.setRange('f0', this.s.f0, `${Math.round(this.s.f0)} Hz`);
    for (let i = 0; i < HARMONICS; i++) {
      const input = this.root.querySelector<HTMLInputElement>(`.h${i}`);
      if (input) input.value = String(Math.round((this.s.amps[i] ?? 0) * 100));
    }
    this.setRadio('kind', this.current());
    this.setChecked('sound', soundOn());
    this.$('.shift').setAttribute('aria-pressed', String(this.scrambled));
    this.text('.shift', this.scrambled ? 'Line the phases up' : 'Scramble the phases');
    this.text('.hear', this.tone.playing ? 'Stop the sound' : 'Play the sound');
    (this.$('.sound-note') as HTMLElement).hidden = soundOn();
    this.text('.say', say(this.s));
    if (this.tone.playing) this.tone.set(this.s.f0, this.s.amps);
    this.render();
  }

  protected render(): void {
    const pal = readPalette(this, { bg: '--surface-2', text: '--text', muted: '--text-muted', line: '--border', strong: '--border-strong', accent: '--accent', mono: '--font-mono' });
    this.drawWave(pal);
    this.drawSpectrum(pal);
  }

  private drawWave(pal: Record<string, string>): void {
    const canvas = this.$('.c-wave') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const mid = h / 2;
    const top = peak(this.s);
    ctx.strokeStyle = pal.line;
    ctx.beginPath();
    ctx.moveTo(0, mid);
    ctx.lineTo(w, mid);
    ctx.stroke();
    const ms = 30;
    const list = samples(this.s, ms, Math.max(120, Math.round(w)));
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    list.forEach((v, i) => {
      const x = (i / (list.length - 1)) * w;
      const y = mid - (v / top) * (h / 2 - 10);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    // One period of the pitch that is actually heard, which is not the fundamental when the
    // harmonics that are left share a divisor: 2 and 4 alone repeat twice as fast.
    const pitch = heard(this.s.amps, this.s.f0);
    const period = pitch.hz > 0 ? (1 / pitch.hz) * 1000 : 0;
    if (period > 0 && period < ms) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = withAlpha(pal.muted, 0.8);
      ctx.lineWidth = 1;
      for (const t of [0, period]) {
        ctx.beginPath();
        ctx.moveTo((t / ms) * w, 6);
        ctx.lineTo((t / ms) * w, h - 6);
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = pal.muted;
      ctx.font = `11px ${pal.mono}`;
      ctx.fillText(`one period, ${period.toFixed(1)} ms`, (period / ms) * w + 6, h - 8);
    }
  }

  private drawSpectrum(pal: Record<string, string>): void {
    const canvas = this.$('.c-spectrum') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { w, h } = fitCanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
    const pad = { l: 10, r: 10, t: 14, b: 30 };
    const bottom = h - pad.b;
    const bw = (w - pad.l - pad.r) / HARMONICS;
    ctx.strokeStyle = pal.line;
    ctx.beginPath();
    ctx.moveTo(pad.l, bottom);
    ctx.lineTo(w - pad.r, bottom);
    ctx.stroke();
    ctx.font = `11px ${pal.mono}`;
    ctx.textAlign = 'center';
    const h1 = heard(this.s.amps, this.s.f0);
    for (let i = 0; i < HARMONICS; i++) {
      const a = this.s.amps[i] ?? 0;
      const x = pad.l + i * bw + bw * 0.5;
      const bh = a * (bottom - pad.t);
      ctx.fillStyle = a > 0.02 ? pal.accent : withAlpha(pal.muted, 0.3);
      ctx.fillRect(x - bw * 0.3, bottom - Math.max(bh, 1), bw * 0.6, Math.max(bh, 1));
      ctx.fillStyle = pal.muted;
      ctx.fillText(String(Math.round((i + 1) * this.s.f0)), x, bottom + 14);
    }
    ctx.fillStyle = pal.muted;
    ctx.fillText('hertz', w / 2, h - 6);
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.text;
    ctx.fillText(h1.hz ? `pitch: ${Math.round(h1.hz)} Hz${h1.missing ? ', with no energy there at all' : ''}` : 'nothing sounding', pad.l, 12);
    ctx.fillStyle = pal.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`loudness ${(rms(this.s) * 100).toFixed(0)}`, w - pad.r, 12);
    ctx.textAlign = 'left';
  }
}

if (!customElements.get('nc-build-a-sound')) customElements.define('nc-build-a-sound', BuildASoundElement);
